# PopTown releases

The first public series is 0.1.x. Patch releases preserve room data and deployed interfaces. Minor releases may change early interfaces and must document any required migration. Version 1.0 will mark a stable compatibility commitment.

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
