import * as state from './core/state.js';
import * as session from './core/session.js';
import * as sound from './platform/sound.js';
import * as haptics from './platform/haptics.js';
import * as wakeLock from './platform/wakeLock.js';
import * as stage3d from './render3d/stage3d.js';
import { register, go } from './ui/router.js';
import * as debugPanel from './ui/debugPanel.js';
import home from './ui/screens/homeScreen.js';
import waiting from './ui/screens/waitingScreen.js';
import result from './ui/screens/resultScreen.js';
import inventory from './ui/screens/inventoryScreen.js';
import shop from './ui/screens/shopScreen.js';
import map from './ui/screens/mapScreen.js';
import settings from './ui/screens/settingsScreen.js';

// デバッグ表示は ?debug=1 のときだけ(ふだんの画面には出さない)
const DEBUG = new URLSearchParams(location.search).get('debug') === '1';

register('home', home);
register('waiting', waiting);
register('result', result);
register('inventory', inventory);
register('shop', shop);
register('map', map);
register('settings', settings);

const s = state.get().settings;
sound.setEnabled(s.soundEnabled);
haptics.setEnabled(s.hapticsEnabled);
stage3d.init(document.getElementById('stage3d'));
if (DEBUG) debugPanel.mount();
wakeLock.prepare();
// 取りこぼし検知で自動清算されたとき
session.onAutoEnd(() => { if (document.visibilityState === 'visible') go('result'); });

// 起動時:強制終了などで残ったセッションを清算 → 未確認の釣果があれば見せる
session.recoverIfNeeded();
go(state.get().pendingResult ? 'result' : 'home');
