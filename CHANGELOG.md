# Changelog

## 1.18.0
- 新增对话头像：左侧面板「对话头像 → 选择头像图片 / 清除头像」，图片自动缩到 ≤512px 存为 `scene.avatarImage`
- 预览区 `#dialog-avatar` 显示在 `.dialog-area` 左侧（绝对定位，宽度 150px/高 210px，object-fit contain 靠左下）；有头像时 dialog-area 加 `.has-avatar` 把角色名与对话文本右移让位；角色立绘层不动
- 头像随场景快照、草稿、工程 JSON 保存；导出（html2canvas）自动包含
- 新增 `avatar-ui.js`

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
