// 画面のアイコン(SVG)。絵文字はやめて、色と線をそろえた自作の絵にする。
const INK = '#2d3b4e';
const svg = (body, vb = 48) => `<svg viewBox="0 0 ${vb} ${vb}" aria-hidden="true">${body}</svg>`;

export const ICON = {
  coin: svg(`<circle cx="24" cy="25" r="19" fill="#d98e0f"/><circle cx="24" cy="23" r="19" fill="#ffd24d"/><circle cx="24" cy="23" r="13.5" fill="none" stroke="#e9a81c" stroke-width="2.5"/><path d="M27.5 17.5a7 7 0 1 0 1.5 8.5h-5" fill="none" stroke="#d98e0f" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="16" cy="13" rx="5" ry="2.6" fill="#fff" opacity=".65" transform="rotate(-30 16 13)"/>`),
  settings: svg(`<path d="M24 6l3.6.5 1.4 4.6 3.6 1.9 4.4-1.9 2.6 2.6-1.9 4.4 1.9 3.6 4.6 1.4.5 3.6-.5 3.6-4.6 1.4-1.9 3.6 1.9 4.4-2.6 2.6-4.4-1.9-3.6 1.9-1.4 4.6-3.6.5-3.6-.5-1.4-4.6-3.6-1.9-4.4 1.9-2.6-2.6 1.9-4.4-1.9-3.6L6.5 27.6 6 24l.5-3.6 4.6-1.4 1.9-3.6-1.9-4.4 2.6-2.6 4.4 1.9 3.6-1.9 1.4-4.6z" fill="${INK}"/><circle cx="24" cy="24" r="6.5" fill="#fff"/>`),
  back: svg(`<path d="M29 12L17 24l12 12" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>`),
  prev: svg(`<path d="M28 14L18 24l10 10" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`),
  next: svg(`<path d="M20 14l10 10-10 10" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`),
  map: svg(`<path d="M5 12l12-4 14 4 12-4v28l-12 4-14-4-12 4z" fill="#b9e3a8"/><path d="M17 8v28l14 4V12z" fill="#93cf7f"/><path d="M5 12l12-4 14 4 12-4v28l-12 4-14-4-12 4z" fill="none" stroke="#3f7d4a" stroke-width="2.5" stroke-linejoin="round"/><path d="M9 30c4-3 7 1 11-2s6-6 10-4 6 0 8-2" fill="none" stroke="#5aa0d8" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 4"/><path d="M31 6c-4 0-7 3-7 6.6 0 4.8 7 11.4 7 11.4s7-6.6 7-11.4C38 9 35 6 31 6z" fill="#ef5a4c"/><circle cx="31" cy="12.8" r="2.6" fill="#fff"/>`),
  bucket: svg(`<path d="M34 9c3-3 8-2 9 1-3 0-4 2-5 4l-4-2z" fill="#5fb3e8"/><path d="M30 14c0-6 5-9 8-8-1 3-1 6 0 9z" fill="#7cc7f0"/><path d="M8 16h32l-4 24a4 4 0 0 1-4 3.4H16A4 4 0 0 1 12 40z" fill="#4aa8c8"/><path d="M8 16h32l-1 6H9z" fill="#2f86a8"/><rect x="6" y="13" width="36" height="5" rx="2.5" fill="#6cc3df"/><path d="M14 29h20" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".5"/><path d="M9 16C9 7 39 7 39 16" fill="none" stroke="${INK}" stroke-width="2.4" opacity=".55"/>`),
  shop: svg(`<rect x="6" y="18" width="36" height="22" rx="5" fill="#ff9b2f"/><rect x="6" y="18" width="36" height="8" rx="4" fill="#ffb555"/><rect x="21" y="23" width="6" height="7" rx="2" fill="#fff4dc"/><path d="M17 18v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4" fill="none" stroke="#c4650c" stroke-width="3.2"/><path d="M6 32h36" stroke="#e07b18" stroke-width="2"/>`),
  rod: svg(`<path d="M8 42C20 30 30 16 40 6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M40 6c2 8 0 20-4 26" fill="none" stroke="#fff" stroke-width="1.6" opacity=".9"/><circle cx="13" cy="36" r="4.5" fill="#fff"/><circle cx="13" cy="36" r="2" fill="#ff9b2f"/><path d="M36 30a4 4 0 0 1 0 8 4 4 0 0 1 0-8z" fill="#ef5a4c"/><path d="M32 34h8a4 4 0 0 1-8 0z" fill="#fff"/>`),
  hourglass: svg(`<path d="M13 6h22M13 42h22" stroke="#8a5a34" stroke-width="4" stroke-linecap="round"/><path d="M15 8c0 9 9 11 9 16s-9 7-9 16h18c0-9-9-11-9-16s9-7 9-16z" fill="#e8f6ff" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M18 38c1-4 6-5 6-8 0 3 5 4 6 8z" fill="#ffc93a"/><path d="M19 13h10c-1 3-5 4-5 6-0-2-4-3-5-6z" fill="#ffc93a"/>`),
  lock: svg(`<rect x="10" y="21" width="28" height="21" rx="5" fill="#9aa7b4"/><path d="M16 21v-5a8 8 0 0 1 16 0v5" fill="none" stroke="#9aa7b4" stroke-width="4.5"/><circle cx="24" cy="30" r="3.2" fill="#fff"/><path d="M24 31v5" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`),
  book: svg(`<path d="M6 10c6-2 12-2 18 2 6-4 12-4 18-2v28c-6-2-12-2-18 2-6-4-12-4-18-2z" fill="#fff4dc" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M24 12v28" stroke="${INK}" stroke-width="2.4"/><path d="M11 18c3-1 6-1 9 0M11 24c3-1 6-1 9 0M28 18c3-1 6-1 9 0M28 24c3-1 6-1 9 0" stroke="#c9b48a" stroke-width="2" stroke-linecap="round"/>`),
  fish: svg(`<path d="M6 24c6-9 18-12 28-6l8-6-2 12 2 12-8-6C24 36 12 33 6 24z" fill="#5fb3e8"/><circle cx="14" cy="22" r="2.4" fill="${INK}"/><path d="M20 20c3 2 3 6 0 8" fill="none" stroke="#2f86a8" stroke-width="2" stroke-linecap="round"/>`),
  sound: svg(`<path d="M8 19h7l10-8v26l-10-8H8z" fill="${INK}"/><path d="M31 17c3 4 3 10 0 14M36 12c6 7 6 17 0 24" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`),
  check: svg(`<path d="M10 25l9 9 19-20" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`),
  // 釣具
  gear_rod: svg(`<circle cx="24" cy="24" r="21" fill="#e5f4ff"/><path d="M10 40C22 28 30 18 38 8" stroke="#8a5a34" stroke-width="4" stroke-linecap="round"/><circle cx="16" cy="33" r="5" fill="#4aa8c8"/><circle cx="16" cy="33" r="2" fill="#fff"/><path d="M38 8c1 9-1 18-4 22" fill="none" stroke="${INK}" stroke-width="1.4"/>`),
  gear_bait: svg(`<circle cx="24" cy="24" r="21" fill="#fff0dc"/><path d="M12 30c3-8 9-4 12-8s3-9 9-9c4 0 6 3 5 6" fill="none" stroke="#e8857a" stroke-width="6" stroke-linecap="round"/><circle cx="37" cy="18" r="1.3" fill="${INK}"/><path d="M14 36h20" stroke="#c9a06a" stroke-width="3" stroke-linecap="round"/>`),
  gear_rig: svg(`<circle cx="24" cy="24" r="21" fill="#f0e8ff"/><path d="M24 6v20a9 9 0 1 1-9-9" fill="none" stroke="#7a8796" stroke-width="3.6" stroke-linecap="round"/><path d="M15 17l-3 4 5 0z" fill="#7a8796"/><circle cx="24" cy="9" r="3" fill="#ef5a4c"/><circle cx="31" cy="14" r="2.2" fill="#ffd24d"/>`),
};

// ★(SVGの星)。n 個を色つき、残りを薄く
const STAR = 'M12 2.6l2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.2 1.3-6.6L2.5 9.4l6.6-.8z';
export function starRow(n, max = 5) {
  let s = '';
  for (let i = 0; i < max; i++) s += `<svg class="st ${i < n ? 'on' : ''}" viewBox="0 0 24 24"><path d="${STAR}"/></svg>`;
  return `<span class="starrow r${n}">${s}</span>`;
}
