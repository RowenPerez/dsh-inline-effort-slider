# 思考深度滑块（DeepSeek Harness 插件）

[English](README.md) | 中文

一个直接嵌入 **DeepSeek Harness 聊天输入框工具行** 的推理等级滑块。滑块跟随指针连续移动，颜色从冷蓝平滑走到玫粉；松手吸附到最近的可用等级。无需点开模型菜单，也没有额外的确认或“应用”按钮。

![v1.1.0 的 DSH 输入区滑块：Max 档位，蓝到玫粉的渐变轨道与同色滑块](assets/screenshot-1.png)

截图来自 v1.1.0 热更新进当前已安装插件后的真实 DSH Desktop 窗口。

### 已确认行为（选择链路，自 v1.0.0 起未变）

测试机为 DSH `0.3.0-rc.4`、DeepSeek 账号路由。安装后真实 DSH Desktop 输入框工具行中显示滑块，初始档位为 `High`。随后会话日志中的真实请求头依次记录到 **`reasoningEffort: "low"`**、**`"high"`**（拖回）、**`"max"`**（最高档）；测试结束后已把档位恢复为 `High`。槽位注册检查同样显示 `dsh-inline-effort-slider:inline-effort-slider` 为 `active: true`。这证明档位不只是界面显示变化，而是官方会话选择与下一次模型请求都使用了对应等级。

### v1.1.0：更顺滑的拖动与渐变配色

**卡顿根因。** v1.0.0 用受控的离散 range，并且每跨过一档就在 `onChange` 里调用 `directory.select()`。移动时同步写入模型 store 的 `pending`，`useSyncExternalStore` 随即让整个控件（style 元素、档位扫描、配色、range 值）重渲染，同时发起 Host 选择 RPC。快速拖动会叠加多次 pending 更新、RPC 往返与 React 提交，于是受控滑块会落后于指针；四档 `step=1` 也只能跳档，不能跟随指针。

**优化手段。** range 改为非受控的连续原生控件（0..1000）。拖动期间 `onChange` 只记录最新数值并合并到一个 `requestAnimationFrame`，由回调通过 ref 直接更新 CSS 变量、档位文字和 ARIA 值；每次指针移动都不写 React state、不调用 `directory.select()`、不重渲染。指针抬起时才吸附到最近档位并只提交一次，提交的官方选择负载完全未变。方向键 / Home / End 每次按键只吸附一档并提交一次。单个全局 pointerup 监听器加 `dragging` 标记让释放幂等，滑出 82 px 轨道也能正常收尾。

**渐变方案。** 每个档位从同一套 OKLCH 极光采样：色相 250°（冰蓝）→ 274° → 298°（紫）→ 322° → 346°（玫粉），明度只从 0.72 缓慢升到 0.75，彩度在 0.14–0.18 间平缓变化。色相单调且等距递进，不会出现亮度突变；滑块、边框、数值文字和已填充轨道使用连续插值的强调色，未填充轨道保持主题中性色。

## 功能

- **嵌入输入区、随文档流排布：**在 composer 右侧工具行增加一个紧凑控件，位于提示词增强按钮之前；不覆盖编辑区、模型入口、麦克风或发送按钮。窗口较窄时由宿主自带的响应式机制收起模型文字，而滑块仍显示当前档位；更窄的视口会隐藏标题文字并缩短滑轨。
- **连续拖动、松手一次提交：**拖动时滑块、进度轨、强调色和最近档位文字按动画帧更新；松手后吸附到最近的真实档位并提交一次选择，没有第二次点击或菜单操作。
- **显示当前等级：**轨道右侧显示 DSH 模型目录提供的等级名称（如 `High`）。保存过程中会显示一个小圆点，并把 `data-busy` 标记为 `true`。
- **只显示模型真实支持的等级：**档位不写死为低/中/高。插件读取 DSH 官方模型目录里当前模型的 `reasoning.efforts`，顺序与名称全部来自宿主。模型不支持可调推理等级时不显示控件。
- **与官方模型菜单共用同一选择通道：**提交完整的 `{ provider, model, reasoningEffort }` 到按会话的官方 `ModelDirectory.select()`；不改 provider/model，只改推理档位。下一次请求生效；正在执行的步骤按 DSH 语义保持开始时的档位。
- **键盘可访问：**原生滑块支持左右/上下方向键、Home/End，读屏值使用官方档位名。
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
dsh plugin --profile desktop add https://github.com/RowenPerez/dsh-inline-effort-slider/releases/download/v1.1.0/dsh-inline-effort-slider-1.1.0.tgz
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

测试覆盖：档位提取（顺序、名称、默认回退）、pending/current 选择、完整 provider/model 负载、无推理元数据模型、OKLCH 色相单调/明度平缓/等距分档，以及 0..1000 连续 range 的量化吸附。包检查会核对 `dsh.bundle` 与 `dsh.client` 清单、exports、locale 元数据和展示文件。除单元测试外，上面的真实会话验证还确认了 `low`、`high`、`max` 三档实际进入请求头。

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
| `screenshots.json`、`assets/` | 市场截图声明和真实 v1.1.0 界面截图 |

## 许可证

MIT，详见 [LICENSE](LICENSE)。
