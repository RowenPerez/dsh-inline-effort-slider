# 思考深度滑块（DeepSeek Harness 插件）

[English](README.md) | 中文

一个直接嵌入 **DeepSeek Harness 聊天输入框工具行** 的推理等级滑块。滑块跟随指针连续移动，颜色从冷蓝平滑走到玫粉；松手吸附到最近的可用等级。无需点开模型菜单，也没有额外的确认或“应用”按钮。

![v1.3.0 的 DSH 输入区滑块：High 档位，蓝到玫粉的渐变轨道与按位置连续取色的拇指](assets/screenshot-1.png)

截图来自已激活 v1.3.0 bundle 的真实 DSH Desktop 窗口。

### 已确认行为（选择链路，自 v1.0.0 起未变）

测试机为 DSH `0.3.0-rc.4`、DeepSeek 账号路由。安装后真实 DSH Desktop 输入框工具行中显示滑块，初始档位为 `High`。随后会话日志中的真实请求头依次记录到 **`reasoningEffort: "low"`**、**`"high"`**（拖回）、**`"max"`**（最高档）；测试结束后已把档位恢复为 `High`。槽位注册检查同样显示 `dsh-inline-effort-slider:inline-effort-slider` 为 `active: true`。这证明档位不只是界面显示变化，而是官方会话选择与下一次模型请求都使用了对应等级。

### v1.3.0：拖动中段的卡顿来自跨档动作

v1.2.0 的自定义滑块已经消除了原生 range 的布局，但拖动跨档时仍会卡一下。剩余触发点就在 `paintVisual`：最近档位变化时，它仍会在指针按下期间更新根元素的 `--dshes-accent` 自定义属性、`data-effort-id`、`data-effort-index`、数值标签和两个 ARIA 属性。我用 MutationObserver 在按住指针时记录完整拖动，三次跨档都会触发这一组写入；跨档后立刻检查 `getAnimations()`，能看到 **4 条边框颜色 CSS transition 和 1 条数值文字颜色 transition，全部持续 140 ms**；档位之间则没有这些动画。之前的总体指标没发现它，因为 headless 测试在这些帧上仍能满足帧截止时间。

v1.3.0 把绘制路径改成 **只写 transform**。`paintVisual` 不再计算最近档位，不再写标签、ARIA、dataset、强调色、transition、React state 或 store state；标签、颜色和 ARIA 值由已提交的 React state 渲染，只在松手提交（或键盘步进）后变化。两条颜色 transition 也已移除。现在跨过档位边界和跨过轨道上任何其他像素做的工作相同。

验证环境为 DSH 0.3.0-rc.4 + 完整 desktop 插件集、DPR 1.5：连续 **Off→Max** 拖动在 2.72 秒内产生 **451 帧**，平均 6.06 ms，p95 6.2 ms，最大 6.4 ms，**没有任何帧超过 8.3 ms**。拖动期间 **0 次 React 重渲染、0 次 `directory.select()`、0 次 commit、0 次布局、0 次根元素/标签变更、0 个运行中的动画**；松手后 **1 次 commit、1 次 select**，界面变为 `Max`。修改前后原始数据见 [PERF.md](PERF.md)。

### v1.2.0：先定位根因，再重写拖动路径（历史）

v1.1.0 的连续原生 range 在真实使用中仍不顺手。我在真实 composer、完整插件集下做了测量（约 2.8 秒内 451 次 pointermove）：

- 拖动期间 **0 次 React 重渲染**、**0 次 `directory.select()` 调用**，证明热路径不是 React 或选择 store。
- v1.1.0 的成本来自：原生 range 在每个 input 事件上做内部布局（456 次布局，0.138 秒），以及每帧写入继承的 CSS 自定义属性引发的样式重算（921 次，0.204 秒）。同一工具行里的普通原生 range 对照：438 次布局，但样式重算仅 0.019 秒；这样把原生控件成本与插件额外样式失效分离开来。
- v1.2.0 自定义滑块：同一拖动 **布局 8 次（0.003 秒）**、**样式重算 476 次**、**主线程任务 0.776 秒**；帧间隔 p50/p95 为 6.1/6.2 ms。

完整方法、对照、原始数据和限制见 [PERF.md](PERF.md)。

