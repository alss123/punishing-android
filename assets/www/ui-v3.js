/* UI v3：重排操作界面（不删功能）。左栏 = 背景/立绘 标签页；右栏 = 动画 + 场景快捷 + 对话/指挥官/导出/更多 标签页 */
(function () {
    'use strict';
    if (window.__uiV3Installed) { return; }
    window.__uiV3Installed = true;

    function byTitle(panel, title) {
        var kids = panel.children || [];
        for (var i = 0; i < kids.length; i++) {
            var k = kids[i];
            if (!k.classList || !k.classList.contains('section')) continue;
            var h = k.querySelector(':scope > .section-title');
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

    function makeTabs(tabs) {
        var bar = document.createElement('div');
        bar.className = 'v3-tabs';
        tabs.forEach(function (t, i) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'v3-tab' + (i === 0 ? ' active' : '');
            b.dataset.v3Tab = t.id;
            b.textContent = t.label;
            bar.appendChild(b);
        });
        return bar;
    }

    function makePane(id, active) {
        var d = document.createElement('div');
        d.className = 'v3-pane' + (active ? ' active' : '');
        d.dataset.v3Pane = id;
        return d;
    }

    function ensureSectionTitle(sec, text) {
        if (!sec) return;
        for (var i = 0; i < sec.children.length; i++) {
            var c = sec.children[i];
            if (c.classList && c.classList.contains('section-title')) return;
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
        if (document.getElementById('v3-left-tabs')) return;

        document.body.classList.add('ui-v3');

        // 去掉欢迎页 / 顶部声明栏 / 功能搜索
        var intro = document.getElementById('intro-page');
        if (intro) intro.remove();
        var banner = document.querySelector('.top-disclaimer-banner');
        if (banner) banner.remove();
        ['feature-search-bar', 'feature-search-results'].forEach(function (id) {
            var n = document.getElementById(id);
            if (n) n.remove();
        });

        var more = document.getElementById('more-settings-content');
        var bgSec = byTitle(lp, '背景设置');
        var charSec = byTitle(lp, '角色立绘');
        var galChar = byTitle(lp, '内置立绘库');
        var galBg = byTitle(lp, '内置背景库');
        var cmdSec = document.getElementById('commander-section-left');
        var animSec = byTitle(rp, '动画设置');
        var expSec = null;
        var eb = document.getElementById('export-btn-right');
        if (eb) expSec = eb.closest('.section');

        // ===== 左栏标签页：背景 / 立绘 =====
        var lTabs = makeTabs([{ id: 'bg', label: '背景' }, { id: 'char', label: '立绘' }]);
        lTabs.id = 'v3-left-tabs';
        var paneBg = makePane('bg', true);
        var paneChar = makePane('char', false);
        if (bgSec) paneBg.appendChild(bgSec);
        if (galBg) paneBg.appendChild(galBg);
        if (charSec) paneChar.appendChild(charSec);
        if (galChar) paneChar.appendChild(galChar);

        // ===== 右栏：动画（保留原动画设置块）=====
        if (animSec) {
            var at = animSec.querySelector('.section-title');
            if (at) at.textContent = '动画';
        }

        // ===== 右栏：场景快捷按钮 =====
        var quick = document.createElement('div');
        quick.className = 'v3-quick';
        ['prev-dialog-right', 'next-scene-right', 'undo-right', 'undo-all-right', 'view-saved-right', 'save-snapshot-right'].forEach(function (id) {
            var b = document.getElementById(id);
            if (b) quick.appendChild(b);
        });

        // ===== 右栏标签页 =====
        var rTabs = makeTabs([
            { id: 'text', label: '对话' },
            { id: 'cmd', label: '指挥官' },
            { id: 'export', label: '导出' },
            { id: 'more', label: '更多' }
        ]);
        rTabs.id = 'v3-right-tabs';
        var paneText = makePane('text', true);
        var paneCmd = makePane('cmd', false);
        var paneExport = makePane('export', false);
        var paneMore = makePane('more', false);

        // 对话框文本：从更多设置搬过来
        ['文本颜色', '文本大小', '对话框文本斜体', '对话框文本加粗', '对话框文本下划线', '对话框文本删除线', '选中文字样式', '文本对齐'].forEach(function (t) {
            var sub = subByLabel(more, t);
            if (sub) paneText.appendChild(sub);
        });

        // 指挥官：左侧已有的完整控件 + 从更多设置搬来 大小/对齐
        if (cmdSec) {
            var ct = cmdSec.querySelector(':scope > .section-title');
            if (ct) ct.textContent = '指挥官对话';
            ['指挥官文本大小', '指挥官文本对齐'].forEach(function (t) {
                var sub = subByLabel(more, t);
                if (sub) cmdSec.appendChild(sub);
            });
            paneCmd.appendChild(cmdSec);
        }

        // 导出：右侧导出按钮组 + 更多设置里的导出相关项
        if (expSec) {
            ensureSectionTitle(expSec, '导出');
            paneExport.appendChild(expSec);
            ['全部导出格式', '压缩打包导出', '分辨率', 'PNG质量', 'GIF质量', 'MP4质量'].forEach(function (t) {
                var sub = subByLabel(more, t);
                if (sub) paneExport.appendChild(sub);
            });
        }

        // 更多：更多设置里剩余的全部内容 + 视频字幕/视频显示 + 工具按钮
        if (more) {
            while (more.firstChild) paneMore.appendChild(more.firstChild);
        }
        var addSubBtn = document.getElementById('add-subtitle-segment-btn');
        if (addSubBtn) {
            var vs = addSubBtn.closest('.section');
            if (vs) paneMore.appendChild(vs);
        }
        var vd = byTitle(rp, '视频显示设置');
        if (vd) paneMore.appendChild(vd);

        var toolSec = document.createElement('div');
        toolSec.className = 'section';
        ensureSectionTitle(toolSec, '工具');
        ['export-log-btn-left', 'script-open-btn', 'sb-back-btn'].forEach(function (id) {
            var b = document.getElementById(id);
            if (b) toolSec.appendChild(b);
        });
        paneMore.appendChild(toolSec);

        var moreShell = document.getElementById('more-settings-section');
        if (moreShell) moreShell.remove();

        // 组装左栏
        while (lp.firstChild) lp.removeChild(lp.firstChild);
        lp.appendChild(lTabs);
        lp.appendChild(paneBg);
        lp.appendChild(paneChar);

        // 组装右栏
        while (rp.firstChild) rp.removeChild(rp.firstChild);
        if (animSec) rp.appendChild(animSec);
        rp.appendChild(quick);
        rp.appendChild(rTabs);
        rp.appendChild(paneText);
        rp.appendChild(paneCmd);
        rp.appendChild(paneExport);
        rp.appendChild(paneMore);

        // 标签页切换
        document.addEventListener('click', function (e) {
            var tab = (e.target && e.target.closest) ? e.target.closest('.v3-tab') : null;
            if (!tab) return;
            var id = tab.dataset.v3Tab;
            var bar = tab.parentElement;
            var i;
            for (i = 0; i < bar.children.length; i++) {
                if (bar.children[i].classList) bar.children[i].classList.toggle('active', bar.children[i] === tab);
            }
            var panes = document.querySelectorAll('.v3-pane');
            for (i = 0; i < panes.length; i++) {
                panes[i].classList.toggle('active', panes[i].dataset.v3Pane === id);
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
