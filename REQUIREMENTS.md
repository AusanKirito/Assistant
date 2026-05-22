# HT_Assistant — 需求文档

## 产品概述

HT_Assistant 是一款桌面悬浮窗形态的个人工作助手，提供 AI 对话、本地文件管理、日程待办等日常工作辅助能力。先供个人使用，后续推广至全公司。

**核心交互**：
- 桌面悬浮小窗，可拖拽移动，始终置顶
- 全局快捷键唤起/隐藏（默认 `Alt+Space`）
- 系统托盘常驻，右键菜单快速操作
- 窗口大小可调节

## 目标用户

| 阶段 | 用户 | 规模 |
|------|------|------|
| V1.0 | 作者本人 | 1 人 |
| V2.0 | 公司全员 | N 人 |

## 功能需求

### 1. AI 对话聊天（核心）

- 多轮对话，支持上下文理解
- 支持多家 AI API 接入（OpenAI / Anthropic / 国内模型等，兼容 OpenAI 格式）
- API 配置独立：支持随时在设置中修改 API 地址、Key、模型名称，无需重启
- 对话历史本地存储，支持搜索和删除
- 支持 Markdown 渲染、代码高亮
- 支持流式输出（打字机效果）
- 支持语音输入（V1.1）
- 支持图片理解 / 多模态（V1.1）
- 对话可导出为 Markdown

### 2. 本地文件管理

- 浏览本地目录结构
- 文件搜索（按名称）
- 文件预览（文本、代码等常见格式）
- 文件操作：复制、移动、重命名、删除
- 最近访问文件列表
- 与 AI 对话联动：可拖入文件让 AI 分析

### 3. 日程与待办管理

- 创建、编辑、删除待办事项
- 支持优先级、截止日期、标签
- 每日/每周视图
- 数据本地存储（SQLite）

### 4. 系统能力

- 全局快捷键唤起
- 系统托盘最小化
- 开机自启（可配置）
- 主题切换（亮色/暗色/跟随系统）
- 多语言支持（中/英）
- 自动更新（V2.0）

## 技术架构

| 层级 | 技术 |
|------|------|
| 桌面框架 | Electron |
| 前端 UI | React 18 + TypeScript |
| 样式 | Tailwind CSS |
| 状态管理 | Zustand |
| 本地数据库 | sql.js (SQLite WASM) |
| AI 集成 | 原生 HTTP + SSE 流式（兼容 OpenAI 接口） |
| 打包 | electron-builder |

## AI API 配置

- 支持配置多个 Provider，对话时可切换
- 兼容 OpenAI 接口格式的任何 API
- API Key 明文存储在本地数据库（后续可加固）
- 所有模型使用云端 API，不部署本地模型

## 项目结构

```
HT_Assistant/
├── package.json
├── index.html
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.js
├── postcss.config.js
├── scripts/
│   ├── dev-main.js
│   └── build-main.js
├── src/
│   ├── main/           # Electron 主进程
│   │   ├── index.ts
│   │   ├── window.ts
│   │   ├── tray.ts
│   │   ├── shortcuts.ts
│   │   ├── database.ts
│   │   ├── ipc-handlers.ts
│   │   └── file-manager.ts
│   ├── preload/
│   │   └── index.ts
│   ├── renderer/        # React 渲染进程
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── Chat/ChatView.tsx
│   │   │   ├── FileManager/FileManagerView.tsx
│   │   │   ├── Todo/TodoView.tsx
│   │   │   └── Settings/SettingsView.tsx
│   │   ├── stores/
│   │   │   ├── chatStore.ts
│   │   │   ├── todoStore.ts
│   │   │   └── settingsStore.ts
│   │   └── styles/
│   │       └── index.css
│   └── shared/
│       ├── types.ts
│       └── constants.ts
└── resources/
```

## 待开发

- [ ] 语音输入
- [ ] 图片理解（多模态）
- [ ] 打包安装程序
- [ ] 自动更新
- [ ] 公司内网 AI 网关（V2.0）
