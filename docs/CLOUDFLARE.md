# 在 Cloudflare 上运行泡泡镇

使用 Pages 托管网页和同源入口，Worker 负责房间分发，Durable Object 在每个房间内读写 SQLite。这个版本可以独立运行。Node 版的本地数据库和展柜文件不会随代码自动迁移。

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

在后端 Worker 上配置 [邮箱登录所需的三个服务端变量](./DEPLOYMENT.md)。Pages 只转发同源请求。使用本地开发配置时，密钥仅放在未跟踪的 `worker/.dev.vars`，测试和正式服务使用各自的密钥与数据库。公共镇对象管理账号，分镇通过内部 RPC 查询本房间的身份。发布前请验证邮件送达、分镇登录和设备撤销。

## 发布与检查

完成本地验证并授权对应账号后，先发布兼容现有页面的后端，再发布网页。以下命令会更新远端项目。

```sh
pnpm assets:vision
pnpm build:pages
pnpm deploy:worker
pnpm deploy:pages --project-name my-town --branch main
```

将命令中的 `my-town` 和 `main` 换成自己的 Pages 项目和生产分支。Pages 只接收 `cloudflare/pages/build/`，其中包含网关 `_worker.js`。持续集成可以创建 GitHub 发行版，生产部署单独执行。

- 只读巡检可请求自己站点的 `/readyz`，确认 `store` 为 `ready`，`runtime` 为 `cloudflare`，`version` 与发行版一致。
- `pnpm check:cloudflare https://town.example.org` 用于获授权的测试站点。它会创建随机房间并写入测试数据，部分订单、信件与合玩进度会保留。
- 页面能打开但联机失败时，按顺序检查 `TOWN_BACKEND`、`TOWN_ROOM`、`/bay-live` 与 `/ws`。后台通过服务绑定访问。
- 回退页面时恢复已验证的 Pages 版本。回退 Worker 前确认旧代码仍能读取现有数据。发布回退不会撤销数据库写入。保留类名、命名空间和已应用迁移，提前验证数据恢复方案。仓库中的 [Node 备份脚本](./BACKUP.md) 只处理本机文件。

## 房间与状态

`/town?space=river` 对应 `room:river`。房间名允许 1 到 48 位英文字母、数字、短横线和下划线，省略后进入 `town`。房间名用于分组，知道名称的人都能加入。主街固定使用公共对象，漂流港只在公共入口处理经玩家选择的作品。

实时连接支持休眠。唤醒时按连接附件恢复状态，定时任务由对象的 alarm 驱动。长期作品与订单写入数据库，临时在线状态和游戏进度仍可能随断线或版本更新重置。详见[架构说明](../ARCHITECTURE.md)。
