---
name: hearthroom-card-dev
description: 绮梦社（hearthroom.club）写卡开发记忆。做绮梦社/寝物语的卡，或问"这平台能跑什么""传统还是沙箱""同层卡怎么做""发送发不出去"时加载。含两维度模型（format×pageMode）、实测硬上限、实测选择器、99 项能力清单、同层卡架构、托管原生输入区、防闪烁、tail_panel 状态栏协议、排错速查。
---

# 绮梦社写卡开发记忆（hearthroom.club）

> 全部结论来自 2026-12 真机实测 + 前端源码逆向，不是推测。
> **2026-12-15 已对照官方开源仓库校正**（见第 20 节）。

---

## 0. 两个维度，别混

```js
format:   "fengyue" | "tavern" | "mmd"     ← 卡从哪来（导入入口）
pageMode: "classic" | "immersive" | "sandbox"  ← 聊天页怎么渲染（显示选项）
```

**建卡页那三个 tab（酒馆角色卡 / MMD 三件套 / 风月·RiliAI）只是导入入口。不选就直接进本站自己的编辑器，写出的是 `format:"fengyue"`。**

自建卡默认值：`{pageMode:"sandbox", format:"fengyue", statusbar:"", lowered:false}`

---

## 1. 两条铁律

1. **功能栏默认是空的**。新建卡 `statusbar:""`，导入 MMD JSON 时也会被清空。标记必须自己填进去。
2. **开场白和功能栏是两处**。开场白一定会渲染；功能栏是顶部固定区块，也会被规则展开。

---

## 2. 硬上限（界面显示 + 源码常量）

| 项 | 值 | 出处 |
|---|---|---|
| 规则条数 | **1000** | 界面 `5 / 1000 条` |
| 单条替换 | **512 KB** | 界面 `29.0 / 512 KB` |
| 替换告警线 | 256 KB | 源码常量 |
| 功能栏 | **4000 字** | 界面 `19 / 4000` |
| 整份规则 | 32 MB | 界面 `0.1 / 32 MB` |
| 规则名 | 40 字 | 源码 |
| 匹配式 | 1000 字 | 源码 |
| 角色名称 | 60 字 | 界面 `0 / 60` |
| 角色设定 | 运行时下发 | 前端无硬编码，靠实测 |
| 世界书条目 | 建议 ≤3000 字/条 | MMD 同源经验 |

**比 MMD 宽 25 倍**（512KB vs 20000 字），整卡可以合成两三条规则。

---

## 3. 选择器（真机实测，2026-12）

```js
输入框： textarea.uni-textarea-textarea
        < .uni-textarea-wrapper < .chatMsgTextarea
发送键： div.btn-icon.lt-send[data-chat="send"]
消息：  .mes_text / .mes_text.content / .content.left
条目：  .item（AI 的是 .item.Ai）
滚动：  .canvas-root.chat

平台按钮 .shortcut-btn：模型 / 回复偏好 / 用户人设 / 长期指令 / 笔记 / 对话存档
输入工具 .chat-input-tool-btn：粘贴 / 清空
```

### 发送键源码结构（关键）

```js
class: ["btn-icon lt-send", "is-" + sendState]
"data-chat": "send"
tabindex: "0"
onMousedown: prevent
onClick: kt
onKeydown: withKeys(kt, ["enter"])
```

- `is-send` = 可发送；`is-send-disabled` = 禁用
- **`is-send-disabled` 只是 CSS 类，不是 `disabled` 属性**，不要用它过滤按钮
- 有 `tabindex="0"`，可以 focus + Enter

---

## 4. 传统 vs 沙箱（真机对照）

| 项 | 传统（classic） | 沙箱（sandbox） |
|---|---|---|
| origin | `hearthroom.club` | `c105090.hearthroom.club`（每卡一号） |
| 是否 iframe | 否（顶层） | **是**（跨源，读不了 parent.location） |
| `.topTabbar` / `.lt-send` / `.mes_text` / `.item` | 有 | **都有**（在 iframe 内部） |
| CSS 变量 | 539 | 480 |
| 样式表 | 27 | **2** |
| 节点总数 | 772 | 266 |
| JS/存储/绘图/CSS 能力 | 完全一致 | 完全一致 |
| 函数调用出稿 | 有（部分模型） | 有 |

