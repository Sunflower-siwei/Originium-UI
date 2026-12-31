# Originium UI

为 Windows 桌面版 ChatGPT 和 Codex 提供四套界面。在原生 **Settings → Appearance → Interface theme** 中切换主题，两种输入框保留各自的原生圆角。**0.4.5.4** 新增对话上下文读数和可选毛玻璃，改善进度文字、浮层、图表、表格与代码的可读性。可以先用独立 LAB 试用，也可以在本机构建支持一键还原的增强启动器。

![四套启动画面，均使用公开版内置图形](assets/startup.png)

| 主题 | 界面 | 强调色 | 启动动画 |
| --- | --- | --- | --- |
| Original | 沿用桌面客户端设置，隐藏增强测速条 | 系统配色 | 云形图标与光标 · 1.10 s |
| Rhodes Island · 罗德岛制药 | 蓝黑背景，浅色文字，紧凑英文标签 | `#43CBFA` | 扫线与脉冲 · 1.62 s |
| Rhine Lab · 莱茵科技 | 暖白底色，绿色分隔与轻量标签 | `#1B654F` | 轨道展开 · 1.60 s |
| 终末地工业 | 石墨底色，中文增强控件 | `#F6FC26` | 白色徽标与黄色进度线 · 1.55 s |

每套自定义主题可以分别开关背景、徽记、毛玻璃、Token speed、Usage limit 和 Context。背景与徽记各有一个 0–100 的强度滑块，阅读时会自动降低装饰强度。仪表位于会话标题行，按整个窗口水平居中。空间不足时先精简标签，再隐藏仪表，给原生控件留出位置。

**Frosted glass / 毛玻璃** 默认关闭。打开后只柔化输入框、菜单和顶部信息条背后的内容，保留原生输入框圆角。高对比度或强制颜色模式下自动使用实色。

**公开源码默认使用纯色和内置图形。** 游戏背景、标志和字标由使用者按[素材说明](local-art/README.md)在本机提供。原生菜单沿用客户端的语言。

## 方式一 · 独立 LAB

1. 需要 Windows x64、已安装的 OpenAI.Codex **26.1218.14179.0** 和约 2 GB 的副本空间，另预留缓存空间。启动器优先使用客户端配套运行时，也可使用标准安装路径的 Node.js 22+。
2. 下载并解压项目到可写的本地目录，双击 **Start-Lab.cmd**。运行时不需要安装 npm 包。首次准备会校验本机版本，复制完整应用，并从 OpenAI 下载约 3.6 MB 的分词表。已有匹配的分词表时跳过下载。
3. 认准窗口顶端的 **LAB / ISOLATED**。首次使用需要在副本内正常登录。打开设置中的外观页，选择主题即可生效。保持启动器窗口运行，输入 `Q` 并回车可结束副本。
4. LAB 使用独立配置和缓存。登录同一个账号仍可能同步会话，发出的消息会正常使用账号额度。

## 方式二 · 当前用户的增强启动器

需要 Windows x64、商店版 **OpenAI.Codex 26.1218.14179.0**、配套 **CodexPrimaryRuntime 26.1130.87.0**、启用的 `chatgpt-desktop.exe` 执行别名和系统 .NET Framework 4.x 的 64 位 C# 编译器。仅支持默认用户配置路径。先在原版中完成首次启动。

在可信的本地源码目录打开 PowerShell，运行以下命令。构建会检查本机客户端、运行库和图标，首次按需下载并校验分词表。构建本身不会安装增强层。

```powershell
& .\windows\build.ps1
```

需要包含自备贴图时加 `-WithLocalArt`，深色任务栏可加 `-DarkTaskbar` 选用白色图标。已有分词表时可加 `-Offline`。图标来自已安装的匹配版本，保留原生多尺寸资源。

1. 保存工作，从系统托盘完全退出 ChatGPT。双击 `artifacts\windows\Install.cmd`。如已安装其他构建，先使用对应的原安装包还原。
2. 从桌面或开始菜单的 **ChatGPT (Originium)** 打开。它使用现有登录和会话。可右键将这个入口固定到任务栏。启动器会尝试将增强窗口与该入口分组，Windows 仍负责固定项。原版 ChatGPT 入口保留。
3. 用 `Check-Status.cmd` 查看当前状态。选择 **Original** 只切回原版外观，**Disable enhancement** 停用本次增强。
4. **保留完整的构建目录和原路径。** 需要卸载时运行同目录下的 `Restore-Original.cmd`，或使用开始菜单里的「还原 ChatGPT 原版」。还原会清理本次安装的文件与快捷方式，保留无法确认归属或内容已被修改的文件。完全退出并重开原版后，进程动效偏好也会恢复。

启动器不改写商店安装包或更新配置。商店更新后如版本或文件校验失败，增强入口会尝试启动官方应用，增强功能需等新版本验证后恢复。还原包请保存在独立目录，后续构建请使用另一个源码目录。

