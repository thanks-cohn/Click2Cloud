// A shelf-only visual preference; it does not touch extension runtime settings.
const key = 'redown.shelf.palette';
const root = document.documentElement;
const button = document.getElementById('visual-palette');
const icon = button.querySelector('img');
let palette = 'day';
try { if (localStorage.getItem(key) === 'night') palette = 'night'; } catch {}
function paint() {
  root.dataset.edition = palette;
  icon.src = palette === 'night' ? 'theme-icons/sun.png' : 'theme-icons/moon.png';
  button.setAttribute('aria-label', palette === 'night' ? 'Switch to day' : 'Switch to night');
}
button.addEventListener('click', () => {
  palette = palette === 'night' ? 'day' : 'night';
  try { localStorage.setItem(key, palette); } catch {}
  paint();
});
paint();
