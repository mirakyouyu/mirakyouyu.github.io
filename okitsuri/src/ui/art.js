// 仮の見た目(SVG)。後で画像に差し替えるときはここだけ直す。
export function fishSvg(color = '#9ab', { cls = 'art', unknown = false } = {}) {
  const c = unknown ? '#2a3d4c' : color;
  return `<svg class="${cls}" viewBox="0 0 120 60" aria-hidden="true">
    <path d="M8 30 Q40 2 82 22 L112 6 L104 30 L112 54 L82 38 Q40 58 8 30Z" fill="${c}"/>
    ${unknown ? '' : `<circle cx="28" cy="27" r="4" fill="#fff"/><circle cx="29" cy="27" r="2" fill="#123"/>
    <path d="M50 18 Q56 30 50 42" stroke="rgba(0,0,0,.18)" stroke-width="3" fill="none"/>`}
  </svg>`;
}
export const stars = (n) => `<span class="stars r${n}">${'★'.repeat(n)}${'<span style="opacity:.25">' + '★'.repeat(5 - n) + '</span>'}</span>`;

export function bobberSvg() {
  return `<svg class="bobber" viewBox="0 0 22 44" aria-hidden="true">
    <line x1="11" y1="0" x2="11" y2="10" stroke="#6a7f8c" stroke-width="1"/>
    <path d="M11 8 C20 14 20 26 11 30 C2 26 2 14 11 8Z" fill="#b2493c"/>
    <path d="M11 22 C19 24 18 32 11 36 C4 32 3 24 11 22Z" fill="#d9d4c8"/>
  </svg>`;
}

// 倒れた木。stage 0〜3 で傷が増える。
export function treeSvg(stage) {
  const cut = [
    '',
    '<path d="M150 70 l8 10 l-6 6" stroke="#4a2a10" stroke-width="4" fill="none"/>',
    '<path d="M140 62 l14 18 l-10 10 l14 14" stroke="#3a1e08" stroke-width="6" fill="none"/><path d="M132 66 l10 8" stroke="#3a1e08" stroke-width="4"/>',
    '<path d="M136 56 l20 22 l-14 14 l20 20 l-10 12" stroke="#2a1404" stroke-width="9" fill="none"/><path d="M126 62 l14 10 M168 70 l-10 8" stroke="#2a1404" stroke-width="5"/>',
  ][stage] || '';
  return `<svg class="tree" viewBox="0 0 300 160" aria-hidden="true">
    <ellipse cx="150" cy="140" rx="140" ry="14" fill="rgba(0,0,0,.25)"/>
    <rect x="10" y="62" width="280" height="64" rx="30" fill="#8a5a2c"/>
    <rect x="10" y="62" width="280" height="22" rx="11" fill="#a06a36"/>
    <ellipse cx="282" cy="94" rx="18" ry="32" fill="#d4a36a"/><ellipse cx="282" cy="94" rx="10" ry="20" fill="none" stroke="#b07a40" stroke-width="3"/>
    <path d="M40 70 q10 20 0 50 M90 66 q8 24 0 56 M210 66 q-8 24 0 56" stroke="rgba(60,30,10,.35)" stroke-width="3" fill="none"/>
    <circle cx="20" cy="60" r="22" fill="#3f7a35"/><circle cx="36" cy="44" r="18" fill="#4f8a3c"/>
    ${cut}
  </svg>`;
}

export function axeSvg() {
  return `<svg class="axe" viewBox="0 0 120 120" aria-hidden="true">
    <rect x="86" y="20" width="10" height="92" rx="5" fill="#9a6a3a" transform="rotate(20 91 66)"/>
    <path d="M58 10 Q86 6 96 24 L80 40 Q66 26 52 34 Z" fill="#cfd6db" stroke="#7d8890" stroke-width="3"/>
  </svg>`;
}
