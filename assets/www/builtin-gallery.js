/* 内置立绘库：huaxu 素材包（剧情/动态/角色大图），按需加载、搜索、点选加入场景 */
(function () {
    'use strict';
    if (window.__apkBuiltinGalleryInstalled) { return; }
    window.__apkBuiltinGalleryInstalled = true;

    var manifestPromise = null;
    var PAGE = 96;

    function toast(msg, kind) {
        try {
            if (typeof showToast === 'function') { showToast(msg, kind || 'info'); return; }
        } catch (e) {}
        try {
            if (window.NativeBridge && NativeBridge.toast) { NativeBridge.toast(msg); return; }
        } catch (e) {}
    }

    function loadManifest() {
        if (!manifestPromise) {
            manifestPromise = fetch('huaxu/manifest.json').then(function (r) {
                if (!r.ok) { throw new Error('HTTP ' + r.status); }
                return r.json();
            }).catch(function (e) {
                manifestPromise = null;
                throw e;
            });
        }
        return manifestPromise;
    }

    function urlOf(catId, file) {
        return 'huaxu/' + catId + '/' + file;
    }

    function currentScene() {
        try {
            if (state.scenes && state.scenes.length > 0) {
                return state.scenes[state.currentSceneIndex];
            }
        } catch (e) {}
        return null;
    }

    function isSelected(url) {
        var sc = currentScene();
        if (!sc || !sc.characters) { return false; }
        for (var i = 0; i < sc.characters.length; i++) {
            if (sc.characters[i].image === url) { return true; }
        }
        return false;
    }

    function pick(catId, file, stem) {
        var url = urlOf(catId, file);
        try {
            var list = state.uploadedCharacters;
            var ch = null;
            for (var i = 0; i < list.length; i++) {
                if (list[i].url === url) { ch = list[i]; break; }
            }
            if (!ch) {
                ch = { id: 'huaxu_' + catId + '_' + file.replace(/\.webp$/i, ''), name: stem, url: url };
                list.push(ch);
                if (typeof renderCharacterList === 'function') { renderCharacterList(); }
            }
            if (typeof toggleCharacterSelection === 'function') {
                toggleCharacterSelection(ch);
            } else {
                var sc = currentScene();
                if (sc) {
                    if (!sc.characters) sc.characters = [];
                    if (isSelected(url)) {
                        sc.characters = sc.characters.filter(function (c) { return c.image !== url; });
                    } else {
                        sc.characters.push({ name: stem, image: url, id: Date.now() });
                    }
                    if (typeof updatePreview === 'function') updatePreview();
                    if (typeof updateCharacterListSelection === 'function') updateCharacterListSelection();
                }
            }
            if (typeof markLoadedSnapshotModified === 'function') { markLoadedSnapshotModified(); }
            if (typeof markDirty === 'function') { markDirty(); }
            toast((isSelected(url) ? '已加入当前场景：' : '已从当前场景移除：') + stem, 'success');
            return true;
        } catch (e) {
            toast('操作失败：' + (e && e.message ? e.message : e), 'warn');
            return false;
        }
    }

    function openGallery() {
        loadManifest().then(function (man) {
            if (!man || !man.cats || !man.cats.length) { toast('内置立绘库为空', 'warn'); return; }
            buildModal(man);
        }).catch(function (e) {
            toast('内置立绘库加载失败：' + (e && e.message ? e.message : e), 'warn');
        });
    }

    function buildModal(man) {
        var mask = document.createElement('div');
        mask.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.78);z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;';
        mask.addEventListener('click', function (e) { if (e.target === mask) { close(); } });

        var box = document.createElement('div');
        box.style.cssText = 'width:min(1180px,97vw);height:92vh;display:flex;flex-direction:column;background:#161622;color:#eee;border-radius:12px;box-shadow:0 10px 50px rgba(0,0,0,.7);overflow:hidden;font-size:13px;';

        // 头部
        var header = document.createElement('div');
        header.style.cssText = 'padding:10px 12px 8px;background:#222234;display:flex;flex-direction:column;gap:8px;';
        var titleRow = document.createElement('div');
        titleRow.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;';
        var title = document.createElement('div');
        title.textContent = '内置立绘库';
        title.style.cssText = 'font-size:15px;font-weight:bold;';
        var tabs = document.createElement('div');
        tabs.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;flex:1;';
        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.textContent = '关闭 ✕';
        closeBtn.style.cssText = 'padding:6px 12px;border-radius:8px;border:1px solid #555;background:#333;color:#ddd;font-size:13px;';
        closeBtn.addEventListener('click', close);
        titleRow.appendChild(title);
        titleRow.appendChild(tabs);
        titleRow.appendChild(closeBtn);

        var searchRow = document.createElement('div');
        searchRow.style.cssText = 'display:flex;gap:8px;align-items:center;';
        var search = document.createElement('input');
        search.type = 'text';
        search.placeholder = '搜索立绘名称…';
        search.style.cssText = 'flex:1;min-width:0;padding:6px 10px;border-radius:8px;border:1px solid #444;background:#10101a;color:#eee;font-size:13px;outline:none;';
        var count = document.createElement('div');
        count.style.cssText = 'font-size:12px;opacity:.75;flex:0 0 auto;';
        searchRow.appendChild(search);
        searchRow.appendChild(count);

        header.appendChild(titleRow);
        header.appendChild(searchRow);

        // 列表
        var grid = document.createElement('div');
        grid.style.cssText = 'flex:1;overflow-y:auto;padding:10px 12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;align-content:start;-webkit-overflow-scrolling:touch;';

        box.appendChild(header);
        box.appendChild(grid);
        mask.appendChild(box);
        document.body.appendChild(mask);

        var activeCat = man.cats[0];
        var filtered = [];
        var rendered = 0;
        var tabBtns = {};
        var sentinel = null;
        var observer = null;

        function close() {
            try {
                if (observer) { observer.disconnect(); }
                mask.parentNode && mask.parentNode.removeChild(mask);
            } catch (e) {}
        }

        function makeTab(cat) {
            var b = document.createElement('button');
            b.type = 'button';
            b.dataset.cat = cat.id;
            b.style.cssText = 'padding:5px 10px;border-radius:8px;border:1px solid #444;background:#2a2a3c;color:#ccc;font-size:12px;white-space:nowrap;';
            b.addEventListener('click', function () { switchCat(cat); });
            tabBtns[cat.id] = b;
            tabs.appendChild(b);
            return b;
        }
        man.cats.forEach(makeTab);

        function refreshTabs() {
            man.cats.forEach(function (c) {
                var b = tabBtns[c.id];
                if (!b) return;
                var on = c === activeCat;
                b.textContent = c.name + ' (' + (c === activeCat ? filtered.length : c.count) + ')';
                b.style.background = on ? '#e11d48' : '#2a2a3c';
                b.style.borderColor = on ? '#fb7185' : '#444';
                b.style.color = on ? '#fff' : '#ccc';
                b.style.fontWeight = on ? 'bold' : 'normal';
            });
        }

        function switchCat(cat) {
            activeCat = cat;
            applyFilter();
        }

        function applyFilter() {
            var q = search.value.trim().toLowerCase();
            if (q) {
                filtered = activeCat.items.filter(function (it) { return (it.n || '').toLowerCase().indexOf(q) >= 0; });
            } else {
                filtered = activeCat.items;
            }
            refreshTabs();
            grid.innerHTML = '';
            rendered = 0;
            if (observer) { observer.disconnect(); observer = null; }
            sentinel = document.createElement('div');
            sentinel.style.cssText = 'grid-column:1/-1;height:2px;';
            renderMore();
            count.textContent = '匹配 ' + filtered.length + ' 张';
        }

        function renderMore() {
            if (rendered >= filtered.length) {
                if (!sentinel.parentNode) grid.appendChild(sentinel);
                if (observer) { observer.disconnect(); observer = null; }
                return;
            }
            var end = Math.min(filtered.length, rendered + PAGE);
            var frag = document.createDocumentFragment();
            for (var i = rendered; i < end; i++) {
                frag.appendChild(makeCell(activeCat, filtered[i]));
            }
            rendered = end;
            if (sentinel && sentinel.parentNode) grid.removeChild(sentinel);
            grid.appendChild(frag);
            grid.appendChild(sentinel);
            count.textContent = '匹配 ' + filtered.length + ' 张 · 已显示 ' + rendered;

            if (!sentinel.parentNode) grid.appendChild(sentinel);
            if (!observer && typeof IntersectionObserver !== 'undefined') {
                observer = new IntersectionObserver(function (entries) {
                    for (var k = 0; k < entries.length; k++) {
                        if (entries[k].isIntersecting) { renderMore(); break; }
                    }
                }, { root: grid, rootMargin: '300px' });
                observer.observe(sentinel);
            }
        }

        function makeCell(cat, item) {
            var catId = cat.id;
            var stem = item.n || item.f;
            var url = urlOf(catId, item.f);
            var cell = document.createElement('div');
            cell.style.cssText = 'display:flex;flex-direction:column;gap:4px;background:#10101a;border:2px solid transparent;border-radius:8px;padding:4px;cursor:pointer;box-sizing:border-box;';
            cell.title = stem;

            var thumb = document.createElement('div');
            thumb.style.cssText = 'width:100%;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#0a0a12;border-radius:6px;';
            var img = document.createElement('img');
            img.loading = 'lazy';
            img.decoding = 'async';
            img.src = url;
            img.alt = stem;
            img.style.cssText = 'max-width:100%;max-height:100%;object-fit:contain;display:block;';
            thumb.appendChild(img);

            var label = document.createElement('div');
            label.textContent = stem;
            label.style.cssText = 'font-size:11px;line-height:1.3;color:#cfd3e0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';

            cell.appendChild(thumb);
            cell.appendChild(label);

            if (isSelected(url)) { cell.style.borderColor = '#ec4899'; }

            cell.addEventListener('click', function () {
                pick(catId, item.f, stem);
                cell.style.borderColor = isSelected(url) ? '#ec4899' : 'transparent';
            });
            return cell;
        }

        search.addEventListener('input', function () { applyFilter(); });

        applyFilter();
        setTimeout(function () { try { search.focus(); } catch (e) {} }, 50);
    }


    // ===================== 内置背景库 =====================
    function urlOfBg(file) { return 'huaxu/bg/' + file; }

    function isBgSelected(url) {
        var sc = currentScene();
        return !!(sc && sc.background === url);
    }

    function pickBg(item) {
        var url = urlOfBg(item.f);
        try {
            var list = state.backgrounds;
            var bg = null;
            for (var i = 0; i < list.length; i++) {
                if (list[i].url === url) { bg = list[i]; break; }
            }
            if (!bg) {
                bg = { id: 'huaxu_bg_' + item.f.replace(/\.webp$/i, ''), name: item.n, url: url };
                list.push(bg);
            }
            var sc = currentScene();
            if (sc) { sc.background = url; sc.backgroundIsVideo = false; }
            if (typeof renderBackgroundList === 'function') { renderBackgroundList(); }
            if (typeof updatePreview === 'function') { updatePreview(); }
            if (typeof markLoadedSnapshotModified === 'function') { markLoadedSnapshotModified(); }
            if (typeof markDirty === 'function') { markDirty(); }
            toast('已应用背景：' + item.n, 'success');
        } catch (e) {
            toast('操作失败：' + (e && e.message ? e.message : e), 'warn');
        }
    }

    function openBgGallery() {
        loadManifest().then(function (man) {
            if (!man || !man.bgs || !man.bgs.items || !man.bgs.items.length) { toast('内置背景库为空', 'warn'); return; }
            buildBgModal(man.bgs);
        }).catch(function (e) {
            toast('内置背景库加载失败：' + (e && e.message ? e.message : e), 'warn');
        });
    }

    function buildBgModal(bgs) {
        var mask = document.createElement('div');
        mask.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.78);z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;';
        mask.addEventListener('click', function (e) { if (e.target === mask) { close(); } });

        var box = document.createElement('div');
        box.style.cssText = 'width:min(1180px,97vw);height:92vh;display:flex;flex-direction:column;background:#161622;color:#eee;border-radius:12px;box-shadow:0 10px 50px rgba(0,0,0,.7);overflow:hidden;font-size:13px;';

        var header = document.createElement('div');
        header.style.cssText = 'padding:10px 12px 8px;background:#222234;display:flex;flex-direction:column;gap:8px;';
        var titleRow = document.createElement('div');
        titleRow.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;';
        var title = document.createElement('div');
        title.textContent = '内置背景库（' + bgs.items.length + ' 张）';
        title.style.cssText = 'font-size:15px;font-weight:bold;';
        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.textContent = '关闭 ✕';
        closeBtn.style.cssText = 'padding:6px 12px;border-radius:8px;border:1px solid #555;background:#333;color:#ddd;font-size:13px;margin-left:auto;';
        closeBtn.addEventListener('click', close);
        titleRow.appendChild(title);
        titleRow.appendChild(closeBtn);

        var searchRow = document.createElement('div');
        searchRow.style.cssText = 'display:flex;gap:8px;align-items:center;';
        var search = document.createElement('input');
        search.type = 'text';
        search.placeholder = '搜索背景名称/编号…';
        search.style.cssText = 'flex:1;min-width:0;padding:6px 10px;border-radius:8px;border:1px solid #444;background:#10101a;color:#eee;font-size:13px;outline:none;';
        var count = document.createElement('div');
        count.style.cssText = 'font-size:12px;opacity:.75;flex:0 0 auto;';
        searchRow.appendChild(search);
        searchRow.appendChild(count);
        header.appendChild(titleRow);
        header.appendChild(searchRow);

        var grid = document.createElement('div');
        grid.style.cssText = 'flex:1;overflow-y:auto;padding:10px 12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;align-content:start;-webkit-overflow-scrolling:touch;';
        box.appendChild(header);
        box.appendChild(grid);
        mask.appendChild(box);
        document.body.appendChild(mask);

        var PAGE = 60;
        var filtered = bgs.items;
        var rendered = 0;
        var sentinel = null;
        var observer = null;

        function close() {
            try {
                if (observer) { observer.disconnect(); }
                mask.parentNode && mask.parentNode.removeChild(mask);
            } catch (e) {}
        }

        function applyFilter() {
            var q = search.value.trim().toLowerCase();
            if (q) {
                filtered = bgs.items.filter(function (it) {
                    return (it.n || '').toLowerCase().indexOf(q) >= 0 || (it.f || '').toLowerCase().indexOf(q) >= 0;
                });
            } else {
                filtered = bgs.items;
            }
            grid.innerHTML = '';
            rendered = 0;
            if (observer) { observer.disconnect(); observer = null; }
            sentinel = document.createElement('div');
            sentinel.style.cssText = 'grid-column:1/-1;height:2px;';
            renderMore();
            count.textContent = '匹配 ' + filtered.length + ' 张';
        }

        function renderMore() {
            if (rendered >= filtered.length) {
                if (sentinel && !sentinel.parentNode) grid.appendChild(sentinel);
                if (observer) { observer.disconnect(); observer = null; }
                return;
            }
            var end = Math.min(filtered.length, rendered + PAGE);
            var frag = document.createDocumentFragment();
            for (var i = rendered; i < end; i++) {
                frag.appendChild(makeBgCell(filtered[i]));
            }
            rendered = end;
            if (sentinel && sentinel.parentNode) grid.removeChild(sentinel);
            grid.appendChild(frag);
            grid.appendChild(sentinel);
            count.textContent = '匹配 ' + filtered.length + ' 张 · 已显示 ' + rendered;
            if (!observer && typeof IntersectionObserver !== 'undefined') {
                observer = new IntersectionObserver(function (entries) {
                    for (var k = 0; k < entries.length; k++) {
                        if (entries[k].isIntersecting) { renderMore(); break; }
                    }
                }, { root: grid, rootMargin: '300px' });
                observer.observe(sentinel);
            }
        }

        function makeBgCell(item) {
            var url = urlOfBg(item.f);
            var cell = document.createElement('div');
            cell.style.cssText = 'display:flex;flex-direction:column;gap:4px;background:#10101a;border:2px solid transparent;border-radius:8px;padding:4px;cursor:pointer;box-sizing:border-box;';
            cell.title = item.n;
            var thumb = document.createElement('div');
            thumb.style.cssText = 'width:100%;aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#0a0a12;border-radius:6px;';
            var img = document.createElement('img');
            img.loading = 'lazy';
            img.decoding = 'async';
            img.src = url;
            img.alt = item.n;
            img.style.cssText = 'max-width:100%;max-height:100%;object-fit:contain;display:block;';
            thumb.appendChild(img);
            var label = document.createElement('div');
            label.textContent = item.n;
            label.style.cssText = 'font-size:11px;line-height:1.3;color:#cfd3e0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
            cell.appendChild(thumb);
            cell.appendChild(label);
            if (isBgSelected(url)) { cell.style.borderColor = '#38bdf8'; }
            cell.addEventListener('click', function () {
                pickBg(item);
                cell.style.borderColor = isBgSelected(url) ? '#38bdf8' : 'transparent';
            });
            return cell;
        }

        search.addEventListener('input', function () { applyFilter(); });
        applyFilter();
        setTimeout(function () { try { search.focus(); } catch (e) {} }, 50);
    }

    function installBgUi() {
        var panel = document.querySelector('#left-panel .panel-content');
        if (!panel) { setTimeout(installBgUi, 400); return; }
        if (document.getElementById('apk-bg-btn')) { return; }
        var sec = document.createElement('div');
        sec.className = 'section';
        sec.id = 'apk-bg-section';
        var h3 = document.createElement('h3');
        h3.className = 'section-title';
        h3.textContent = '内置背景库';
        var sub = document.createElement('div');
        sub.className = 'subsection';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'file-btn';
        btn.id = 'apk-bg-btn';
        btn.textContent = '打开内置背景库';
        var hint = document.createElement('div');
        hint.style.cssText = 'font-size:11px;line-height:1.5;opacity:.75;margin-top:6px;';
        hint.textContent = '已内置 剧情背景 1681 张，可搜索，点选即应用到当前场景';
        sub.appendChild(btn);
        sub.appendChild(hint);
        sec.appendChild(h3);
        sec.appendChild(sub);
        var gal = document.getElementById('apk-gal-section');
        if (gal && gal.parentNode === panel) {
            panel.insertBefore(sec, gal.nextSibling);
        } else {
            panel.insertBefore(sec, panel.firstChild);
        }
        btn.addEventListener('click', openBgGallery);
    }

    function installUi() {
        var panel = document.querySelector('#left-panel .panel-content');
        if (!panel) { setTimeout(installUi, 400); return; }
        if (document.getElementById('apk-gal-btn')) { return; }

        var sec = document.createElement('div');
        sec.className = 'section';
        sec.id = 'apk-gal-section';

        var h3 = document.createElement('h3');
        h3.className = 'section-title';
        h3.textContent = '内置立绘库';

        var sub = document.createElement('div');
        sub.className = 'subsection';

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'file-btn';
        btn.id = 'apk-gal-btn';
        btn.textContent = '打开内置立绘库';

        var hint = document.createElement('div');
        hint.style.cssText = 'font-size:11px;line-height:1.5;opacity:.75;margin-top:6px;';
        hint.textContent = '已内置 剧情立绘（含动态）/ 角色立绘大图，可搜索，点选即加入当前场景';

        sub.appendChild(btn);
        sub.appendChild(hint);
        sec.appendChild(h3);
        sec.appendChild(sub);

        var rp = document.getElementById('apk-rp-section');
        if (rp && rp.parentNode === panel) {
            panel.insertBefore(sec, rp.nextSibling);
        } else {
            panel.insertBefore(sec, panel.firstChild);
        }

        btn.addEventListener('click', function () { openGallery(); });
    }

    function boot() { installUi(); installBgUi(); }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
