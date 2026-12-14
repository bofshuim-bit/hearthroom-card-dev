# 绮梦社（Hearthroom）写卡开发笔记

一份实测出来的角色卡开发参考。平台：[hearthroom.club](https://hearthroom.club)（绮梦社・AI寝物语）

> 全部结论来自 2026 年 12 月的真机探测与前端源码逆向，不是推测。
> 内容仅供学习交流，请遵守平台条款。

---

## 这是什么

这个仓库记录了一件事：**在这类「聚合式 AI 角色卡平台」上，卡到底能做什么、不能做什么。**

绮梦社把三种卡格式（酒馆 / MMD / 风月）缝合在一起，又加了自己的沙箱。网上没有文档，只能靠自己探测。这里就是把探测结果整理成的一份可复用的手册，外加一套**已经跑通的最小骨架**。

## 目录

```
SKILL.md                主文档，13 节（含 2026-12 源码级深挖）
templates/
  rules.json            只含规则的导入包
  full.json             完整包（含功能栏 + 开场白）
  preview.html          最小骨架，浏览器直接打开看效果
  mk.mjs                生成脚本
  verify.mjs            模板自检（10 项）
```

## 最近更新（2026-12-14）

新增第 13 节 **源码级深挖**（来自线上最新 bundle 的静态逆向）：

- 沙箱是跨源 iframe（`https://c{roleId}.hearthroom.club/sandbox/`），iframe 的 `sandbox` 属性与壳 CSP 原文
- 沙箱宿主 API 30+：`message.send`（含 `{tool}` 卡片工具）、`context.*`、`history.*`、`save.*`、`archive.*`、`workshop.*`、`shared.*`
- 开场页有 `window.hearthroom.fill()` / `send()`（最多 8000 字符）
- 消息里的原生指令 `data-action="set-textinput" / "append-textinput"`
- 原生 CSS 通道 `cardCss`（id 固定 `hearthroom-fengyue-inner-css`）
- 规则引擎新字段：`trimStrings`、`variants/pickRandom`、`promptOnly`、`targets/placement`
- 平台预置主题变量：`--lt-canvas-*`

## 核心结论速览

### 两个维度，别混

```
format:   fengyue | tavern | mmd          ← 卡从哪来
pageMode: classic | immersive | sandbox   ← 聊天页怎么渲染
```

建卡页那三个 tab 只是**导入入口**；不选任何格式直接填字段，写出来的就是本站自建卡（`format:"fengyue"`）。

### 硬上限（界面实测）

| 项 | 值 |
|---|---|
| 规则条数 | 1000 |
| 单条替换 | 512 KB |
| 功能栏 | 4000 字 |
| 整份规则 | 32 MB |
| 角色名称 | 60 字 |

比 MMD 宽 25 倍——整张卡可以合成两三条规则。

### 传统 vs 沙箱

| 项 | 传统 | 沙箱 |
|---|---|---|
| origin | `hearthroom.club` | `c105090.hearthroom.club` 子域 |
| 是否 iframe | 否 | **是**（跨源） |
| CSS 变量 | 539 | 480 |
| 样式表 | 27 | 2 |
| 能力 | 完全一致 | 完全一致 |

**沙箱是把整个聊天页搬进跨源 iframe，卡代码也跟着进去，DOM 照样能操作。现有卡原样能跑，不用二选一。**

### 能力清单（99 项实测全过）

- **JS**：ES2020 全支持，含私有字段 `#`、可选链、动态 `new Function`
- **存储**：localStorage 约 5MB
- **绘图**：Canvas 2D / WebGL2 / OffscreenCanvas / WebAudio
- **CSS**：`backdrop-filter` / `clip-path` / `conic-gradient` / `:has()` 全支持
- **性能**：建 2000 节点 1.5ms（普通安卓 5–20ms）
- **注意**：`prefers-color-scheme` 实测是**亮色**

## 三个最容易踩的坑

### 1. 发送不出去

自己造输入框 → 写进平台框 → 模拟点发送键，这条路**走不通**。程序化的 click / 指针 / 触摸 / Enter 全都不触发发送。

正解是**把原生输入区整个搬进你的层里**：

```js
slot.appendChild(platformInputArea);   // DOM 移动保留所有事件监听
```

用户点的就是平台自己的发送键，一切都是原生行为。

### 2. 流式生成时闪烁

三个源头一起治：

| 源头 | 修法 |
|---|---|
| 层被反复重建 | build 守卫判断 `parentNode`，**不要用 `body.contains`** |
| 消息整体重绘 | 增量更新，只改变化那条的 `textContent` |
| 无谓的移动 | 挂载加守卫，尺寸对了就早退 |

### 3. 状态栏不出现

部分模型（实测 Gemini 3.8 Flash）走 **`submit_reply` 工具调用**出稿，回复被拆成多个字段，状态栏有独立字段 `tail_panel`。只写「正文末尾输出」的协议在这些模型上会失效。

人设里必须写**双通道协议**：走工具就填 `tail_panel`，不走就放正文末尾。

## 快速开始

```bash
cd templates
node mk.mjs        # 生成 rules.json / full.json / preview.html
node verify.mjs    # 10 项自检
```

然后：

1. 绮梦社新建卡（自建通道，不选任何导入格式）
2. 「显示 → 设置正则 → 导入」→ `rules.json`
3. 功能栏填 `【XXSTYLE】【XXSCRIPT】`
4. 保存 → 进入对话

状态栏容器会自动插在每条带数据块的消息前面，**开场白不用放任何标记**。

## 免责声明

- 本仓库是**技术笔记**，不是平台官方文档，也不代表平台立场。
- 部分结论来自前端源码阅读，仅用于理解机制、排查自己的卡。
- 请勿用于绕过平台限制、批量爬取或任何违反平台条款的行为。

## License

MIT