**结论：沙箱是把整个聊天页搬进跨源 iframe，卡代码也跟着进去，DOM 照样能操作。现有卡原样能跑，不用二选一。**

沙箱的 iframe 通信协议（开场页用）：

```js
宿主 → iframe: {type:"hearthroom:opening-theme", css}
              {type:"hearthroom:opening-macros", macros:{user,char}}
iframe → 宿主: {kind:"height"} / {kind:"send", text} / {kind:"fill", text}
```

调试优先用**传统**：样式表 27 张比 2 张好排查。

---

## 5. 能力清单（99 项实测全过）

| 类 | 结论 |
|---|---|
| **JS** | ES2020 全支持：箭头/模板串/解构/可选链 `?.`/空值合并 `??`/BigInt/Proxy/async/生成器/类私有字段 `#`/动态 `new Function`/`eval` |
| **存储** | localStorage **约 5MB**、sessionStorage、IndexedDB、Cookie |
| **网络** | fetch / XHR / WebSocket / EventSource / sendBeacon |
| **绘图** | Canvas 2D / WebGL / WebGL2 / OffscreenCanvas / WebAudio / SpeechSynthesis |
| **CSS** | 变量 / keyframes / **backdrop-filter** / clip-path / conic-gradient / aspect-ratio / grid / sticky / scroll-snap / **:has()** / 竖排 |
| **设备** | vibrate / clipboard / execCommand / requestFullscreen / Notification / geolocation |
| **观察器** | MutationObserver / IntersectionObserver / ResizeObserver / rAF |
| **性能** | **建 2000 节点 1.5ms**（普通安卓 5–20ms）→ 界面随便堆 |
| **环境** | `prefers-color-scheme` 实测是**亮色** → 深色卡要自己做主题，别指望平台变量 |

---

## 6. 同层卡架构（核心）

**目标：整站搬进一层——看消息、发消息、换模型、清空、人设，全在自己层里。**

### 6.1 挂载点必须统一

```js
U.mount = function(node){
  var host = document.getElementById('hrx-host');
  if(!host){
    host = document.createElement('div');
    host.id = 'hrx-host';
    host.style.cssText = 'position:static';
    document.documentElement.appendChild(host);   // 挂 html，不挂 body
  }
  host.appendChild(node);
};
```

**为什么**：`body` 若有 `transform`，会创建层叠上下文 → body 内元素的 z-index 只在 body 内比较 → 挂在 html 下的层会把整个 body 压住，侧栏/粒子全都看不见。

**所有 UI 都走同一个 mount**：层、侧栏、眼睛、抽屉、弹层、提示、toast。

### 6.2 z-index 层级表

```
平台页面            auto
层内粒子            absolute 0
同层 view           fixed 7900
侧栏 rail / 眼睛     7960
遮罩 mask           7969
抽屉 panel          7970
弹层 modal          7980
提示 toast          7990
更多面板 sheet      7995
平台弹窗            999980（平台自己的，最高）
```

### 6.3 层要强制铺满

`position:fixed` 会被祖先的 `transform` 困住，导致盖不满。做法：

```css
.hrx-view{
  position:fixed !important;
  top:0 !important; left:0 !important;
  right:auto !important; bottom:auto !important;   /* 不用 inset:0 */
  width:100vw !important; height:100vh !important;
  transform:none !important;
}
```

```js
/* 每 1.6 秒自检，尺寸不对就用 px 强设 */
if(Math.abs(r.width - innerWidth) > 4){ view.style.width = innerWidth+'px'; ... }
```

### 6.4 build 守卫

```js
if(view && view.parentNode) return view;        // ✅
// 不要用 document.body.contains(view) —— 层在 #hrx-host 下，永远 false
```

**用 `body.contains` 会导致每次都重建新层，旧层不删，层叠闪烁。**

### 6.5 防闪烁（流式生成）

三个源头一起治：

| 源头 | 修法 |
|---|---|
| 消息镜像整体重建 | **增量更新**：数量不变时只改变化那条的 `textContent`，DOM 节点不动 |
| 同步太频 | 生成中 220ms，空闲 90ms |
| 层被反复移动/重建 | mount 加守卫；build 判断 `parentNode` |

```js
if(msgBox.children.length === list.length && mirror.length === list.length){
  逐条比对，只改变化那条的 bubble.textContent
  return;                    // 不重建
}
// 数量变了才重建
```

