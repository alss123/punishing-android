/* 导出预览弹窗里的「合并导出」按钮：把勾选的画面合成一个 GIF / MP4 */
(function () {
    'use strict';
    if (window.__apkMergeExportInstalled) { return; }
    window.__apkMergeExportInstalled = true;

    function toast(msg, kind) {
        try {
            if (typeof showToast === 'function') { showToast(msg, kind || 'info'); return; }
        } catch (e) {}
        try {
            if (window.NativeBridge && NativeBridge.toast) { NativeBridge.toast(msg); return; }
        } catch (e) {}
        try { alert(msg); } catch (e) {}
    }

    function collectSelected() {
        var arr = [];
        try {
            var boxes = document.querySelectorAll('.export-checkbox:checked');
            for (var i = 0; i < boxes.length; i++) {
                var idx = parseInt(boxes[i].dataset.index, 10);
                if (!isNaN(idx) && state.savedScenes && state.savedScenes[idx]) {
                    arr.push(state.savedScenes[idx]);
                }
            }
        } catch (e) {}
        return arr;
    }

    function startMerge(kind) {
        var arr = collectSelected();
        if (!arr.length) {
            toast('请先勾选要合并的画面', 'warn');
            return;
        }
        try {
            if (typeof state !== 'undefined' && state.isExportAll) {
                toast('正在导出中，请稍候…', 'warn');
                return;
            }
        } catch (e) {}
        if (typeof closeExportPreviewModal === 'function') {
            try { closeExportPreviewModal(); } catch (e) {}
        }
        if (kind === 'gif') {
            if (typeof exportMergedGifFromScenes === 'function') {
                exportMergedGifFromScenes(arr);
            } else {
                toast('合并导出 GIF 功能未加载', 'error');
            }
        } else {
            if (typeof exportMergedMp4FromScenes === 'function') {
                exportMergedMp4FromScenes(arr);
            } else {
                toast('合并导出 MP4 功能未加载', 'error');
            }
        }
    }

    function bind() {
        var gifBtn = document.getElementById('apk-merge-gif-btn');
        var mp4Btn = document.getElementById('apk-merge-mp4-btn');
        if (!gifBtn || !mp4Btn) return false;
        if (!gifBtn.__apkBound) {
            gifBtn.__apkBound = true;
            gifBtn.addEventListener('click', function () { startMerge('gif'); });
        }
        if (!mp4Btn.__apkBound) {
            mp4Btn.__apkBound = true;
            mp4Btn.addEventListener('click', function () { startMerge('mp4'); });
        }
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
