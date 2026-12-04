// アプリ内ブラウザで見ている YouTube 動画を、YouTube アプリで開くための URL を作る

// 動画のページなら { app, web }（app は YouTube アプリ用、web はアプリが開けなかったとき用）。それ以外は null
export function youtubeAppUrls(url, seconds) {
  const m = String(url || '').match(/^https?:\/\/([^/?#]+)([^?#]*)(\?[^#]*)?/i);
  if (!m) return null;
  const host = m[1].toLowerCase();
  const path = m[2];
  const query = m[3] || '';
  const param = (name) => {
    const p = query.match(new RegExp('[?&]' + name + '=([^&]*)'));
    return p ? decodeURIComponent(p[1]) : null;
  };
  const isYouTube = host === 'youtube.com' || host.endsWith('.youtube.com');
  let id = null;
  let shorts = false;
  if (isYouTube && path === '/watch') id = param('v');
  else if (isYouTube && /^\/(shorts|live)\/[\w-]+/.test(path)) {
    shorts = path.startsWith('/shorts/');
    id = path.split('/')[2];
  } else if (host === 'youtu.be' && /^\/[\w-]+$/.test(path)) id = path.slice(1);
  if (!id || !/^[\w-]{6,}$/.test(id)) return null;

  let rest;
  if (shorts) rest = '/shorts/' + id;
  else {
    rest = '/watch?v=' + id;
    const list = param('list');
    if (list && /^[\w-]+$/.test(list)) rest += '&list=' + list; // 一時プレイリストの続きも見られるように
    if (seconds > 0) rest += '&t=' + Math.floor(seconds) + 's'; // 見ていた位置から
  }
  return { app: 'youtube://www.youtube.com' + rest, web: 'https://www.youtube.com' + rest };
}

// アプリ内で見る YouTube 動画の再生速度
export const SPEEDS = [1, 1.25, 1.5, 1.75, 2];
export const DEFAULT_SPEED = 1.25;

// YouTube のページで、動画が切り替わるたびに再生速度を合わせる。
// 動画ごとに最初の1回だけ合わせるので、再生中に YouTube の画面で速度を変えればそちらが優先される
export function speedJs(speed) {
  const sp = SPEEDS.includes(speed) ? speed : 1;
  return `
(function () {
  if (!/(^|\\.)youtube\\.com$/.test(location.hostname)) return;
  window.__nrSpeed = ${sp};
  if (window.__nrSpeedOn) return; window.__nrSpeedOn = true;
  function apply(v, force) {
    var src = v.currentSrc || v.src || '';
    if (!src) return;
    if (!force && v.__nrSrc === src) return;
    v.__nrSrc = src;
    if (v.playbackRate !== window.__nrSpeed) v.playbackRate = window.__nrSpeed;
  }
  // 読み込み直後と再生開始時（YouTube が読み込み後に 1 倍へ戻すことがあるため、再生開始時にも合わせる）
  document.addEventListener('loadedmetadata', function (e) { if (e.target.tagName === 'VIDEO') { e.target.__nrSrc = null; apply(e.target); } }, true);
  document.addEventListener('playing', function (e) {
    var v = e.target;
    if (v.tagName !== 'VIDEO' || v.__nrPlayed === v.currentSrc) return;
    v.__nrPlayed = v.currentSrc; apply(v, true);
  }, true);
  setInterval(function () { document.querySelectorAll('video').forEach(function (v) { apply(v); }); }, 1000);
})();
true;`;
}

// 再生中の動画の位置を返し、アプリ内の再生を止める（YouTube アプリと二重に音が出ないように）
export const YT_TIME_JS = `
(function () {
  var v = document.querySelector('video');
  var t = v ? Math.floor(v.currentTime || 0) : 0;
  if (v) v.pause();
  window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ytTime', t: t }));
})();
true;`;
