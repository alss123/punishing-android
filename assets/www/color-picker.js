/* 自定义取色器：Android WebView 不支持 <input type=color>，统一拦截并提供取色面板 */
(function () {
    'use strict';
    if (window.__apkColorPickerInstalled) { return; }
    window.__apkColorPickerInstalled = true;

    var SWATCHES = [
        '#ffffff', '#f8f9fa', '#dee2e6', '#adb5bd', '#868e96', '#495057', '#212529', '#000000',
        '#ff0000', '#ff4d6d', '#e64980', '#f06595', '#f783ac', '#ff8fa3', '#ffb3c1', '#ffd6e0',
        '#ff8800', '#ffa94d', '#ffc078', '#ffd43b', '#ffe066', '#fff3bf', '#69db7c', '#40c057',
        '#38d9a9', '#20c997', '#66d9e8', '#4dabf7', '#228be6', '#a5d8ff', '#845ef7', '#5f3dc4',
        '#d0bfff', '#862e9c', '#7b2d8e', '#b197fc', '#ffa8a8', '#e03131', '#c92a2a', '#ff6b6b'
    ];

    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

    function parseHex(s) {
        s = String(s || '').trim();
        if (s.charAt(0) === '#') { s = s.slice(1); }
        if (s.length === 3) { s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2); }
        if (!/^[0-9a-fA-F]{6}$/.test(s)) { return null; }
        return {
            r: parseInt(s.slice(0, 2), 16),
            g: parseInt(s.slice(2, 4), 16),
            b: parseInt(s.slice(4, 6), 16)
        };
    }

    function toHex(r, g, b) {
        function h(n) { var x = clamp(Math.round(n), 0, 255).toString(16); return x.length < 2 ? '0' + x : x; }
        return '#' + h(r) + h(g) + h(b);
    }

    var activeInput = null;
    var mask = null;

    function open(input) {
        activeInput = input;
        var rgb = parseHex(input.value) || { r: 0, g: 0, b: 0 };

        mask = document.createElement('div');
        mask.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.6);z-index:2147483600;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;';
        mask.addEventListener('click', function (e) { if (e.target === mask) { close(); } });

        var panel = document.createElement('div');
        panel.style.cssText = 'width:min(430px,94vw);max-height:92vh;overflow-y:auto;background:#1c1c2b;color:#eee;border-radius:14px;padding:14px;box-sizing:border-box;box-shadow:0 12px 50px rgba(0,0,0,.7);font-size:14px;';

        var head = document.createElement('div');
        head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;';
        var title = document.createElement('div');
        title.textContent = '选择颜色';
        title.style.cssText = 'font-size:16px;font-weight:bold;';
        var x = document.createElement('button');
        x.type = 'button';
        x.textContent = '✕';
        x.style.cssText = 'padding:4px 10px;border-radius:8px;border:1px solid #555;background:#2b2b3d;color:#ddd;font-size:14px;';
        x.addEventListener('click', close);
        head.appendChild(title);
        head.appendChild(x);

        var previewRow = document.createElement('div');
        previewRow.style.cssText = 'display:flex;align-items:center;gap:10px;margin-bottom:10px;';
        var preview = document.createElement('div');
        preview.style.cssText = 'width:56px;height:38px;border-radius:8px;border:1px solid rgba(255,255,255,.35);flex:0 0 auto;';
        var hexInput = document.createElement('input');
        hexInput.type = 'text';
        hexInput.value = toHex(rgb.r, rgb.g, rgb.b);
        hexInput.maxLength = 9;
        hexInput.spellcheck = false;
        hexInput.style.cssText = 'flex:1;min-width:0;padding:7px 10px;border-radius:8px;border:1px solid #444;background:#11111c;color:#eee;font-size:15px;outline:none;font-family:monospace;';
        previewRow.appendChild(preview);
        previewRow.appendChild(hexInput);

        var swatchWrap = document.createElement('div');
        swatchWrap.style.cssText = 'display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin-bottom:12px;';
        SWATCHES.forEach(function (c) {
            var sw = document.createElement('button');
            sw.type = 'button';
            sw.style.cssText = 'height:30px;border-radius:6px;border:1px solid rgba(255,255,255,.25);background:' + c + ';padding:0;cursor:pointer;';
            sw.title = c;
            sw.addEventListener('click', function () {
                var p = parseHex(c);
                if (p) { rgb = p; sync(); }
            });
            swatchWrap.appendChild(sw);
        });

        var slidersWrap = document.createElement('div');
        slidersWrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-bottom:12px;';
        function makeSlider(label, color, max) {
            var row = document.createElement('div');
            row.style.cssText = 'display:flex;align-items:center;gap:8px;';
            var lb = document.createElement('div');
            lb.textContent = label;
            lb.style.cssText = 'width:18px;flex:0 0 auto;color:' + color + ';font-weight:bold;font-size:13px;';
            var range = document.createElement('input');
            range.type = 'range';
            range.min = 0;
            range.max = max;
            range.step = 1;
            range.style.cssText = 'flex:1;min-width:0;height:26px;';
            var val = document.createElement('div');
            val.style.cssText = 'width:36px;flex:0 0 auto;text-align:right;font-size:12px;opacity:.85;font-family:monospace;';
            range.addEventListener('input', function () {
                if (label === 'R') rgb.r = clamp(parseInt(range.value, 10) || 0, 0, 255);
                if (label === 'G') rgb.g = clamp(parseInt(range.value, 10) || 0, 0, 255);
                if (label === 'B') rgb.b = clamp(parseInt(range.value, 10) || 0, 0, 255);
                sync();
            });
            row.appendChild(lb);
            row.appendChild(range);
            row.appendChild(val);
            slidersWrap.appendChild(row);
            return { range: range, val: val };
        }
        var sR = makeSlider('R', '#ff6b6b', 255);
        var sG = makeSlider('G', '#69db7c', 255);
        var sB = makeSlider('B', '#74c0fc', 255);

        var footer = document.createElement('div');
        footer.style.cssText = 'display:flex;justify-content:flex-end;gap:10px;';
        var cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.textContent = '取消';
        cancel.style.cssText = 'padding:8px 18px;border-radius:8px;border:1px solid #555;background:#2b2b3d;color:#ddd;font-size:14px;';
        var ok = document.createElement('button');
        ok.type = 'button';
        ok.textContent = '确定';
        ok.style.cssText = 'padding:8px 18px;border-radius:8px;border:none;background:#e11d48;color:#fff;font-size:14px;font-weight:bold;';
        cancel.addEventListener('click', close);
        ok.addEventListener('click', function () {
            var hex = toHex(rgb.r, rgb.g, rgb.b);
            var inp = activeInput;
            close();
            if (inp) {
                inp.value = hex;
                try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
                try { inp.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
            }
        });
        footer.appendChild(cancel);
        footer.appendChild(ok);

        panel.appendChild(head);
        panel.appendChild(previewRow);
        panel.appendChild(swatchWrap);
        panel.appendChild(slidersWrap);
        panel.appendChild(footer);
        mask.appendChild(panel);
        document.body.appendChild(mask);

        function sync(skipHex) {
            var hex = toHex(rgb.r, rgb.g, rgb.b);
            preview.style.background = hex;
            sR.range.value = rgb.r; sG.range.value = rgb.g; sB.range.value = rgb.b;
            sR.val.textContent = rgb.r; sG.val.textContent = rgb.g; sB.val.textContent = rgb.b;
            if (!skipHex) { hexInput.value = hex; }
        }
        hexInput.addEventListener('input', function () {
            var p = parseHex(hexInput.value);
            if (p) { rgb = p; sync(true); }
        });
        sync();
    }

    function close() {
        try {
            if (mask && mask.parentNode) { mask.parentNode.removeChild(mask); }
        } catch (e) {}
        mask = null;
        activeInput = null;
    }

    document.addEventListener('click', function (e) {
        var t = e.target;
        if (t && t.tagName === 'INPUT' && String(t.getAttribute('type') || '').toLowerCase() === 'color') {
            e.preventDefault();
            e.stopPropagation();
            open(t);
        }
    }, true);
})();
