// Bundled, decorative artwork. The History card owns the reason and actions.
export function unavailableImageArtwork() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 88 60');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('focusable','false');
  svg.innerHTML='<path d="M22 45a12 12 0 0 1-1-24 16 16 0 0 1 29-5 11 11 0 0 1 16 10 10 10 0 0 1-3 19Z" fill="#b09bdf"/>'+
    '<path d="M24 31q3 4 6 0m6 0q3 4 6 0" fill="none" stroke="#352d50" stroke-width="1.6" stroke-linecap="round"/>'+
    '<rect x="47" y="29" width="30" height="23" rx="5" fill="#6eb8e8"/>'+
    '<path d="M52 46l6-7 5 4 4-4 5 7" fill="none" stroke="#273b60" stroke-width="1.3" stroke-linejoin="round"/>'+
    '<path d="M64 31v-4a4 4 0 0 1 8 0v4" fill="none" stroke="#69324f" stroke-width="1.6"/>'+
    '<rect x="62" y="30" width="12" height="9" rx="2" fill="#ee7890"/>';
  return svg;
}
