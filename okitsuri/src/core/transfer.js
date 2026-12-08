// 引き継ぎコード:データ全体を1本の文字列にする。OKT2-<base64url>.<チェック4桁>
import * as state from './state.js';

const PREFIX = 'OKT2-';
function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return (h & 0xffff).toString(16).padStart(4, '0'); }
function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str); let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function exportCode() {
  const d = { ...state.get(), activeSession: null };
  const json = JSON.stringify(d);
  return `${PREFIX}${b64urlEncode(json)}.${fnv(json)}`;
}

// 正しければ { ok: true, data }、だめなら { ok: false, error }。ここではまだ上書きしない
export function parseCode(code) {
  try {
    const c = String(code || '').replace(/\s+/g, '');
    if (!c.startsWith(PREFIX)) return { ok: false, error: 'コードの形がちがいます' };
    const [body, sum] = c.slice(PREFIX.length).split('.');
    const json = b64urlDecode(body);
    if (fnv(json) !== sum) return { ok: false, error: 'コードが途中で切れているか、まちがっています' };
    const data = JSON.parse(json);
    const num = (v) => v == null || (Number.isFinite(v) && v >= 0);
    if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.inventory)
      || !data.encyclopedia || typeof data.encyclopedia !== 'object' || Array.isArray(data.encyclopedia)
      || !num(data.money) || !num(data.totalWaitMs)) return { ok: false, error: 'データが読めませんでした' };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: 'コードが読めませんでした' };
  }
}

export function importData(data) { state.replaceAll(data); }
