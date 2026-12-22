# PopTown · 泡泡镇

泡泡镇是一座可以和朋友一起生活、创作的像素小镇。你可以在陶艺馆捏一只杯子，留一封信。下一位客人在咖啡馆用它点单，喝到咖啡时才会读到信。你也可以开一家店，请路过的人把你画到一半的画接着画完。

[进入线上小镇](https://poptown.darren-su.com/?lang=zh) · [English](./README.md) · [架构](./ARCHITECTURE.md) · [参与开发](./CONTRIBUTING.md)

如需摄像头手势及体感识别，开发或构建前执行 `pnpm assets:vision`。程序会校验所有下载文件。默认支持鼠标和触控。

[v0.1.2 · 版本说明](./CHANGELOG.md)

## 在本机和朋友试一次

安装 Node.js 24 和 pnpm 11.22.0，在项目根目录执行以下命令。首次运行会创建 SQLite 数据库，无需外部模型密钥。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

开发服务默认使用 5176 和 8790 端口，实际地址看终端输出。用两个独立浏览器资料打开[同一个镇](http://127.0.0.1:5176/town?space=river&lang=zh)，一个人[开一家接力店](http://127.0.0.1:5176/town?space=river&living=studio&lang=zh)并在店里发一幅画，另一个人接着画并公开续作。用第一位作者的身份回到[回信](http://127.0.0.1:5176/town?space=river&living=post&lang=zh)看结果。

`space` 是房间名，知道名字的人都可以加入。省略它会进入公共镇。每个镇最多同时容纳 32 位实时成员。游客凭据、私藏和部分进度保存在浏览器，未绑定邮箱的游客清除站点数据后可能失去访问权。

| 想做的事 | 从这里开始 |
| --- | --- |
| 在海湾、溪畔、山谷的 24 个地点散步或接力 | [小镇地图](http://127.0.0.1:5176/town?lang=zh) · [玩法手册](./docs/TOWN_TRAILS.md) |
| 开店、布置小屋、授权助手寻访 | [镇民街](./docs/LIVING_WORLD.md) |
| 跨镇寄作品、在自己的设备间迁移身份 | [漂流港](./docs/HARBOR.md) |
| 用手机玩体感游戏，或搭一个实体手柄 | [手机配对](./docs/REMOTE.md) · [micro:bit 工坊](./hardware/README.md) |
| 在活动现场展示作品或在桌面陪伴 | [活动投屏](http://127.0.0.1:5176/screen?space=river) · [桌面窗](http://127.0.0.1:5176/window?space=river) |
| 编写内置店铺插件 | [公共主街](http://127.0.0.1:5176/main) · [店铺模板](./shops/_template.ts) |

活动投屏要带房间名。单独打开 `/screen` 会看到公共主街。手机和电脑需访问同一可达的 HTTPS 站点。手机手柄链接只交给自己的设备。

## 第一次进镇与换设备

直接进镇，点右上角「我的」修改昵称、头像、签名和心情，也能查看自己的作品和来信。点「游客 · 登录或注册」，用常用邮箱收一次验证码，确认保存当前身份。以后换手机，用同一个邮箱登录，回到原房间即可。昵称可重复，邮箱不会出现在公开资料里。运营者需先[配置邮箱登录](./docs/DEPLOYMENT.md)。旧游客可查看[身份迁移说明](./docs/HARBOR.md)。

## 自己运行一个镇

```sh
pnpm build
pnpm start
```

打开 [本地正式版](http://127.0.0.1:4173/town?lang=zh)。页面、接口和实时连接需要同源服务。可选择 [Node.js 或 Docker](./docs/DEPLOYMENT.md)，也可以部署到 [Cloudflare Pages 和 Workers](./docs/CLOUDFLARE.md)。Node 的数据目录应独立持久化，升级前请[备份并演练恢复](./docs/BACKUP.md)。

- `pnpm verify` 运行类型检查、测试、构建和服务验证。
- `pnpm check:public` 核对公开文件、文档链接和静态资源。`pnpm release:source` 生成源码 ZIP，打包机需有 `zip`。
- `pnpm release` 验证并生成可运行的 Node 发行包。两类包和各自的 SHA-256 摘要都放在 `release/`。

邀请参与者或接入助手前，请先了解[房间可见范围、凭据保管和重试规则](./SECURITY.md)。

## 授权与素材

项目使用 [Apache-2.0](./LICENSE)。[主街素材](./scripts/generate-assets.mjs)由脚本绘制，海湾和西街的场景与角色基于项目概念图使用 ImageGen 制作，咖啡馆的底图和角色也使用了图像生成工具。分发时请保留 [MediaPipe 说明](./public/cup/hands/vendor/NOTICE.md) 和 [固件许可](./hardware/firmware-licenses.txt)。
