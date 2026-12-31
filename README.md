# Originium UI

Windows 桌面版 ChatGPT 与 Codex 的独立主题实验。可以在原生 **Settings → Appearance → Interface theme** 中切换四套界面。保留原版模式、配色和字体控件，以及两种输入框各自的原生圆角。

| 主题 | 界面 | 强调色 |
| --- | --- | --- |
| Original | 沿用桌面客户端设置，隐藏增强测速条 | 系统配色 |
| Rhodes Island · 罗德岛制药 | 蓝黑背景，浅色文字，紧凑英文标签 | `#43CBFA` |
| Rhine Lab · 莱茵科技 | 暖白底色，绿色分隔与轻量标签 | `#1B654F` |
| 终末地工业 | 石墨底色，中文增强控件 | `#F6FC26` |

每个自定义主题单独保存背景、徽记、不透明度、Token speed 和 Usage limit 选项。原生菜单继续使用客户端的语言。关闭背景后保持纯色。仓库默认使用纯色和字母标记，[可选贴图](local-art/README.md) 由使用者在本机提供。

## 启动

1. 需要 Windows x64、已安装的 OpenAI.Codex **26.1218.14179.0** 和约 2 GB 的副本空间，另预留缓存空间。启动器优先使用客户端配套运行时，也可使用标准安装路径的 Node.js 22+。
2. 下载并解压项目到可写的本地目录，双击 **Start-Lab.cmd**。运行时不需要安装 npm 包。首次准备会校验本机版本，复制完整应用，并从 OpenAI 下载约 3.6 MB 的分词表。已有匹配的分词表时跳过下载。
3. 认准窗口顶端的 **LAB / ISOLATED**。首次使用需要在副本内正常登录。打开设置中的外观页，选择主题即可生效。保持启动器窗口运行，输入 `Q` 并回车可结束副本。
4. 普通快捷方式仍打开原版。这个项目没有修改已安装客户端的入口，也不会自动开机启动。更新客户端后如版本校验失败，请等待兼容性复测。

> 这是第三方界面实验。它通过子进程的私有调试管道在副本内运行本地代码，依赖桌面页面结构。请先审阅代码，在信任的目录中运行。独立配置文件不能代替系统沙箱。登录同一个账号仍可能同步会话，发出的消息会正常使用账号额度。

## 指标如何读取

| 标签 | 含义 |
| --- | --- |
| EST | 观察当前可见的助手回复，使用 o200k_base 分词，约每秒计算一次，取最近约 3 秒的增量。 |
| AVG | Codex 完成消息的线程、轮次和消息标识都匹配时，使用服务端内容 token 数及其起止时间。 |
| EST AVG | 普通 ChatGPT 回复或缺少可匹配计数时，按可见文本和观测时长估算。 |
| Usage limit | 通过副本的 App Server 读取账户返回的窗口，并接收本地会话记录里的限额更新。只展示有效的剩余额度。 |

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

An independent, Windows-only UI lab for the combined ChatGPT and Codex desktop client. Run **Start-Lab.cmd**, sign in to the **LAB / ISOLATED** copy, then choose **Settings → Appearance → Interface theme**. View live estimates and per-message averages in the header. The public build supports solid colours without artwork. The lab is pinned to the desktop version listed above and keeps its own local profile. It does not isolate cloud account activity.