自动滚动只在用户本来贴底时执行：

```js
var atBottom = msgBox.scrollHeight - msgBox.scrollTop - msgBox.clientHeight < 80;
```

---

## 7. 托管原生输入区（发送问题的正解）

### 7.1 为什么不能代理

自己造输入框 → 写进平台框 → 模拟点发送键，**中间隔两层，任何一环断了就发不出去**。实测：写入成功（文字躺在原生框里），但程序化 click / 指针序列 / 触摸 / Enter 全都不触发发送。

### 7.2 正确做法：把原生输入区整个搬进来

```js
function findInputArea(){
  var start = document.querySelector('.lt-send') ||
              document.querySelector('.chatMsgTextarea, textarea.uni-textarea-textarea');
  if(!start) return null;
  var n = start, best = null;
  while(n && n !== document.body){
    if(n.querySelector && n.querySelector('textarea') &&
       /chat-bottom|composer|input-scale|chat-input|composer-scope/i.test(String(n.className||''))){
      best = n;                       // 取最大的那个包含 textarea 的容器
    }
    n = n.parentElement;
  }
  return best;
}

/* 搬 */
if(!area.__hrxHome) area.__hrxHome = {parent: area.parentNode, next: area.nextSibling};
slot.appendChild(area);

/* 归还（关层时） */
home.next && home.next.parentNode === home.parent
  ? home.parent.insertBefore(area, home.next)
  : home.parent.appendChild(area);
```

**DOM 移动保留所有事件监听，Vue 组件察觉不到。用户点的就是平台自己的发送键。**

### 7.3 必须做的事

| 项 | 做法 |
|---|---|
| 归还 | 记住 `parentNode` + `nextSibling`，关层时塞回去 |
| 巡检 | 每 1.6 秒查槽是否空了，空了补搬；**每秒最多一次** |
| 兜底 | 搬不过来就显示自建输入框 |
| 样式 | 强制 `position:relative`、去边框背景 padding |
| 宽度 | `width:100% !important; max-width:100% !important` |

---

## 8. 状态栏协议（含 tail_panel）

### 8.1 平台的函数调用出稿

部分模型（实测 Gemini 3.8 Flash）走 **`submit_reply` 工具调用**，回复分字段提交：

```
submit_reply({
  正文…,
  tail_panel: ""        ← 结尾状态栏专用字段
})
```

**教训**：只写「正文末尾输出数据块」的协议，在这些模型上会失效——它会把 `tail_panel` 留空。

### 8.2 双通道写法（必须写进人设）

```
输出结尾状态栏时：
- 若使用输出工具（submit_reply 等）提交回复，把状态栏写进 tail_panel 字段；
- 若直接输出正文，把状态栏放在正文最末。
两种通道只走一种，不要重复。
```

### 8.3 状态栏容器自动插入

不要让人手动放标记。用规则匹配数据块首键：

```
匹配 /\[#期=/   →   <div class="hud"></div>[#期=
```

这样 AI 每轮吐数据时，前面自动出现容器；没有数据的消息不会有空壳（`:empty{display:none}`）。

配合隐藏规则：

```
匹配 /\[#([^=\[\]#]+)=([^\[\]#]+)#?\](?:[ \t]*\r?\n)*/gi
替换 <span class="z-live-data" style="display:none">[#$1=$2#]</span>
```

**注意**：数据隐藏规则要把尾部换行吃掉（`(?:[ \t]*\r?\n)*`），否则消息里留空白行。

---

### 8.4 怎么确认当前模型走不走工具调用

**判据只有一个：页面 DOM 里能不能搜到 `[#`。**

| 现象 | 判断 |
|---|---|
| 搜到 `[#期=…` | 数据在正文里 → 不走工具，或走了但把数据写进了正文 |
| 搜不到，但 AI 说"输出状态栏了" | 走了工具，数据落在 `tail_panel` 或根本没提交 |

**三步实操（一分钟）**

1. 发一句：**「只输出状态栏数据块，不要写剧情，不要调用工具」**
2. AI 回完后打开探测页，看 **「数据解析 · 键数」**
   - 键数 > 0 → 数据读到，协议通
   - 键数 = 0 → 数据没进 DOM
3. 键数 = 0 时，再问一句：**「刚才的状态栏写在哪了？是 tail_panel 字段吗？」**

第 3 步最有用——AI 会自己解释。实测原话：

