# 在 Cloudflare 上运行泡泡镇

Pages 提供同源入口，Worker 负责房间分发，Durable Object 在每个房间内读写 SQLite。正式站把网页和后端放进同一版 Worker，Pages 只校验域名并转发。自行部署时也可以让 Pages 托管网页。Node 版的本地数据库和展柜文件不会随代码自动迁移。

## 先在本机构建和联调

使用 Node.js 24、pnpm 11.22.0、Python 3 和 curl。在仓库根目录运行以下命令。

```sh
pnpm install --frozen-lockfile
python3 hardware/check-controller.py
pnpm check:public
pnpm assets:vision
pnpm verify:cloudflare
```

联调会占用 8787、8788、9421、9422 端口，在临时目录创建测试数据，结束后清理。只想手动体验时，先执行 `pnpm build:pages`，然后分别在两个终端运行 `pnpm dev:worker`、`pnpm dev:pages`，打开[本地 Pages](http://127.0.0.1:8788/town?lang=zh)。

## 在自己的账号下配置

| 位置 | 设置 |
| --- | --- |
| [Worker 配置](../worker/wrangler.jsonc) | `name` 是后台服务名。`TOWN_ROOM` 绑定 `PopTownRoomDO`。保留 SQLite 迁移标签，关闭公网预览入口 |
| [Pages 配置](../cloudflare/pages/wrangler.jsonc) | `name` 为自己的 Pages 项目名。服务绑定名保留 `TOWN_BACKEND`，`service` 必须等于 Worker 的 `name` |
| Pages 环境变量，可选 | `POPTOWN_PUBLIC_DOMAIN` 填自定义主机名，例如 `town.example.org`。`POPTOWN_PAGES_HOST` 填自己的 Pages 主机名，例如 `my-town.pages.dev`。都不含协议和路径 |

这两个项目的默认名称都是 `poptown`。发布前核对目标账号、项目和生产分支。若更改后台服务名，还需同步 `package.json` 中的 `dev:pages` 和 `scripts/check-local-cloudflare.sh` 中的本地 `--service` 参数。绑定类型有变化时运行 `pnpm types:worker`。

设置规范域名后，请先确认该域名已接入 Pages，HTTPS 可用。两项都设置时，Pages 默认主机名会跳转到规范域名，其他非本机主机名会被拒绝。身份和私藏与浏览器来源绑定，换域名时需要提前安排身份迁移。

## 邮箱登录

在后端 Worker 上配置 [邮箱登录所需的三个服务端变量](./DEPLOYMENT.md)。Worker 会检查请求来源。使用本地开发配置时，密钥仅放在未跟踪的 `worker/.dev.vars`，测试和正式服务使用各自的密钥与数据库。公共镇对象管理账号，分镇通过内部 RPC 查询本房间的身份。发布前请验证邮件送达、分镇登录和设备撤销。

## 手动分开发布网页和后端

如果已经使用下文的合并部署，请跳过这一节。单独部署后端会移除 Worker 的静态资源。分开维护两个项目时，请先完成本地验证，发布兼容现有页面的后端，再发布网页。以下命令会更新远端项目。

```sh
pnpm assets:vision
pnpm build:pages
pnpm deploy:worker
pnpm deploy:pages --project-name my-town --branch main
```

将命令中的 `my-town` 和 `main` 换成自己的 Pages 项目和生产分支。Pages 只接收 `cloudflare/pages/build/`，其中包含网关 `_worker.js`。生产部署默认关闭。首次部署请先按上面的命令完成绑定和验证。

- 只读巡检可请求自己站点的 `/readyz`，确认 `store` 为 `ready`，`runtime` 为 `cloudflare`，`version` 与发行版一致。
- `pnpm check:cloudflare https://town.example.org` 用于获授权的测试站点。它会创建随机房间并写入测试数据，部分订单、信件与合玩进度会保留。
- 页面能打开但联机失败时，按顺序检查 `TOWN_BACKEND`、`TOWN_ROOM`、`/bay-live` 与 `/ws`。后台通过服务绑定访问。
- 回退页面时恢复已验证的 Pages 版本。回退 Worker 前确认旧代码仍能读取现有数据。发布回退不会撤销数据库写入。保留类名、命名空间和已应用迁移，提前验证数据恢复方案。仓库中的 [Node 备份脚本](./BACKUP.md) 只处理本机文件。

## 房间与状态

`/town?space=river` 对应 `room:river`。房间名允许 1 到 48 位英文字母、数字、短横线和下划线，省略后进入 `town`。房间名用于分组，知道名称的人都能加入。主街固定使用公共对象，漂流港只在公共入口处理经玩家选择的作品。

实时连接支持休眠。唤醒时按连接附件恢复状态，定时任务由对象的 alarm 驱动。长期作品与订单写入数据库，临时在线状态和游戏进度仍可能随断线或版本更新重置。详见[架构说明](../ARCHITECTURE.md)。


## 随 main 自动部署

[工作流](../.github/workflows/check.yml)分别验证两种部署方式。原仓库推送到 `main` 后，依赖审计、测试、发行包独立安装、浏览器实测、千连接测试和两轮本地 Cloudflare 联调全部成功才会部署。普通提交只更新站点。标题为 `Release PopTown v版本号` 的提交还需要通过版本与摘要检查并成功发布 GitHub Release。拉取请求和其他分支只做检查。

1. 确认原 Worker 的名称、服务绑定、SQLite 命名空间和迁移记录。先保存当前 Pages 和 Worker 版本以便回退。自托管时同步替换工作流的仓库、域名、Worker 名称和邮件、恢复检查条件。
2. 在 GitHub 的 `production` 环境仅允许分支 `main`，配置环境密钥 `POPTOWN_ACCOUNT_ID` 和 `POPTOWN_WORKER_TOKEN`。令牌只给指定 Worker 的 Editor 权限。无法限制到单个 Worker 时，保留手动发布。仓库变量 `POPTOWN_DEPLOY` 设为 `enabled` 后生效。删除此变量即可暂停后续部署。
3. 首次切换时，先让工作流上传合并版 Worker。确认 `/readyz` 返回新提交号且后端健康，再由维护者把 `pnpm verify:cloudflare` 生成的 `.wrangler/site/proxy/` 目录发布到 Pages，保留原域名和 `TOWN_BACKEND` 绑定。这个目录只包含转发入口、路由和占位页。后续只在转发逻辑变更时手动更新它，CI 不持有 Pages 权限。
4. 每次部署按顺序执行，上传前再次核对最新主分支及已测试的网页包。部署后检查数据库、恢复演练、邮箱配置、网页脚本、安全响应头和 WebSocket。确认 `/town` 与 `/readyz` 的 `X-PopTown-Commit` 都等于本次提交号。检查失败会标红，已生效的部署不会自动回滚。
5. 需要回退时先暂停自动部署。合并部署可恢复上一版包含静态资源的 Worker。若要退到切换前的架构，先恢复原来托管网页的 Pages，再恢复对应后端。两种回退都不会恢复数据库。

## 可用性巡检

原仓库的可用性工作流每半小时安排一次巡检，也可手动运行。检查存储、版本、邮件配置、页面入口、脚本、安全响应头与 WebSocket 握手。检查失败会在 Actions 标红，请为值班账号配置工作流失败通知并验证送达。巡检不会发送验证码或发布作品。邮件配置检查不能代替真实收信验证。

## 恢复演练

先确认原有 Durable Object 命名空间和身份密钥能找回。在 Worker 设置 `POPTOWN_RECOVERY_DRILL=enabled` 后，每个版本首次启动公共镇时记录该对象的恢复书签。独立测试对象使用随机样本验证写入、变更、回到原书签、重启和重新读取。测试对象使用固定名称，外部请求无法选择恢复目标。执行 `node scripts/probe.mjs https://town.example.org --mail --release --recovery` 时，只有读回原值才能通过。检查结果记录在公共镇，演练失败可在排查后等待五分钟并重新启动实例。

书签有保留期限，演练不复制任何用户内容。它不能替代独立备份、分房间恢复或密钥保管。出现真实事故时先停止相关写入，保存当前状态，按房间核对恢复时间及登录、注销、设备撤销记录。先在隔离实例检查一致性，特别是撤销或注销过的身份。确认影响范围和数据丢失窗口后再切换。参考 [Cloudflare 的 SQLite 恢复说明](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/#point-in-time-recovery)。

## 管理与体验测试

将 `POPTOWN_OPERATOR_EMAIL` 作为服务端私密配置保存。只允许经过该邮箱验证的有效账号处理举报。未配置时关闭审核权限。登录后在「我的 → 镇民护照 → 举报、申诉与体验测试」查看当前房间的记录。管理员不能处理自己提交的举报或自己的作品。举报只覆盖最近的公开杯子、作品和小店。限发七天，申诉不延长时间。解除限发后，店主与杯子作者自行决定是否重新发布。

可给志愿者使用 `/town?lang=zh&space=trial&playtest=1`。只有主动参加者计入统计。首次创作从参加时计时，分享指复制分享内容，互动指与其他身份发生接续或下单，稍后查看回执指收到接续至少一分钟后再读取。统计按房间身份去重，不能判断双方是否陌生或分享是否被打开。编程经验由参与者自报。退出后清除本房间记录，过期数据在下次相关操作时清理。
