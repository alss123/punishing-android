/* 资源包导入：选择 ZIP → 自动识别 立绘 / 背景 → 预览确认 → 写入站点状态 */
(function () {
    'use strict';
    if (window.__apkResourcePackInstalled) { return; }
    window.__apkResourcePackInstalled = true;

    var ZIP_MAX_MB = 500;
    var FILE_MAX_MB = 30;
    var MAX_FILES = 60;

    var IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp|avif)$/i;
    var VIDEO_EXT = /\.(mp4|webm|mov|m4v)$/i;
    var RE_CHAR = /(立绘|角色|人物|人设|头像|表情|character|chara|portrait|tachie|sprite|standing|role|avatar)/i;
    var RE_BG = /(背景|场景|底图|壁纸|background|backdrop|wallpaper|(^|[\/_\-\s.])bg([\/_\-\s.]|$)|scene)/i;

    var MIME = {
        png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
        gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif',
        mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', m4v: 'video/mp4'
    };

    function toast(msg, kind) {
        try {
            if (typeof showToast === 'function') { showToast(msg, kind || 'info'); return; }
        } catch (e) {}
        try {
            if (window.NativeBridge && NativeBridge.toast) { NativeBridge.toast(msg); return; }
        } catch (e) {}
        try { alert(msg); } catch (e) {}
    }

    function basename(p) {
        var i = p.lastIndexOf('/');
        return i >= 0 ? p.slice(i + 1) : p;
    }

    function stem(p) {
        return basename(p).replace(/\.[^.]+$/, '');
    }

    function extOf(p) {
        var b = basename(p);
        var i = b.lastIndexOf('.');
        return i > 0 ? b.slice(i + 1).toLowerCase() : '';
    }

    function mimeOf(ext) {
        return MIME[ext] || 'application/octet-stream';
    }

    function classifyByPath(path) {
        if (RE_CHAR.test(path)) { return 'character'; }
        if (RE_BG.test(path)) { return 'background'; }
        return null;
    }

    function loadImage(url) {
        return new Promise(function (resolve, reject) {
            var img = new Image();
            var finished = false;
            var timer = setTimeout(function () {
                if (!finished) { finished = true; reject(new Error('image load timeout')); }
            }, 8000);
            img.onload = function () {
                if (finished) { return; }
                finished = true;
                clearTimeout(timer);
                resolve(img);
            };
            img.onerror = function () {
                if (finished) { return; }
                finished = true;
                clearTimeout(timer);
                reject(new Error('image load failed'));
            };
            img.src = url;
        });
    }

    function hasAlpha(img) {
        try {
            var c = document.createElement('canvas');
            c.width = 32;
            c.height = 32;
            var ctx = c.getContext('2d');
            ctx.clearRect(0, 0, 32, 32);
            ctx.drawImage(img, 0, 0, 32, 32);
            var d = ctx.getImageData(0, 0, 32, 32).data;
            var transparent = 0;
            for (var i = 3; i < d.length; i += 4) {
                if (d[i] < 240) { transparent++; }
            }
            return transparent > 8;
        } catch (e) {
            return false;
        }
    }

    function classifyByImage(img) {
        var w = img.naturalWidth || 0;
        var h = img.naturalHeight || 0;
        if (hasAlpha(img)) { return 'character'; }
        if (w > 0 && h > 0) {
            if (h > w * 1.05) { return 'character'; }
            return 'background';
        }
        return 'background';
    }

    function sniffKind(blob) {
        var u = URL.createObjectURL(blob);
        return loadImage(u).then(function (img) {
            var kind = classifyByImage(img);
            URL.revokeObjectURL(u);
            return kind;
        }).catch(function () {
            try { URL.revokeObjectURL(u); } catch (e) {}
            return 'ignore';
        });
    }

    function resizeToDataUrl(img, kind) {
        var maxSide = kind === 'character' ? 1600 : 1920;
        var w = img.naturalWidth || 1;
        var h = img.naturalHeight || 1;
        var scale = Math.min(1, maxSide / Math.max(w, h));
        var tw = Math.max(1, Math.round(w * scale));
        var th = Math.max(1, Math.round(h * scale));
        var c = document.createElement('canvas');
        c.width = tw;
        c.height = th;
        var ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, tw, th);
        var out = null;
        try { out = c.toDataURL('image/webp', 0.9); } catch (e) { out = null; }
        if (!out || out.indexOf('data:image/webp') !== 0) {
            out = c.toDataURL('image/png');
        }
        return out;
    }

    function blobToDataUrl(blob, kind) {
        return new Promise(function (resolve, reject) {
            var name = blob.name || '';
            var isGif = /gif/i.test(blob.type || '') || /\.gif$/i.test(name);
            if (isGif) {
                var fr = new FileReader();
                fr.onload = function () { resolve(fr.result); };
                fr.onerror = function () { reject(new Error('read failed')); };
                fr.readAsDataURL(blob);
                return;
            }
            var u = URL.createObjectURL(blob);
            loadImage(u).then(function (img) {
                var out = resizeToDataUrl(img, kind);
                URL.revokeObjectURL(u);
                if (out) { resolve(out); } else { reject(new Error('encode failed')); }
            }).catch(function (err) {
                try { URL.revokeObjectURL(u); } catch (e) {}
                reject(err);
            });
        });
    }

    function openReviewModal(items, skipped) {
        var counts = { background: 0, character: 0, ignore: 0 };
        items.forEach(function (it) { counts[it.kind]++; });

        var mask = document.createElement('div');
        mask.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.72);z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;';

        var box = document.createElement('div');
        box.style.cssText = 'width:min(820px,96vw);max-height:94vh;display:flex;flex-direction:column;background:#1b1b2b;color:#eee;border-radius:12px;box-shadow:0 8px 40px rgba(0,0,0,.6);font-size:14px;overflow:hidden;';

        var header = document.createElement('div');
        header.style.cssText = 'padding:12px 16px;background:#252538;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;';
        var title = document.createElement('div');
        title.style.cssText = 'font-size:16px;font-weight:bold;';
        title.textContent = '资源包识别结果';
        var summary = document.createElement('div');
        summary.style.cssText = 'font-size:13px;opacity:.9;';
        function refreshSummary() {
            summary.textContent = '背景 ' + counts.background + ' · 立绘 ' + counts.character + ' · 忽略 ' + counts.ignore
                + (skipped ? ' · 跳过 ' + skipped : '');
        }
        refreshSummary();
        header.appendChild(title);
        header.appendChild(summary);

        var list = document.createElement('div');
        list.style.cssText = 'flex:1;overflow-y:auto;padding:8px 12px;';

        function kindLabel(k) {
            if (k === 'background') { return '背景'; }
            if (k === 'character') { return '立绘'; }
            return '忽略';
        }

        function kindStyle(btn, k) {
            btn.textContent = kindLabel(k);
            if (k === 'background') {
                btn.style.cssText = 'flex:0 0 auto;min-width:64px;padding:6px 10px;border-radius:8px;border:1px solid #3b82f6;background:#16305c;color:#bfdbfe;font-size:13px;';
            } else if (k === 'character') {
                btn.style.cssText = 'flex:0 0 auto;min-width:64px;padding:6px 10px;border-radius:8px;border:1px solid #ec4899;background:#4a1634;color:#fbcfe8;font-size:13px;';
            } else {
                btn.style.cssText = 'flex:0 0 auto;min-width:64px;padding:6px 10px;border-radius:8px;border:1px solid #555;background:#2a2a2a;color:#999;font-size:13px;';
            }
        }

        items.forEach(function (it) {
            var row = document.createElement('div');
            row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:6px 4px;border-bottom:1px solid rgba(255,255,255,.08);';

            var isVideo = /^video\//.test(it.blob.type || '');
            var thumb = document.createElement('div');
            thumb.style.cssText = 'flex:0 0 46px;width:46px;height:46px;border-radius:6px;background:#0e0e18;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:10px;color:#888;';
            if (isVideo) {
                thumb.textContent = '视频';
            } else {
                var im = document.createElement('img');
                im.src = it.thumbUrl;
                im.style.cssText = 'width:100%;height:100%;object-fit:cover;';
                thumb.appendChild(im);
            }

            var name = document.createElement('div');
            name.textContent = it.path;
            name.title = it.path;
            name.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;';

            var btn = document.createElement('button');
            btn.type = 'button';
            kindStyle(btn, it.kind);
            btn.addEventListener('click', function () {
                counts[it.kind]--;
                if (it.kind === 'background') { it.kind = 'character'; }
                else if (it.kind === 'character') { it.kind = 'ignore'; }
                else { it.kind = 'background'; }
                counts[it.kind]++;
                kindStyle(btn, it.kind);
                refreshSummary();
                refreshFooter();
            });

            row.appendChild(thumb);
            row.appendChild(name);
            row.appendChild(btn);
            list.appendChild(row);
        });

        var footer = document.createElement('div');
        footer.style.cssText = 'padding:10px 16px;background:#252538;display:flex;align-items:center;gap:10px;justify-content:flex-end;';
        var status = document.createElement('div');
        status.style.cssText = 'flex:1;font-size:12px;opacity:.8;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
        var cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.textContent = '取消';
        cancel.style.cssText = 'padding:8px 18px;border-radius:8px;border:1px solid #555;background:#333;color:#ddd;font-size:14px;';
        var ok = document.createElement('button');
        ok.type = 'button';
        ok.style.cssText = 'padding:8px 18px;border-radius:8px;border:none;background:#e11d48;color:#fff;font-size:14px;font-weight:bold;';

        function selected() {
            return items.filter(function (it) { return it.kind !== 'ignore'; });
        }

        function refreshFooter() {
            var n = selected().length;
            ok.textContent = '导入 ' + n + ' 项';
            ok.disabled = n === 0;
            ok.style.opacity = n === 0 ? '0.5' : '1';
        }
        refreshFooter();

        function close() {
            try { mask.parentNode && mask.parentNode.removeChild(mask); } catch (e) {}
        }

        cancel.addEventListener('click', function () {
            items.forEach(function (it) { try { URL.revokeObjectURL(it.thumbUrl); } catch (e) {} });
            close();
        });

        ok.addEventListener('click', function () {
            var sel = selected();
            if (!sel.length) { return; }
            ok.disabled = true;
            cancel.disabled = true;
            var done = 0, failed = 0, bg = 0, ch = 0;

            function step(i) {
                if (i >= sel.length) {
                    finish();
                    return;
                }
                var it = sel[i];
                status.textContent = '正在处理 ' + (i + 1) + ' / ' + sel.length + '：' + basename(it.path);
                var p;
                if (it.kind === 'background') {
                    if (/^video\//.test(it.blob.type || '')) {
                        p = Promise.resolve({ url: URL.createObjectURL(it.blob), isVideo: true });
                    } else {
                        p = blobToDataUrl(it.blob, 'background').then(function (url) { return { url: url, isVideo: false }; });
                    }
                } else {
                    p = blobToDataUrl(it.blob, 'character').then(function (url) { return { url: url, isVideo: false }; });
                }
                p.then(function (res) {
                    if (it.kind === 'background') {
                        state.backgrounds.push({
                            id: Date.now() + i,
                            name: basename(it.path),
                            url: res.url,
                            isVideo: !!res.isVideo
                        });
                        bg++;
                    } else {
                        state.uploadedCharacters.push({
                            id: Date.now() + i,
                            name: stem(it.path),
                            url: res.url
                        });
                        ch++;
                    }
                    done++;
                    step(i + 1);
                }).catch(function (err) {
                    failed++;
                    console.warn('[资源包] 处理失败', it.path, err);
                    step(i + 1);
                });
            }

            function finish() {
                try {
                    if (typeof renderBackgroundList === 'function') { renderBackgroundList(); }
                    if (typeof renderCharacterList === 'function') { renderCharacterList(); }
                    if (typeof updateCharacterListSelection === 'function') { updateCharacterListSelection(); }
                    if (typeof updatePreview === 'function') { updatePreview(); }
                    if (typeof markLoadedSnapshotModified === 'function') { markLoadedSnapshotModified(); }
                    if (typeof markDirty === 'function') { markDirty(); }
                    setTimeout(function () {
                        try { if (typeof flushDraft === 'function') { flushDraft(); } } catch (e) {}
                    }, 500);
                } catch (e) { console.warn('[资源包] 刷新界面失败', e); }
                items.forEach(function (it) { try { URL.revokeObjectURL(it.thumbUrl); } catch (e) {} });
                close();
                toast('导入完成：背景 ' + bg + '，立绘 ' + ch + (failed ? '，失败 ' + failed : ''));
            }

            step(0);
        });

        footer.appendChild(status);
        footer.appendChild(cancel);
        footer.appendChild(ok);
        box.appendChild(header);
        box.appendChild(list);
        box.appendChild(footer);
        mask.appendChild(box);
        document.body.appendChild(mask);
    }

    function handleZip(file) {
        if (!window.JSZip) { toast('解压组件未加载，无法读取压缩包', 'warn'); return; }
        if (!file || file.size === 0) { toast('压缩包为空', 'warn'); return; }
        if (file.size > ZIP_MAX_MB * 1024 * 1024) { toast('压缩包过大（上限 ' + ZIP_MAX_MB + ' MB）', 'warn'); return; }
        toast('正在读取压缩包…');

        JSZip.loadAsync(file).then(function (zip) {
            var entries = [];
            zip.forEach(function (path, ent) {
                if (ent.dir) { return; }
                if (path.indexOf('__MACOSX') >= 0) { return; }
                var base = basename(path);
                if (!base || base.charAt(0) === '.') { return; }
                if (/(^|\/)(thumbs?|thumbnail|thumbnails)\//i.test(path)) { return; }
                var ext = extOf(path);
                if (!IMAGE_EXT.test('.' + ext) && !VIDEO_EXT.test('.' + ext)) { return; }
                entries.push({ path: path, entry: ent, ext: ext });
            });
            if (!entries.length) { toast('压缩包里没有图片/视频', 'warn'); return; }

            var skipped = 0;
            if (entries.length > MAX_FILES) {
                skipped = entries.length - MAX_FILES;
                entries = entries.slice(0, MAX_FILES);
            }

            var items = [];
            var chain = Promise.resolve();
            entries.forEach(function (en) {
                chain = chain.then(function () {
                    if (en.entry._data && en.entry._data.uncompressedSize > FILE_MAX_MB * 1024 * 1024) {
                        skipped++;
                        return;
                    }
                    return en.entry.async('arraybuffer').then(function (ab) {
                        if (ab.byteLength > FILE_MAX_MB * 1024 * 1024) { skipped++; return; }
                        var blob = new Blob([ab], { type: mimeOf(en.ext) });
                        blob.name = basename(en.path);
                        var kind = classifyByPath(en.path);
                        var p = kind ? Promise.resolve(kind) : sniffKind(blob);
                        return p.then(function (k) {
                            var thumbUrl = URL.createObjectURL(blob);
                            items.push({ path: en.path, blob: blob, kind: k || 'ignore', thumbUrl: thumbUrl });
                        });
                    }).catch(function (e) {
                        skipped++;
                        console.warn('[资源包] 读取失败', en.path, e);
                    });
                });
            });

            return chain.then(function () {
                if (!items.length) { toast('没有可导入的文件', 'warn'); return; }
                openReviewModal(items, skipped);
            });
        }).catch(function (e) {
            console.error('[资源包] 压缩包读取失败', e);
            toast('压缩包读取失败：' + (e && e.message ? e.message : e), 'warn');
        });
    }

    function installUi() {
        var panel = document.querySelector('#left-panel .panel-content');
        if (!panel) {
            setTimeout(installUi, 400);
            return;
        }
        if (document.getElementById('apk-rp-btn')) { return; }

        var sec = document.createElement('div');
        sec.className = 'section';
        sec.id = 'apk-rp-section';

        var h3 = document.createElement('h3');
        h3.className = 'section-title';
        h3.textContent = '资源包导入';

        var sub = document.createElement('div');
        sub.className = 'subsection';

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'file-btn';
        btn.id = 'apk-rp-btn';
        btn.textContent = '选择 ZIP 资源包';

        var hint = document.createElement('div');
        hint.style.cssText = 'font-size:11px;line-height:1.5;opacity:.75;margin-top:6px;';
        hint.textContent = '自动识别立绘与背景：目录/文件名含 立绘·角色·character 或 背景·bg·background；识别不准可在确认框里改';

        sub.appendChild(btn);
        sub.appendChild(hint);
        sec.appendChild(h3);
        sec.appendChild(sub);
        panel.insertBefore(sec, panel.firstChild);

        var input = document.createElement('input');
        input.type = 'file';
        input.accept = '.zip,application/zip,application/x-zip-compressed';
        input.style.display = 'none';
        document.body.appendChild(input);

        btn.addEventListener('click', function () { input.click(); });
        input.addEventListener('change', function () {
            var f = input.files && input.files[0];
            input.value = '';
            if (f) { handleZip(f); }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', installUi);
    } else {
        installUi();
    }
})();
