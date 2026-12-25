/* 简洁界面：只保留 背景/立绘/场景/指挥官 + 对话文本/动画/导出/工程，移除鸣潮与其余杂项 */
(function () {
    'use strict';
    if (window.__simpleUiInstalled) { return; }
    window.__simpleUiInstalled = true;

    function childrenByClass(parent, cls) {
        var out = [];
        var kids = parent.children || [];
        for (var i = 0; i < kids.length; i++) {
            if (kids[i].classList && kids[i].classList.contains(cls)) out.push(kids[i]);
        }
        return out;
    }

    function byTitle(panel, title) {
        var secs = childrenByClass(panel, 'section');
        for (var i = 0; i < secs.length; i++) {
            var h = null;
            for (var j = 0; j < secs[i].children.length; j++) {
                if (secs[i].children[j].classList && secs[i].children[j].classList.contains('section-title')) { h = secs[i].children[j]; break; }
            }
            if (h && h.textContent.indexOf(title) >= 0) return secs[i];
        }
        return null;
    }

    function subByLabel(scope, text) {
        if (!scope) return null;
        var subs = scope.querySelectorAll('.subsection');
        for (var i = 0; i < subs.length; i++) {
            var lb = null;
            for (var j = 0; j < subs[i].children.length; j++) {
                var c = subs[i].children[j];
                if (c.classList && c.classList.contains('subsection-label')) { lb = c; break; }
            }
            if (!lb) lb = subs[i].querySelector('.subsection-label');
            if (lb && lb.textContent.indexOf(text) >= 0) return subs[i];
        }
        return null;
    }

    function newSection(title, id) {
        var sec = document.createElement('div');
        sec.className = 'section';
        if (id) sec.id = id;
        var h = document.createElement('h3');
        h.className = 'section-title';
        h.textContent = title;
        sec.appendChild(h);
        return sec;
    }

    function injectCss() {
        if (document.getElementById('simple-ui-style')) return;
        var style = document.createElement('style');
        style.id = 'simple-ui-style';
        style.textContent =
            'body.simple-ui .full-page-scroll{overflow:hidden;scroll-snap-type:none;}' +
            'body.simple-ui .side-panel{width:250px;min-width:250px;background:#14141f;}' +
            'body.simple-ui #right-panel{width:270px;min-width:270px;}' +
            'body.simple-ui .panel-content{padding:10px 8px;}' +
            'body.simple-ui .section{margin-bottom:10px;}' +
            'body.simple-ui .section-title{font-size:13px;margin-bottom:6px;padding-bottom:4px;}' +
            'body.simple-ui .subsection{margin-bottom:8px;}' +
            'body.simple-ui .subsection-label{margin-bottom:4px;}' +
            'body.simple-ui .btn{padding:8px 10px;font-size:13px;}' +
            'body.simple-ui #preview-area{padding:10px;}' +
            'body.simple-ui .top-disclaimer-banner{display:none;}' +
            'body.simple-ui .builtin-hint{display:none;}';
        (document.head || document.documentElement).appendChild(style);
    }

    function init() {
        var lp = document.querySelector('#left-panel .panel-content');
        var rp = document.querySelector('#right-panel .panel-content');
        if (!lp || !rp) { setTimeout(init, 200); return; }
        if (document.getElementById('su-dialog-text-sec')) return;

        document.body.classList.add('simple-ui');
        injectCss();

        var more = document.getElementById('more-settings-content');
        var cmdSec = document.getElementById('commander-section-left');

        // ---- 对话文本：从「更多设置」搬到右侧面板 ----
        var dlgSec = newSection('对话文本', 'su-dialog-text-sec');
        var dialogSubLabels = ['文本颜色', '文本大小', '对话框文本斜体', '对话框文本加粗', '对话框文本下划线', '对话框文本删除线', '选中文字样式', '选中文字颜色', '文本对齐'];
        dialogSubLabels.forEach(function (t) {
            var sub = subByLabel(more, t);
            if (sub) dlgSec.appendChild(sub);
        });

        // ---- 指挥官：大小/对齐搬到左侧指挥官设置 ----
        if (cmdSec) {
            var t = null;
            for (var i = 0; i < cmdSec.children.length; i++) {
                if (cmdSec.children[i].classList && cmdSec.children[i].classList.contains('section-title')) { t = cmdSec.children[i]; break; }
            }
            if (t) t.textContent = '指挥官对话';
            ['指挥官文本大小', '指挥官文本对齐'].forEach(function (label) {
                var sub = subByLabel(more, label);
                if (sub) cmdSec.appendChild(sub);
            });
        }

        // ---- 场景操作（移到左侧）----
        var sceneSec = newSection('场景', 'su-scene-sec');
        var sceneGrid = document.createElement('div');
        sceneGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;';
        ['prev-dialog-left', 'next-scene-left', 'undo-left', 'undo-all-left', 'view-saved-left', 'save-snapshot-left'].forEach(function (id) {
            var b = document.getElementById(id);
            if (b) sceneGrid.appendChild(b);
        });
        sceneSec.appendChild(sceneGrid);

        // ---- 导出（右侧）----
        var expSec = null;
        var eb = document.getElementById('export-btn-right');
        if (eb) expSec = eb.closest('.section');
        if (expSec) {
            var resSub = subByLabel(more, '分辨率');
            if (resSub) expSec.appendChild(resSub);
            var hasTitle = false;
            for (var k = 0; k < expSec.children.length; k++) {
                if (expSec.children[k].classList && expSec.children[k].classList.contains('section-title')) { hasTitle = true; break; }
            }
            if (!hasTitle) {
                var h = document.createElement('h3');
                h.className = 'section-title';
                h.textContent = '导出';
                expSec.insertBefore(h, expSec.firstChild);
            }
        }

        // ---- 工程 JSON ----
        var engSec = newSection('工程', 'su-project-sec');
        var jsonSub = subByLabel(more, '工程数据');
        if (jsonSub) engSec.appendChild(jsonSub);

        // ---- 组装左面板 ----
        var bgSec = byTitle(lp, '背景设置');
        var charSec = byTitle(lp, '角色立绘');
        var galChar = byTitle(lp, '内置立绘库');
        var galBg = byTitle(lp, '内置背景库');
        var keepL = [bgSec, galBg, charSec, galChar, sceneSec, cmdSec];
        Array.prototype.slice.call(lp.children).forEach(function (ch) {
            if (keepL.indexOf(ch) < 0) ch.remove();
        });
        keepL.forEach(function (n) { if (n) lp.appendChild(n); });

        // ---- 组装右面板 ----
        var animSec = byTitle(rp, '动画设置');
        var keepR = [dlgSec, animSec, expSec, engSec];
        Array.prototype.slice.call(rp.children).forEach(function (ch) {
            if (keepR.indexOf(ch) < 0) ch.remove();
        });
        keepR.forEach(function (n) { if (n) rp.appendChild(n); });

        // 其余遗留模态/元素（简单处理）
        ['beb-format-modal', 'help-modal', 'script-modal', 'storyboard-modal', 'ming-script-modal', 'feixun-storyboard-modal'].forEach(function (id) {
            var n = document.getElementById(id);
            if (n) n.remove();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
