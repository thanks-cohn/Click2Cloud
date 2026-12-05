// A local vector layer. The visual host owns mount, visibility and disposal.
export function mountHarmonic(container) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','loading-geometry loading-harmonic');
  svg.setAttribute('viewBox','0 0 240 180');
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML = '<g fill="none" stroke-width="1.4" stroke-linecap="round">' +
    '<path stroke="#ee4566" d="M35 90 Q56 90 67 76 T101 76 T135 105 T170 88 T205 90"/>' +
    '<path stroke="#6eb8e8" d="M35 90 Q57 91 69 102 T102 102 T135 80 T171 92 T205 90"/>' +
    '<path stroke="#b09bdf" d="M35 90 Q58 90 73 84 T108 88 T145 96 T178 89 T205 90"/>' +
    '</g>';
  container.append(svg);
  return {
    setPaused(value){svg.toggleAttribute('data-paused',value);},
    setReducedMotion(value){svg.toggleAttribute('data-reduced-motion',value);},
    destroy(){svg.remove();}
  };
}
