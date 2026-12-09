// Google AdMob ネイティブ連携（Capacitor iOS/Android）
// Webブラウザでは自動的に無効化され、従来のダミー広告へフォールバックします。
// 本番リリース時は TEST_MODE を false にし、prod に AdMob 管理画面の広告ユニットIDを入れてください。
(function () {
  "use strict";

  const CONFIG = window.OKT_ADMOB_CONFIG = {
    TEST_MODE: true,
    // Google 公式テスト用広告ユニットID（実機テストで本物のテスト広告が再生されます）
    test: {
      ios: {
        rewarded:     "ca-app-pub-3940256099942544/1712485313",
        interstitial: "ca-app-pub-3940256099942544/4411468910",
      },
      android: {
        rewarded:     "ca-app-pub-3940256099942544/5224354917",
        interstitial: "ca-app-pub-3940256099942544/1033173712",
      },
    },
    // 本番リリース用（AdMob コンソールで発行したユニットIDをここへ差し替え）
    prod: {
      ios: {
        rewarded:     "ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY",
        interstitial: "ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ",
      },
      android: {
        rewarded:     "ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY",
        interstitial: "ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ",
      },
    },
  };

  function getPlugin() {
    const cap = window.Capacitor;
    if (!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform()) return null;
    return (cap.Plugins && cap.Plugins.AdMob) || null;
  }

  function getPlatform() {
    const cap = window.Capacitor;
    const p = cap && typeof cap.getPlatform === "function" ? cap.getPlatform() : "ios";
    return p === "android" ? "android" : "ios";
  }

  function unitId(kind) {
    const set = CONFIG.TEST_MODE ? CONFIG.test : CONFIG.prod;
    return set[getPlatform()][kind];
  }

  let initPromise = null;
  let rewardedReady = false;
  let rewardedLoading = false;
  let interReady = false;
  let interLoading = false;

  async function init() {
    const AdMob = getPlugin();
    if (!AdMob) return false;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        // iOS ATT（トラッキング許可ダイアログ）を初回起動時に表示
        if (getPlatform() === "ios" && typeof AdMob.trackingAuthorizationStatus === "function") {
          try {
            const st = await AdMob.trackingAuthorizationStatus();
            if (st && st.status === "notDetermined" && typeof AdMob.requestTrackingAuthorization === "function") {
              await AdMob.requestTrackingAuthorization();
            }
          } catch (e) {
            console.warn("[AdMob] ATT skipped:", e);
          }
        }

        await AdMob.initialize({
          initializeForTesting: CONFIG.TEST_MODE,
        });

        // 広告クローズ後に次の広告を自動プリロード
        AdMob.addListener("onRewardedVideoAdDismissed", () => {
          rewardedReady = false;
          setTimeout(preloadRewarded, 400);
        });
        AdMob.addListener("onRewardedVideoAdFailedToLoad", () => {
          rewardedReady = false;
          rewardedLoading = false;
        });
        AdMob.addListener("interstitialAdDismissed", () => {
          interReady = false;
          setTimeout(preloadInterstitial, 600);
        });
        AdMob.addListener("interstitialAdFailedToLoad", () => {
          interReady = false;
          interLoading = false;
        });

        preloadRewarded();
        preloadInterstitial();
        return true;
      } catch (e) {
        console.warn("[AdMob] init failed:", e);
        initPromise = null;
        return false;
      }
    })();

    return initPromise;
  }

  async function preloadRewarded() {
    const AdMob = getPlugin();
    if (!AdMob || rewardedReady || rewardedLoading) return rewardedReady;
    rewardedLoading = true;
    try {
      await AdMob.prepareRewardVideoAd({
        adId: unitId("rewarded"),
        isTesting: CONFIG.TEST_MODE,
      });
      rewardedReady = true;
    } catch (e) {
      console.warn("[AdMob] preloadRewarded failed:", e);
      rewardedReady = false;
    } finally {
      rewardedLoading = false;
    }
    return rewardedReady;
  }

  async function preloadInterstitial() {
    const AdMob = getPlugin();
    if (!AdMob || interReady || interLoading) return interReady;
    interLoading = true;
    try {
      await AdMob.prepareInterstitial({
        adId: unitId("interstitial"),
        isTesting: CONFIG.TEST_MODE,
      });
      interReady = true;
    } catch (e) {
      console.warn("[AdMob] preloadInterstitial failed:", e);
      interReady = false;
    } finally {
      interLoading = false;
    }
    return interReady;
  }

  async function showRewarded() {
    const AdMob = getPlugin();
    if (!AdMob) return { ok: false, native: false, rewarded: false };
    const ready = await init();
    if (!ready) return { ok: false, native: true, rewarded: false };

    if (!rewardedReady) {
      const loaded = await preloadRewarded();
      if (!loaded) return { ok: false, native: true, rewarded: false };
    }

    return new Promise(async (resolve) => {
      let earned = false;
      let done = false;
      const handles = [];
      const finish = (ok) => {
        if (done) return;
        done = true;
        handles.forEach(h => { try { h && h.remove && h.remove(); } catch (e) {} });
        rewardedReady = false;
        setTimeout(preloadRewarded, 300);
        resolve({ ok, native: true, rewarded: earned });
      };

      try {
        handles.push(await AdMob.addListener("onRewardedVideoAdReward", () => { earned = true; }));
        handles.push(await AdMob.addListener("onRewardedVideoAdDismissed", () => finish(true)));
        handles.push(await AdMob.addListener("onRewardedVideoAdFailedToShow", () => finish(false)));

        const res = await AdMob.showRewardVideoAd();
        if (res && (res.amount > 0 || res.type)) earned = true;
      } catch (e) {
        console.warn("[AdMob] showRewarded error:", e);
        finish(false);
      }
    });
  }

  async function showInterstitial() {
    const AdMob = getPlugin();
    if (!AdMob) return { ok: false, native: false };
    const ready = await init();
    if (!ready) return { ok: false, native: true };

    if (!interReady) {
      const loaded = await preloadInterstitial();
      if (!loaded) return { ok: false, native: true };
    }

    return new Promise(async (resolve) => {
      let done = false;
      const handles = [];
      const finish = (ok) => {
        if (done) return;
        done = true;
        handles.forEach(h => { try { h && h.remove && h.remove(); } catch (e) {} });
        interReady = false;
        setTimeout(preloadInterstitial, 500);
        resolve({ ok, native: true });
      };

      try {
        handles.push(await AdMob.addListener("interstitialAdDismissed", () => finish(true)));
        handles.push(await AdMob.addListener("interstitialAdFailedToShow", () => finish(false)));
        await AdMob.showInterstitial();
      } catch (e) {
        console.warn("[AdMob] showInterstitial error:", e);
        finish(false);
      }
    });
  }

  // ネイティブアプリ起動後、最初の画面描画が落ち着いてから初期化＆ATT表示
  window.addEventListener("load", () => {
    if (getPlugin()) setTimeout(() => { init(); }, 800);
  });

  window.OKT_ADMOB = {
    isNative: () => !!getPlugin(),
    init,
    preloadRewarded,
    preloadInterstitial,
    showRewarded,
    showInterstitial,
  };
})();
