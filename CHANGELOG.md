# 变更记录

本文件记录面向使用者与贡献者的行为变化。1.0.0 本机正式构建与验收分别记录；发行说明与实际附件以对应 Release 为准。

## [1.3.0] — 候选

- 词卡按词典顺序展示释义，区分词典例句和个人原句。常见词形优先，其他用法可展开。方向键可切换释义、语境和记录。可选简约、适中、完整，或实时预览并调整字段顺序。
- 随包 Core 改用 JDK 21 启动，减少依赖。现有资料继续使用格式 100。

## [1.2.0] — 2026-12-01

- 更新桌面与连接组件使用的 ws 到 8.23.1，核对安装包内的实际版本与代码。
- CI 超时诊断只记录相关运行时的名称和进程状态，避免打印本机授权参数。
- Windows 构建保留云机原有防护设置，分别报告全新安装的防护状态和真实升级结果。升级验收通过可见界面核对正式旧版的词本、笔记、语境和升级后的追加记录。
- 遇见记录区分日期错误与无匹配结果，支持清除全部筛选并继续输入。
- 修复打包测试读取仍在写入的临时 ASAR 时偶发的物料误报。
- 设置的「本机数据」可创建备份、预览并恢复，覆盖前自动保留当前库。
- 词库中心根据发行清单和本机已校验资源估算 Full 下载量。
- 桌面词卡支持近似读音和词条自测，练习中心及系统提醒可使用词库真题。
- 桌面运行信息从随包 LMCP 合同读取版本，安装包验收与已校验的合同交叉核对。
- Browser 1.1.0 可以在原工作区稍后上线时自动恢复业务会话。旧版遇到「等待恢复」时可打开一次词遇侧栏。
- 用例与旧词包行为见[词条读音与题库](docs/词条读音与题库.md)。

## [1.1.0] — 2026-11-20

### 新增

- 在 macOS arm64 之外支持 Windows x64（NSIS）与 Linux x64（AppImage + deb）。正式标签构建的三端安装包齐套并完成安装验收后才公开。
- 增加 IDEA 只读连接。插件可在 macOS / Linux 发现桌面端，双端发起邀请并在 IDEA 确认。IDEA 可读取词库与词卡，Browser 仍使用原有通道。
- IDEA 使用独立的同用户握手文件与随机密钥。Main 与 Core 均限制 IDEA 只能使用连接管理和词库读取方法。
- Windows 本机通道改为命名管道 + 传输令牌 + 收紧 DACL；描述符增加 `leximeet.{lmcp,mcp}-transport/1`，旧 `*-uds/1` 继续当 UDS。
- Windows MCP / Native Host 使用随包 PE stub 与 `.launch` 旁路，满足官方 MCP SDK `shell:false`。
- Native Messaging 覆盖 HKCU（Chrome / Edge 的 32 与 64 位视图）以及 Linux 用户级清单目录。
- 私有文件在 NTFS 上用 ACL 保护；Linux 系统通知与 XDG 开机自启标为尽力支持。
- GitHub Actions 矩阵覆盖 macos-15 / windows-2025 / ubuntu-24.04；干净 runner 上走 L2 安装冒烟。发布 feed 含 `win32-x64` / `linux-x64`。

### 修复

