# 战双二创 · Android 离线版（Punishing Erchuang Android）

把 [chenkei123/punishing](https://github.com/chenkei123/punishing)（战双帕弥什 剧情二创制作网站）封装成 Android 离线应用的工程（已移除鸣潮模式）：内置全部站点文件、立绘素材与场景背景，横屏使用，导出直接进相册。

> ⚠️ **非官方同人工具**：本项目与库洛游戏（Kuro Games）及《战双帕弥什》《鸣潮》官方无关；字体/立绘/背景等游戏素材版权归库洛游戏所有，仅供学习交流与二创创作，禁止商用。详见 [DISCLAIMER.md](DISCLAIMER.md)。

## 功能

- **完全离线**：站点全部页面/脚本内置在 `assets/www`，由 APK 内 127.0.0.1 固定端口（47653）的本地 HTTP 服务提供，不依赖网络
- **横屏适配**：锁定 `sensorLandscape`，页面视口固定 1280 宽整体缩放到手机，支持双指缩放
- **简洁界面（v2.1）**：左栏 = 背景 / 立绘 / 场景 / 指挥官；右栏 = 对话文本 / 动画 / 导出 / 工程；移除鸣潮模式、欢迎页、声明栏、功能搜索、导出日志、剧本模式、新手教程、视频字幕/显示设置、描边/阴影、更多设置杂项
- **底部导航栏**：仅保留「全部导出」（原「导出」按钮已移除，右侧面板已有各导出按钮）
- **内置资源库**
  - 内置立绘库 2297 张（剧情立绘 2198 + 角色立绘大图 99），分类 / 搜索 / 懒加载 / 点选即入场景
  - 内置背景库 1681 张（剧情背景），搜索 / 点选即应用为当前场景背景
- **指挥官对话**：输入框改为白底黑字直角样式；文本颜色在左侧「指挥官设置」可直接改
- **文本样式**：对话文本、指挥官文本各自独立支持 斜体 / 加粗 / 下划线 / 删除线（左面板「对话框文本样式」与更多设置双向同步）
- **选中文字单独样式/染色**：在对话框里选中某几个字 → 更多设置「选中文字样式」B/I/U/S/清除 按钮，以及「选中文字颜色」色块；指挥官对话框同样在左侧「指挥官设置」有独立的一套；两套 styleSpans（含 color）分开存储，可随草稿/工程 JSON 保存并随导出渲染
- **自定义取色器**：Android WebView 不支持 `<input type=color>`，统一拦截并弹出取色面板（40 色块 + RGB 滑条 + hex 输入）
- **导出**
  - 图片（PNG/GIF）→ `Pictures/战双二创`，视频（MP4/WEBM）→ `Movies/战双二创`，其它 → `Download/战双二创`，相册正常读取/删除
  - 修复 `data:` URL 导出（导出画面 PNG 等）无文件
  - 修复导出图不显示下划线/删除线（html2canvas 的 textarea 分支不画 text-decoration）
  - **合并导出**：导出预览弹窗中把勾选的多个画面合成一个 GIF（逐画面打字机/滑入动画帧）或一个 MP4
- **草稿/资源持久化**：固定端口保证同源，IndexedDB 草稿跨启动恢复；退出/切后台自动 `flushDraft()`
- **文件选择**：SAF 选择图片/视频/工程 JSON

## 下载与使用

1. 在 Releases（或 Actions 的 artifact）下载最新 `战双二创-*.apk`，或自行构建（见下）
2. 安装后桌面图标「战双二创」；打开直接进入创作页
3. 首次启动需要约 1 秒索引资源（已用构建期生成的 `_sizes.json` 优化）
4. 上次有草稿时站点会提示「检测到上次未完成的草稿，确定恢复？」点确定即可
5. 内置立绘库 / 内置背景库按钮在**左侧面板顶部**；资源包导入（ZIP）也在同一位置

> 数据目录：WebView 数据（草稿 IndexedDB / localStorage）保存在应用私有目录；导出的文件保存在公共相册目录。

## 目录结构

```
AndroidManifest.xml          APK 清单（包名 io.github.chenkei123.punishing）
build.sh                     打包脚本（aapt1 + javac + d8 + zipalign + apksigner）
src/                         Android 源码
  .../MainActivity.java      WebView 壳、文件选择、导出保存（MediaStore）、草稿 flush
  .../LocalAssetsServer.java 本地静态服务 + POST /__save 保存接口 + _sizes.json 索引
  .../App.java, CrashLog.java 崩溃日志（下载/战双二创/战双二创-crash-*.txt）
res/                         图标与字符串
assets/www/                  站点文件（上游站点 + 本项目改动）
  native-bridge.js           blob:/data: 下载拦截 → 原生保存
  builtin-gallery.js         内置立绘库 / 内置背景库弹窗
  color-picker.js            自定义取色器
  export-decoration-fix.js   修复 html2canvas 不画下划线/删除线
  merge-export.js            导出预览弹窗的「合并为 GIF/MP4」按钮
  huaxu/                     内置素材（story / big / bg + manifest.json）
upstream/
  punishing/                 上游站点原始快照（chenkei123/punishing @ 568acec）
  patches/site-files.diff    对上游 index.html / script.js / styles.css 的改动
ci/build-apk.yml             GitHub Actions 自动打包示例（复制到 .github/workflows/ 即可启用）
DISCLAIMER.md                叠甲声明（必读）
LICENSE / CHANGELOG.md
```

## 构建

当前环境（Ubuntu 24.04 arm64，无 Android Studio）用到的工具链：

```bash
sudo apt-get install -y openjdk-17-jdk-headless aapt apksigner zipalign unzip python3 android-sdk-platform-23
# aapt1 需要旧版 android.jar（API 23）才能链接资源；javac/d8 用 API 35
mkdir -p /tmp/android && cd /tmp/android
curl -LO https://dl.google.com/android/repository/build-tools_r35_linux.zip && unzip -q build-tools_r35_linux.zip -d bt
curl -LO https://dl.google.com/android/repository/platform-35_r01.zip && unzip -q platform-35_r01.zip -d plat
cd -
./build.sh
```

- `build.sh` 会自动生成 `assets/www/_sizes.json`、编译 `src/`、打包 `assets/`（webp 不压缩存储）、签名
- 没有 `keystore.jks` 时会用 `KEYSTORE_PASS`（默认 `chenkei123`）自动生成；可用环境变量 `AJ35 / AJ23 / D8_JAR / KEYSTORE / KEYSTORE_PASS / KEY_ALIAS / OUT_NAME / OUT_DIR` 覆盖
- Windows 上请用 WSL；GitHub Actions 会自动构建并上传 artifact（示例见 `ci/build-apk.yml`，启用时复制到 `.github/workflows/build-apk.yml`）

## 上游与改动

- 上游站点：<https://github.com/chenkei123/punishing>（B站 @比翼苍穹 制作），快照在 `upstream/punishing/`
- 对上游的改动集中在 `index.html`、`script.js`、`styles.css`，差异见 `upstream/patches/site-files.diff`；新增的 6 个 JS 见上表
- 第三方库（原样使用）：[html2canvas](https://html2canvas.hertzen.com/)、[gif.js](https://github.com/jnordberg/gif.js)、[JSZip](https://stuk.github.io/jszip/)
- 素材：`huaxu_角色立绘.zip` / `huaxu_剧情背景.zip`（社区整理），游戏《战双帕弥什》《鸣潮》© 库洛游戏

## 声明

本项目仅用于二创制作与学习交流，非官方工具；所有游戏素材版权归库洛游戏所有，如有侵权请联系删除。详见 [DISCLAIMER.md](DISCLAIMER.md)。

## License

- 本仓库新增的封装代码与修改脚本：MIT（见 [LICENSE](LICENSE)）
- 上游站点代码：版权归原作者 `chenkei123` 所有，未附带许可证，请遵守上游约定
- 游戏素材：© 库洛游戏，不在 MIT 许可范围内

## 更新日志

见 [CHANGELOG.md](CHANGELOG.md)。
