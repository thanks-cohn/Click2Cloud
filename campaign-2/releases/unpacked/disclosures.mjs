const preference = 'redown-mini.expand.v1';

export function disclosures(document, storage) {
  const button = document.getElementById('expand-all');
  let expanded = false, generation = 0;
  function apply(value) {
    generation++;
    expanded = value === true;
    button.textContent = (expanded ? 'Collapse' : 'Expand') + ' All (Development)';
    for (const item of document.querySelectorAll('.page details')) {
      // Leave conditional sections under their own visibility controls.
      if (!expanded || !item.closest('[hidden]:not(.page)')) item.open = expanded;
    }
  }
  function refresh() {
    if (expanded) apply(true);
  }
  storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[preference]) apply(changes[preference].newValue);
  });
  button.addEventListener('click', async () => {
    const before = expanded;
    apply(!before);
    const write = generation;
    try { await storage.local.set({[preference]: !before}); }
    catch { if (generation === write) apply(before); }
  });
  document.addEventListener('click', event => {
    if (expanded && event.target.closest('.page details[open] > summary')) event.preventDefault();
  });
  document.addEventListener('toggle', event => {
    if (expanded && event.target.matches('.page details:not([open])')) refresh();
  }, true);
  void storage.local.get(preference).then(row => {
    if (!generation && row[preference]) apply(true);
  });
  return refresh;
}