- 连接状态只在 IDEA 发现失败时添加诊断，保持正常状态字段兼容；更新三项通过生产代码使用的传递依赖至修复版本。
- 隔离 Native Host 首次登记显式创建私有浏览器根，保证不同默认权限下也能重复登记。
- 云端 Maven 刷新解析失败的条目，并缓存实际使用的隔离依赖仓库。
- 七天旅程在新题型已选中且可编辑后才键入，保留原有六模式计分断言。
- Linux 正式标签的安装界面测试使用独立虚拟显示，与主线安装冒烟一致。
- Linux 发行脚本统一安装附件的架构文件名，保留已验收的内容与 SHA-256。Windows 对实际发行 NSIS 入口执行 L2 安装、原生启动、Core/MCP 查词与卸载。
- 恢复发行可复用原标签已成功完成的同源码完整 CI 门禁，重新构建并验收三端发行候选包。
- 看词选义与临摹的 UI 回归在题型和可编辑输入框就绪后才键入。
- macOS / Linux 的浏览器共享宿主登记目录允许安全的 `0755`。词遇私有目录与凭据继续使用严格权限，不修改其他应用的登记。单个浏览器登记失败不再阻断另一个浏览器。
- 私有路径检查允许 macOS `/tmp` → `/private/tmp`、`/var` → `/private/var` 系统前缀，不再把本机 UDS 与临时目录误判为不安全。
- Windows / Linux 的 core-cross 门禁先准备随包 Core 词典；lint 检出 `core-java` 以便核对文档链接。
- Windows 单元测试不再依赖 POSIX 进程组或 inode 替换；`test:unit` 为单例加上时限，避免挂死占用整次作业。
- Windows 路径断言、NTFS 权限、`whoami.exe` 与 ASAR 正斜杠抽取与本机语义对齐；非 macOS 不再要求系统焦点监测 complete。
- 隔离目录回收在 Windows 上检查 NTFS ACL（拒绝 Everyone / Users / Authenticated Users），不再把缺少 POSIX 0o077 当成放行。
- 停止本轮进程在 Windows 用 `taskkill /T`、macOS 按 PID 与子进程、Linux 仍用进程组；各平台都有「停止后子进程确实退出」的真实进程测试。
- NTFS 收紧时目录用 `(OI)(CI)(F)`、文件只用 `(F)`，避免私有 JSON 写失败。Linux 的 `packageName` 放到 `deb`，符合 electron-builder 26 的 schema。
- Linux `.deb` 补 `linux.maintainer` 与项目主页，满足 electron-builder FpmTarget；不把缺少作者邮箱当成可跳过。Windows CI 仅在 core-cross 单元/Core 测试中把工作区、TEMP 与 `java.exe` 排除出 Defender，并用 `TEMP` 把 JUnit 临时目录放到工作区内；不注入 `JAVA_TOOL_OPTIONS`。不改 Core 的 15 秒产品预算。
- Desktop 等待 Core 启动：macOS/Linux 仍 45 秒；Windows 首次启动为 120 秒，覆盖 Defender 对随包 JRE 与 Jar 的实时扫描，不自动重试。install-smoke 的 Windows 任务保持 Defender 开启，用真实环境验证安装后启动。
- Windows 上 Core 启动失败把 stderr 落到运行目录文件再读。优先 `javaw`；父进程立刻关掉自己的文件句柄，避免 Windows 上 `close` 永远等不到而把 CI 挂死。`stop` 用进程树有界结束。随包 JRE 补 `javaw.exe`。分类码在中文前缀乱码时仍认固定 `[CODE]`。
- CI 拆成并行作业：lint 不阻塞；macOS verify / 七日旅程 / 打包三分片；Windows / Ubuntu 的 core-cross 与打包分开；install-smoke 只依赖对应平台安装包。启用 npm / Maven / Electron / electron-builder 缓存。作业超时收紧；门禁脚本超时后打印进程树。
- `JavaRuntime.stop` 只在 Windows 立刻 `taskkill /T /F`；POSIX 先 SIGTERM，2.5 秒后再 SIGKILL，与注释中的宽限期一致。
- Windows 提醒发音：PCM WAV 仍用 `SoundPlayer`；有道 / 微软默认的 MP3 改走 WPF `MediaPlayer`，临时文件带对应扩展名。
- Linux 浏览器资料与 XDG 开机自启目录和 `appDataRoot` 共用隔离 home 规则：真实 home 才读 `process.env.XDG_CONFIG_HOME`。
- Linux Desktop Entry 的 `Exec=` 按规范加双引号并转义，避免 AppImage 路径含空格时被拆开。
- Windows PE stub 编进 `.runtime/native`，MSVC/MinGW 的 `.obj` 不落源码树，避免 NSIS 构建把清单判成脏工作区。macOS 打包验收通过 Playwright globalSetup 自行准备 Full 词典。install-smoke 在对应打包作业失败时跳过，不再拉不存在的产物。
- Windows 上 Core 启动失败分类：退出后再读一次 stderr 文件，删除运行副本允许重试；`stop` 按 PID 确认仍存活再 `taskkill /T`，并拆掉 stdout。不用 `javaw`——它会脱离父进程，既丢 System.err 又杀不掉 JVM；改为 `java.exe` + `windowsHide` + 文件 stderr，对齐 Core 自己的进程测试。Windows 安装冒烟给 Electron 加 `--disable-gpu`，失败时打印资料目录与应用 stderr。
- Windows `stop` 除 PID 外按 `--data-dir` 命令行回收仍持锁的 JVM，避免 Node 跟踪的 PID 对不上而留下 java.exe、挂住 `test:integration`。命令行查询的 PowerShell 用分号分隔赋值，并走 EncodedCommand；CIM 先按 `java.exe`/`javaw.exe`/`node.exe` 缩小。路径与过滤条件用单引号字面量，不再把 `JSON.stringify` 嵌进 PowerShell 双引号。JVM 增加 `-Dleximeet.instance` 供回收。`DATA_IN_USE` 等未占住目录的启动失败只按实例标记回收，不误杀同目录持锁进程。残留子进程超时后 `unref`，避免测试 runner 被句柄拖死。集成测试清理遇到 `EPERM` 不当成失败。Windows 冷启动探测 Maven/JDK 21 超时加宽并重试。CI 把 `TEMP` 指到工作区后先收紧该目录 ACL；LMCP 隔离夹具用 `ensurePrivateDirectory`，网关测试连接 `path`（命名管道没有 `socketPath`）。`icacls` / `reg.exe` / `whoami.exe` / `taskkill.exe` 固定 `%SystemRoot%\\System32\\<名字>.exe`；`powershell.exe` 单独解析 `%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`。不给测试补 PATH。Host catch 把 `error.message` 写到 stderr。Native 测试的 unregister 放进 `finally`，`hostName` 带每例独有后缀并按名字清 HKCU 残留。命名管道路径经环境变量传给 PowerShell；Win32 ACL 收紧失败则关闭监听并启动失败（`NAMED_PIPE_ACL_FAILED`）。`SetNamedSecurityInfo` 先按 `SE_FILE_OBJECT` 找 `\\\\.\\pipe\\<名>`，再回退 `SE_KERNEL_OBJECT`，避免把已监听的管道当成互斥/事件而报找不到文件。管道 DACL 断言接受 whoami 与 `WindowsIdentity` 的用户 SID 不一致，以及 `ConvertSecurityDescriptorToStringSecurityDescriptor` 把 RID 500 写成的 `LA`（也可认 `BA`）；传输单测不再要求回读必须含 `S-1-5-` 字面量。LMCP / MCP `start` 失败把 `error.message` 写到 stderr，安装冒烟失败时再打印 `logs/`。LMCP 接受新连接与查询状态时清掉已销毁或半开仍占槽的套接字，避免 Windows 命名管道上客户端先关、服务端 close 晚到时把后续握手挂死。生命周期用例在复用连接前等待管道实例回收，握手失败则重试。`test:lmcp:transport` 门禁加到 420 秒，覆盖 Windows 上每例 Restrict 的 PowerShell 开销。Native Host 撤销时，清单 ACL 不再私有也视为 `NATIVE_REGISTRATION_CHANGED`。Windows 登记用例检查 PE stub 与 `.launch` 旁路，不再在 exe 文本里找 `NODE_OPTIONS`。设置页与 `inspectClient` 把 `projectDir` / `resourcesPath` 传给启动器；未指定查找根时回退打包 `resources` 与仓库 `.runtime/native`，避免设置页/测试再报 `WINDOWS_PE_STUB_MISSING`。隔离 `homeDir` 的启动器写到该 home 下，不误用本机 `APPDATA` / `XDG_CONFIG_HOME`。读取 Codex TOML 的 `command` 时反转义，Windows 路径才能对上磁盘并保持幂等。MCP SDK 用例收尾加时限，Windows 上 `rmSync` 遇 `EPERM`/`EBUSY` 忽略，并把 PE stub 的 stderr 打出来。MCP 用例按 PE + `.launch` 断言；残留 UDS 夹具只在 POSIX 跑。NSIS 冒烟清理隔离目录遇 `EPERM`/`EBUSY` 不当成失败。Node 默认 DACL 不是独占，启动后回读 SDDL，只允许当前用户与 SYSTEM。进程树诊断带父进程 PID；后台测试拦截 `showErrorBox` 时把原始错误写到 stderr。外置 Host 白名单补 `powershell.cjs`。安装冒烟只加 `--disable-gpu`、保留软件光栅。隔离冒烟先创建 `AppData\\Roaming`/`Local`。词典下载失败重试并缓存 `.runtime/dictionary-source`，不回退本机 7897 / 12334 代理。macOS verify 的 `test:desktop` 门禁按约 1.5 倍实测放宽到 900 秒，作业超时 30 分钟。