> 这是第三方界面实验。两种入口都通过新建子进程的私有调试管道运行本地代码。增强启动器会接触当前用户的真实会话。请先审阅源码，避免运行来历不明的构建。LAB 的独立配置不能代替系统沙箱。

## 启动动画和动态效果

- 在 **Settings → Appearance** 选择主题，使用 **Startup animation** 开关或 **Preview** 预览。终末地模式显示「启动动画」与「预览」。四套主题分别记住开关，包括 Original。切换主题不会触发启动动画。
- 识别到本地启动页时，所选动画暂时遮盖原生加载标志。点击或按 Esc 可跳过动效，加载完成后交还界面。若启动页已错过，就不会在聊天界面补播。出现错误提示、登录框或对话框时会让出画面。
- LAB 默认跟随「减少动态效果」，也可单独放行启动动画或使用 `.\Start-Lab.cmd --full-motion`。增强启动器默认对当次客户端进程启用完整动效，包括模型选择器的原生效果。两种入口都保留各主题的动画开关，不会更改 Windows 动效设置。
- 离线对比四套动画可运行 `node lab/preview.cjs`，再打开生成的 `artifacts/startup.html`。无需客户端或登录。该页面会嵌入本地提供的启动标志，分享前请检查素材使用权限。

## 指标如何读取

| 标签 | 含义 |
| --- | --- |
| EST | 观察当前可见的助手回复，使用 o200k_base 分词，约每秒计算一次，取最近约 3 秒的增量。 |
| AVG | Codex 完成消息的线程、轮次和消息标识都匹配时，使用服务端内容 token 数及其起止时间。 |
| EST AVG | 普通 ChatGPT 回复或缺少可匹配计数时，按可见文本和观测时长估算。 |
| Usage limit | 通过对应配置的 App Server 读取账户返回的窗口，通常每三分钟刷新，也会接收本地会话的限额更新。只展示有效的剩余额度。 |
| Context · used | 当前对话已使用的上下文比例。Codex 能匹配到当前会话时读取最近一次用量和窗口上限，空间充足时显示两者的 token 数。如客户端只提供百分比，就单独显示百分比。 |
| Context · EST | 普通 ChatGPT 缺少原生读数时，在本机估算已加载的用户与助手文字。只显示 token 数，分批计算时用 ≥ 标识。 |

窄窗下 Context 缩写为 CTX。无有效计数时显示横线。估算受客户端加载范围、富文本和分词方式影响，不包括输入草稿、隐藏推理、未加载历史、附件原文和图片。切换会话或压缩上下文后，数字可能减小。Context 显示已用量，Usage limit 显示剩余额度。

使用[共享额度](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits)的账户在 ChatGPT 和 Codex 中看到同一份余额。窗口以账户实际返回值为准，仪表不会将余额换算成剩余消息数。

后台挂起、分批输出、富文本和不同分词器会影响估算。短回复可能在第一次采样前完成。看不到有效数据时显示等待状态或横线。速度不包含隐藏推理和工具输出，也不能用来计算账单。

## 数据边界

- LAB 在 `.lab-private/` 内新建副本、用户配置、会话和缓存。增强启动器将增强层和偏好放在 `%LOCALAPPDATA%\OriginiumUI`，使用客户端原有的用户配置。两种入口都只连接自己启动的子进程。
- 请勿提交或分享运行目录、构建包、登录信息和本地素材。分享源码时请使用 Git 追踪的文件。
- 客户端负责自己的登录和持久化。测速和普通聊天的上下文估算在页面内处理文字。Codex 上下文通过线程摘要匹配当前配置下的本地会话文件，向界面返回匹配摘要、计数和上限。关闭 Context 即停止这项查询。项目不提供遥测收集服务。
- 本仓库没有 OpenAI 客户端二进制、游戏美术、账号凭据、会话记录或个人截图。作品名称、标识和字体归各自权利人所有。本项目与 OpenAI、鹰角网络没有官方关联。

## 验证与开发

```powershell
node --test test/core.test.mjs test/desktop.test.mjs test/context.test.mjs
node desktop/run.cjs --check --offline
```

[测试说明和实测范围](docs/verification.md) · [结构和限制](docs/architecture.md) · [素材说明](local-art/README.md)

## English

Use **Start-Lab.cmd** for an isolated local copy, or build the optional current-profile launcher with `& .\windows\build.ps1` on the pinned Windows build above. Both support **Settings → Appearance → Interface theme**, centered speed, usage and context indicators, optional frosted glass and four individually switchable startup scenes. The lab follows system motion preferences by default. The optional launcher enables full motion for its own client process. Keep the entire `artifacts\windows` folder in place after running `Install.cmd`, and use its `Restore-Original.cmd` to uninstall. Store updates can disable the enhancement until a new build is verified. Bring your own licensed artwork for local use. Review the code before using a signed-in account.
