# 词遇桌面端与浏览器插件的改进设计

本轮从在网页上保存一个词的原句，验收到在桌面重新找到这条记录。Desktop 沿用 1.2.0，Browser 沿用 1.1.0。

## 本轮操作与设计

| 用户操作                        | 观察与影响                                                                                                           | 实现与验收                                                                                                                                                                                                                              |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. 阅读分行网页，悬停或点选词头 | 两个入口原先只遍历文本节点。段内的 HTML 换行没有文本值，可能把相邻行连成同一段原句。                                 | 两个入口共用只读遍历，保留可见的换行、内联文字和正常空格。已有输入区排除、长度预算与隐私政策继续生效。用真实 Chromium 原生侧栏编辑并保存摘录，核对含书本 emoji 和跨标签单词 Node 的原句及 UTF-16 位置 3–7。悬停词卡另测隐藏换行及原文。 |
| 2. 在桌面遇见记录按词与日期查找 | 在含三条资料的隔离库里，搜索 coherent 得一条，再把结束日期设到开始日期之前。原页面同时显示日期错误、旧记录和“1 条”。 | 条件改变时撤下旧结果，并使晚回来的旧查询失效。无效日期显示错误，合法空结果提示无匹配，查询失败保留条件以便重试。真实 Electron 界面核对三种筛选状态。                                                                                    |
| 3. 返回全部记录继续输入         | 原“全部”只移除日期，关键词仍有效，容易误以为记录丢失。                                                               | “全部时间”保留关键词，“清除筛选”清空全部条件并还焦到搜索框。通过聚焦原生按钮并按 Enter，核对恢复三条数据。查看宽窗、窄窗与深浅主题。                                                                                                    |

桌面两次运行使用相同的合成资料。截图为真实 Electron 窗口。[修复前](before/desktop-invalid.png) · [修复后](after/desktop-invalid.png)

