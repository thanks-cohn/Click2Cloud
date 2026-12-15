// The outline generator crops to the foreground matte; recreate that matte for
// the color original, then frame both in a common square without editing assets.
const headerPairPaths = [
  'redown-cluddy-outline-lab/originals/success-cloud-mascot.png',
  'redown-cluddy-outline-lab/outlines/success-cloud-mascot.png',
];
let normalizedPair = null,
  normalizing = null,
  normalizationFailed = false;
const loadHeaderImage = async (src) => {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
};
// Predecode the exact Ani-Lab pair of toggle icons. Never show a stale icon
// with the new palette; commit all visual changes together after decode.
const themeIcons = new Map();
function themeIcon(night) {
  const path = 'theme-icons/' + (night ? 'sun' : 'moon') + '.png';
  if (!themeIcons.has(path)) {
    themeIcons.set(path, loadHeaderImage(path).catch(() => {
      themeIcons.delete(path);
      return null;
    }));
  }
  return themeIcons.get(path);
}
void themeIcon(false);
void themeIcon(true);
function colorForeground(image) {
  const scale = Math.min(1, 384 / Math.max(image.naturalWidth, image.naturalHeight)),
    w = Math.max(1, Math.round(image.naturalWidth * scale)),
    h = Math.max(1, Math.round(image.naturalHeight * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, w, h);
  const im = ctx.getImageData(0, 0, w, h),
    d = im.data,
    fg = new Uint8Array(w * h);
  let clear = 0;
  for (let i = 0; i < fg.length; i++) {
    fg[i] = d[i * 4 + 3] > 28 ? 1 : 0;
    if (!fg[i]) clear++;
  }
  if (clear < fg.length * 0.01) {
    const corners = [0, w - 1, (h - 1) * w, w * h - 1],
      bg = [0, 1, 2].map((k) => corners.reduce((sum, i) => sum + d[i * 4 + k], 0) / 4),
      seen = new Uint8Array(fg.length),
      q = [];
    function add(i) {
      if (seen[i]) return;
      seen[i] = 1;
      if (bg.reduce((sum, v, k) => sum + (d[i * 4 + k] - v) ** 2, 0) < 52 ** 2) {
        fg[i] = 0;
        q.push(i);
      }
    }
    for (let x = 0; x < w; x++) {
      add(x);
      add((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      add(y * w);
      add(y * w + w - 1);
    }
    for (let j = 0; j < q.length; j++) {
      const i = q[j],
        x = i % w,
        y = Math.floor(i / w);
      if (x) add(i - 1);
      if (x < w - 1) add(i + 1);
      if (y) add(i - w);
      if (y < h - 1) add(i + w);
    }
  }
  let left = w,
    top = h,
    right = -1,
    bottom = -1;
  for (let i = 0; i < fg.length; i++) {
    if (!fg[i]) {
      d[i * 4 + 3] = 0;
      continue;
    }
    const x = i % w,
      y = Math.floor(i / w);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  if (right < left || bottom < top) throw Error('Empty mascot foreground');
  ctx.putImageData(im, 0, 0);
  return { image: c, x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}
function outlineForeground(image) {
  const c = document.createElement('canvas');
  c.width = image.naturalWidth;
  c.height = image.naturalHeight;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let left = c.width,
    top = c.height,
    right = -1,
    bottom = -1;
  for (let i = 0; i < c.width * c.height; i++) {
    if (d[i * 4 + 3] <= 28) continue;
    const x = i % c.width,
      y = Math.floor(i / c.width);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  if (right < left || bottom < top) throw Error('Empty outline foreground');
  return { image: c, x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}
function normalizeHeaderPair() {
  if (normalizing) return normalizing;
  normalizing = Promise.all(headerPairPaths.map(loadHeaderImage))
    .then(([day, night]) => {
      const color = colorForeground(day),
        outline = outlineForeground(night),
        scale = 224 / Math.max(color.w, color.h),
        w = Math.round(color.w * scale),
        h = Math.round(color.h * scale),
        x = Math.round((256 - w) / 2),
        y = Math.round((256 - h) / 2);
      function frame(src) {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        c.getContext('2d').drawImage(src.image, src.x, src.y, src.w, src.h, x, y, w, h);
        return c.toDataURL('image/png');
      }
      normalizedPair = [frame(color), frame(outline)];
    })
    .catch((error) => {
      normalizationFailed = true;
      console.warn('Cluddy header normalization failed', error);
    });
  return normalizing;
}
// Framing above adapted from the pinned standalone donor. Never read provider state here.
const root = document.documentElement;
const el = (s) => document.querySelector(s);
const art = el('.brand-art'),
  tagline = el('.provider-tagline'),
  footer = el('.foot span');
const original = { art: art.src, title: tagline.textContent, footer: footer.textContent };
let generation = 0;
const marks = [];
for (const [id, path] of Object.entries({
  drive: 'provider-logos/google-drive.svg',
  onedrive: 'provider-logos/onedrive.svg',
  dropbox: 'provider-logos/dropbox.svg',
  local: 'theme-icons/local.png',
})) {
  const box = el('#' + id + '-card .logo');
  const img = new Image();
  img.alt = '';
  img.hidden = true;
  const fallback = box.querySelector('svg');
  function update() {
    const enabled = root.dataset.edition && img.naturalWidth;
    img.hidden = !enabled;
    fallback.toggleAttribute('hidden', Boolean(enabled));
  }
  img.onload = update;
  img.src = path;
  box.append(img);
  marks.push(update);
}
export async function paint(theme, button) {
  const token = ++generation;
  const night = theme.palette === 'night',
    enabled = theme.edition === 'cluddy';
  let icon,
    src = original.art;
  if (enabled) {
    const pair = normalizeHeaderPair();
    icon = await themeIcon(night);
    await pair;
    const candidate = normalizedPair?.[Number(night)] ?? headerPairPaths[Number(night)];
    // If normalization fails, try the corresponding original donor asset
    // rather than displaying the obsolete Standard R icon for Cluddy Edition.
    src = await loadHeaderImage(candidate).then(() => candidate).catch(async () => {
      const raw = headerPairPaths[Number(night)];
      return loadHeaderImage(raw).then(() => raw).catch(() => original.art);
    });
  }
  if (generation !== token) return;
  if (enabled) root.dataset.edition = theme.palette;
  else delete root.dataset.edition;
  for (const field of ['title', 'description']) {
    const variable = '--p-' + field;
    if (enabled && theme[field] !== 'standard')
      root.style.setProperty(variable, '"' + theme[field] + '",system-ui,sans-serif');
    else root.style.removeProperty(variable);
  }
  root.toggleAttribute('data-title-font', enabled && theme.title !== 'standard');
  root.toggleAttribute('data-description-font', enabled && theme.description !== 'standard');
  button.hidden = !enabled;
  button.setAttribute('aria-label', night ? 'Switch to day' : 'Switch to night');
  if (icon) {
    icon.alt = '';
    icon.setAttribute('aria-hidden', 'true');
  }
  button.replaceChildren(icon ?? (night ? 'Day' : 'Night'));
  art.src = src;
  tagline.textContent = enabled ? 'All Your Providers' : original.title;
  footer.textContent = enabled ? 'Tinker & Co' : original.footer;
  marks.forEach((update) => update());
}
