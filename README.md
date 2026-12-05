# cortico-world-hindsight

Cortico World 扩展：把 Coo 的长期记忆放在一台自建的 [Hindsight](https://github.com/vectorize-io/hindsight) 服务上。

World id 是 `hindsight`，配置段是 `worlds.hindsight`，WebUI 页是 `world:hindsight`。工具用 `hindsight_` 前缀。它不产生事件：记忆在后台写入，掉线体现在状态灯和工具回执里，不打断对话。

## 能力

| 要求 | 实现 |
|---|---|
| 主动记住 | `hindsight_remember` 写一条，服务端抽出事实 |
| 按意思找 | `hindsight_recall` 返回命中的句子、提到的时间与来处 |
| 跨很多条记忆回答 | `hindsight_reflect` 让服务端综合成一段，会引用来自哪些事实 |
| 看整理出的概览 | `hindsight_pages` 列出或搜索知识页面 |
| 报连接与规模 | `hindsight_status` 只读，别轮询 |
| 按计划整理对话 | 定时（默认每天 22:00）与间隔（默认每 2 小时）把这一段的**完整原文**写进记忆库，含图片 |
| 看清它在干什么 | 四个面板：连接、上传设置、记忆、知识页面 |

**上传的是原文，不是摘要。** 到点把上次上传之后的对话整段写进去——人说的话、Coo 的回复、以及这段时间里的图片——嵌入与抽事实都交给 Hindsight 自己做。插件不写概要，也不替它挑内容。

两次上传之间只收对话事件（类型白名单 `message, speech, answer`）：换歌、被拎起来放到屏幕某处、换形象、游戏开局、天气变化这些环境事件不进记忆，它们不是谁说的话，写进去只是噪声。

图片随原文按位置写入。服务端的抽取模型看不了图时会整条拒绝，插件去掉图片退回纯文本重试一次，并投递一条事件让模型告诉主人——成功的那条只留档，不吵醒她。

**记忆仍然由模型判断着补**：环境提示词告诉它什么值得单独写（主人的喜好、习惯、他身边的人与宠物、正在做的事、两个人一起经历的事、他明确要求记住的话）。整段上传是留档，不代替判断。`tests/memory.test.ts` 与 `tests/world.test.ts` 锁的是这几条判据。

## 安装

这个包没有运行时依赖，HTTP 用全局 `fetch`。三种装法选一种。

**从 npm 装**（推荐）：Cortico 的扩展页会从 npm 上带 `cortico-world` 关键字的包里搜到它，也可以直接填包名。

```bash
cd <Cortico 检出>/extensions && corepack pnpm add cortico-world-hindsight
```

**从本机目录装**，改源码重启即生效：

1. 在 Coopanion 的设置窗口打开「扩展」页，从本机目录安装，指向这个目录。
2. 重启进程。
3. WebUI 的 World 页出现「Hindsight」，点启用。

命令行等价做法：在应用用的扩展目录里 `corepack pnpm add <这个目录>`。扩展页的安装入口更稳，它会把 `packageManager` 对齐到应用用的 pnpm 版本。

**从源码跑**：`corepack pnpm install`，然后照着「开发」一节构建 `dist/webui.js`——仓库里带了它，直接装也行。

## 配置

配置段 `worlds.hindsight`：

| 键 | 默认 | 说明 |
|---|---|---|
| `baseUrl` | `http://localhost:8888` | Hindsight 服务根地址 |
| `bankId` | `coopanion` | 写入与检索用的 bank；第一次写入时服务端会建它 |
| `uploadScheduleEnabled` | `true` | 每天在 `uploadScheduleAt` 整理一次 |
| `uploadScheduleAt` | `22:00` | 整理时刻，`HH:mm`，按部署时区 |
| `uploadIntervalEnabled` | `true` | 每隔一段时间整理一次 |
| `uploadIntervalMinutes` | `120` | 间隔分钟数，最少 15 |
| `uploadMaxChars` | `6000` | 一条正文的字数上限；超出切条，不截断 |
| `maxImagesPerTurn` | `4` | 一次上传最多带几张图 |
| `maxImageBytes` | `4000000` | 单张图片的字节上限，超过的跳过并在通知里说明 |
| `dedupeOnWrite` | `true` | `hindsight_remember` 写之前先查一遍，同一句话不重复写 |
| `tags` | `source:chat, origin:coopanion` | 每条记忆带上的标签，逗号分隔 |
| `requestTimeoutMs` | `20000` | 普通请求超时 |
| `reflectTimeoutMs` | `120000` | 复盘超时；它要跑多轮检索再生成回答，实测十几秒 |
| `healthPollSec` | `60` | 状态灯的检查间隔，`0` 关闭 |

全部现读，改完不需要重启。

### 访问密钥

密钥不进 `config.json`。它放在部署的 `.env` 里，名字是 `HINDSIGHT_API_TOKEN`；客户端每次请求都现读它，轮换后不必重启。两条路写它：

- WebUI「Hindsight」页的「访问密钥」输入框，保存即写入 `.env`，下次请求生效。
- 直接编辑部署的 `.env`。

服务不需要鉴权时留空：没有密钥就不带 `Authorization` 头。

### 时间

服务端把时间存成 UTC。整理（consolidation）时它把 UTC 时间交给模型，而 prompt 里没标时区，模型会把 `06:35` 读成「早上 6:35」——本地 14:35 就错了 8 小时。

插件在写入时把时区写死，不让模型去猜：

- 正文第一行是 `[2026-11-08 14:35 +08:00 Asia/Shanghai]`，日期、时间、偏移都在。
- `context` 里写明「这段对话里的时间都是 Asia/Shanghai 本地时间，存的 UTC 时间戳是同一时刻」。
- `timestamp` 照旧传带偏移的 ISO，服务端存的时间字段是对的。

实测：带这两样时，抽取出的记忆写成 `When: 2026-11-08T14:35:00+08:00`；不带时，整理出的观察可能只写日期，或把 UTC 当本地时间。

服务端还有一层配置能兜底：`HINDSIGHT_API_DEFAULT_TIMEZONE=Asia/Shanghai`（见 [Configuration](https://hindsight.vectorize.io/developer/configuration)）。它决定「没有偏移的时间」按哪个时区解释，包括模型从正文里抄的时钟时间。部署在 openwrt 上时把它加进容器的环境变量。

## 面板

- **连接**：地址、bank、API 版本、事实与文档条数、待处理与失败操作、最近写入时间、这台服务上有哪些 bank；一个「测试连接」按钮；密钥保存。
- **上传设置**：定时上传（开关 + 时刻）、间隔上传（开关 + 间隔）、下次触发时刻、待整理的对话条数、上次整理的结果，以及「立即整理一次」。
- **记忆**：按意思搜（召回命中的原句与来处）、让服务端复盘一个问题、最近写入的 20 条。
- **知识页面**：页面的树；按词搜页面。

## 与服务的分工

写进去的东西不会立刻可查。Hindsight 在写入后异步抽取事实与整理，`hindsight_remember` 的回执写明了这一点；刚写的记忆可能几秒后才出现在召回里。

`hindsight_recall` 返回的是记忆里存的句子，不是核对过的答案。回执带上提到的时间与来处，采信与否由模型判断，扩展不替它下结论。

复盘很慢（服务端多轮检索加一次生成），也只在这种跨记忆的问题上值得用；单条事实用召回。

## 仓库内容

发布出去的只有运行所需的文件：

| 路径 | 作用 |
|---|---|
| `src/` | World 实现：客户端、配置、工具、上传计划、面板源码 |
| `dist/webui.js` | 面板产物，manifest 的 `webUiClient` 指向它 |
| `package.json` / `describe.json` | 扩展清单与自描述 |
| `README.md` / `CHANGELOG.md` / `LICENSE` | 文档与许可 |

测试、构建配置与草稿脚本不在仓库里；它们只留在开发机上，不影响安装与运行。

## 开发

改源码之后重建面板产物：

```bash
corepack pnpm install
corepack pnpm run build        # 面板产物 dist/webui.js
```

改了工具声明、事件、环境提示词或 `webUi()` 的声明之后，要在 Cortico 检出里重新生成自描述并校验：

```bash
cd <cortico 检出>
corepack pnpm exec tsx scripts/extension-describe.ts <这个目录>   # 重新生成 describe.json
corepack pnpm exec tsx scripts/extension-check.ts <这个目录>
```

`check:extension` 会核对 `describe.json` 与代码一致，并验证构造、工具与面板声明。
