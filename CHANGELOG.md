# Changelog

## 2.2（修订2，未推送 GitHub）
- 增加 PNG 导出：
  - 「全部导出格式」新增「PNG图片」按钮（PNG图片 / GIF分片 / MP4视频(合) 三选一，之前 GIF/MP4 按钮其实没生效）
  - 导出按钮组新增「导出PNG图片」按钮，始终导出当前画面 PNG（不受打字机动画影响，动画开启时「导出画面」导的是 GIF）
  - 全部导出按所选格式走 performFilteredExport；PNG 走 exportMultipleAsPng（每幕一张 1920x1080 PNG）
- 排查并修复“字体偶尔异常”：
  - 编辑文本时插入/替换/删除会丢弃/截断后续的样式（formatRuns 分界缺失）→ 补回 range.end 处的原样式恢复 run
  - migrateAllProjectFormatRuns 会误删「全局样式分界 run」→ 改用 filterFormatRunsForStorage
  - 导入旧工程/旧草稿缺 fontSize/fontWeight/color 等字段 → 统一 normalizeTextFormattingFields 规范化（避免 undefinedpx / 字重残留）
  - 安卓点按钮时选区可能被收起 → 记住最近一次非空选区作兜底（对话框 + 指挥官）

## 2.2（修订）
- 修复真正原因：调大「文本大小」(A+/A-) 时「接下来的文本大小」仍停在旧值(16)，之后输入的文字被写入旧字号 run，覆盖层按 16px 渲染而输入框按 18px 渲染 → 选区/光标错位。现在改全局字号时，若「接下来的文本大小」原本跟随全局则一起更新，并把与旧全局一致的 run 同步成新字号（颜色同理）
- 载入旧草稿/工程时自动修正历史遗留的旧字号 run（归一为全局字号），已保存的对话也会恢复对齐
- 覆盖层显示时不再改选区底色，只隐藏输入框选中文字的重绘，系统选区高亮保持可见

## 2.2
- 修复选中文字样式/染色后，Android 选择高亮与可见文字错位：覆盖层改用 textarea 的计算样式（字体/字号/字重/行高/字距/换行/位置尺寸）精确对齐；覆盖层激活时禁用 textarea 选中文字重绘，避免叠字
- 顶部声明栏从第二页（应用页）移除，声明文字与「使用帮助」按钮移到欢迎页

## 2.1
- 以 v2.0 为基准，移除鸣潮模式（ming-mode 脚本/样式/图层/挂载点/飞讯/鸣潮剧本）
- 合并重复控件（ui-clean.js）：左栏唯一一套 背景/立绘/动画/对话框文本样式/指挥官设置；右栏 场景（下一句/下一幕/撤回/全部撤回/查看暂存/保存修改）+ 导出（导出按钮 + 全部导出格式/压缩打包/分辨率/质量）+ 更多设置（描边/阴影/接下来的文本格式/工程 JSON/视频字幕/视频显示 + 工具：导出日志/剧本模式）
- 删除右栏重复的「角色设置」「动画设置」、左栏重复的导出/导航/撤回按钮组、更多设置里重复的对话框/指挥官开关与文本颜色等
- 新增 ui-mobile.css：触控目标放大、面板收窄（240px）、间距收紧、滚动优化；视觉风格沿用 styles.css 不变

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