### 边界

- Windows 不代码签名，发行说明写明 SmartScreen「未知发布者」。macOS 保持 ad-hoc，未公证。
- 不做 Windows/Linux arm64、macOS Intel；不认 `CODEX_HOME`；不改 LMCP 1.0.0 冻结快照。
- 浏览器仍只支持 Chrome + Edge。真实三家助手客户端与系统通知听感仍须人工验收。

## [1.0.1] — 2026-10-14

### 新增

- 1.0.1「AI 助手连接」：macOS arm64 上把本机词典、单词本和学习进度提供给 Cursor、Codex、Claude Code。使用官方 MCP，与插件 LMCP 分开。
- 路由式工具 `leximeet_help` / `describe` / `query` / `write`。默认只读；唯一写入是加入单词本，需设置授权且可撤销。不允许助手提交复习判题。
- 设置页检测、一键接入、测试连接、断开和写入开关。客户端配置只写稳定启动脚本绝对路径，不含 Core 令牌或端口。

### 修复

- MCP stdio 按官方规范改为换行分隔 JSON，不再使用 LSP 的 Content-Length。
- 设置页「测试连接」不再误校验 clientId。
- Codex TOML 写入/断开按真正表头解析：行尾注释、前后空白、引号键名与 `[[数组表]]`，不再删掉 leximeet 之后的用户配置。
- 去掉无效的 `--run-as-node`；三家客户端只配置稳定启动脚本，由脚本导出 `ELECTRON_RUN_AS_NODE` 再 exec Electron。
- 桌面未开时 `initialize` 仍成功，工具调用才返回 `DESKTOP_NOT_RUNNING`。残留的陈旧 UDS 拒绝连接时同样走本地握手，不再挂起客户端。
- Cursor 安装链接按官方文档对 `name`/`config` 做 `encodeURIComponent`；Codex CLI 接入后补写 `default_tools_approval_mode = "writes"`。

