import { validate, warning } from './policy.mjs';
export async function mountRates(root) {
  const call = async (action, options) => {
    const result = await chrome.runtime.sendMessage({ channel: 'mini-settings-v1', action, options });
    if (!result?.value) throw Error('RATE_STORAGE_UNAVAILABLE');
    return result.value;
  };
  for (const kind of ['screenshot', 'native']) {
    const field = document.createElement('fieldset');
    field.id = 'rate-' + kind;
    field.className = 'rate';
    field.innerHTML =
      '<legend>' +
      (kind === 'native' ? 'Right Click +' : 'Screenshot') +
      '</legend>' +
      '<label>Policy <select><option>Default</option><option>Custom</option></select></label>' +
      '<label>Actions <input type="number" step="1" min="1"></label>' +
      '<label>In <input type="number" step="any" min="0"></label>' +
      '<label>Time unit <select><option>seconds</option><option>ms</option></select></label>' +
      '<p aria-live="polite"></p><button>Apply</button> <button>Reset</button><output></output>';
    root.append(field);
    const [mode, unit] = field.querySelectorAll('select');
    const [x, y] = field.querySelectorAll('input');
    const [apply, reset] = field.querySelectorAll('button');
    const note = field.querySelector('p'),
      status = field.querySelector('output');
    function preview() {
      const custom = mode.value === 'Custom';
      x.disabled = y.disabled = unit.disabled = !custom;
      apply.disabled = false;
      note.className = '';
      try {
        const p = validate(
          custom ? { actions: x.valueAsNumber, period: y.valueAsNumber, unit: unit.value } : null,
        );
        const rate = p ? (p.actions * 1000) / p.windowMs : 0;
        let text = p ? 'Requested ' + rate + ' actions/s. ' : 'Default. ';
        if (kind === 'screenshot') {
          text += 'One capture at a time. 550 ms pacing. Chrome ceiling 2/s. ';
          if (rate > 2) {
            text += warning;
            note.className = 'over-quota';
          }
        } else
          text +=
            'Menu selections share one budget. Local 24, Drive 12, Dropbox 12 and OneDrive 12 pending. Provider limits can reduce throughput.';
        note.textContent = text;
        return p;
      } catch {
        note.textContent = 'Enter positive whole actions and a positive finite time.';
        apply.disabled = true;
      }
    }
    function display(value) {
      mode.value = value ? 'Custom' : 'Default';
      x.value = value?.actions ?? '';
      y.value = value?.period ?? '';
      unit.value = value?.unit ?? 'seconds';
      preview();
    }
    async function save(value) {
      try {
        display((await call('rates.set', { kind, value }))[kind]);
        status.textContent = ' Saved';
      } catch {
        status.textContent = ' Storage unavailable';
      }
    }
    field.oninput = () => {
      status.textContent = '';
      preview();
    };
    apply.onclick = () => save(preview());
    reset.onclick = () => save(null);
    field.disabled = true;
    try {
      display((await call('rates'))[kind]);
      field.disabled = false;
    } catch {
      status.textContent = ' Storage unavailable';
    }
  }
}