> 我在调用输出工具 `submit_reply` 时，把用于专门存放结尾状态栏的 `tail_panel` 字段留空了（只填了 `""`），而又误把剧情正文继续写了进去。

这句话一次说清了三件事：工具叫 `submit_reply`、字段叫 `tail_panel`、留空的表现是状态栏消失。

**已验证**：Gemini 3.8 Flash 走 `submit_reply`。
**未验证**：其它模型是否也走、有没有开关能关掉——遇到再补，不要在这条上编结论。

### 8.5 防御性写法（让协议两种都活）

人设里除了双通道，再加一句兜底，防 AI 两头都不写：

```
如果这一轮既没填 tail_panel，也没在正文末尾写数据块，
下一轮必须先把上一轮的状态补上，再继续剧情。
```

这样即使模型偶尔犯懒，也能自愈，不会连续几轮空状态栏。

## 9. 世界书与人设

与 MMD 同源，可直接沿用：
- 世界书 JSON：`{entries:{N:{comment≤20字, disable, constant, position:1, role:0, depth:4, order, probability:100(数字), key:"[]", keysecondary:"[]", content≤3000字, uid}}}`
- 人设 txt：六段结构

**注意导入损耗**：实测 MMD 世界书 79 条导入后只剩 68 条，长条目可能被截或字段不兼容。**导入后要去世界书页数一遍。**

---

## 10. 排错速查

| 症状 | 原因 | 修法 |
|---|---|---|
| 面板出现了但按钮点不动 | 规则展开的 DOM 与脚本不在同一层（开场白沙箱） | 标记放开场白或功能栏，别放消息内部 |
| 什么都没有 | 功能栏标记被清空 | 手动填功能栏 |
| 标记原样显示 | 规则没导入 / 匹配串写错 | 规则页「测试」贴一段验证 |
| 标记消失但没面板 | 替换内容被清洗 | 只用 div/span，别用 section/aside/header |
| 有面板但脚本不跑 | `<script>` 闭合标签被转义成 `<\/script>` | 直接用 `</script>`，交给 JSON 转义 |
| 层盖不满屏 | 祖先有 transform | 挂 `#hrx-host`（html 下）+ px 强设尺寸 |
| 侧栏看不见 | z-index 低于层 | 侧栏 7960 > 层 7900 |
| 点平台按钮闪回 | 隐藏自己让弹窗出现 | 不隐藏，把平台弹窗 z-index 提到 999995 |
| 发送不出去 | 程序化点击无效 | **托管原生输入区** |
| 点发送弹"无法读取剪贴板" | 候选里混进了「粘贴」按钮 | 加黑名单：粘贴/清空/复制/模型/设置… |
| 流式生成时闪烁 | 层被重建 / 消息整体重绘 | build 判断 `parentNode`；消息增量更新 |
| 状态栏不出现（Gemini） | 走了 `submit_reply`，`tail_panel` 留空 | 人设里写双通道协议 |
| 世界书少了条目 | 导入损耗 | 数一遍，补齐 |

---

## 11. 交付清单

```
□ 规则 JSON（只含 regex_scripts）+ 完整包（含 statusbar/beginning）双份
□ 功能栏标记写清楚（默认会被清空，要提示用户手动确认）
□ 开场白：纯文本；状态栏宿主靠规则自动插
□ 人设：含双通道状态栏协议
□ 世界书：导入后数字条目
□ 自检：无反引号、<script>/<style> 配对、单条 < 512KB
□ 内置探测页：选择器 + 发送诊断 + 实测发送
```

---

## 12. 构建纪律

```bash
# 模块化：css/ 与 js/ 分开，build 时拼接
node build.mjs        # CSS + JS → 规则 JSON

# 无头测试（linkedom）
node test.mjs         # 结构 + 渲染断言
```

**必查三项**：
1. 替换内容里不能有反引号（平台杀手）
2. `<script>` 与 `</script>` 数量必须相等（别手动转义）
3. 单条 `replaceString` < 512KB

**测试环境注意**：linkedom 里没有 `HTMLTextAreaElement` / `PointerEvent` / `navigator`，代码里要对这些加 `typeof` 守卫。

---

## 13. 从零建卡：完整操作路径