### 维护

- Core `core-java` gitlink 同步到公开提交 `a98afa8`（通知静默、协议 2025-06-18、未知工具 -32602、只限流 tools/call、列表缩页、非法日期 `INVALID_ARGUMENT`、mutation 回执按 clientId+指纹隔离）。
- 删除误提交的 `git-commit-message.txt`。
- 同步 Core 已公开 1.0.0 的首页与验收文档，明确首版测试库与后续正式资料兼容的边界；原发行标签、程序与附件来源保持不变。
- Core 子模块同步发行文档维护提交，修正 Release 阅读入口；已公开安装物的来源仍由原标签和发行清单记录。

- 正式发行说明使用固定 `1.0.0` 标签的完整文档链接，修复粘贴到 GitHub Release 后的相对路径解析错误。

- 安装器 CI 在独立 runner 准备锁定的 Full 测试资源，继续验证实际应用的 Core / Full 切换，不修改随包 Core 资源或跳过安装检查。
- 增加未公开发行的标签恢复入口：完整检查、构建、源码归档与发布均固定到原注解标签提交；已有 Release 或状态无法确认时拒绝覆盖。

## [1.0.0] — 2026-10-07

### 发布与维护

- 正式标签流水线完成完整门禁后构建 macOS arm64 DMG/ZIP，执行真实隔离安装；只发布原样安装器、Desktop/Core 完整对应源码、许可与逐文件摘要。
- 发布任务单独取得 contents:write，上传完整草稿后公开，新增错版本、未安装、脏来源与附件篡改的拒绝测试。

