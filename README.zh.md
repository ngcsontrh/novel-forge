# NovelForge

[English](README.md) | [Tiếng Việt](README.vi.md) | **简体中文**

一款将网络小说转换为超轻量 **EPUB 3** 电子书（无 CSS，专为电子书阅读器优化）或纯文本 **ZIP** 压缩包的 Chrome 扩展程序。

## 支持来源

| 来源         | 域名                      |
| ------------ | ------------------------- |
| Hako / DocLN | `ln.hako.vn`, `docln.sbs` |
| TruyenFull   | `truyenfull.live`         |
| UU看書       | `uukanshu.cc`             |
| Novel543     | `novel543.com`            |
| 69書吧       | `69shuba.com`             |
| 本地 EPUB    | 直接导入本地 `.epub` 文件 |

## 主要功能

- **灵活抓取：** 提取小说元数据、分卷与章节列表；支持自定义固定延迟与随机延迟，并在遇到源站验证时支持暂停与继续。
- **完整编辑：** 编辑书名、作者、简介、标签与封面；按分卷勾选章节；直接编辑章节正文或删除章节。
- **AI 翻译：** 通过单独运行的 Novel Forge Engine 后端翻译单章或批量翻译所选章节。原始章节文本会保留，便于对照和恢复。
- **编辑历史：** 使用 IndexedDB 本地保存，支持恢复、使用当前内容覆盖已有版本或删除历史记录。
- **超轻量 EPUB 3 与 ZIP 导出：**
  - 纯 EPUB 3（`nav.xhtml`），不内嵌任何 CSS，交由电子书阅读器（Kindle、Kobo、Boox、KOReader 等）原生控制排版与主题。
  - 支持将封面缩放并压缩为 JPEG（或完全关闭封面），并可调节 ZIP 压缩级别（最高 9 级）。
  - 支持将所选章节导出为编号纯文本文件并打包为 `.zip`。
- **界面主题：** 支持浅色、深色与跟随系统。

## 安装与使用

### 从 GitHub Releases 安装（推荐）

从 [GitHub Releases](https://github.com/ngcsontrh/novel-forge/releases) 下载 `novelforge.zip` 并解压，然后打开 `chrome://extensions`，开启 **开发者模式（Developer mode）**，点击 **加载已解压的扩展程序（Load unpacked）** 并选择解压后的 `novelforge/` 目录。

后续可通过解压目录内自带的更新脚本自动更新（会对比 GitHub 最新版本号；若版本号相同，则校验 `SHA256SUMS.txt`，不一致时用 GitHub 上的版本替换本地文件）：

- **Windows：** 双击运行 `update.bat`（或执行 `powershell -ExecutionPolicy Bypass -File .\update.ps1`）
- **macOS / Linux：** 运行 `./update.sh`（可加 `--check` 仅检查不修改文件）

更新完成后，在 `chrome://extensions` 中点击 NovelForge 的 **重新加载（Reload）**。

### 从源码构建

环境要求：Node.js、`pnpm`，以及基于 Chromium 的浏览器（Chrome、Edge、Brave 等）。

```bash
pnpm install
pnpm build
```

打开 `chrome://extensions`，开启 **开发者模式（Developer mode）**，点击 **加载已解压的扩展程序（Load unpacked）** 并选择 `dist/` 目录。

## AI 翻译

NovelForge 提供扩展端集成；Novel Forge Engine 后端及其翻译模型需要单独
安装并运行。

1. 启动兼容 Novel Forge Engine API 的后端。本地后端地址示例：
   `http://127.0.0.1:5197`。
2. 在 NovelForge 中找到 **AI 翻译**，输入后端地址并点击
   **检查连接**。
3. 选择源语言、目标语言，以及支持该语言对的可用模型。
4. 翻译单章：打开章节编辑器，点击 **翻译本章**，然后保存章节。
   批量翻译：勾选要翻译的章节并点击 **批量翻译**。每批章节数可调
   整（默认：5）。
5. 导出前请保存编辑版本，以便将译文包含在导出文件中。

章节原始标题和正文会保留在编辑器中，可用于与译文对照或恢复原文。

## 开发命令

```bash
pnpm dev     # 启动开发模式
pnpm check   # 运行测试、oxlint、类型检查和生产构建
pnpm format  # 使用 Prettier 和 .editorconfig 格式化代码
```

## 许可证

Copyright (C) 2026 [Son Trinh](https://github.com/ngcsontrh)。基于 [GNU GPL v3 或更高版本](LICENSE) 许可发布。