```
① 建卡页顶部三个 tab：酒馆角色卡 / MMD 三件套 / 风月·RiliAI
   → 这就是导入入口。一个都别选，直接在下面填字段 = 自建通道（format:"fengyue"）

② 基本资料
   - 角色名称（≤60 字）
   - 头像 / 简介

③ 角色设定 tab
   - 角色设定（正文人设，运行时下发上限，10 万字以内一般安全）
   - 输出契约（可留空）
   - 后缀（可留空）

④ 开局 tab
   - 开场白：**只放叙事文字**，状态栏宿主靠规则自动插

⑤ 世界书 tab
   - 新增条目，字段与 MMD 一致：
     {comment≤20字, disable, constant, position:1, role:0, depth:4,
      order, probability:100(数字), key:"[]", keysecondary:"[]",
      content≤3000字, uid}
   - **导入 MMD 世界书 JSON 会损耗**（实测 79 → 68），导完数一遍

⑥ 显示 tab
   - 聊天页：传统 / 沙箱（见第 14 节差异）
   - 显示规则 → 设置正则 → 导入规则 JSON
   - **功能栏填标记**（导入不清空就检查一下，空了就手补）

⑦ 保存 → 对话测试
```

---

## 14. 规则 JSON 模板（已实测跑通）

**不要照着 markdown 手抄转义**——直接复制模板文件：

```
templates/rules.json     只含规则（导入「设置正则」）
templates/full.json      完整包（含 statusbar + beginning）
templates/preview.html   本地预览，双击就能看效果
templates/mk.mjs         生成脚本，改这里再 node mk.mjs 重新产出
```

模板内容：

| 规则 | 匹配 | 作用 |
|---|---|---|
| XX·样式 | `/【XXSTYLE】/g` | 注入 `<style>` |
| XX·引擎 | `/【XXSCRIPT】/g` | 注入 `<script>` |
| XX·宿主 | `/\[#期=/` | 每轮数据前插状态栏容器 |
| XX·数据 | `/\[#([^=\[\]#]+)=([^\[\]#]+)#?\](?:[ \t]*\r?\n)*/gi` | 把数据块藏进隐藏 span |

**这个模板已经用 linkedom 跑过完整链路验证**：宿主插入 → 数据隐藏 → 脚本执行 → 状态栏渲染，10 项全过。

改法：编辑 `templates/mk.mjs` 里的 `CSS` / `JS` / `mount`，然后 `node mk.mjs`。

---

## 15. 最小可运行骨架

完整可跑的在 `templates/preview.html`，直接打开就能看到状态栏。

骨架的四个关键点（缺一个就不出画面）：

**① 宿主标记由规则插入，不是手动写**

```
匹配 /\[#期=/  →  <div class="xx-root"><div class="xx-hud"></div></div>[#期=
```

**② 数据必须藏在 DOM 里**（AI 的消息被渲染时数据块不能显示）

```
匹配 /\[#([^=\[\]#]+)=([^\[\]#]+)#?\](?:[ \t]*\r?\n)*/gi
替换 <span style="display:none">[#$1=$2#]</span>
```

**③ 脚本轮询启动**（平台时序不保证）

```js
var t = 0;
function boot(){ scan(); if(++t < 400) setTimeout(boot, 1500); }
setTimeout(boot, 300);
setTimeout(boot, 1000);
```

**④ 每条消息独立渲染，用 `__done` 哨兵防重复**

```js
function scan(){
  var list = qa('.xx-hud');
  var kv = parse(lastText());
  for(var i=0;i<list.length;i++){
    if(list[i].__done) continue;
    render(list[i], kv);
  }
}
```

---

## 16. 沙箱模式：五个坑（实测推论）

| 坑 | 说明 | 对策 |
|---|---|---|
| **localStorage 不共享** | 沙箱 origin 是 `c105090.hearthroom.club` 这类子域，localStorage 按 origin 隔离。切传统↔沙箱，存档"消失" | 存档要有导出/导入；或接受两种模式各自独立 |
| **看不到宿主页面** | `window.parent` 跨域被拒，`parent.document` 拿不到 | 只操作 iframe 内的 DOM；跨层用 postMessage |
| **样式表只有 2 张** | 传统有 27 张，沙箱里平台自带的样式少 | 不依赖平台类名做样式，全部自带 |
| **CSS 变量少 59 个** | 传统 539 / 沙箱 480 | 只引用两边都有的；最好自己定义 `--xx-*` |
| **iframe 判断** | 沙箱里 `window.top !== window.self`，`document.referrer` 是主站 | 用这个判断当前在哪种模式，做差异化 |

