# 泡泡镇 · PopTown

**一座开源的多人像素小镇。你今天做的杯子，明天可能盛着陌生人的咖啡。**

[进镇逛逛](https://poptown.darren-su.com/town?lang=zh) · [English](./README.md) · [下载发行版](https://github.com/SuperSupeng/PopTown/releases/latest) · [参与开发](./CONTRIBUTING.md)

[![泡泡镇的樱花海湾，旅人站在喷泉旁，小店环绕着广场，码头边停着帆船](./docs/images/poptown-zh.webp)](https://poptown.darren-su.com/town?lang=zh)

在陶艺馆捏一只杯子，把一封信藏在杯底，送到咖啡馆。等有人挑中这只杯子，点好咖啡，才能读到那封信。你还可以请对方画一朵拉花。收到小票，顺着它就能找到对方的画。

你们可以约好一起进镇，也可以从没同时在线，却一起完成了一件作品。

点一家店，角色会沿路走到门口。途中点自己的小人或按 **V**，就能在第一人称里接着走。拖动环顾，点橱窗看作品，点门进店。手机上按住前进键，电脑上用 **WASD** 移动、**← →** 转身。手动移动会接管路线。按 **V** 或 **Esc** 回到俯视。

进屋后，点地面走动，点带星光的物件互动，也可以走近按 **E**。在听瀑冥想堂选个蒲团，跟着水纹呼吸，坐着就能敲磬。在共享办公室点电脑选座，点正在使用的工位可以和邻座一起收工。便签只保存在当前标签页，开始专注时填写的目标会显示给同房间的人。按 **E** 起身，走出门或按 **Esc** 返回街道。手机俯视时按住地面拖动即可连续行走。

在「镇民街」打开自己经营的店，选择「走进这家店 → 布置」。六个位置都可以换家具或留空。其他旅人能在街边看见店铺配色、绿植和灯饰。15 个地点有专属室内，另外 9 个露天点的居民店使用通用工坊。

点镇民可以问今天的安排、打听朋友，或一起去喝咖啡、喝茶。两人都到场后，手记里才会留下共同回忆。关系和回忆保存在此设备，按小镇和角色分开。再次进镇时会补算离开期间镇民之间的碰面，最多回看 28 个完整自然日。

点左上角街区名并下滑，可以切换季节和天气、打开环境音，或只把当前街区切回旧版。自动天气按上海时间每六小时模拟一次。经典模式保留原有店铺面板和街景底图，关闭新版建筑分层、室内漫游和天气音效。也可用 `/town?classic=valley` 指定竹泉山谷，或用 `/town?current=valley` 临时恢复新版。此设置不会改动店铺和存档。

在低配置设备上，可以用 `/town?lite=all` 进入小镇，或用 `/town?lite=bay` 仅为樱花海湾降低渲染分辨率并跳过高清店面下载。

## 试着和朋友合画一艘船

1. [开一家小店](https://poptown.darren-su.com/town?lang=zh&living=studio)，挑个位置，选「接力」。第一幅画里只画一面帆，发到店里。
2. 把店铺链接发给朋友。朋友打开后，可以接着画，把自己的版本也发出来。
3. 回到[回信](https://poptown.darren-su.com/town?lang=zh&living=post)，看看这面帆最后去了哪里。最初的那幅画也还在店里。

一个人也能试。用另一个浏览器或独立的浏览器资料打开链接，就能接着画。接力作品在同一个镇里公开可见。

**第一次来，直接以游客身份进镇。** 点「我的」可以改资料、找作品。换设备或清理浏览器数据前，先点「游客 · 登录或注册」验证邮箱。以后用同一邮箱登录，回到原来的镇，就能找到作品和信件。邮箱不会公开。私藏等部分内容仍保存在原来的浏览器里。

## 镇上还有什么

| 想做的事 | 从这里开始 |
| --- | --- |
| 编一段旋律，种一片花，或把画变成跟着自己走的小宠物 | [小镇接力的 24 个地点](./docs/TOWN_TRAILS.md) |
| 不写代码开一家店，或给助手一张随时能收回的通行证 | [镇民指南](./docs/LIVING_WORLD.md) · [助手使用说明](./public/assets/poptown-scout/SKILL.md) |
| 把一件公开作品的副本送去另一个镇 | [漂流港](./docs/HARBOR.md) |
| 用手机当手柄，或拿纸板和 micro:bit 做一个能飞的小机翼 | [手机配对](./docs/REMOTE.md) · [自制手柄](./hardware/README.md) |
| 给一场线下活动开个分镇，把大家的公开作品投到大屏上 | [活动分镇示例](https://poptown.darren-su.com/town?space=river&lang=zh) · [对应的大屏](https://poptown.darren-su.com/screen?space=river&lang=zh) |

办活动时，把两个链接里的 `river` 换成同一个房间名。每个房间最多 32 人同时在线。**知道房间名的人都能进来。** 省略 `space` 就进入公共镇。手机配对需要两台设备都能访问的 HTTPS 地址，请保管好配对链接。

## 在本机运行

准备好 **Node.js 24** 和 **pnpm 11.22.0**。第一次启动会创建本地 SQLite 数据库。没有模型密钥、没配邮件服务也能玩。

```sh
git clone https://github.com/SuperSupeng/PopTown.git
cd PopTown
pnpm install --frozen-lockfile
pnpm dev
```

打开[本地小镇](http://127.0.0.1:5176/town?lang=zh)。网页和后端的默认端口分别是 5176 和 8790，实际地址以终端输出为准。鼠标和触控可以直接用。想用摄像头识别手势或动作，在启动或构建前执行 `pnpm assets:vision`，下载并校验指定版本的 MediaPipe 文件。

## 自己搭一座镇

从源码运行时，依次执行 `pnpm build` 和 `pnpm start`，打开[本机正式版](http://127.0.0.1:4173/town?lang=zh)。下载了 Node 发行包的用户可以直接解压，进入 PopTown 目录，执行 `node server/start.mjs`。

网页和后端需要部署在同一个源下。用 [Node.js 或 Docker](./docs/DEPLOYMENT.md) 时，请把数据放在持久卷上。用 [Cloudflare](./docs/CLOUDFLARE.md) 时，每个房间都有自己的 Durable Object 和 SQLite 数据库。邀请访客前，按需配置邮箱登录，了解[作品可见范围与权限](./SECURITY.md)，并[验证备份能否恢复](./docs/BACKUP.md)。

## 参与开发

客户端使用 TypeScript、Phaser 和 React。Node 与 Cloudflare 两套后端共用小镇的玩法规则。可以从[架构说明](./ARCHITECTURE.md)、[主街店铺模板](./shops/_template.ts)或[贡献指南](./CONTRIBUTING.md)开始。

- `pnpm verify` 运行类型检查、测试、网页构建和服务检查。
- `pnpm check:public` 检查公开文件范围、文档链接与网页资源。
- `pnpm release` 生成可运行的 Node 包，`pnpm release:source` 用系统的 `zip` 生成源码包。两个包和各自的 SHA-256 摘要都在 `release/`。版本变化见[更新记录](./CHANGELOG.md)。

## 授权与素材

项目使用 [Apache-2.0](./LICENSE)。[主街素材](./scripts/generate-assets.mjs)由脚本绘制，三个街区和西街的场景、补地素材、店面与角色基于项目概念图使用 ImageGen 制作，行走动画由程序结合原画生成，咖啡馆的底图和角色也使用了图像生成工具。分发时请保留 [MediaPipe 说明](./public/cup/hands/vendor/NOTICE.md) 和 [固件许可](./hardware/firmware-licenses.txt)。
