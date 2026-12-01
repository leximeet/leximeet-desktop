# 后台自动化测试

日常回归通过 Playwright 向测试页面发送输入，不使用系统键鼠自动操作。真实 Electron、preload / Main、Java Core 和 SQLite 保留；页面截图不需要把应用切到前台。

## 一键运行

在仓库目录执行：

```bash
bash scripts/test-background.sh
```

也可使用 `npm run test:background`。脚本复用现有 Node.js 24+ / JDK 21 / Maven 3.9 的隔离环境准备，并将测试进程优先级降低 10。Desktop 单元最多同时运行两个文件，Electron 串行运行；降低优先级不等于没有 CPU / 内存开销。

`bash scripts/test-desktop.sh --verify` 与 `npm run verify:desktop` 保留为兼容入口。直接使用 npm 时须先准备 JDK 21。`test:desktop` 单独运行当前 Electron 用例，`test:package:desktop` 验证本平台的实际应用包，并在 Playwright globalSetup 中自行准备锁定的 Full 测试源，不依赖 verify 分片的工作目录。

七天连续使用另有后台入口 `bash scripts/test-desktop.sh --journey`：首启、普通/教学练习回归、七天、明暗视觉分别报告；日期由 test profile 内的业务时钟文件推进，不改变系统时间。两份不同版本真实应用的升级专项使用 `--journey --upgrade 旧可执行文件 新可执行文件`。完整说明见[日常使用与升级测试](日常使用与升级测试.md)。

**可见人工验收是另一入口**：`bash scripts/test-desktop.sh` 或 `npm run accept:desktop` 会打开应用窗口，供用户亲自体验；旧 `test:lmcp:manual` 还会打开独立浏览器，不属于工作期间的后台回归。

## 隔离与保护

| 环节                         | 后台测试行为                                                                    | 保留的验证                                                   |
| ---------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 桌面窗口                     | 创建时隐藏、不可聚焦；阻止 show / showInactive / focus / restore 和重新启用聚焦 | 真实 renderer、输入、滚动、尺寸、布局、截图与 IPC            |
| 音频                         | Chromium 输出静音，不能通过取消静音逃逸；通知不启动 afplay                      | 获取、缓存、加载解码、结束回执、失败与取消链路；实际听感另验 |
| 系统剪贴板与全局快捷键       | 受控输入与注册替身，不占用操作者剪贴板或快捷键                                  | 识别、目标匹配、采集事务、逐词队列、倒计时与业务回调         |
| 系统通知                     | 受控投递；通知正文点击也遵守隐藏策略                                            | 真实 Main、固定题目、Core 判题、幂等、SQLite 与页面刷新      |
| Finder、系统设置与原生文件框 | 误调用明确失败，不能拉起宿主窗口或伪造成功                                      | 命名操作和参数约束；真实系统展示另验                         |
| 资料与下载                   | 每例独立目录和动态端口，下载绑定本例目录                                        | 持久化、重启、升级、随包 Java 与 Full 词典                   |
| 学习与采集时间               | 明确的 test profile 专属业务时钟文件；协议会话/超时仍为真实时间                 | 七天计划、休息、计分/FSRS、去重窗口与提醒调度                |

自动用例不能通过 `extraEnv` 覆盖测试 profile、资料目录或静默设置。Playwright 配置拒绝 `--headed`、`--debug`、`--ui` 以及启用 `PWDEBUG`，避免自动打开可见浏览器或 Inspector。

### 已有浏览器宿主目录

`tests/unit/native-registration-directory.test.cjs` 在本轮自有目录中构造既有 `0755` 浏览器登记目录和其他应用的宿主文件，验证首次登记、来源追加、缓存复核与撤销均不改变原目录或其他文件。可写目录、软链接、清单篡改和私密目录权限放宽必须拒绝；Windows 继续使用对应 NTFS/注册表用例，POSIX 权限专项不冒称 Windows 验证。