**核心结论：代码不用改。** 卡的 DOM 操作、选择器、z-index、托管输入区，两种模式完全一样——因为沙箱把整个聊天页搬进了 iframe，卡代码也跟着进去了。

---

## 17. 两种模式的验收清单

### 传统（classic）

```
□ 右缘侧栏 / 眼睛按钮可见
□ 状态栏在 AI 回复后出现
□ 点发送 → 文字发出（托管模式下点的是原生键）
□ 关层后输入区回到原位
□ 流式生成不闪
```

### 沙箱（sandbox）

```
□ 上述全部
□ 探测页显示「是否 iframe：是」
□ 探测页显示 origin 是 c105090.* 这类子域
□ 存档在两种模式间不通用（知道就行，不是 bug）
```

---

## 18. 规则的「应用于」三勾（容易漏）

规则编辑页有一行：

```
应用于：☑ AI 回复  ☑ 玩家消息  ☑ 系统消息
```

**宿主插入规则（`[#期=` → 插状态栏）必须只勾「AI 回复」**。
否则你自己在输入框里打 `[#` 也会被插一个空状态栏。

样式/引擎规则勾不勾无所谓（没有匹配字符）。

---

## 19. 官方未开源部分：Moon Stage 实测与逆向（2026-12-14）

> **2026-12-15 补记**：官方已开源主站（`https://github.com/hearthroom/hearthroom`，AGPL-3.0），
> 但 **Moon Stage（`hearthroom/moonstage`）是私有仓库（404）**，`stage/` 子模块是空的。
> README 明说「完整构建需要访问 Moon Stage 仓库」「公开构建支持浏览、搜索与卡片详情」——
> 自己 clone 下来**跑不了聊天**。

**以下内容在官方 GitHub / 官方 skills / `sandbox-contract.json` 里都查不到**，只有实测/逆向才有：

| 内容 | 官方开源里 |
|---|---|
| 宿主 ↔ 壳 postMessage 协议（op 清单、消息类型、错误码、协议 v1/2/3） | 无 |
| 开场页 `window.hearthroom.fill/send`（上限 8000 字） | 无 |
| `data-action="set-textinput"` / `"append-textinput"` | 无 |
| 规则引擎额外字段 `trimStrings` / `variants` / `pickRandom` / `onRuleEdits` / `promptOnly` | 无 |
| 规则索引 IndexedDB `hearthroom-author-rules`（maxEntries 400 / maxChars 16e6） | 无 |
| 聊天 DOM 细节（`message-frame` / `list-spacer` / `message-avatar` / `message-name` / `message-time` / `message-actions` 等） | 只写了部分 `data-chat` 节点 |
| 传统页实测选择器（`.item` / `.content.left` / `.chatMsgTextarea` / `.chat-send-proxy`） | 官方指南写的是 `.mes` / `.mes_text` / `#msglistview` / `.chat-scope-box`（两套都要能用） |


> 证据文件：`work/hearthroom/绮梦社-深挖-2026-12-14.md`，已留存的 bundle 在 `work/hearthroom/dig-2026-12-14/`。
> 主要模块：`moonstage-stage-*.js`（聊天渲染器，1.5MB）、`sandbox.js`（沙箱壳，850KB）、`regex-rules-*.js`。

### 19.1 沙箱是什么

```
主页面 hearthroom.club
 └─ iframe  src="https://c{roleId}.hearthroom.club/sandbox/"
      sandbox="allow-scripts allow-forms allow-modals allow-downloads"
      allow="autoplay; fullscreen; web-share; clipboard-write"
        └─ shell：规则引擎（Worker）+ 聊天 UI + 卡片注入的 style/script
```

- **跨源**（`c{roleId}.hearthroom.club`），不是同源。
- **没有 `allow-same-origin`**（`src/sandbox.ts` 的 `SAME_SITE_SANDBOX_CSP` 注释：与宿主的不透明 iframe 同一组权限）。
- **永远没有 `allow-popups` / `allow-top-navigation`**。
- 沙箱壳 CSP（`/sandbox/` 的 meta，官方注释）：
  - `connect-src 'self' https://assets.harperharbor.com https://assets.arkolink.com` → **卡片 fetch 不了外站**
  - `script-src 'self' 'unsafe-inline' 'unsafe-eval' https:` → 外链脚本 / eval / new Function 都行
  - `frame-src 'self' about: blob:`；`worker-src 'self' blob:`
  - `form-action 'none'`、`base-uri 'none'`、`object-src 'none'`
  - 官方注释：**作者的 `<iframe>` 标签会被净化层剥掉**；规则在 Worker 里跑，被挡时退回同步。

