# 更新日志

## 0.8.1

- 网络：修复自定义模型供应商使用非默认端口（如局域网 `http://<ip>:<port>`）时被 Tauri HTTP scope 拦截并报 `url not allowed on the configured scope` 的问题。
- MCP：忽略客户端新版协议探测回退到旧版握手时产生的噪音错误日志，仅支持旧版协议的服务器可正常连接。

## 0.8.0

- GenUI：接入 `@json-render/core`、`@json-render/react` 与 `@json-render/shadcn`，提供 16 个问答场景组件（含新增 `FlowDiagram`、`Steps`、`Metric`、`CodeBlock`）与 `submitToChat` 交互回传；在「设置 → 通用」新增「生成式 UI」开关（默认关闭）。
- 对话布局：内容区与输入栏统一对齐 `px-8`，助手消息铺满宽度、思考过程默认折叠，滚动条贴右侧边缘且消息内容延伸至悬浮输入栏下方。
- 依赖：升级 `ai`、`@ai-sdk/*`、`streamdown`、`shiki`、`lucide-react`、`vite` 等前端依赖至最新兼容版本；保留现有 Tauri 依赖版本。

## 0.7.12

- 网络：桌面端模型请求和 MCP 共用 Tauri 原生 HTTP，修复本地模型代理缺少 CORS 响应头时无法发送消息的问题。
- 依赖：更新 AI SDK、模型供应商 SDK、Streamdown 和其他兼容的前端依赖；保留现有 Tauri 依赖版本。

## 0.7.11

- 输入：改进输入法选词确认时的 Enter 处理，避免误触发送；macOS 实际输入法仍需验证。
- 依赖：更新 JavaScript 依赖及锁文件。

## 0.7.10

- 依赖：更新 AI SDK 与各供应商 SDK；修复 GPT-6 系列（`gpt-6-luna` / `gpt-6-sol`）关闭思考不生效的问题——`reasoningEffort: "none"` 此前会被 SDK 静默丢弃，导致仍执行推理并显示空白思考块。

## 0.7.9

- 快捷键：新增 Ctrl/Cmd+P，按配置顺序轮换已配置模型。

## 0.7.8

- 对话：移除旁路多模型回答功能及相关历史消息结构，简化聊天上下文与回答工具栏。

## 0.7.7

- 兼容：OpenAI Responses 通过无状态网关时显式使用 `store: false`，避免后续请求引用未持久化的 `item_reference`。

## 0.7.6

- macOS：为 ARM64 和 Intel 构建启用 ad-hoc 代码签名，改善未公证应用在 macOS 上的启动体验。

## 0.7.5

- 供应商：智谱（Z.AI）切换到官方 `@ai-sdk/zai` provider，修复图片/多模态附件支持，推理档位同步适配。
- 调试：release 构建下支持 F12 打开 DevTools，错误日志可在控制台查看。

## 0.7.4

- 思考档位：从全局设置改为按助手独立保存，未设置时默认为 `auto`。
- 对话：移除上下文消息数量限制，始终使用全部可用历史消息。
- 助手编辑：系统提示词编辑框固定尺寸，内容过长时使用滚动条。

## 0.7.3

- 依赖：AI SDK 全家桶升级（ai 7.0.77、@ai-sdk/deepseek 3.0.31、@ai-sdk/react 4.0.80 等），DeepSeek 新增 V4 Flash Vision Exp 图像输入与 Files API 支持。

## 0.7.2

- 推理档位：新增统一的 `max` 档，DeepSeek 和 Moonshot 按 provider 能力折叠档位。
- 供应商：移除 Ollama、Groq、Vercel、Mistral，以及 Gemini/Anthropic 自定义供应商类型。
- 依赖：升级 `zhipu-ai-provider` 至 0.4.0。

## 0.7.1

- 新增模型时默认勾选全部能力（附件/视觉/思考/工具调用）。
- 依赖：AI SDK 全家桶升级（ai 7.0.66、@ai-sdk/openai 4.0.42 等）及 framer-motion、lucide-react 等小版本更新，修复多项 Responses API 兼容性问题。

## 0.7.0

- 快捷键：Ctrl/Cmd+1~9 按侧边栏顺序快速切换助手（第 1~9 个），设置页/弹窗打开时自动忽略，避免误触。
- 侧边栏：助手条目悬停提示显示对应快捷键（Ctrl+1~9），折叠与展开两种模式均支持。

## 0.6.4

- 性能：Chat 组件 memo 化、稳定 props 引用，流式输出 UI 更新节流（50ms），长回答更流畅。
- MCP：放行 localhost 自定义端口（支持本机 Playwright 等 HTTP 模式 MCP 服务）。
- MCP：连接状态提示改为全局单例，失败每次必弹、恢复提示一次，不再随助手数量重复弹。
- MCP：设置页展示已连接的服务器工具列表（tag 形式，超长截断）。
- MCP：工具黑名单——点击工具 tag 可禁用/启用，禁用工具不再进入请求上下文（省 token、防干扰），配置自动持久化。
- 依赖：全面更新 npm 与 Rust 依赖；framer-motion/motion 升至 13、nanoid 升至 6；shiki 统一回 3.x 消除类型冲突。
- 修复：显式声明直接 import 的 @ai-sdk/provider-utils。

## 0.6.0

- 自定义供应商支持选择 API 类型：openai-compatible（Chat Completions）、openai-responses（Responses API）、anthropic（Messages）、gemini（Gemini）。
- 新建供应商时可在对话框中选择 API 类型，设置页中也可随时切换。
- 自定义供应商类型集中管理（CUSTOM_PROVIDER_TYPES），后续新增类型只需加一项。
- 自定义供应商按类型显示对应品牌 logo。
- 修复设置页下拉框宽度与其他表单项不一致的问题。

## 0.4.0

- 增加旁路多模型回答：同一条用户消息可通过 `@` 让其他模型生成一次候选回答。
- 旁路回答不进入后续主线上下文，并可在同一轮消息下切换查看。
- 用户消息改为纯文本展示，保留原始换行。
- 优化消息操作区：恢复用户消息操作按钮，重新生成按钮不再区分主/旁路。
- 拆分 Chat 部分逻辑，提取回答切换器、消息工具栏与对话分组工具。

## 0.3.0

- 聊天切换助手时保持会话挂载，避免正在生成的回复被中断。
- 增加附件发送与消息附件预览，支持图片、文件的粘贴、拖拽和选择。
- 设置页模型获取改为从 models.dev 实时拉取，并保留模型能力信息。
- 增加模型能力配置，支持附件、图片、推理、工具等能力标记。
- 优化设置页交互：API Key 显示/隐藏、通用设置按显示/对话分组。
- 增加可调整宽度的助手侧边栏，并持久化折叠状态和宽度。
- 增加上下文消息数设置，默认不限，可按最近消息数裁剪请求上下文。
- 更新 Streamdown 样式扫描配置，修复消息渲染样式缺失问题。