- 练习操作在初次草稿保存期间禁用，保存完成后自动恢复，避免教学首击无响应或输入被丢弃；统一揭示、反馈、输入、提示及导航的忙碌状态，真实 IPC 等待回归覆盖列表、临摹、听音和选义。

- 修正 Core 子模块测试残留的 GitHub 固定地址要求，增加两个平台 HTTPS / SSH 相对来源解析检查，并保留固定提交空检出验证；同步 Core 的 Windows 路径与权限测试夹具修复（包含挂载拒绝用例），以及验证脚本的 UTF-8 输出和 SQLite 临时连接关闭。

- 更新固定的 Desktop Core 提交，纳入 Windows CI 的 Maven 参数解析修复；子模块仍以精确提交复现构建。

- GitHub 与 Gitee 并列提供源码、贡献及发布入口，说明同版本源码、标签与发行文件的一致性要求。
- 区分现有 GitHub Actions、词典下载来源与 Gitee 仓库托管，正式标签在最终验收后创建。
- Desktop Core 子模块改为同平台的相对地址，补充已有检出与 Fork 配置方法。

### 新增

- 词库当前页多选、多词本批量追加、回收二次确认及批量恢复；排序与真实义项词性筛选。个人编辑收敛到笔记和多单词本。
- 学习预测面板：当前初学完成量、额度曲线、七天具体候选；只读查询与今日任务保持一致。
- 应用及通知采用透明品牌符号，提供可复现 ICNS/ICO 导出与透明像素检查。

- 词库、预测、听音与透明图标提供明暗和窄窗对照；具体源码、安装包及双端验收分别记录于测试文档。

- 本地离线词典、Core/Full Text 增量安装，规划、六种练习、积分/FSRS、系统通知单题、笔记/语境/单词本与回收站。
- 浏览器与桌面本机发现、用户确认连接、网页查词/采集、双端断开与撤权；连接时封存插件独立资料，桌面保留新增采集。
- 三入口单句脱敏、UTF-16 限长与滚动七天去重；可靠回执、真实创建通知和可配置偏好。
- 后台隔离自动测试：真实 Java/SQLite、Native Host、Electron、生产浏览器扩展、七天日常、随包环境和候选升级。

### 修复

- 随包双端验收只读扩展实际初始化的个人资料，不再硬编码退休的 IndexedDB 版本；缺失资料时明确失败，不由测试创建或升级数据库。

- 首次软件标签统一为 `1.0.0`；公开 main 保留远程原始 init 与一个完整结果提交，开发历史备份仅留本地。正式协议来源与 Core gitlink 同步，发布物料重新记录实际源码与校验和。

- 跨项目文档使用公开链接，独立克隆不依赖邻仓存在；文档门禁拒绝越出本仓的 Markdown/HTML 链接，并以真实邻仓存在的负例防止回归。