其中的传输专项启动真实 `LmcpGateway` 和自有 UDS，核对 `0755` 登记能够加载并认证，清单篡改后立即撤销来源和已打开端口。Core 在该专项是边界替身，它不替代真实 Java、正式 Chrome/Edge 或安装包验收。空隔离目录上的成功不能证明用户已有浏览器环境可以自动登记；[连接排障](插件连接.md#已安装但无法发现时怎样定位)按阶段说明检查点。

## macOS 的系统焦点检查

窗口是否聚焦与系统前台应用是否切换分别检查：

1. Main 在框架创建窗口前安装保护，累计首窗及后来采集窗口的真实 show / focus 违规，不在启动后清零。
2. 启动 Electron **之前**运行只读的 AppKit 监测工具，通过前台应用激活事件及 100ms 变化取样观察 PID。
3. `launch()` 返回后登记本轮 Electron PID / 独立进程组，启动期间已记录的激活也参与检查；正常切换到其他工作应用不算失败。
4. 应用退出并完成本轮进程清理后停止监测。监测自身不能变成前台应用，中途退出或证据不完整使验收失败。

macOS 需要 Xcode Command Line Tools 的 `xcrun swiftc` 编译只读工具；编译缓存和 Swift 模块缓存均在 `.runtime/test-tools`。无需辅助功能、录屏授权，也不读取窗口标题、文档正文或应用名称。缺少编译工具或前台环境不可观测时，测试在启动 Electron 前报错；不会静默跳过焦点门禁，也不会自动打开系统安装或授权窗口。

依据：[Apple 前台应用属性](https://developer.apple.com/documentation/appkit/nsworkspace/frontmostapplication)、[应用激活通知](https://developer.apple.com/documentation/appkit/nsworkspace/didactivateapplicationnotification)、[Electron 激活策略](https://www.electronjs.org/docs/latest/api/app#appsetactivationpolicypolicy-macos)。

Windows / Linux 仍使用隐藏窗口、静音、受控输入和资源隔离，但本轮没有实现这些平台的系统前台应用监测；报告明确标记 `supported: false`，不冒称完成 macOS 同等验收。

隔离会话回收在 POSIX 上拒绝组/其他可访问的目录；在 Windows 上改为检查 NTFS DACL，出现 Everyone、`BUILTIN\Users` 或 Authenticated Users 即保留资料。结束本轮进程时 Linux 向独立进程组发信号，Windows 使用 `taskkill /PID /T`，macOS 结束记录的 PID 及其子进程；单元测试在各平台生成真实子进程树，断言停止后子孙 PID 不存在。父进程先退出后的进程组回收仍只在 Linux 验证。

## 查看报告与验收边界

当前桌面报告：`playwright-report/desktop-001`；实际应用包报告：`playwright-report/desktop-001-package`。每个启动会话附加：

- `*-window-guard.json`：首窗起的窗口违规、被阻止的激活 / 宿主操作和静音策略。
- `*-os-focus.json`：观测起止时间、完整性、本轮 PID 和系统激活违规；不输出操作者其他应用的 PID 明细。
- 页面截图、trace、隔离日志和真实运行时信息。

测试通过表示，本次运行未观测到测试进程抢焦点，窗口保护、业务断言和进程清理也已通过；这不保证在所有系统版本上永远不会抢焦点。系统可见通知、权限选择、实际的全局快捷键、真人操作输入法时的候选窗，以及扬声器听感，仍需明确安排人工验收；如需自动操作这些宿主能力，应使用独立 macOS 测试机器或虚拟机。

`test:ui` 为真实 `test:desktop` 的别名；旧页面的 Renderer 替身、旧模型原生用例及其像素基线已退休。`npm run test:visual` 运行当前 `practice-usage-capture.spec.cjs`，实际操作 Electron → Main → Core → SQLite，并输出明亮、黑暗和窄窗截图及布局断言。它是人工视觉审查的截图来源，不是像素差异门禁；不存在自动更新旧基线的入口。后台运行不会减少当前业务、教学、明暗布局及随包 Java 的验收要求。

[操作演示](操作演示.md)的笔记与多词本截图可独立复现：准备当前前端与 Core 后，运行 `npx playwright test --config playwright.desktop.config.cjs tests/desktop001/docs-note-capture.spec.cjs`。默认输出到 `test-results/docs-demo`，也可通过 `LEXIMEET_DOCS_CAPTURE` 指定本轮截图目录。用例通过真实界面创建词本、手动记录与编辑，保存后核对 Core 的笔记和关系；沿用隐藏窗口、静音与焦点门禁，不操作日常剪贴板。网页、插件确认窗口和连接成功状态应从真实双端用例截取，不能在独立桌面用例中伪造连接状态。

## 持续集成门禁

| 工作流             | 范围                                                                                                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ci.yml             | lint（5 分钟，不阻塞其它作业）；macOS 三分片并行（verify / 七日旅程 / 打包）；Windows 与 Ubuntu 的 core-cross 与打包分开；install-smoke 只 `needs` 对应平台打包产物。`concurrency` 按 workflow+ref，仅取消 PR/分支进行中的 run |
| lmcp-workspace.yml | 固定 Browser 引用和 Core gitlink；生产扩展通过真实 Native Host 连接源码与打包 Desktop；Linux 可无头联调，Windows 插件仍人工                                                                                                    |
| visual.yml         | 手动运行当前真实原生使用链路及明暗/窄窗截图，供人工审查；不宣称像素比较通过                                                                                                                                                    |
| candidate.yml      | 三端矩阵构建全部安装包（mac dmg/zip、win nsis、linux AppImage+deb），真实安装验证与对应源码；三端齐套后合并 feed / SHA256SUMS 再公开 Release                                                                                   |

`ci.yml` 作业预算：lint 5 分钟，macOS verify 30 分钟（`test:desktop` 门禁 900 秒，约 1.5 倍实测），macOS journey / package 与 Ubuntu 各 25 分钟，Windows core-cross 20 分钟，install-smoke 10 分钟。Linux / Windows 安装冒烟不再等待 macOS；对应平台打包失败则该平台 smoke 跳过，不下载空产物。启用 npm、Maven、`.runtime/electron-cache`、electron-builder 与 `.runtime/dictionary-source` 缓存。Windows **core-cross** 在单元/Core 测试前把工作区、TEMP 与 `java.exe`/`javaw.exe` 加入 Defender 排除，并把 `TEMP`/`TMP` 指到工作区内的 `.runtime/ci-tmp`，随即按当前用户收紧该目录 ACL；不注入 `JAVA_TOOL_OPTIONS`。不修改 Core 的 15 秒产品预算。**install-smoke 的 Windows 任务先打开 Defender 实时保护再确认**，不排除工作区或安装目录；启动 Electron 时只加 `--disable-gpu`（保留软件光栅），后台测试关闭硬件加速，`showErrorBox` 只记录并把原始错误写到 stderr。LMCP / MCP `start` 失败同样写 stderr；冒烟失败时打印 `logs/`。隔离资料先创建 `AppData\\Roaming` 与 `Local`，避免 `getPath('appData')` 失败。应用中途退出则冒烟立即失败。产品侧 Desktop 等待 Core 握手：POSIX 45 秒，Windows 120 秒。Windows 启动 Core 用 `java.exe` + 隐藏窗口（不用会脱离父进程的 `javaw`），父进程立刻关掉 stderr 文件句柄；失败分类在 exit 后再读 stderr 文件；`stop` 在 Windows 立刻 `taskkill /T`，POSIX 先 SIGTERM、2.5 秒后再 SIGKILL，成功占住目录的实例才按 `--data-dir` 命令行回收仍持锁的 JVM，启动失败（如 `DATA_IN_USE`）只按 `-Dleximeet.instance` 回收以免误杀持锁原进程。门禁脚本超时后打印带父进程 PID 的进程树；`test:lmcp:transport` 预算 420 秒（Windows 上每例 Restrict 约 2 秒）。`test:mcp` 在 Windows 上按 PE stub 与 `.launch` 断言启动器；陈旧 UDS 夹具只在 POSIX 运行。词典准备下载失败会重试，缓存 `.runtime/dictionary-source`，不回退本机 7897 / 12334 代理。`icacls` / `reg.exe` / `whoami.exe` / `taskkill.exe` 使用 `System32\\<名字>.exe`；`powershell.exe` 使用 `System32\\WindowsPowerShell\\v1.0\\powershell.exe`。不给测试补 PATH。命名管道 Win32 ACL 用 `SE_FILE_OBJECT` 收紧 `\\\\.\\pipe\\<名>`，失败则关闭监听并启动失败，回读 DACL 只允许当前用户与 SYSTEM（SDDL 可能把管理员 RID 500 写成 `LA`）。LMCP 接受新连接与查询状态时清掉已销毁或半开仍占槽的套接字。Windows 冷启动探测 Maven/JDK 超时 30 秒并重试，失败时打印 `mvn -version` 原文。业务请求的 15 秒预算、单例断言和零重试策略保持不变；作业预算不代表实测耗时或远端检查已经通过。

Core 子模块单元测试在临时空仓中让 Git 解析相对来源，覆盖 GitHub / Gitee 的 HTTPS 与 SSH 地址；随后从本地 Core 检出固定 gitlink 并核对源码。解析检查不访问网络，也不改开发者的远端或全局配置；远端是否能取得该提交仍由实际递归检出验证。

Actions 固定到完整 SHA，检查和构建任务使用只读凭据，只有正式标签的最终发布任务取得 Release 写权限；证据包含生产物料指纹。`macos-15` 当前为 arm64，平台规格以[GitHub 官方文档](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)为准。配置校验通过不代表远程执行通过；获得推送授权后，还需实际运行远程 Actions。

## 当前版本的验收记录

旧页面、实验模型和标签功能退休后，测试总数会随有效用例变化。结果以最终候选的报告为准，不累加历史套件的数量；当前前端、Main、Core 和 Browser 的运行物料必须对应同轮来源。

| 层次               | 必须证明的事情                                              | 报告                                                        |
| ------------------ | ----------------------------------------------------------- | ----------------------------------------------------------- |
| Desktop 单元       | 当前入口闭包、命名合同、异步草稿、练习确认、隐私、物料负例  | `npm run test:unit`                                         |
| Core               | 当前 SQLite 结构、真实事务、积分/FSRS、备份、身份与拒旧入口 | `core-java/target/surefire-reports`                         |
| HTTP / Native Host | 真实子进程、鉴权、传输、失败清理                            | `test:integration` / `test:lmcp:transport`                  |
| AI 助手连接        | 路由/权限/参数、配置写入、schema 快照、shim、无密钥与畸形帧 | `verify:mcp:contract` / `test:mcp`                          |
| 完整原生 UI        | 新装、教学、六方式、重启、词库、Full 切换与明暗窄窗         | `test-results/desktop-001`                                  |
| 七天使用           | 业务时钟、学三休一再学三、模式切换、笔记、提醒与恢复        | `test-results/daily-journey`                                |
| 源码双端           | 生产扩展、实际侧栏/浮球、连接归属、采集去重与回执           | `test-results/connected-real-browser`                       |
| 安装后的应用       | 安装器实际展开、随包 Java、离线词典、规划、练习和恢复       | `test-results/install` 与 `desktop-001/package-report.json` |
| 随包双端           | 同一候选的 JRE / 外置 Host，无可用宿主 Java 仍可连接采集    | `test-results/connected-package`                            |

此前本地收尾复验于 2026-10-04 至 2026-10-05 完成，以下是历史基线，使用的是收敛 note-only 之前的协议和资料结构。发行源码为 Desktop `e9e38369` / Core `8603bf2c`；源码连接使用 Browser `2a22e574`，随包连接还使用 Desktop `6c4c256` 的测试断言修正。后两次修正只处理教学前置竞态及现行索引 v3，不改变已验收运行物料。

| 历史基线实际运行       |   通过数 | 范围                                 |
| ---------------------- | -------: | ------------------------------------ |
| Desktop 单元           |      321 | 当前入口、合同、练习、隐私与打包负例 |
| Core                   |      167 | 37 套件，真实 SQLite 与拒旧/备份     |
| HTTP / Native Host     |   9 / 47 | 实际 Core 子进程和本机传输           |
| 原生 Electron UI       |       55 | 当前正式页面及持久化                 |
| 七天源码使用           |        7 | 学三休一再学三、教学与恢复           |
| Browser 单元 / 独立 UI | 407 / 70 | 同一原样生产扩展                     |
| 源码双端               |        9 | 当前 Main、Core 与 Native Host       |
| DMG 隔离安装           |        1 | 实际安装后应用，含离线词典和重启     |
| 实际应用包双端         |        9 | 随包 Java/Host、采集归属及退出清理   |

以上完整运行均零失败、零跳过、零重试；修复前失败报告保留供排障，不加入成功计数。源码双端报告记录测试及 1,123 个扩展文件前后字节一致。Browser 原样 ZIP、源码组合和升级边界见其[验收基线](https://github.com/leximeet/leximeet-browser/blob/main/docs/验收基线.md)。

本轮 macOS arm64 安装候选为 1.0.0，DMG 581,939,079 字节、ZIP 580,423,031 字节；实际 Jar 与规范摘要均经物料门禁核对。各次构建的准确摘要以该轮 `BUILD-MANIFEST.json` / `SHA256SUMS` 为准。完整对应源码另附独立摘要，不自动发布。

## 1.2.0 词库与已配对设备的回归

安装包启动后，测试读取真实桌面进程报告的 `connectorProtocolVersion`，与已经校验摘要和原文字节的 LMCP 合同版本比较。1.2.0 应用报告 `lmcp/1.1.0`，连接握手沿用传输 API 1.0.0。打包物料检查还会逐个比对 `app.asar` 里的合同文件。

`npm run test:desktop` 覆盖真实 Core Text 词卡、Full 安装与回退、计分判答和应用重启。Full 用例按 Dictionary 0.0.5 发行清单准备资源。`npm run test:connected` 使用实际生产扩展，先让浏览器运行、再启动桌面，保持扩展页面关闭，直到桌面查询到业务在线。随后核对查词、采集与撤权。新版协议来源记录在[随包清单](../resources/lmcp/source.json)，Core 源码固定于 `core-java` gitlink。

## 1.0.0 正式规范的本机复验

以下为 2026 年 10 月的历史记录。该轮 Desktop/Core 消费 LMCP `1.0.0` 的正式 note-only 规范，来源记录见随仓的 `resources/lmcp/source.json`，摘要 `61a44cc2f7f73fef81b007c844e1f2fa4deb955bf21a69236ee7b4f713808c49`。1.0.1 另增加 AI 助手连接（MCP），工具快照在 `resources/mcp/tools-snapshot.json`；LMCP 规范本身仍冻结为 1.0.0。Core 固定于本仓 `core-java` gitlink 的对应提交。构建门禁逐字节验证 17 项 LMCP 规范，业务测试同时拒绝旧字段，包括空值。`scripts/test-desktop.sh --verify` 与 `ci.yml` 已接入 `verify:mcp:contract` 与 `test:mcp`。

2026-10-05 本机复验已通过 Core 174 项/40 套、真实 Core 管理器 9 项、参考 Native Host 传输 47 项、原生 Electron UI 56 项、七天使用 7 项，均零失败、零跳过、零自动重试。Desktop 单元与物料边界检查共 326 项。生产依赖审计为零已知漏洞；完整构建依赖的一项已知问题及约束见[安全与许可](安全与许可.md)。最终应用包的来源、字节数、SHA-256、实际安装和隔离回收结果由 `release:local` 生成的 `BUILD-MANIFEST.json` 与报告记录，不能把上方旧包的字节数视为本次产物。

Browser 已纳入首次正式发布准备。参考 Native Host 传输与本机 UI 验证只证明 Desktop 的对应能力；每次冻结新的公开源码组合后，必须分别重跑真实生产扩展的源码与随包双端验收，保存实际源码 SHA、规范摘要、扩展文件指纹和结果。发布附件以对应轮次的清单为准，不把此前通过记录改名为新提交的证据。远端 Actions、Developer ID、公证、Windows SmartScreen、Linux 各桌面环境通知/托盘与系统可见通知仍需分别验收。1.1.0 的跨平台自动化覆盖契约、单元、Core、本机传输、MCP SDK 与安装冒烟；七天旅程与真实 Chrome/Edge 插件仍以 macOS 为主。

正确选择专项会逐帧观察 DOM 和数据库：从反馈到换题至少一秒，期间保持题卡内容和位置，每词只写入一条事实。故障专项暂停测试自身的 Core，重启后按原提交身份恢复，不能以新 ID 重复计分。日常用例暂停首次列表、临摹、听音或选义草稿 IPC，核对等待期间操作禁用、真实保存后自动恢复及教学首击继续；不增加固定等待、不跳过，也不自动重试。

当前应用初发没有可信的已发布前一版本；不承诺未发布 0.x/rc 或开发候选结构的迁移。正式后的升级测试必须使用两份真实不同且兼容的安装候选。清理前的同号 schema 100 报告只是历史证据，不能替代现行结构验收。[日常与升级](日常使用与升级测试.md)说明正确运行方式。

本地安装候选使用独立目录与 `BUILD-MANIFEST.json`。构建成功仅证明物料完整，`applicationStartup` 由实际安装验收记录；源码与应用包连接分别报告。[本地打包与安装](本地打包与安装.md)提供一条命令及失败处理。

安装器任务需要自行准备 Full 增量测试源，再从真实 DMG 安装到临时目录，验证随包 Core、Full 切换、回退及资料重启。发布流程恢复既有未发行标签时，可复用 CI 的 `source_ref` 输入，使完整检查、安装物和对应源码固定到同一标签提交；不能用 main 的通过记录替代标签验收。工作流前置检查的负例覆盖已有 Release、状态不可确认、非正式版本、其他分支、轻量和嵌套标签。

人工系统可见通知、权限、快捷键、声音、Developer ID 签名/公证、远程 Actions 和其他 OS 仍有独立门禁。浏览器独立模式报告见 Browser 仓库 `docs/测试与验收.md`。

随包双端的个人资料断言只读真实扩展创建的 IndexedDB，不指定旧版本，也不代建或升级缺失的库。扩展与桌面数据库分别初始化，不能把两端资料格式号混用；封存/恢复仍通过真实 UI、SQLite 和同一份 A 的前后内容核对。
