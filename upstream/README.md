# Upstream 快照

这里保存上游原项目 [chenkei123/punishing](https://github.com/chenkei123/punishing) 的站点文件快照，方便对照与回溯。

- 上游仓库：https://github.com/chenkei123/punishing
- 快照 commit：`568acec4c68ebaa97b99715628f7bf5e03a9c89c`（2026-10-03，`Add files via upload`）
- 作者：B站 @比翼苍穹（chenkei123）
- 版权：归原作者所有；本仓库不对其重新授权
- 说明：快照未包含上游的 `*.zip`、`*.docx`、`*.bak*` 等非网页文件；原样保留 `index.html`、`script.js`、`styles.css`、`js/`、`vendor/`、`backgrounds/`、`characters/`、`ming-mode/` 等

## 本项目对上游的修改

差异补丁见 [`patches/site-files.diff`](patches/site-files.diff)（`index.html`、`script.js`、`styles.css`）。

新增的 6 个脚本（不在上游中，位于 `assets/www/`）：

| 文件 | 作用 |
| --- | --- |
| `native-bridge.js` | blob:/data: 下载拦截 → Android 保存 |
| `resource-pack.js` | ZIP 资源包导入自动识别 立绘/背景 |
| `builtin-gallery.js` | 内置立绘库 / 内置背景库弹窗 |
| `color-picker.js` | WebView 不支持 `<input type=color>` 的自绘取色器 |
| `export-decoration-fix.js` | 修复 html2canvas 不画下划线/删除线 |
| `merge-export.js` | 导出预览弹窗的合并导出 GIF/MP4 按钮 |

## 如何更新上游快照

```bash
git clone --depth 1 https://github.com/chenkei123/punishing.git /tmp/punishing
rsync -a --exclude='.git' --exclude='*.zip' --exclude='*.docx' --exclude='*.bak*' \
  --exclude='*.ps1' --exclude='*.py' --exclude='*.bat' --exclude='*.mjs' \
  --exclude='test*.js' --exclude='sync.js' /tmp/punishing/ upstream/punishing/
# 然后把站点文件同步到 assets/www（保留本项目的附加脚本与 huaxu/ → 注意合并）
```