浏览器两张图分别拼接同一会话的真实 Chromium 正文和原生侧栏。点击第二行的 Node，修复前摘录混入前后两行，修复后只保留「📚 Node uses the system.」。右图还写入了一条个人笔记。提交后已从独立库读回原句、词位和笔记。[修复前](before/browser-line.png) · [修复后](after/browser-line.png) · [改前断言](https://github.com/leximeet/leximeet-browser/actions/runs/46686967258/job/142783500766) · [改后 74 项完整界面测试](https://github.com/leximeet/leximeet-browser/actions/runs/46693289662/job/142806287671)

## 后续优先级

| 优先级和问题                | 下一步设计                                                                                                               | 依赖和通过条件                                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| P1 · Browser 遇见列表的分页 | 在第二页输入只匹配一项的关键词时，应回到第一页。后台数据减少时将页码收回到最后一页。当前组件只在切换时间按钮时主动归零。 | 独立库界面，使用超过 30 条真实保存的语境。组合搜索和自定义日期，核对条数、页码及词卡身份。                             |
| P1 · 保存和去重反馈         | 侧栏已有成功与去重反馈。调研同词不同句和重复同句时，用户能否从反馈找到已有记录，再决定是否增加“查看这条遇见”。           | 先核实两种模式的回执都能识别那一条记录。失联时沿原写入身份查收据。无需为显示按钮上传新的正文。                         |
| P1 · 只用键盘挑词           | 先针对主动打开的采集模式设计光标移动、选择、Esc 退出和还焦。网页表单、编辑器和非采集状态保留原快捷键。                   | Chromium 原生侧栏、普通 HTTP 页面、输入法组合与键盘回归。读屏软件的朗读和真实 Chrome/Edge 权限弹窗需单独验收。         |
| P2 · 桌面继续上次复习       | 各练法已经保存断点。可在今日学习入口提供“继续上次练习”，显示练法和范围，保留现有今日队列入口。                           | 先确认 Core 已公开的断点足以定位。切换范围或题库变化后必须重新核实，不重复计分。在重启、完成最后一题和切换词本时验证。 |
| P2 · 恢复前副本可见性       | 设置已有备份预览和恢复前保留副本。可将本次成功回执中的副本名称留在本机数据页，配合现有打开资料目录入口。                 | 仅使用本机回执。取消、恢复失败、切换资料后不能沿用旧提示，配对凭据不得进入备份。                                       |
| 持续回归 · 离线与重连       | 已配对时写入桌面库并封存独立库。断连暂停，重连核对原工作区。插入未知回执与服务重启场景复核即可。                         | 保持原权限和资料归属。以真实 Native Messaging、当前桌面和公开旧版桌面分别验证，记录实际运行范围。                      |

## 发版边界

Desktop 候选使用 Core gitlink `49fb883c9f09fd75eb3eb5d40f84c2d2277ff5c0`、Dictionary 0.0.5、LMCP 传输 API 1.0.0 和合同快照 1.1.0。Core 和协议源码均按固定版本引用。Browser 独立配置与连接资料分开核验。

Desktop 需从正式 1.1.0 安装物启动、写入、同位置替换、读回并继续写入。Windows 新装不能替代升级。Browser 使用公开 1.0.2 Chrome ZIP 与正式摘要，在同一隔离配置换包。单端源码测试、原生连接、GitHub 打包、商店送审和公开可下载版本分别取证。

[Desktop PR](https://github.com/leximeet/leximeet-desktop/pull/5) · [Browser PR](https://github.com/leximeet/leximeet-browser/pull/2)

Desktop 改动已合入 `7367dec65da0d8c654f86501c88e7f0700b8c575`，该合并提交的常规 CI 共 11 项通过。在文件树相同的验收提交 `5bc89ba` 上，macOS 和 Linux 分别从正式 1.1.0 安装物写入、替换、读回并继续写入，SQLite 格式均为 100。[合并后常规 CI](https://github.com/leximeet/leximeet-desktop/actions/runs/46694258852) · [macOS 升级](https://github.com/leximeet/leximeet-desktop/actions/runs/46687856263/job/142786731004) · [Linux 升级](https://github.com/leximeet/leximeet-desktop/actions/runs/46687856263/job/142786731277)

Browser 的真实生产包已分别与 Desktop 1.2.0 候选和已公开 Desktop 1.1.0 组合测试。查证两版兼容性时发现，原桌面主动断开后，状态查询有一次被心跳拖慢 20.6 秒。插件现可立即显示已知归属，并在原生端口丢失时向原桌面查证。只有明确断开才可恢复独立资料。确认窗测试也等候实际窗口关闭，并继续检查主窗口的连接状态。[旧桌面问题记录](https://github.com/leximeet/leximeet-browser/actions/runs/46700824430/job/142833555732) · [连接修复](https://github.com/leximeet/leximeet-browser/commit/1e291dba43214188743869f00622075e05947792)

Chrome 和 Edge 的生产包共 1,125 个文件，连接修复后的逐文件汇总 SHA-256 为 `d9174c6a8880e74fc90962c6807a7f15d830215244e9ac74796a8ab85d3d0d23`。侧栏关闭后，测试按界面上实际显示的「右键打开侧栏」继续操作，同时检查原生侧栏和窗口宽度。正式 1.0.2 替换测试用 GitHub Release 的 ZIP 和 SHA-256 清单，在同一配置中读回词本、笔记、练习、规划和标识符。[侧栏测试修复](https://github.com/leximeet/leximeet-browser/commit/299e2fadae28f19823181bbdfe80279ba8b7e905)

Browser #2 已普通合并至 `e6c5d3fc6b020dbac60fcee9af93066bc692ecc8`。合并提交通过完整独立界面 74 项、公开 Desktop 1.1.0 和候选 1.2.0 两组真实连接各 9 项，以及正式 Browser 1.0.2 ZIP 的同配置替换。[完整界面](https://github.com/leximeet/leximeet-browser/actions/runs/46713117372) · [公开桌面联调](https://github.com/leximeet/leximeet-browser/actions/runs/46713191934) · [候选桌面联调](https://github.com/leximeet/leximeet-browser/actions/runs/46713199920) · [正式旧包升级](https://github.com/leximeet/leximeet-browser/actions/runs/46713206261)

### 发布状态（2026-12-01 19:39 UTC）

Desktop 1.2.0 的 macOS arm64、Windows x64 及 Linux x64 候选包均已生成。当前公开 Desktop 和 Core 均为 1.1.0。Windows 真实升级复验方式见下节。[三平台候选包](https://github.com/leximeet/leximeet-desktop/actions/runs/46694324331) · [Desktop 版本说明](https://github.com/leximeet/leximeet-desktop/blob/7367dec65da0d8c654f86501c88e7f0700b8c575/docs/版本/1.2.0.md)

Browser 注解标签 `1.1.0` 指向上述合并提交。正式标签重新通过独立界面 74 项和 Native Messaging 9 项。GitHub Release 已公开。已重新下载所有 8 个附件，核对 7 条 SHA-256 及源码归档提交。Chrome 和 Edge ZIP 的 SHA-256 均为 `a945da6629c63ddb04e525d142796d26dd4d0e591edbfb9e87bff7c14f774167`。[正式发行与下载](https://github.com/leximeet/leximeet-browser/releases/tag/1.1.0) · [标签流水线](https://github.com/leximeet/leximeet-browser/actions/runs/46721230179)

Edge 返回 `SUBMITTED`，公开版本仍为 1.0.1。Chrome 上传成功，送审接口返回 HTTP 400，公开版本仍为 1.0.2。维护者需在 Chrome Web Store Developer Dashboard 查看 1.1.0 草稿提示，核实送审状态与校验原因。[Edge 送审](https://github.com/leximeet/leximeet-browser/actions/runs/46721230179/job/142932454146) · [Edge 商店](https://microsoftedge.microsoft.com/addons/detail/词遇leximeet/lokiongmifeccfecjjcmcdpihpohfmnc) · [Chrome 送审](https://github.com/leximeet/leximeet-browser/actions/runs/46721230179/job/142932454375) · [Chrome 商店](https://chromewebstore.google.com/detail/%E8%AF%8D%E9%81%87-leximeet/ffpencpinagmaiggednonfipgfmgmcdn)

### Windows 原地升级复验

正式 1.1.0 的 `LexiMeet-1.1.0-win-x64.exe` 的 SHA-256 是 `7552ae1b6977b58ecdb971f07939f34cda0698f4e6175be2a35c0628386a5128`。Windows Server 2022 和 2025 上，旧 NSIS 正常启动后都能查到 Core。两条自动化升级路径均在接管旧版窗口时超出 135 秒，尚未写入测试资料。2022 的一次启动另记录了设置管道 ACL 超时。[旧版安装物](https://github.com/leximeet/leximeet-desktop/releases/tag/1.1.0) · [2022 记录](https://github.com/leximeet/leximeet-desktop/actions/runs/46687856263/job/142786730994) · [2025 记录](https://github.com/leximeet/leximeet-desktop/actions/runs/46687856263/job/142786730899)

### 最终候选复验（2026-12-01 20:22 UTC）

三端均使用运行 `46694324331` 归档的安装物，从正式 1.1.0 写入个人资料，覆盖原位置后读回、追加并重启核对。macOS 用 arm64 DMG，Ubuntu 用 x64 AppImage 安装载荷，Windows Server 2025 x64 用 NSIS 和可见窗口。Windows runner 报告 Defender 防病毒开启、实时扫描关闭。Windows 11 x64、SmartScreen 与实时扫描开启时的覆盖升级尚未验证。[macOS 升级](https://github.com/leximeet/leximeet-desktop/actions/runs/46735428364/job/142957876969) · [Ubuntu 升级](https://github.com/leximeet/leximeet-desktop/actions/runs/46735428364/job/142957877464) · [Windows 升级](https://github.com/leximeet/leximeet-desktop/actions/runs/46733660988/job/142951553106)

下表采用候选档案的原文件名。三个构建清单中，应用 ASAR 与 Core JAR 的指纹均与各自的正式 1.1.0 不同。正式发行另有 `SHA256SUMS`。[候选构建](https://github.com/leximeet/leximeet-desktop/actions/runs/46694324331) · [构建指纹核验](https://github.com/leximeet/leximeet-desktop/actions/runs/46736243369)

| 候选安装物                             | SHA-256                                                            |
| -------------------------------------- | ------------------------------------------------------------------ |
| `LexiMeet-1.2.0-mac-arm64.dmg`         | `7089a6589e08832bed898560b52b3ddffbd31b129560d5646192e1bc051afab1` |
| `LexiMeet-1.2.0-mac-arm64.zip`         | `f7c0dea833e19c04df65e3330a6666bfa24b29b1d429c08858806b9bc4a5e6c7` |
| `LexiMeet-1.2.0-linux-amd64.deb`       | `40da67586c1a2d8501ff9ece3c182062e05b415ad29206757523548e9d1deaaf` |
| `LexiMeet-1.2.0-linux-x86_64.AppImage` | `88e63a6755468e15d295d8877efe0b00d2e836e4a32391af7004fbe1eacd340a` |
| `LexiMeet-1.2.0-win-x64.exe`           | `238c150885d9df01ab0c024a2cac984674120f214e7fbcdaea61497e4cc6056b` |

候选的两份源码包均与相应 Git 提交重新归档的结果逐字节一致。

| 源码包                  | Git 提交                                   | SHA-256                                                            |
| ----------------------- | ------------------------------------------ | ------------------------------------------------------------------ |
| `desktop-source.tar.gz` | `7367dec65da0d8c654f86501c88e7f0700b8c575` | `e3e04cd86a8a5812b4c1e1441c83c4e7ec164c457b6d8bfb0db261dfafc7ed5a` |
| `core-source.tar.gz`    | `49fb883c9f09fd75eb3eb5d40f84c2d2277ff5c0` | `34debb5d203c257cf90f075ae9387f29975724c7a4cc56730d03b7be3445876b` |