**具体修改。** 用自定义 `role="slider"` 取代原生 `<input type="range">`：pointer capture 保证拖出 82 px 轨道也能继续收到事件；原生 `pointermove` 监听绕开 React 合成事件；用 `requestAnimationFrame` 合并移动；每帧只写渐变遮罩、拇指和拇指渐变切片的 transform；拖动期间不写 React state、不读布局、不调用 store。松手吸附最近档位并只提交一次，官方选择负载完全未变。方向键、PageUp/PageDown、Home、End 每次按键同样只提交一次。全局 pointerup 兜底加 pointer capture 让释放幂等。

**渐变方案不变。** 轨道仍是 OKLCH 极光：色相 250° → 274° → 298° → 322° → 346°，明度 0.72 → 0.75，彩度 0.14–0.18。轨道改为静态满宽渐变，遮罩负责揭示已填充部分；拇指显示其位置对应的同一渐变切片，因此拖动时颜色连续。边框和数值文字颜色只在松手提交后按已提交档位渲染，拖动期间不运行颜色 transition。

即使在 v1.3.0 之前，headless 测量也没有报告 rAF 间隔掉帧；可复现的触发点是自动化此前遗漏的跨档 DOM/样式/transition 工作。发布时尚未由用户完成最终桌面的手动拖动手感确认，因此不声称人工手感已通过。

## 功能

- **嵌入输入区、随文档流排布：**在 composer 右侧工具行增加一个紧凑控件，位于提示词增强按钮之前；不覆盖编辑区、模型入口、麦克风或发送按钮。窗口较窄时由宿主自带的响应式机制收起模型文字，而滑块仍显示当前档位；更窄的视口会隐藏标题文字并缩短滑轨。
- **连续拖动、松手一次提交：**拖动时拇指、遮罩和拇指渐变切片以对合成层友好的 transform 按动画帧移动；松手后吸附到最近的真实档位并提交一次选择，没有第二次点击或菜单操作。
- **显示当前等级：**轨道右侧显示已提交的 DSH 模型目录等级名称（如 `High`）；它只在松手提交时与选择一起变化，不会在每个档位阈值中途更新。保存过程中会显示一个小圆点，并把 `data-busy` 标记为 `true`。
- **只显示模型真实支持的等级：**档位不写死为低/中/高。插件读取 DSH 官方模型目录里当前模型的 `reasoning.efforts`，顺序与名称全部来自宿主。模型不支持可调推理等级时不显示控件。
- **与官方模型菜单共用同一选择通道：**提交完整的 `{ provider, model, reasoningEffort }` 到按会话的官方 `ModelDirectory.select()`；不改 provider/model，只改推理档位。下一次请求生效；正在执行的步骤按 DSH 语义保持开始时的档位。
- **键盘可访问：**自定义 `role="slider"` 支持左右/上下方向键、PageUp/PageDown、Home/End，读屏值使用官方档位名。
- **失败可见：**写入失败时保留/回到上次已提交档位，在控件旁显示 `!` 提示，错误详情放在标题与无障碍文本中，不影响输入框。

## 环境要求

- DeepSeek Harness `^0.3.0-rc.4`（在本版本开发并验证，Web 端与 Desktop 的内嵌 Web 客户端均可）。
- 该版本基础 Web 应用自带的官方模型选择客户端包 `@deepseek-ai/dsh-client-ui-model-selection`。
- Node.js `>= 22` 仅用于安装/运行仓库检查脚本。插件没有运行时依赖，也没有构建步骤。

## 换电脑后的完整安装步骤

### 通过插件市场安装（上架后）

1. 在新电脑安装或更新 DeepSeek Harness 到 `0.3.0-rc.4` 或 `0.3.x` 中更高的版本。
2. 打开 **插件 → 插件市场**，搜索 **`思考深度滑块`** 或 **`inline effort slider`**。
3. 安装 **思考深度滑块 / Inline effort slider**。
4. 打开一个会话，在输入框底部工具行右侧看到滑块。若首次安装后当前窗口未刷新，重启一次 DSH。

### 通过 GitHub Release

