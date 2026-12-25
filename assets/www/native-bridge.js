/* 原生桥接：把网页里的 blob 下载转交 Android 端保存到「下载/战双二创」 */
(function () {
  'use strict';
  if (!window.NativeBridge) { return; }

  /* ---- 手机横屏适配：注入少量移动端样式 ---- */
  try {
    var st = document.createElement('style');
    st.id = 'apk-mobile-adapt';
    st.textContent =
      'html{-webkit-text-size-adjust:100%}' +
      'body{-webkit-tap-highlight-color:transparent}' +
      'html,body{touch-action:manipulation}' +
      '@media (max-height:640px){.top-disclaimer-banner{font-size:11px;padding:4px 10px}}' +
      '.apk-mobile-note{display:none}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}

  var origCreate = URL.createObjectURL.bind(URL);
  var origRevoke = URL.revokeObjectURL.bind(URL);
  var origClick = HTMLAnchorElement.prototype.click;
  var origOpen = window.open;
  var blobMap = new Map();

  URL.createObjectURL = function (obj) {
    var u = origCreate(obj);
    try { blobMap.set(u, obj); } catch (e) {}
    return u;
  };
  URL.revokeObjectURL = function (u) {
    try { blobMap.delete(u); } catch (e) {}
    return origRevoke(u);
  };

  function safeName(name, fallback) {
    name = String(name || '').replace(/[\\/:*?"<>|\r\n]/g, '_').trim();
    if (!name) { name = fallback; }
    return name.slice(0, 120);
  }

  function toast(msg) {
    try { NativeBridge.toast(String(msg)); } catch (e) {}
  }

  function sendBase64(blob, name) {
    try {
      var fr = new FileReader();
      fr.onload = function () {
        var s = String(fr.result || '');
        var i = s.indexOf(',');
        NativeBridge.saveBase64(name, blob.type || 'application/octet-stream', i >= 0 ? s.slice(i + 1) : s);
      };
      fr.onerror = function () { toast('读取文件失败'); };
      fr.readAsDataURL(blob);
    } catch (e) { toast('保存失败：' + e); }
  }

  function dataUrlToBlob(dataUrl) {
    var comma = dataUrl.indexOf(',');
    if (comma < 0) { throw new Error('bad data url'); }
    var head = dataUrl.slice(0, comma);
    var data = dataUrl.slice(comma + 1);
    var mime = (head.slice(5).split(';')[0] || '').trim() || 'application/octet-stream';
    var bytes;
    if (head.indexOf(';base64') >= 0) {
      var bin = atob(data);
      bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) { bytes[i] = bin.charCodeAt(i); }
    } else {
      bytes = new TextEncoder().encode(decodeURIComponent(data));
    }
    return new Blob([bytes], { type: mime });
  }

  function send(blob, name) {
    if (!blob) { return; }
    name = safeName(name, 'download_' + Date.now());
    var mime = (blob.type || 'application/octet-stream').split(';')[0].trim();
    var url = '/__save?name=' + encodeURIComponent(name) + '&mime=' + encodeURIComponent(mime);
    fetch(url, { method: 'POST', body: blob }).then(function (r) {
      return r.text();
    }).then(function (text) {
      toast(text || '已保存');
    }).catch(function () {
      sendBase64(blob, name);
    });
  }

  HTMLAnchorElement.prototype.click = function () {
    try {
      var attr = this.getAttribute('href') || '';
      var dn = this.getAttribute('download');
      var fullHref = this.href ? String(this.href) : attr;
      var isData = attr.indexOf('data:') === 0 || fullHref.indexOf('data:') === 0;
      if (isData && dn !== null) {
        try {
          var db = dataUrlToBlob(fullHref.indexOf('data:') === 0 ? fullHref : attr);
          send(db, dn || ('download_' + Date.now()));
          return;
        } catch (e) {}
      }
      var isBlob = attr.indexOf('blob:') === 0 || fullHref.indexOf('blob:') === 0;
      if (isBlob) {
        var u = this.href || attr;
        var blob = blobMap.get(u);
        if (blob) {
          send(blob, dn || ('download_' + Date.now()));
          return;
        }
        fetch(u).then(function (r) { return r.blob(); }).then(function (b) {
          send(b, dn || ('download_' + Date.now()));
        }).catch(function () {});
        return;
      }
    } catch (e) {}
    return origClick.call(this);
  };

  window.open = function (u) {
    try {
      if (typeof u === 'string' && u.indexOf('blob:') === 0) {
        var b = blobMap.get(u);
        if (b) { send(b, 'download_' + Date.now()); return null; }
      }
    } catch (e) {}
    return origOpen.apply(window, arguments);
  };
})();
