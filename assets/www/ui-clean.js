/* 以 2.0 为基准：合并重复控件、优化左右面板排布（不改视觉样式） */
(function () {
    'use strict';
    if (window.__uiCleanInstalled) { return; }
    window.__uiCleanInstalled = true;

    function byTitle(panel, title) {
        var kids = panel.children || [];
        for (var i = 0; i < kids.length; i++) {
            var k = kids[i];
            if (!k.classList || !k.classList.contains('section')) continue;
            var h = null;
            for (var j = 0; j < k.children.length; j++) {
                if (k.children[j].classList && k.children[j].classList.contains('section-title')) { h = k.children[j]; break; }
            }
            if (h && h.textContent.indexOf(title) >= 0) return k;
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

    function sectionOf(el) {
        if (!el) return null;
        var p = el;
        while (p && p !== document.body) {
            if (p.classList && p.classList.contains('section')) return p;
            p = p.parentElement;
        }
        return null;
    }

    function ensureTitle(sec, text) {
        if (!sec) return;
        for (var i = 0; i < sec.children.length; i++) {
            if (sec.children[i].classList && sec.children[i].classList.contains('section-title')) return;
        }
        var h = document.createElement('h3');
        h.className = 'section-title';
        h.textContent = text;
        sec.insertBefore(h, sec.firstChild);
    }

    function init() {
        var lp = document.querySelector('#left-panel .panel-content');
        var rp = document.querySelector('#right-panel .panel-content');
        if (!lp || !rp) { setTimeout(init, 200); return; }
        if (window.__uiCleanDone) return;
        window.__uiCleanDone = true;

        var more = document.getElementById('more-settings-content');
        if (!more) return;

        var bgSec = byTitle(lp, '背景设置');
        var charSec = byTitle(lp, '角色立绘');
        var dlgSec = byTitle(lp, '对话框文本样式');
        var cmdSec = document.getElementById('commander-section-left');
        var galChar = document.getElementById('apk-gal-section');
        var galBg = document.getElementById('apk-bg-section');

        var animElL = document.getElementById('animation-toggle-left');
        var animSecL = sectionOf(animElL);
        var animSecR = sectionOf(document.getElementById('animation-toggle-right'));
        var charSecR = byTitle(rp, '角色设置');

        var expSecR = sectionOf(document.getElementById('export-btn-right'));
        var expSecL = sectionOf(document.getElementById('export-btn-left'));
        var navSecR = sectionOf(document.getElementById('prev-dialog-right'));
        var navSecL = sectionOf(document.getElementById('prev-dialog-left'));
        var undoR = sectionOf(document.getElementById('view-saved-right'));
        var undoL = sectionOf(document.getElementById('view-saved-left'));
        var videoSubSec = sectionOf(document.getElementById('add-subtitle-segment-btn'));
        var videoDispSec = byTitle(rp, '视频显示设置');
        var searchBar = document.getElementById('feature-search-bar');
        var searchRes = document.getElementById('feature-search-results');

        // ---- 1) 对话框文本：把颜色/大小/选中样式/对齐搬进左栏「对话框文本样式」，删掉更多设置里的重复开关 ----
        ['文本颜色', '文本大小', '选中文字样式', '文本对齐'].forEach(function (t) {
            var sub = subByLabel(more, t);
            if (sub && dlgSec) dlgSec.appendChild(sub);
        });
        ['对话框文本斜体', '对话框文本加粗', '对话框文本下划线', '对话框文本删除线'].forEach(function (t) {
            var sub = subByLabel(more, t);
            if (sub) sub.remove();
        });

        // ---- 2) 指挥官：大小/对齐搬进左栏指挥官设置，删掉更多设置里的重复项 ----
        if (cmdSec) {
            ['指挥官文本大小', '指挥官文本对齐'].forEach(function (t) {
                var sub = subByLabel(more, t);
                if (sub) cmdSec.appendChild(sub);
            });
            ['指挥官文本颜色', '指挥官文本斜体', '指挥官文本加粗', '指挥官文本下划线', '指挥官文本删除线'].forEach(function (t) {
                var sub = subByLabel(more, t);
                if (sub) sub.remove();
            });
        }

        // ---- 3) 导出：只保留右栏一套按钮组，并把导出相关设置搬进去 ----
        if (expSecR) {
            ensureTitle(expSecR, '导出');
            ['全部导出格式', '压缩打包导出', '分辨率', 'PNG质量', 'GIF质量', 'MP4质量'].forEach(function (t) {
                var sub = subByLabel(more, t);
                if (sub) expSecR.appendChild(sub);
            });
        }

        // ---- 4) 场景操作：合并成右栏一个「场景」卡片（下一句/下一幕/撤回/全部撤回/查看暂存/保存修改）----
        var sceneSec = document.createElement('div');
        sceneSec.className = 'section';
        ensureTitle(sceneSec, '场景');
        ['prev-dialog-right', 'next-scene-right', 'undo-right', 'undo-all-right', 'view-saved-right', 'save-snapshot-right'].forEach(function (id) {
            var b = document.getElementById(id);
            if (b) sceneSec.appendChild(b);
        });

        // ---- 5) 工具（导出日志 / 剧本模式 / 返回分镜）收进更多设置底部 ----
        var tool = document.createElement('div');
        tool.className = 'subsection';
        var tl = document.createElement('label');
        tl.className = 'subsection-label';
        tl.textContent = '工具:';
        tool.appendChild(tl);
        ['export-log-btn-left', 'script-open-btn', 'sb-back-btn'].forEach(function (id) {
            var b = document.getElementById(id);
            if (b) tool.appendChild(b);
        });
        more.appendChild(tool);

        // ---- 6) 左栏：只保留不重复的一套 ----
        var keepL = [];
        [searchBar, searchRes, bgSec, galBg, charSec, galChar, animSecL, dlgSec, cmdSec].forEach(function (n) {
            if (n) keepL.push(n);
        });
        Array.prototype.slice.call(lp.children).forEach(function (ch) {
            if (keepL.indexOf(ch) < 0) ch.remove();
        });
        keepL.forEach(function (n) { lp.appendChild(n); });

        // ---- 7) 右栏：场景 → 导出 → 更多设置 → 视频相关 ----
        var moreShell = document.getElementById('more-settings-section');
        var keepR = [];
        [sceneSec, expSecR, moreShell, videoSubSec, videoDispSec].forEach(function (n) {
            if (n) keepR.push(n);
        });
        Array.prototype.slice.call(rp.children).forEach(function (ch) {
            if (keepR.indexOf(ch) < 0) ch.remove();
        });
        keepR.forEach(function (n) { rp.appendChild(n); });

        // charSecR / animSecR / expSecL / navSecL / undoL 已随上面的 remove() 清除
        void charSecR; void animSecR; void expSecL; void navSecL; void undoL; void navSecR; void undoR;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
