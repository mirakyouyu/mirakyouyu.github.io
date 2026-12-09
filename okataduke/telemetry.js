// プレイログ集計・送信モジュール（量産体制_結論.md 準拠）
// 記録項目: 開始 / 勝ち・詰み・途中離脱・リトライ / 所要時間 / 仮置き最大使用数 / 広告視聴数
// Cloudflare Workers (workers.dev) のURLを ENDPOINT に設定すると自動バッチ送信されます。
(function () {
  "use strict";

  const STORAGE_KEY = "okt2-telemetry-v1";
  const QUEUE_KEY   = "okt2-telemetry-queue";
  const SID_KEY     = "okt2-uid";
  const APP_VERSION = "1.0.0";

  // 本番計測用 Cloudflare Worker URL（空文字の間は端末ローカル保存のみ）
  const ENDPOINT = window.OKT_TELEMETRY_URL || "";

  function uid() {
    let id = localStorage.getItem(SID_KEY);
    if (!id) {
      id = "u_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem(SID_KEY, id);
    }
    return id;
  }

  function platform() {
    const cap = window.Capacitor;
    if (cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform()) {
      return cap.getPlatform ? cap.getPlatform() : "native";
    }
    return "web";
  }

  function readList(key) {
    try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch (e) { return []; }
  }
  function writeList(key, arr, maxLen) {
    try { localStorage.setItem(key, JSON.stringify(arr.slice(-maxLen))); } catch (e) {}
  }

  let flushing = false;
  async function flush() {
    if (!ENDPOINT || flushing) return;
    const q = readList(QUEUE_KEY);
    if (!q.length) return;
    flushing = true;
    try {
      const batch = q.slice(0, 30);
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid: uid(), ver: APP_VERSION, platform: platform(), events: batch }),
        keepalive: true,
      });
      if (res.ok) {
        const cur = readList(QUEUE_KEY);
        writeList(QUEUE_KEY, cur.slice(batch.length), 500);
      }
    } catch (e) {
      // オフライン時は次回起動時に再送
    } finally {
      flushing = false;
    }
  }

  function track(eventName, payload) {
    const rec = Object.assign({
      ev: eventName,
      ts: Date.now(),
      ver: APP_VERSION,
      pf: platform(),
    }, payload || {});
    const hist = readList(STORAGE_KEY);
    hist.push(rec);
    writeList(STORAGE_KEY, hist, 1000);

    if (ENDPOINT) {
      const q = readList(QUEUE_KEY);
      q.push(rec);
      writeList(QUEUE_KEY, q, 500);
      if (eventName === "level_end" || q.length >= 10) flush();
    }
    return rec;
  }

  // レベル別の離脱率・クリア率・仮置き最大使用数を集計（テストパネル表示用）
  function levelSummary() {
    const hist = readList(STORAGE_KEY).filter(e => e.ev === "level_end");
    const byLv = {};
    hist.forEach(e => {
      const k = e.lv || 0;
      const b = byLv[k] || (byLv[k] = { lv: k, plays: 0, win: 0, fail: 0, quit: 0, secSum: 0, maxTraySum: 0, ads: 0 });
      b.plays++;
      if (e.result === "win") b.win++;
      else if (e.result === "fail" || e.result === "retry") b.fail++;
      else b.quit++;
      b.secSum += Number(e.sec) || 0;
      b.maxTraySum += Number(e.maxTray) || 0;
      b.ads += Number(e.rewards) || 0;
    });
    return Object.values(byLv).sort((a, b) => a.lv - b.lv).map(b => ({
      lv: b.lv,
      plays: b.plays,
      winRate: Math.round((b.win / b.plays) * 100),
      dropRate: Math.round(((b.fail + b.quit) / b.plays) * 100),
      avgSec: Math.round(b.secSum / b.plays),
      avgMaxTray: (b.maxTraySum / b.plays).toFixed(1),
      ads: b.ads,
      alert: b.plays >= 3 && ((b.fail + b.quit) / b.plays) > 0.15,
    }));
  }

  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
  window.addEventListener("online", flush);

  window.OKT_TEL = { track, flush, levelSummary, clear: () => { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(QUEUE_KEY); } };
})();