### 19.2 沙箱宿主 API（postMessage，协议 v1/2/3）

握手：壳发 `ready-shell`（带 `protocols`），宿主回能力表（`workshop / workshopPacks / cardTools / history / shared / contexts / saves / edit / send / archive`）。
消息都带 `ms` 字段（=1），**所有消息必须带**。

**壳可调用的 op**：

```
message.send(text, [{tool:"x"}])  message.edit(id, text)  send-permission.remember
generation.act(actionKey)
context.run/stop/list/instances/truncate/quote/quoteMany/models/setModel
batch.open/close  state.set
history.list/subscribe/unsubscribe
save.set/remove  archive.list/save/fork/open/new/rename/remove
workshop.list/packs.get/packs.apply
shared.read/vote/add/leaderboard  share.tally/respond/results/qr
```

- `message.send` 的 `{tool}` 必须匹配 `/^[A-Za-z][A-Za-z0-9_]{0,63}$/`，只有 protocol>=3 且 `cardTools` 开启才支持。
- 错误码：`HOST_DENIED / INVALID_ARGS / CONFLICT / NETWORK / UNKNOWN_CAPABILITY / NOT_SUPPORTED / BUSY / UNAUTHORIZED / HISTORY_*`。

**宿主 → 壳**：`ready / request / input / action(back,stop,regenerate) / history / open-url / context.event / context-tab / context-instance / context-earlier / context-retry / context-expand / context-stop / context-source / overlay-open / prompt-open`。

### 19.3 开场页有 `window.hearthroom`

开场页是**独立 iframe**（`allow-scripts allow-forms allow-pointer-lock`），里面注入了：

```js
window.hearthroom.fill(text)   // 填输入框，最多 8000 字符
window.hearthroom.send(text)   // 直接发送，最多 8000 字符
```

**开场白里的按钮点不动不用怕**：用 `hearthroom.fill()` / `hearthroom.send()` 就行，不必找主文档 DOM。
（开场页的 HTML 清洗器会删 `script/iframe/frame/frameset/object/embed/base/meta/link`、所有 `on*`、`srcdoc`、`javascript:` URL——所以开场页写不了 `<script>`，只能用这个 API 或纯 CSS。）

### 19.4 消息里的原生指令 `data-action`

```html
<button data-action="set-textinput"    data-value="要发的话">设置</button>
<button data-action="append-textinput" data-value="要追加的话">追加</button>
```

必须放在 `.mes_text` 内；平台自带点击委托，点一下操作输入框，不用写 JS。

### 19.5 原生 CSS 通道 `cardCss`

规则 id 固定为 `hearthroom-fengyue-inner-css`，`find: "/([\\s\\S])$/"`，`replace: "$1<style>…</style>"`。
导入时若只有这一条 CSS 规则，平台会折叠成 `cardCss` 字段（`cardCssDialect: fengyue|fengyue-v2|rili`），不占规则条数。

### 19.6 规则引擎的新字段

- `trimStrings: []` —— 匹配前先 trim 掉这些串
- `variants` / `pickRandom` —— 随机变体
- `onRuleEdits` —— 编辑回调
- `promptOnly: true` —— **只发给模型，不进画布**（画布会跳过并 warn）
- `targets` 默认 `["ai"]`；`placement` 1→user、2→ai
- 规则跑在 Web Worker（blob: URL）
- 索引缓存 IndexedDB：`hearthroom-author-rules`（maxEntries 400 / maxChars 16e6）

### 19.7 字段映射速查

| 导入字段 | 含义 |
|---|---|
| `pageDepth` 0/1/under/below | → `lowered=true` |
| `chatVersion:"1"` | → `pageMode="sandbox"` |
| `pageMode` | classic / immersive / sandbox |
| `format` | fengyue / tavern / mmd / rili |
| `mountTrigger` | 功能栏文本（= statusbar） |
| `mountLayer` | over / cover / under |
| `openingPage` / `openingMode` | 开场页 HTML / greeting·page |
| `cardCss` / `cardCssDialect` | 整卡样式 |

