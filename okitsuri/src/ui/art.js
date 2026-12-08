// 画面の文字まわりの小物。魚や小物の見た目は 3D(src/render3d)へ移った。
export const stars = (n) => `<span class="stars r${n}">${'★'.repeat(n)}${'<span style="opacity:.25">' + '★'.repeat(5 - n) + '</span>'}</span>`;
