# PopTown releases

The first public series is 0.1.x. Patch releases preserve room data and deployed interfaces. Minor releases may change early interfaces and must document any required migration. Version 1.0 will mark a stable compatibility commitment.

## v0.4.0

All 15 public interiors now have their own layout and hands-on activities. Pick a desk, work alongside another resident and keep a private checklist. Meditate on a cushion, sound the bowl, shape a vase, play a melody with keys 1–8 or tap the cards at a shared table.

Characters take the last step to a chair and stand back up in the aisle. Hands follow the keyboard and the punching bag reacts to contact. Breathing continues after the four guided rounds. Movement, E or Escape lets you leave an activity.

Upgrade the web assets and server together. No data migration is needed. Office goals are visible to other people in the room. Checklist text stays in the current browser tab.

15 个公共空间各自有了新的布景和玩法。选个工位，和同伴一起专注，也可以给自己写便签。坐上蒲团静坐、敲磬，去陶艺坊拉坯，按数字键 1–8 弹琴，或在桌游室和朋友翻牌。

人物会从过道走到座位，起身时再走回来。手会跟着琴键移动，击中沙袋时沙袋会回弹。四轮引导结束后，静坐的角色仍会自然呼吸。移动、按 E 或 Esc 都能结束当前动作。

请同时升级网页和服务端，无需迁移数据。专注目标在同一房间内公开，私人便签只保留在当前浏览器标签页。

## v0.3.0

Press **V** or tap your character to switch between the map and street level without losing your route. The new camera reduces stretching at the edges of wide screens and keeps doors, signs and residents in proportion as you turn. Walking animations follow the distance traveled.

Explore 15 venue interiors, arrange furniture in your own shop and meet residents for coffee or tea. Each district has seasonal weather, optional ambient sound and a classic view. A low-detail mode is available at `/town?lite=all`.

Upgrade the server and web assets together. Keep the existing database and identity keys. The server creates the shop decoration table automatically. Resident memories stay on the current device.

点自己的角色或按 **V**，就能在俯视和第一人称之间切换，走到一半的路线会保留。这次减轻了宽屏边缘的拉伸，修正了转身时店门、招牌和人物的比例。人物按实际走过的距离迈步。

现在可以走进 15 个场所，给自己的店布置家具，约镇民喝咖啡或茶。每个街区都能单独切换经典视图，还可以调节季节和天气、开启环境音。低配置设备可用 `/town?lite=all` 进入精简模式。

升级时请同时更新服务端和网页，保留原数据库和身份密钥。服务端会自动创建店铺布置表。与镇民的共同回忆保存在当前设备。

## v0.2.0

Residents can change a verified email, export personal records and close an account. The passport now explains storage, privacy and device boundaries. Moderators can handle reports and appeals per room. Playtest measurement requires consent. The release checks include a fresh source installation and an isolated capacity test. Production deployment is opt-in.

账号支持换绑邮箱、导出个人数据和注销。镇民护照新增隐私说明、举报、申诉与自愿体验测试。发布检查增加源码包独立安装和千连接测试。升级前请保存恢复点，保留原身份密钥。新表自动创建。请保持支持账号注销和设备撤销的新后端运行。

See the Cloudflare guide in the source archive for operator configuration.

## v0.1.2

Fixed sign-in email delivery on Cloudflare Workers. The mailer rejects redirects without forwarding credentials or verification codes. A regression test runs the adapter against an isolated provider in the pinned Workers runtime. No schema or frontend changes are required.

修复 Cloudflare Workers 发送登录邮件失败的问题。发信服务遇到跳转时会停止请求，避免转发密钥或验证码。升级只需更新后端，网页和数据库保持不变。

## v0.1.1

Sign-in emails now show a single copyable six-digit code, its expiry and safety guidance in Chinese or English. Both HTML and plain text are included. The email loads no external resources. Health checks report the same release version across runtimes. No database changes are required.

登录邮件新增中英文排版，验证码可以整段复制，保留纯文本版本。无需迁移数据。

## v0.1.0

This first open-source edition lets a resident make a cup, leave a private letter, open a shop, and return to see what another resident made with their work.

- Explore 24 stops, host a shop, send work between towns, and use a phone or a micro:bit as a controller.
- Enter as a guest. When email is enabled, verify your address to keep your identity, sync your public profile and manage signed-in devices.
- Run one Node.js 24 process with SQLite, build a Docker image, or pair Cloudflare Pages with a Worker and SQLite Durable Objects.

### Before upgrading

Keep the original origin, room names, storage bindings and data volume. Back up the data first. Existing guests keep their room ownership. Linking a mailbox retires the original guest credential and unused transfer and recovery codes. Back up the identity key separately. After the first account is linked, keep an account-aware backend in service during a rollback. Older backends cannot enforce device revocations.

### Limits

Real-time rooms admit up to 32 people each. Room names are shareable and do not restrict entry. Local drafts and inventory stay on their original device. Email sign-in requires operator configuration. Use `pnpm assets:vision` before building to enable optional camera controls. See the [deployment guide](./docs/DEPLOYMENT.md) and [resident guide](./docs/HARBOR.md).

## 版本说明

v0.1.0 是泡泡镇首个开源版本。0.1.x 用于兼容性修复，新增玩法和接口变化随次版本发布。准备长期兼容已有接口和数据时，再进入 1.0。

升级前请保存数据快照并单独保管身份密钥。原游客绑定邮箱后，旧凭据和旧码失效。回退页面时保留支持账号的新后端，旧后端无法识别已撤销的设备。实时房间每间上限 32 人。房间名不提供访问控制。草稿和随身物品只保存在本机。
