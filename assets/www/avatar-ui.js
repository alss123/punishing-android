/* 对话头像：左侧面板选择/清除头像图片，存入当前场景 scene.avatarImage，显示在对话框左侧 */
(function () {
    'use strict';
    if (window.__apkAvatarUiInstalled) { return; }
    window.__apkAvatarUiInstalled = true;

    var MAX_SIDE = 512;

    function toast(msg, kind) {
        try {
            if (typeof showToast === 'function') { showToast(msg, kind || 'info'); return; }
        } catch (e) {}
        try {
            if (window.NativeBridge && NativeBridge.toast) { NativeBridge.toast(msg); return; }
        } catch (e) {}
        try { alert(msg); } catch (e) {}
    }

    function curScene() {
        try {
            if (state.scenes && state.scenes.length > 0) {
                return state.scenes[state.currentSceneIndex];
            }
        } catch (e) {}
        return null;
    }

    function syncUi() {
        try {
            var nameEl = document.getElementById('apk-avatar-name');
            var clearBtn = document.getElementById('apk-avatar-clear');
            var sc = curScene();
            var has = !!(sc && sc.avatarImage);
            if (nameEl) nameEl.textContent = has ? '已设置头像' : '未选择';
            if (clearBtn) clearBtn.disabled = !has;
            var img = document.getElementById('dialog-avatar');
            if (img && typeof updateDialogAvatar === 'function') updateDialogAvatar(sc);
        } catch (e) {}
    }

    function applyAvatar(dataUrl) {
        var sc = curScene();
        if (!sc) { toast('还没有场景，无法设置头像', 'warn'); return; }
        if (dataUrl) {
            sc.avatarImage = dataUrl;
        } else {
            try { delete sc.avatarImage; } catch (e) { sc.avatarImage = ''; }
        }
        try { if (typeof updateDialogAvatar === 'function') updateDialogAvatar(sc); } catch (e) {}
        try { if (typeof updatePreview === 'function') updatePreview(); } catch (e) {}
        try { if (typeof markLoadedSnapshotModified === 'function') markLoadedSnapshotModified(); } catch (e) {}
        try { if (typeof markDirty === 'function') markDirty(); } catch (e) {}
        syncUi();
    }

    function processFile(file) {
        if (!file) return;
        if (!/^image\//.test(file.type || '')) { toast('请选择图片文件', 'warn'); return; }
        var reader = new FileReader();
        reader.onload = function (ev) {
            var img = new Image();
            img.onload = function () {
                try {
                    var w = img.naturalWidth || 1, h = img.naturalHeight || 1;
                    var scale = Math.min(1, MAX_SIDE / Math.max(w, h));
                    var tw = Math.max(1, Math.round(w * scale));
                    var th = Math.max(1, Math.round(h * scale));
                    var c = document.createElement('canvas');
                    c.width = tw; c.height = th;
                    var ctx = c.getContext('2d');
                    ctx.imageSmoothingEnabled = true;
                    ctx.imageSmoothingQuality = 'high';
                    ctx.drawImage(img, 0, 0, tw, th);
                    var out = null;
                    try { out = c.toDataURL('image/webp', 0.9); } catch (e) { out = null; }
                    if (!out || out.indexOf('data:image/webp') !== 0) out = c.toDataURL('image/png');
                    applyAvatar(out);
                    toast('已设置对话头像', 'success');
                } catch (e) {
                    toast('头像处理失败：' + (e && e.message ? e.message : e), 'warn');
                }
            };
            img.onerror = function () { toast('头像图片读取失败', 'warn'); };
            img.src = ev.target.result;
        };
        reader.onerror = function () { toast('文件读取失败', 'warn'); };
        reader.readAsDataURL(file);
    }

    function bind() {
        var btn = document.getElementById('apk-avatar-btn');
        var input = document.getElementById('apk-avatar-input');
        var clearBtn = document.getElementById('apk-avatar-clear');
        if (!btn || !input || !clearBtn || btn.__apkBb) return false;
        btn.__apkBb = true;
        btn.addEventListener('click', function () { input.click(); });
        input.addEventListener('change', function () {
            var f = input.files && input.files[0];
            input.value = '';
            if (f) processFile(f);
        });
        clearBtn.addEventListener('click', function () {
            var sc = curScene();
            if (!sc || !sc.avatarImage) return;
            applyAvatar(null);
            toast('已清除对话头像', 'info');
        });
        // 场景切换/快照恢复时同步按钮状态
        try {
            var origUpdatePreview = window.updatePreview;
            if (typeof origUpdatePreview === 'function' && !origUpdatePreview.__apkAvatarWrapped) {
                var wrapped = function () {
                    var r = origUpdatePreview.apply(this, arguments);
                    syncUi();
                    return r;
                };
                wrapped.__apkAvatarWrapped = true;
                window.updatePreview = wrapped;
            }
        } catch (e) {}
        syncUi();
        return true;
    }

    function init() {
        if (bind()) return;
        var tries = 0;
        var timer = setInterval(function () {
            tries++;
            if (bind() || tries > 40) clearInterval(timer);
        }, 300);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