从 [最新 Release](https://github.com/RowenPerez/dsh-inline-effort-slider/releases/latest) 下载预构建 tarball 后添加：

```sh
dsh plugin --profile desktop add https://github.com/RowenPerez/dsh-inline-effort-slider/releases/download/v1.3.0/dsh-inline-effort-slider-1.3.0.tgz
```

如果你的当前 profile 是 `web`，把 `desktop` 换成 `web`。

### 通过 GitHub 源码安装

需要 `git` 和当前版本的 DSH CLI：

```sh
dsh plugin --profile desktop add github:RowenPerez/dsh-inline-effort-slider
```

### 从本目录（克隆或解压后的仓库）安装

```sh
cd dsh-inline-effort-slider
dsh plugin --profile desktop add "$PWD"
```

首次安装若没有即时出现滑块，请重启一次 Harness。后续只改本地 checkout 的 `client.js` 时，DSH 的 Client HMR 通常会原地替换模块。

## 使用

1. 像平常一样在输入框里输入消息，或者先留一个草稿。
2. 在聊天输入框底部工具行右侧找到写着 **思考深度** 的小胶囊。
3. 向左/右拖动滑块：滑块连续跟随指针，轨道、边框、数值文字和最近的档位名称同步渐变色。松手后吸附到最近档位，这一次松手才提交新等级，不需要任何额外点击。
4. 按 Enter 照常发送消息，不需要再点任何菜单。

滑块位于 `conversation.input.right` 槽位、随文档流排布，不遮挡正文输入、附件、麦克风或发送/停止按钮。当前模型只有一个或没有推理档位时组件不渲染，避免出现无用的禁用控件。

## 兼容性与限制

| 项目 | 说明 |
|---|---|
| 已验证版本 | `0.3.0-rc.4`，Windows Desktop Web 客户端 |
| 声明范围 | `engines.dsh: ^0.3.0-rc.4` |
| 显示位置 | 会话 composer 工具行 |
| 等级来源 | 当前模型的 `reasoning.efforts`，插件不自造等级 |
| 保存 | 官方按会话 model-selection 目录（下一次请求生效） |
| 正在运行的一步 | 保持原档位；新档位作用于下一次请求 |
| 无推理元数据的模型 | 不显示滑块 |

## 隐私与数据处理

这是本地 UI 控件：不发网络请求、不添加 Agent 工具、不读取提示正文或附件、不写凭据、不做遥测。只读取当前模型目录并调用 DSH 本机用于模型选择的同一服务。禁用或移除插件后控件消失，官方模型选择器照常工作。

## 实现原理

`client.js` 向列表槽位 `conversation.input.right` 注册一个组件（行 id `inline-effort-slider`，`order: 40`）。

1. 通过 `ctx.modelDirectories.directoryFor(sessionId)` 解析官方按会话模型目录。
2. 用 React `useSyncExternalStore` 订阅它的快照。
3. 在 `groups` 中找到当前模型，读取 `model.reasoning.efforts` 与默认档位。
4. 指针抬起（或一次键盘步进）时吸附到最近档位，调用一次 `directory.select({ provider, model, reasoningEffort: level.id })`，由官方同一个 store 驱动 pending 与已提交状态。

插件不维护第二份选择状态。没有 `dependencies`，没有构建步骤；只使用宿主提供的基础 React、槽位、locale 与模型目录服务。

## 开发与检查

```sh
node --check index.js
node --check client.js
node tests/slider.test.mjs
node scripts/check-package.mjs
```

测试覆盖：档位提取（顺序、名称、默认回退）、pending/current 选择、完整 provider/model 负载、无推理元数据模型、OKLCH 色相单调/明度平缓/等距分档、0..1000 量化吸附，以及自定义滑块的指针坐标夹取/行程几何；另有静态回归检查防止拖动路径重新引入原生 range，也防止 `paintVisual` 重新出现标签/ARIA/强调色/dataset/transition 写入。包检查会核对 `dsh.bundle` 与 `dsh.client` 清单、exports、locale 元数据和展示文件。除单元测试外，上面的真实会话验证还确认了 `low`、`high`、`max` 三档实际进入请求头。

本地开发安装：

```sh
dsh plugin --profile desktop add "$PWD"
```

或者通过 DSH 的插件页面安装该目录。没有安装脚本和原生依赖。

## 仓库结构

| 路径 | 用途 |
|---|---|
| `package.json` | npm 元数据、DSH bundle/client 清单、`engines.dsh`、关键词 |
| `cordis.patch.yml` | 插入 Host 行（`inline-effort-slider`） |
| `index.js` | 空的 Host 半部（全部行为在 Client） |
| `client.js` | UI 组件、官方模型目录访问、可访问滑块 |
| `locale/en.json`、`locale/zh.json` | 插件管理器标题/描述元数据 |
| `icon.svg` | 原创滑块图标 |
| `tests/`、`scripts/` | 单元测试和包清单检查 |
| `PERF.md`、`perf/` | 可复现的拖动测量方法、测量脚本和修改前后原始数据 |
| `screenshots.json`、`assets/` | 市场截图声明和真实 v1.3.0 界面截图 |

## 许可证

MIT，详见 [LICENSE](LICENSE)。