- 同步最终 Core 的大型词典批量冻结修复，首次切换范围不再因逐词 SQL 超时；模式断点、草稿、排序和身份语义保持。
- 实际 ASAR 物料门禁拒绝构建下载/缓存依赖进入运行包，补齐真实嵌套与 unpacked 负例；保留上游尚未修复的构建依赖风险说明。

- 正式 LMCP 与 Core 个人领域统一为笔记语义，移除手动采集释义输入和隐藏传输字段。未知词允许保存语境与笔记，公共释义仍由 Dictionary 提供；旧字段即使为空也明确拒绝。

- 六模式各自恢复位置和草稿；重开只刷新当前模式，纳入后来收录的词，保留其他模式和已记成绩。
- 听音等输入模式提示改为幽灵文字，保留可编辑输入；恢复已确认题后能继续，不停在只读答案。
- 目标词回收标记从词库、任务、练习和预测中生效；纯引用恢复不伪造采集。

- 听音辨词在正确结果确认至少一秒后，等待本题真实发音及完成回执再自动继续；音频失败、停止或超时可退出等待，重开、切模式与离页不残留旧推进。
- 正常练习保存使用固定高度状态行，不再把幂等恢复标记误报成错误红条；未知回执时锁定原答案，以原提交恢复。正确回执确认后停留一秒，连续点击不重复记分或跳过本题。
- 选择题先从冻结练习范围选择真实释义，再用有界公共词典窗口补齐候选，避免每题反复使用词典开头的相同干扰项。

- 正式 LMCP 1.x 按主版本、最低 API 与必需能力协商，预发布版本仍固定候选身份；构建规范快照继续精确验证。随包连接新增 Node/The 归并、同句不重复、异句保留与独立资料封存的真实第九场回归。
- 应用包附原始 Electron `LICENSE` 与 `LICENSES.chromium.html`，并以实际包内容验证运行时、词典、Host 和许可物料。

- 正确练习确认保存后稳定显示一秒再自动继续，换题保留原内容至新题就绪；快速点击、输入确认和旧计时器不再跳过反馈或重复计分。
- 临摹未输入字母改为幽灵提示，输入正确后清晰着色，保留默写无提示和真实输入法编辑。
- 同词同安全句子的七天查重忽略大小写，原语境与位置不改写；不同句子继续保留。
- 学习规划切换步骤回到表单顶部，目标列表的滚动位置不再隐藏每天新学和所选目标；返回步骤保留草稿。

- 练习快速操作、教学切页、未知回执与提示读取失败的恢复；原身份重试不重复记分，重新开始保留业务事实。
- Markdown 词卡安全渲染、状态筛选、规划原子保存与草稿、采集重复/脱敏/来源范围和浏览器连接入口。
- 合格提前主动复习在 Core 重放后保留当日完成量，与独立 Browser 统一；不延长尚未到期的 FSRS 排期。

### 维护

- 移出未引用的旧界面截图和已退休备份设置对照；明确此前连接验收的日期与规范范围，修正六模式独立位置的人工检查步骤。CI 整体预算调为 60 分钟，保持业务超时和测试断言。

- 最终规范完成 Core 174 项、Desktop 326 项、HTTP/Host 9/47 项、原生 UI 56 项与七天链路 7 项本机复验；重拍 13 张当前源码使用图，区分历史截图与实际安装证据。Browser 最终双端验收单独待办。

- 自有源码的单行块注释统一为行注释，保留完整说明和运行逻辑。

- 理顺使用与架构文档的时间、范围和操作表述，修正连接与测试注释中的不自然搭配；行为、学习规则和权限条件保持一致。
- 补充八个场景的逐步操作演示与完整窗口截图入口，图片采用紧凑展示；新增真实笔记、多词本编辑的明暗截图用例与保存结果核验。
- 校准公开说明中的退休翻译、用户标签与批量归类按钮名称，保留已有润色、学习规则及授权边界。

- 修正代码与测试注释中的重复措辞、句法搭配和中英文间距；保留技术条件、授权边界、时序与既有行为。

