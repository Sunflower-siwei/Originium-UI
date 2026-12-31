# Originium UI

Windows 桌面版 ChatGPT 与 Codex 的独立主题实验。可以在原生 **Settings → Appearance → Interface theme** 中切换四套界面。保留原版模式、配色和字体控件，以及两种输入框各自的原生圆角。

![四套启动画面，均使用公开版内置图形](assets/startup.png)

| 主题 | 界面 | 强调色 | 启动动画 |
| --- | --- | --- | --- |
| Original | 沿用桌面客户端设置，隐藏增强测速条 | 系统配色 | 云形图标与光标 · 1.10 s |
| Rhodes Island · 罗德岛制药 | 蓝黑背景，浅色文字，紧凑英文标签 | `#43CBFA` | 扫线与脉冲 · 1.62 s |
| Rhine Lab · 莱茵科技 | 暖白底色，绿色分隔与轻量标签 | `#1B654F` | 轨道展开 · 1.60 s |
| 终末地工业 | 石墨底色，中文增强控件 | `#F6FC26` | 白色徽标与黄色进度线 · 1.55 s |

每个自定义主题单独保存背景、徽记、不透明度、Token speed 和 Usage limit 选项。原生菜单继续使用客户端的语言。关闭背景后保持纯色。仓库默认使用纯色和字母标记，[可选贴图](local-art/README.md) 由使用者在本机提供。

## 启动

1. 需要 Windows x64、已安装的 OpenAI.Codex **26.1218.14179.0** 和约 2 GB 的副本空间，另预留缓存空间。启动器优先使用客户端配套运行时，也可使用标准安装路径的 Node.js 22+。
2. 下载并解压项目到可写的本地目录，双击 **Start-Lab.cmd**。运行时不需要安装 npm 包。首次准备会校验本机版本，复制完整应用，并从 OpenAI 下载约 3.6 MB 的分词表。已有匹配的分词表时跳过下载。
3. 认准窗口顶端的 **LAB / ISOLATED**。首次使用需要在副本内正常登录。打开设置中的外观页，选择主题即可生效。保持启动器窗口运行，输入 `Q` 并回车可结束副本。
4. 普通快捷方式仍打开原版。这个项目没有修改已安装客户端的入口，也不会自动开机启动。更新客户端后如版本校验失败，请等待兼容性复测。

> 这是第三方界面实验。它通过子进程的私有调试管道在副本内运行本地代码，依赖桌面页面结构。请先审阅代码，在信任的目录中运行。独立配置文件不能代替系统沙箱。登录同一个账号仍可能同步会话，发出的消息会正常使用账号额度。

## 启动动画和动态效果

- 在 **Settings → Appearance** 选择主题，使用 **Startup animation** 开关或 **Preview** 预览。终末地模式显示「启动动画」与「预览」。四套主题分别记住开关，包括 Original。切换主题不会触发启动动画。
- 每次启动只在第一个应用主界面播放一次，点击或按键可跳过。动画静音，结束时移除覆盖层。登录页与外部网页上不播放。
- 默认跟随系统和客户端的「减少动态效果」。开启该偏好时仍可手动预览，也可以仅允许 LAB 启动动画。要给整个 LAB 进程开启动态效果，关闭旧副本后在项目目录运行 `.\Start-Lab.cmd --full-motion`。这也会影响模型选择器中的原生动效。下次直接双击启动器即可恢复跟随系统。
- 离线对比四套动画可运行 `node lab/preview.cjs`，再打开生成的 `artifacts/startup.html`。无需客户端或登录。该页面会嵌入本地提供的启动标志，分享前请检查素材使用权限。

## 指标如何读取

| 标签 | 含义 |
| --- | --- |
| EST | 观察当前可见的助手回复，使用 o200k_base 分词，约每秒计算一次，取最近约 3 秒的增量。 |
| AVG | Codex 完成消息的线程、轮次和消息标识都匹配时，使用服务端内容 token 数及其起止时间。 |
| EST AVG | 普通 ChatGPT 回复或缺少可匹配计数时，按可见文本和观测时长估算。 |
| Usage limit | 通过副本的 App Server 读取账户返回的窗口，通常每三分钟刷新，也会接收本地会话的限额更新。只展示有效的剩余额度。 |

使用[共享额度](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits)的账户在 ChatGPT 和 Codex 中看到同一份余额。Pro 只显示每周窗口。Instant 纯文字聊天不消耗这份额度。指标不会将余额换算成剩余消息数。

后台挂起、分批输出、富文本和不同分词器会影响估算。短回复可能在第一次采样前完成。看不到有效数据时显示等待状态或横线。速度不包含隐藏推理和工具输出，也不能用来计算账单。

## 数据边界

- 在 `.lab-private/` 内新建客户端副本、用户配置、会话和缓存。启动器只连接自己创建的子进程，不扫描本机调试端口。
- 配置和登录状态留在副本。不要提交或共享整个运行目录。请使用 Git 追踪的文件制作发布包。
- 客户端负责自己的登录和持久化。增强层只在页面内处理用于测速的文本，向界面传递匹配所需的摘要、计数、计时和额度。项目不提供遥测收集服务。
- 本仓库没有 OpenAI 客户端二进制、游戏美术、账号凭据、会话记录或个人截图。作品名称、标识和字体归各自权利人所有。本项目与 OpenAI、鹰角网络没有官方关联。

## 验证与开发

```powershell
node --test test/core.test.mjs
node desktop/run.cjs --check --offline
```

[测试说明和实测范围](docs/verification.md) · [结构和限制](docs/architecture.md) · [素材说明](local-art/README.md)

## English

An independent, Windows-only UI lab for the combined ChatGPT and Codex desktop client. Run **Start-Lab.cmd**, sign in to the **LAB / ISOLATED** copy, then choose **Settings → Appearance → Interface theme**. View live estimates and per-message averages in the header. The four silent startup sequences can be previewed and switched off individually. Use `Start-Lab.cmd --full-motion` for full motion in the lab process only. Run `node lab/preview.cjs` to build the offline gallery. The public build supports solid colours without artwork. The lab is pinned to the desktop version listed above and keeps its own local profile. It does not isolate cloud account activity.
