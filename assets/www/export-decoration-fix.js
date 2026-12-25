/* 导出修正：html2canvas 的 textarea 分支不绘制 text-decoration（下划线/删除线），
 * 导出时把 textarea 文本换成 div 覆盖层（div 文本节点支持装饰线），导出后恢复原样。 */
(function () {
    'use strict';
    if (window.__apkExportDecorationFix) { return; }
    window.__apkExportDecorationFix = true;

    function hasEls() {
        return typeof elements !== 'undefined' && elements && elements.previewContainer && elements.dialogInput;
    }

    function activateDialogOverlay() {
        try {
            if (!hasEls()) return null;
            var overlay = elements.dialogFormattedOverlay;
            if (!overlay) return null;
            if (typeof _exportOverlayActive !== 'undefined' && _exportOverlayActive) return null;
            if (overlay.style.display === 'block') return null;
            var text = elements.dialogInput.value || '';
            if (!text) return null;
            if (typeof _exportUseOverlay !== 'function' || typeof _exportRestoreOverlay !== 'function') return null;
            var runs = (typeof getFormatRunsForOverlay === 'function') ? getFormatRunsForOverlay() : [];
            _exportUseOverlay(text, runs);
            return function () { try { _exportRestoreOverlay(); } catch (e) {} };
        } catch (e) {
            return null;
        }
    }

    function activateCommanderOverlay() {
        try {
            if (!hasEls()) return null;
            var dlg = elements.commanderDialog;
            var ta = elements.commanderText;
            if (!dlg || !ta) return null;
            if (dlg.style.display === 'none') return null;
            var siteOverlay = document.getElementById('commander-formatted-overlay');
            if (siteOverlay && siteOverlay.style.display === 'block') return null;
            var text = ta.value || '';
            if (!text) return null;
            var cs = getComputedStyle(ta);
            var dr = dlg.getBoundingClientRect();
            var tr = ta.getBoundingClientRect();
            var ov = document.createElement('div');
            ov.className = 'apk-export-commander-overlay';
            ov.style.cssText = 'position:absolute;pointer-events:none;white-space:pre-wrap;word-break:break-word;overflow:hidden;';
            ov.style.boxSizing = cs.boxSizing;
            ov.style.left = (tr.left - dr.left) + 'px';
            ov.style.top = (tr.top - dr.top) + 'px';
            ov.style.width = tr.width + 'px';
            ov.style.height = tr.height + 'px';
            ov.style.padding = cs.padding;
            ov.style.color = cs.color;
            ov.style.backgroundColor = cs.backgroundColor;
            ov.style.fontFamily = cs.fontFamily;
            ov.style.fontSize = cs.fontSize;
            ov.style.fontWeight = cs.fontWeight;
            ov.style.fontStyle = cs.fontStyle;
            ov.style.textDecoration = cs.textDecorationLine || cs.textDecoration || 'none';
            ov.style.textAlign = cs.textAlign;
            ov.style.lineHeight = cs.lineHeight;
            ov.style.letterSpacing = cs.letterSpacing;
            ov.textContent = text;
            dlg.appendChild(ov);
            var prevVis = ta.style.visibility;
            ta.style.visibility = 'hidden';
            return function () {
                try {
                    ta.style.visibility = prevVis;
                    if (ov.parentNode) ov.parentNode.removeChild(ov);
                } catch (e) {}
            };
        } catch (e) {
            return null;
        }
    }

    var orig = window.html2canvas;
    if (typeof orig !== 'function') {
        // 等待 html2canvas 加载后重试
        var tries = 0;
        var timer = setInterval(function () {
            tries++;
            if (typeof window.html2canvas === 'function' && !window.__apkExportDecorationFixApplied) {
                clearInterval(timer);
                window.__apkExportDecorationFixApplied = true;
                install();
            } else if (tries > 40) {
                clearInterval(timer);
            }
        }, 250);
        return;
    }
    install();

    function install() {
        var base = window.html2canvas;
        if (base.__apkWrapped) return;
        var wrapped = function (element, options) {
            var restores = [];
            try {
                if (typeof elements !== 'undefined' && element === elements.previewContainer) {
                    var r1 = activateDialogOverlay();
                    if (r1) restores.push(r1);
                    var r2 = activateCommanderOverlay();
                    if (r2) restores.push(r2);
                }
            } catch (e) {}
            var promise = base.call(window, element, options);
            if (restores.length) {
                var restore = function () {
                    for (var i = restores.length - 1; i >= 0; i--) {
                        try { restores[i](); } catch (e) {}
                    }
                };
                try { promise.then(restore, restore); } catch (e) { restore(); }
            }
            return promise;
        };
        wrapped.__apkWrapped = true;
        window.html2canvas = wrapped;
    }
})();
