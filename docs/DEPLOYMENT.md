# PopTown 单机发布与回退

本文适用于独立 Node 服务器和 Docker。使用 Cloudflare 时，请参阅源码中的 `docs/CLOUDFLARE.md`。

这版适合在一台带持久磁盘的服务器上开放小规模试玩。一个 Node.js 24 进程提供网页、作品、咖啡、邀约、合玩和两个实时通道。只上传 `dist/` 会失去这些服务。每个数据目录只运行一个实例。升级时保留旧程序和数据快照，避免两个版本同时写入同一份展柜。

## 可选的摄像头玩法

普通触控和鼠标操作无需模型。源码用户在构建前执行 `pnpm assets:vision`，已解压 Node 运行包的用户在运行目录执行 `node scripts/prepare-vision.mjs --runtime`。两种方式都会按指定版本从上游下载五份文件，全部通过 SHA-256 校验后再安装。网页只从自己的站点加载模型。无法下载时可先用触控和鼠标体验。正式站启用相机前，检查资源校验与浏览器授权。

## 从发行包启动

将配套的 `.tar.gz` 和 `.sha256` 放在独立的空目录。以下命令假设目录中只有一版发行包，使用有权限写入数据目录的普通用户。包内已带运行依赖，无需安装 pnpm。

```sh
shasum -a 256 --check PopTown-*.tar.gz.sha256
tar xzf PopTown-*.tar.gz
cd PopTown
export POPTOWN_DATA_DIR="$HOME/PopTown-data"
node server/start.mjs
```

