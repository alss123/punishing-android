# Changelog

## 2.1
- 彻底精简界面（simple-ui.js）：移除欢迎页/声明栏/帮助；左栏只留 背景 / 内置背景库 / 角色立绘 / 内置立绘库 / 场景 / 指挥官；右栏只留 对话文本 / 动画 / 导出 / 工程 JSON
- 移除鸣潮模式：删除 ming-mode/、ming-script-automation.js、bottom-export-bar.js，index.html 清理全部 ming 引用与图层；同时移除新手教程/剧本模式/分屏脚本加载器
- 对话文本颜色/大小/斜体/加粗/下划线/删除线/选中样式/选中颜色/对齐 从「更多设置」搬到右栏「对话文本」；指挥官大小/对齐搬到左侧「指挥官对话」；分辨率移入导出区
- 移除 deploy.js / updatenotice.js / tutorial.js / script-automation.js

## 2.0
- 选中文字单独染色：styleSpans 支持 color 覆盖（与加粗/斜体/下划线/删除线一起），对话框与指挥官各有一个「选中文字颜色」色块，选中的文字点色块即可单独改色；「清除」同时清掉颜色与字形样式
- 版本号改为 2.0（versionCode 22）

## 1.20.0
- 选中文字单独加粗/斜体/下划线/删除线（对话框）：新增 `styleSpans` 区间覆盖（与颜色/字号 formatRuns 独立），文本框选中文字后点「选中文字样式」B/I/U/S/清除
- 指挥官对话框独立的选中文字样式：`scene.commanderStyleSpans` + `#commander-formatted-overlay` 覆盖层（含全局样式与逐字覆盖），B/I/U/S/清除按钮在左侧「指挥官设置」
- `buildStyledSpanHTML` 统一按逐字符生成 HTML（对话框/指挥官共用，含 import 覆盖与字号颜色）
- 文本编辑自动平移/裁剪 styleSpans；对话框/指挥官文本输入、addDialog、pushInputAsDialogIfNeeded、migrateAllProjectFormatRuns 已接入
- 导出：`_exportUseOverlay` 带 styleSpans；export-decoration-fix 在指挥官覆盖层显示时跳过临时 div
- 修复对话框文本底部「文本对齐」附近按钮布局（无变化）

## 1.19.0
- 移除 ZIP 资源包导入功能：删除 `resource-pack.js` 与 index.html 引用（立绘/背景已内置，不再需要导入）
- 底部导航移除多余的「导出」按钮（`bottom-export-bar.js` 只创建/挂载「全部导出」；右侧面板导出按钮保留）
- 对话框文本样式：左面板新增「对话框文本样式」区（斜体/加粗/下划线/删除线，独立于指挥官文本），与「更多设置 → 文本设置」里原有的对话框开关双向同步
- 「更多设置」里对话文本开关标签改为「对话框文本斜体/加粗/下划线/删除线」，以免与指挥官文本混淆

## 1.17.0
- 修复合并 GIF 不是动图：合并导出复用单画面 GIF 的字帧/滑入帧生成（`exportGIFToBlob(sceneIndex, fastMode, sharedGif)`），逐画面追加到同一个 GIF 后统一编码
- 新增合并导出 MP4（`exportMergedMp4FromScenes` 复用）与 GIF（`exportMergedGifFromScenes`）；入口在「导出预览」弹窗底部「合并为 GIF / 合并为 MP4」

## 1.16.0
- 「导出预览」弹窗新增合并导出栏（勾选的画面 → 一个 GIF 或一个 MP4）
- 新增 `merge-export.js`

## 1.15.0
- 修复导出图不显示下划线：新增 `export-decoration-fix.js` 包装 `window.html2canvas`，导出时把 textarea 文本切到 div 覆盖层（html2canvas 会给 div 文本节点画 text-decoration）；指挥官文本同样处理
- 新增删除线开关（`dialog.strike` / `commander.strike`），与下划线可叠加

## 1.14.0
- 新增 加粗、下划线 开关（对话文本 / 指挥官文本，左侧与更多设置双向同步）

## 1.13.0
- 新增斜体开关（`dialog.italic` / `commander.italic`）

## 1.12.0
- 移除对话框底色（bgColor）功能
- 左侧「指挥官设置」改为「指挥官文本颜色」入口，与更多设置同步

## 1.11.0
- 指挥官对话框恢复原尺寸（只改样式与字体：白底黑字直角框、无边框无圆角、sans-serif）
- 默认字号恢复 14px、上限 24px

## 1.10.0
- 指挥官对话输入框改为白色直角样式（对齐游戏内截图）
- 新增 `color-picker.js`：WebView 不支持 `<input type=color>`，统一自绘取色面板（色块 + RGB + hex）

## 1.9.0
- 内置剧情背景 1681 张（`assets/www/huaxu/bg`），左侧「内置背景库」按钮：搜索 / 点选即应用为当前场景背景

## 1.8.0
- 移除「动态立绘」分类，206 张并入「剧情立绘」（共 2198 张）

## 1.7.0
- 内置立绘素材包 2297 张（剧情 1992 / 动态 206 / 角色大图 99），「内置立绘库」按钮：分类 / 搜索 / 懒加载 / 点选入场景
- 构建期生成 `_sizes.json`，启动不再逐个读取资源

## 1.6.0
- 修复导出画面不进相册：拦截带 download 属性的 `data:` 链接（canvas.toDataURL）并转为保存请求

## 1.5.0
- 导出按类型保存：图片 → `Pictures/战双二创`，视频 → `Movies/战双二创`，其它 → `Download/战双二创`；MIME 归一化

## 1.4.0
- 修复退出重进后导入内容丢失：本地服务固定端口 47653（同源），导入后主动 markDirty/flushDraft，退出/切后台 flush

## 1.3.0
- 新增 ZIP 资源包导入：自动识别 立绘 / 背景，可逐项改分类
- 新增 `resource-pack.js`

## 1.2.0
- 替换应用图标（多密度圆角图标）

## 1.1.0
- 强制横屏（sensorLandscape），视口 1280 缩放适配
- 启动崩溃兜底：屏幕显示堆栈 + 崩溃日志文件；资源服务后台线程启动

## 1.0.0
- 首次打包：离线站点（assets/www）+ 本地 127.0.0.1 服务 + WebView 壳
- 导出保存、文件选择、JS 弹窗/确认/输入框