导出时 `pageDepth = lowered ? 1 : 2`；`pageMode==="sandbox"` 时多带 `chatVersion:1`。

---

## 20. 官方开源仓库核对（2026-12-15）

主仓库 **https://github.com/hearthroom/hearthroom**（AGPL-3.0，Vue 3 + Vite + Cloudflare Worker monorepo）。
本地克隆：`/root/work/v10/hr-repo`。

### 开源的 / 不开源的

| | |
|---|---|
| 开源 | `web/`（前端 1562 文件）、`src/`（后端 230 文件）、`shared/`、`migrations/`、`docs/`、`android/`、`scripts/`、`test/` |
| 开源 | 官方写卡指南 `docs/guide/card-authoring.zh-Hans.md`、沙箱契约 `web/public/contracts/sandbox-contract.json`（30KB） |
| 开源 | 官方 skills（43 技能 + 51 指南 + sandbox-kit）、CLI、components |
| **私有** | **Moon Stage** `hearthroom/moonstage`（404）。`stage/` 是空子模块。聊天舞台、沙箱壳、规则引擎都在里面——公开构建跑不起来聊天。 |
| 不在这仓库 | 聊天提供方（模型服务，Arkolink 那套）、部署密钥 |

### 已确认一致

- 规则上限：`REGEX_LIMITS`（`web/src/lib/regex-rules.ts`）= rules 1000 / name 40 / find 1000 / replaceBytes 512KB / replaceWarningBytes 256KB / statusbar 4000 / total 32MB
- 沙箱 CSP `SANDBOX_CSP`（`src/sandbox.ts`）与 19.1 记录一致（另有 `frame-ancestors`）
- 沙箱 iframe 属性串 `allow-scripts allow-forms allow-modals allow-downloads`
- 规则在浏览器里跑（沙箱模式下在壳的 Worker 里）—— 与 19.6 一致
- 自建卡默认 `pageMode:"sandbox"`、`format:"fengyue"`；Vue 3.5 / Vite 6.3

### 官方字段上限（`web/src/lib/role-draft.ts` fallbackLimits）

> 仅“还没问上游时的默认”；真值由 `GET /role/validate` 的 `tokenBudget.limits` 返回。非英文 / 英文两套：

| 字段 | 非英文 | 英文 |
|---|---:|---:|
| roleName | 60 | 60 |
| roleDesc | 500 | 2500 |
| roleReadme | 20000 | 40000 |
| roleDetailDesc | 10000 | 50000 |
| roleWelcome | 8000 | 10000 |
| jailbreak | 2000 | 4000 |
| roleOutputContract | 4000 | 8000 |

### 送审字数门槛

`shared/review-length.ts`：`REVIEW_REQUIRED_CHARACTERS = 3001`
有效字数 = persona + constantWorldbook（开场白不算）；`reviewLength` 只算这三项。

### 沙箱 save / cache / 限频（`sandbox-contract.json`）

```js
save:  keyPattern "^[A-Za-z0-9_-]{1,64}$", maxKeys 10, maxValueBytes 65536, crossDevice true
cache: quotaBytes 1048576, lifetime "page load"
rateLimits: save.set 20/min · message.send 3/min(generic) · message.edit 10/min
            archive.write 10/min · generation.act 3/min
```

### SDK 全表（2026-12 契约）

- **24 个 key**：`archive batch cache capabilities composer context debug generation history input main message model on role save share shared stage state text user version workshop`
- **17 个事件**：`ready message:new message:done message:stream message:mount message:unmount input:change conversation:switch theme:change back stage:close dispose model:change generation:phase generation:outcome share:change state:change`
- 我们 12-14 记录的 15 key / 12 事件是当时构建的，已过时（新增 `text`、`model`、`generation`、`archive`、`history`、`context`、`share`、`workshop`、`state` 等）

### 规则执行位置（更正）

**在浏览器里跑**，不是服务端：
- `web/src/lib/regex-rules.ts` 注释原文：「規則在**看的人**的瀏覽器裡跑：對話頁把選定種類的訊息先過一遍規則再渲染」
- `src/sandbox.ts` 注释：「作者正則規則在殼裡改到背景執行緒跑」
- 19.6 里对 MMD 推断的“服务端替换”一并撤回：无证据