- 修正文档中的熟悉度术语、教学推进条件及保存、采样与验收边界；保留现有功能、数据规则、版本、接口与验证状态。

- 润色公开中文文档，补全使用、开发和测试说明中的省略句，减少术语堆叠；保留功能范围、数据规则、版本、接口与验收状态。

- 此前开发候选完成真实 DMG 隔离安装及源码/随包双端各九场复验，分别记录来源、生产字节与边界；补充完整对应源码归档、JDK/工具准备及实测体积。
- 随包 CLI 的退出清理回归统一核对现行词典索引 v3，保留实际进程、Native 注册、焦点及生产字节断言。
- 新增 `release:local`：检查已提交来源、构建独立候选、核对许可与实际物料，再从安装器隔离安装并运行应用；失败候选不作为默认验收对象。
- 正式初发采用稳定 `workspaces/v1` 资料空间，开发采用 `dev-v1`；旧未发布试用库原地保留，不迁移或删除。未知结构安全拒绝，启动诊断不泄露私人内容。
- 个人 JSON 备份保存完整现行 SQLite 快照，移除已退休实验模型；恢复明确替换并轮换授权世代，不遗失当前计划、成绩、笔记与词本关系。
- 退休旧词条/词本/用户标签基础 CRUD 及用户标签死表；内部个人编辑只接笔记、多词本和版本校验，保留冻结 LMCP 字段与实际词形语法信息。
- 退休 23 个未使用前端文件、旧页面替身/像素基线及旧模型测试；正式前端入口闭包和三层命名 IPC 增加一致性守门。
- 拆除旧 ECDICT 同步启动、ZIP 内容包、联网翻译及旧学习实验接口，删除仅服务这条链的资源和通知，保留 Dictionary 0.0.3 数据来源与真实发音依赖。
- 视觉专项转为当前真实 Electron/Core 使用链路的明暗和窄窗截图；修复安装验收转发到不存在套件的问题，升级断言改为现行关系资料。

- 核实正式源码入口、外部依赖/素材与旧 ECDICT 接线，新增源码与安装物边界说明；当前清理后的安装物须重新构建，不沿用旧体积与摘要。
- 补齐编译进入前端的 Vue runtime 完整 MIT 通知及固定版本/完整性来源；现存旧包未自动更新，正式构建须重新核验随包物料。

- 架构、功能、采集和连接文档统一显示明暗 SVG，保留可编辑 Mermaid 源与摘要清单；规范快照和应用运行依赖不变。

- 新增面向贡献者的实际架构设计和功能设计，说明进程、模块、事务、草稿、题目冻结、系统能力与失败恢复。

- 双端隔离验收最终退出后自动回收自有应用、业务资料与扩展副本，保留日志与验收记录；异常环境支持按会话 UUID 安全回收，运行中和外部应用包不删除。
- 原生 UI 测试统一绑定真实业务主窗口，并核验 resize 后 renderer 尺寸，避免收起的采集编辑器干扰窄窗截图和断言。
- 应用与 LMCP 消费快照固定到 1.0.0，更新 Core gitlink；19 方法的规范语义不变。
- 同步规范控制方法与确认位置的文字纠错及新交付摘要，记录来源；真实联调守门扩展为当前九场，旧八场报告不能替代新增同词同句场景。
- 归并公开 docs，精简合成资料截图，补齐使用、开发、贡献、安全、许可与未来路线。
- 引入固定 Prettier / Core Spotless、公共文档与可信物料检查；Actions 固定 SHA，补七天测试与清理预览。
- 更新 ws、serialize-javascript 及兼容辅助依赖；生产 npm 审计为 0，构建链未修复公告单独披露。

### 边界

- 1.0.0 不含云登录/LMSP同步、首次连接资料合并或旧 0.x 测试库转换。
- macOS arm64 为当前真实验收平台；签名公证、商店、其他 OS 和远端 Actions 另有发布门禁。
