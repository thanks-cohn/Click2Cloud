import { client, discover, inspect, resolve, readyCopy, record, successMark } from './presentation.mjs';
const { catalog, groups, contexts, visual, defaults } = discover();
const $ = (id) => document.getElementById(id);
function add(parent, tag, text, id) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (id) node.id = id;
  parent.append(node);
  return node;
}
function button(parent, id, text, click) {
  const b = add(parent, 'button', text, id);
  b.type = 'button';
  b.onclick = click;
  return b;
}
export function mount(dismiss) {
  const apiClient = client(),
    api = apiClient.api;
  const bus = new BroadcastChannel('redown-mini.shelf-presence');
  bus.postMessage('mounted');
  bus.close();
  const card = $('presentation'),
    status = $('presentation-status');
  const updates = [];
  let busy = false, mark;
  // Decoration shares the existing protected notice's lifetime and visibility.
  // No additional popup, event, worker request or timer.
  function clearMark() {
    mark?.remove();
    mark = undefined;
  }
  function decorate(row, operationId) {
    clearMark();
    const result = successMark(apiClient.read(), row.id);
    if (!result) return;
    const notice = $('notice');
    const node = document.createElement('span');
    node.className = 'fixed-success-mark';
    node.setAttribute('aria-hidden', 'true'); // existing receipt already announces success
    const image = document.createElement('img');
    image.alt = '';
    const phrase = document.createElement('span');
    phrase.textContent = result.text;
    node.append(image, phrase);
    image.addEventListener('error', () => { if (mark === node) clearMark(); }, { once: true });
    image.src = result.path;
    mark = node;
    notice.append(node);
    record(result.id, 'open', 'paint', operationId, { mode: result.mode });
  }
  async function change(request) {
    if (busy) return;
    busy = true;
    try {
      const revision = apiClient.read()?.revision;
      const plan = await api.plan(request);
      if (plan.revision !== revision) throw Error('Revision changed. Review and try again.');
      if (
        plan.confirm &&
        !confirm(
          'Apply to configurable notices only? ' +
            plan.affected.length +
            ' context changes. ' +
            plan.excluded.length +
            ' protected or unavailable contexts and all toolbar signals excluded.',
        )
      )
        return;
      const result = await api.apply(request, revision, true);
      status.textContent = 'Saved · revision ' + result.revision;
    } catch (e) {
      status.textContent = 'Not saved · ' + e.message;
    } finally {
      try {
        await apiClient.refresh();
      } catch {
        status.textContent = 'Cannot verify storage';
      }
      busy = false;
    }
  }
  function switches(parent, id, title, row) {
    const grid = add(parent, 'div', null, 'presentation-row-' + id);
    grid.className = 'p-grid';
    add(grid, 'span', title);
    for (const c of contexts) {
      if (!Object.hasOwn(defaults[c], id)) {
        add(grid, 'small', 'N/A');
        continue;
      }
      const label = add(grid, 'label');
      const box = add(label, 'input', null, 'notify-' + id + '-' + c);
      box.type = 'checkbox';
      box.role = 'switch';
      box.setAttribute('aria-label', title + ' — Shelf ' + c);
      const effective = add(label, 'small');
      box.onchange = () => {
        const value = box.checked;
        box.checked = !value;
        void change({ action: 'set', context: c, id, value });
      };
      updates.push((p) => {
        box.checked = p[c][id];
        const result = row ? resolve(p, id, c) : null;
        const off = result
          ? !result.eligible
          : !box.checked || !p[c].master || (id.startsWith('severity.') && !p[c].consumer);
        effective.textContent = off ? 'Off' : 'On';
        const reason = off && box.checked ? result?.reason || (!p[c].master ? 'master' : 'consumer') : '';
        if (reason) effective.textContent = 'By ' + reason.replace('severity.', '');
        box.setAttribute('aria-description', effective.textContent);
      });
    }
  }
  switches($('presentation-master'), 'master', 'All configurable');
  button(card, 'notification-mute', 'Mute configurable', () => change({ action: 'mute' }));
  button(card, 'notification-defaults', 'Restore notice defaults', () => change({ action: 'defaults' }));
  function disclosure(parent, id, title) {
    const b = button(parent, id, title, () => {
      body.hidden = !body.hidden;
      b.setAttribute('aria-expanded', String(!body.hidden));
    });
    const body = add(parent, 'div', null, id + '-panel');
    b.setAttribute('aria-controls', body.id);
    b.setAttribute('aria-expanded', 'false');
    body.hidden = true;
    return body;
  }
  const fixed = add(card, 'div', null, 'fixed-success-controls');
  add(fixed, 'h3', 'Capture & Save Notifications');
  switches(fixed, 'consumer.success-mark', 'Save success celebration', inspect('consumer.success-mark'));
  add(fixed, 'small', 'Cluddy Edition · fixed text and artwork. The original save receipt stays on.');
  add(card, 'hr').className = 'notification-group-divider';
  const review = disclosure(card, 'notification-review', 'Browse ' + catalog.entries.length + ' entries');
  const search = add(review, 'input', null, 'notification-search');
  search.type = 'search';
  search.placeholder = 'Search messages, IDs or sources';
  search.setAttribute('aria-label', 'Search communication inventory');
  const count = add(review, 'p', null, 'notification-count');
  count.role = 'status';
  const sections = new Map(),
    items = [];
  function section(name) {
    if (sections.has(name)) return sections.get(name).body;
    const id = 'inventory-' + name.toLowerCase().replace(/[^a-z]+/g, '-');
    const head = button(review, id, name, () => expand(head.getAttribute('aria-expanded') !== 'true'));
    const body = add(review, 'div', null, id + '-body');
    function expand(open) {
      body.hidden = !open;
      head.setAttribute('aria-expanded', String(open));
    }
    head.setAttribute('aria-controls', body.id);
    expand(false);
    sections.set(name, { body, head, expand });
    return body;
  }
  button(review, 'inventory-expand', 'Expand all', () => sections.forEach((s) => s.expand(true)));
  button(review, 'inventory-collapse', 'Collapse all', () => sections.forEach((s) => s.expand(false)));
  button(review, 'inventory-export', 'Export catalog', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(catalog, null, 2)], { type: 'application/json' }));
    a.download = 'redown-communication-v1.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  });
  const gates = section('Groups');
  for (const id of groups.open.slice(1)) switches(gates, id, id.replace('severity.', ''));
  add(
    gates,
    'p',
    'Debug popups unavailable. The debug preference receipt is consumer feedback. Toolbar and diagnostic records stay unchanged.',
  );
  for (const row of catalog.entries) {
    const id = row.id ?? 'suppression';
    const name = row.id && row.order ? 'Consumer · ' + row.severity : row.channel;
    const parent = section(name);
    const node = add(parent, 'article', null, 'entry-' + id);
    const title = row.message ?? 'No match · suppress';
    if (row.consumerVisual) add(node, 'p', title + ' · controlled above');
    else if (row.status === 'admitted') switches(node, id, title, row);
    else add(node, 'p', title);
    add(node, 'small', id + ' · ' + row.status + ' · ' + row.anchor + ' · ' + row.reason);
    if (row.order)
      add(
        node,
        'small',
        [
          JSON.stringify(row.when),
          row.producer,
          row.lifetime + ' ms',
          'Defaults ' + row.open + ' / ' + row.closed,
          'Toolbar ' + row.toolbar,
        ].join(' · '),
      );
    else add(node, 'small', row.when);
    items.push({ node, parent, text: (name + JSON.stringify(row)).toLowerCase() });
  }
  function filter() {
    const query = search.value.toLowerCase().trim();
    let found = 0;
    for (const i of items) {
      i.node.hidden = !i.text.includes(query);
      if (!i.node.hidden) found++;
    }
    for (const [name, s] of sections) {
      if (s.body === gates) continue;
      const n = [...s.body.children].filter((el) => !el.hidden).length;
      s.head.hidden = !n;
      s.head.textContent = name + ' (' + n + ')';
      s.expand(Boolean(n && query));
    }
    count.textContent = found + ' of ' + items.length + ' entries';
  }
  search.oninput = filter;
  filter();
  const fonts = disclosure($('presentation-design'), 'visual-options', 'Appearance & fonts');
  for (const [id, values] of Object.entries(visual)) {
    if (id === 'palette') continue;
    const label = add(
      fonts,
      'label',
      { edition: 'Appearance', title: 'Title font', description: 'Provider description font' }[id],
    );
    const input = add(label, 'select', null, 'visual-' + id);
    values.forEach((v) => input.add(new Option(v === 'cluddy' ? 'Cluddy Edition' : v, v)));
    input.onchange = () => {
      const value = input.value;
      input.value = apiClient.read().visual[id];
      void change({ action: 'visual', id, value });
    };
    if (id !== 'edition')
      button(fonts, 'reset-' + id, 'Reset ' + id, () => change({ action: 'visual', id, value: values[0] }));
    updates.push((p) => (input.value = p.visual[id]));
  }
  const toggle = button(document.querySelector('.rail'), 'visual-palette', 'Night', () =>
    change({
      action: 'visual',
      id: 'palette',
      value: apiClient.read().visual.palette === 'night' ? 'day' : 'night',
    }),
  );
  toggle.hidden = true;
  let latest,
    theme,
    visualLoaded = false;
  const providers = (states) => {
    latest = states;
    for (const [id, slot] of [
      ['google', 'drive'],
      ['dropbox', 'dropbox'],
      ['onedrive', 'onedrive'],
    ]) {
      const note = $(slot + '-note');
      const provider = states?.[id];
      note.toggleAttribute(
        'data-critical',
        !!(
          provider?.folderPending ||
          provider?.connectionError ||
          provider?.folderError ||
          provider?.state === 'connecting'
        ),
      );
      let aside = $(slot + '-ready-copy');
      if (!aside) {
        aside = document.createElement('p');
        aside.id = slot + '-ready-copy';
        aside.className = 'ready-copy';
        note.after(aside);
      }
      aside.textContent = theme?.edition === 'cluddy' ? readyCopy(id, states?.[id]) : '';
      aside.hidden = !aside.textContent;
    }
  };
  apiClient.subscribe((p) => {
    card.hidden = false;
    $('presentation-design').hidden = false;
    for (const control of card.querySelectorAll('input,button')) control.disabled = false;
    if (status.dataset.error) {
      status.textContent = '';
      delete status.dataset.error;
    }
    const notice = $('notice');
    // A preference change may remove an active decoration but never replay it.
    if (mark && !successMark(p, notice.dataset.id)) clearMark();
    if (
      !notice.hidden &&
      notice.dataset.id &&
      inspect(notice.dataset.id).status === 'admitted' &&
      !resolve(p, notice.dataset.id, 'open').eligible
    )
      dismiss();
    updates.forEach((fn) => fn(p));
    if (JSON.stringify(theme) !== JSON.stringify(p.visual)) {
      theme = p.visual;
      providers(latest);
      visualLoaded ||= theme.edition === 'cluddy';
      if (visualLoaded)
        void import('./cluddy.mjs')
          .then((mod) => mod.paint(theme, toggle))
          .catch(() => {
            status.textContent = 'Artwork unavailable';
          });
    }
  });
  void apiClient.refresh().catch(() => {
    if (apiClient.read()) return;
    card.hidden = false;
    for (const control of card.querySelectorAll('input,button')) control.disabled = true;
    status.dataset.error = 'storage';
    status.textContent =
      'Preferences unavailable. Using original behavior. Check extension storage and reload.';
  });
  return {
    providers,
    show(row, operationId) {
      try { decorate(row, operationId); } catch { clearMark(); }
      if (inspect(row.id).status !== 'admitted') return true;
      if (!apiClient.allowed(row.id, 'open', operationId)) return false;
      record(row.id, 'open', 'paint', operationId, { mode: 'Static' });
      return true;
    },
  };
}