本机打开 [樱花海湾](http://127.0.0.1:4173/?lang=zh)。用另一个终端检查就绪状态和运行配置。

```sh
curl -fsS http://127.0.0.1:4173/readyz
curl -fsS http://127.0.0.1:4173/api/health
```

## 从源码构建

在项目根目录使用 Node.js 24、pnpm 11.22.0 和 tar。控制器模拟检查另需 Python 3。

```sh
pnpm install --frozen-lockfile
python3 hardware/check-controller.py
pnpm run release
```

发布命令依次运行类型检查、测试、前端构建、正式服务与备份测试，最后在 `release/` 生成独立包和摘要。开发使用 `pnpm dev`。只看构建效果可用 `pnpm build` 再 `pnpm preview`，它与 `pnpm start` 使用同一正式入口。预览或联调先指定独立的 `POPTOWN_DATA_DIR`，避免写入原有数据。

## 单域名 HTTPS

将示例的域名、路径换成实际值，授权运行用户读写数据目录。由进程管理器运行下列服务，配置异常退出重启，停止时发送 SIGTERM。源站只监听本机，浏览器和设备通过同一个 HTTPS 地址访问。

```sh
export POPTOWN_PUBLIC_ORIGIN=https://town.example.org
export POPTOWN_DATA_DIR=/srv/poptown/data
export POPTOWN_HOST=127.0.0.1
export PORT=4173
node server/start.mjs
```

代理须保留原始 Host 和 Origin，转发所有路径，并支持 `/bay-live` 和 `/ws` 的 WebSocket 升级。不要把 API 或 HTML 配成长期缓存。以下是同机 Caddy 配置示例。

```caddyfile
town.example.org {
    reverse_proxy 127.0.0.1:4173
}
```

设置公网域名后，本机探针也须携带匹配的 Host。用 `curl -fsS -H 'Host: town.example.org' http://127.0.0.1:4173/readyz` 检查数据库可读，外部再访问 `https://town.example.org/readyz`。用两个独立浏览器打开同一房间，测试移动、报名、保存作品和重启后再次读取。关注 429、5xx、连接数、磁盘空间和备份结果。服务按直连地址限流，经过同一个代理的玩家共享额度，需按实际流量在入口限流并验证并发容量。

| 设置 | 用途 |
| --- | --- |
| `POPTOWN_PUBLIC_ORIGIN` | 规范的 HTTPS 源，省去末尾斜杠和路径。监听非本机地址时必填 |
| `POPTOWN_HOST`、`PORT` | 默认 `127.0.0.1`、`4173` |
| `POPTOWN_DATA_DIR` | 默认程序目录下的 `.wrangler/state/poptown`。正式环境使用程序目录之外的持久磁盘 |
| `POPTOWN_CUP_DB`、`POPTOWN_CRAFT_FILE` | 分别覆盖 SQLite 和主街展柜的位置，默认文件名为 `.env.town.sqlite` 和 `crafts.json`。不要放进 public、dist 或代理的静态目录 |
| `POPTOWN_MCP_KEY` | 此项仅控制主街旧版 `/mcp`，默认关闭。独立的 `/scout-mcp` 见 [镇民街](./LIVING_WORLD.md)。需要时从服务端注入专用随机密钥，至少 32 个字符且无空白。客户端须用 Bearer 凭据访问 `/mcp`，勿放进网页、链接或日志。正式版禁用旧的 `/api/agent/*` |

也可以从源码构建容器。运行时使用普通用户，挂载可写的 `/data`，只向本机代理开放宿主端口。示例在配置代理和真实域名后使用。

```sh
docker build -t poptown:local .
docker run -d --name poptown --restart unless-stopped \
  -p 127.0.0.1:4173:4173 -v poptown-data:/data \
  -e POPTOWN_PUBLIC_ORIGIN=https://town.example.org poptown:local
```

## 邮箱登录

访客可以直接进镇。需要跨设备登录时，在服务端配置以下三个环境变量，然后重启。Node 读取进程环境，Docker 在运行时注入，Cloudflare 使用后端 Worker 的 secrets。不要把值写进仓库、客户端变量、镜像或 Pages 静态文件。

| 变量 | 用途 |
| --- | --- |
| `POPTOWN_IDENTITY_KEY` | 用 `openssl rand -hex 32` 生成一次，得到 64 个十六进制字符。所有实例共用，另存到受保护的密钥管理服务。 |
| `RESEND_API_KEY` | 使用仅具备发信权限的 Resend 密钥。 |
| `POPTOWN_MAIL_FROM` | 已验证域名下的发件地址，例如 `PopTown <login@town.example.org>`。 |

发信通过 [Resend API](https://resend.com/docs/api-reference/emails/send-email) 完成。邮箱地址与验证码会交给发信服务。开启前请核对发信域名、用量限制和隐私说明。服务端只保留邮箱的带密钥索引与脱敏提示。不要记录请求体、Cookie、授权头或邮件内容。配置缺失时不发验证码，也没有默认登录口令。首次注册后数据库会校验身份密钥，误换密钥会暂停新登录。恢复原密钥后再开放服务，丢失密钥将无法解开旧身份。

每个邮箱每分钟最多 1 封、每小时最多 6 封。每 10 分钟同一游客最多 8 封、同一来源地址最多 60 封、全站最多 300 封。反向代理和活动场地可能共用来源地址，活动前按实际网络和发信预算验证容量。服务端不信任客户端自行填写的转发地址。

上线验收时，用受控测试邮箱完成一次游客绑定和一次独立浏览器登录。确认进入相同房间可以看到原作品，移除第一台设备后其下一次账号请求被拒绝。检查无发信权限、超时和重复点击时不会创建重复身份。未绑定的游客仍能使用旧护照。

## 数据、身份与回退

房间按名称分隔。知道名称的人可加入，每间上限 32 个实时连接。姓名可以重复。未绑定邮箱时，浏览器保存游客凭据、私藏和手记，清除站点数据或更换域名、设备可能丢失访问权。现场聊天、在场、临时座位和进行中的翻牌只存于内存。预约、杯子、信件、公开作品等写入 SQLite。旧主街是独立的公共区域。相机、麦克风和手柄由玩家主动开启，现场测试需使用本机或 HTTPS 和支持相应设备的浏览器。

封闭活动需在入口统一验证网页、API 和 WebSocket 的访问权限。屏蔽只对相应的房间身份生效，匿名投屏和已经带走的副本仍可见。数据库和备份中含有私信。限制读取权限，对磁盘和备份加密，访问日志不记录完整网址、请求体、授权头或配对信息。

房间写请求可使用随机的 `Idempotency-Key`。同一身份在 24 小时内用相同编号、网址和内容重试时，只写入一次。换内容会收到 409。一次性凭据只显示一次，响应丢失后先检查授权状态。主街只在内存中保留每个会话最近 256 个编号。没有编号、超时、重启丢失会话或从旧快照恢复时，先核对实际状态再提交。

升级前从运行目录使用相同的数据路径配置执行 `node scripts/backup.mjs backup /srv/backups/poptown-001`，更换每次的目录名。定期将快照另存到受保护的位置，并演练恢复。详细步骤见发行包内的 `docs/BACKUP.md`。

回退时停止写入，保留新版数据和日志，将快照用 `node scripts/backup.mjs restore /srv/backups/poptown-001 /srv/poptown/recovered-001` 恢复到新目录，用旧版程序和恢复目录启动。清除或更新两个单文件路径覆盖项，检查就绪、存量作品和双人联机。快照之后的新数据不会自动合并。


## 连接数与验收

单进程实时连接上限默认为 768。可用环境变量 `POPTOWN_REALTIME_LIMIT` 设置 1 至 2048 的整数，独立房间仍限 32 人。先评估文件描述符、内存和带宽，再调整生产配置。使用 `node checks/capacity.mjs` 可在本机临时进程中测试 40 个房间各 25 个连接。测试进程显式设置上限 1024，结果只代表回环网络和该测试负载。

账号需配置邮件服务。将 `POPTOWN_OPERATOR_EMAIL` 放入服务端环境变量，使用该邮箱登录后可在镇民护照处理本房间举报。登录后在「我的 → 镇民护照 → 举报、申诉与体验测试」可审核公开内容与查看参与者汇总指标。旧版未登记的分镇需要先用原身份进入，再导出或注销，并逐一核对资料。设备本地的草稿需另存。
