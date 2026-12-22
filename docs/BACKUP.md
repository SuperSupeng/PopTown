# PopTown 服务端备份与恢复

在装有 Node.js 24 的服务器上运行下列命令。脚本只用 Node 内置模块。请在项目根目录或发行包根目录执行，备份放在网站和发行包之外的私有目录，使用支持硬链接的本地文件系统。

账号启用后，单独保管与数据库配套的 `POPTOWN_IDENTITY_KEY`。快照不包含该密钥。恢复旧快照可能恢复已撤销的会话或旧游客凭证，恢复时应在隔离环境中检查并清除过期授权，再开放服务。

## 在线备份

对正在运行的小镇可以直接备份。请使用和服务相同的数据路径配置。示例中的 `/srv/poptown/data` 需换成实际路径。若服务使用默认配置，省略第一行。

```sh
export POPTOWN_DATA_DIR=/srv/poptown/data
snapshot="/srv/backups/poptown/$(date -u +%Y%m%dT%H%M%SZ)"
node scripts/backup.mjs backup "$snapshot"
```

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| `POPTOWN_DATA_DIR` | 项目根目录的 `.wrangler/state/poptown` | 运行数据目录 |
| `POPTOWN_CUP_DB` | 数据目录中的 `.env.town.sqlite` | 单独指定数据库文件，优先于目录配置 |
| `POPTOWN_CRAFT_FILE` | 数据目录中的 `crafts.json` | 单独指定手作展柜文件，优先于目录配置 |

显式设置的相对路径按执行时所在目录解析。数据库必须存在。展柜尚未创建时可以单独备份数据库。若展柜已存在，脚本会检查其中的 `beadGallery` 和 `clayShelf` 两个数组。

脚本用 [Node.js 的 SQLite 在线备份接口](https://nodejs.org/api/sqlite.html#sqlitebackupsourcedb-path-options)读取已提交的数据库状态，包括尚在 WAL 中的已提交页面。快照通过 [SQLite quick_check](https://www.sqlite.org/pragma.html#pragma_quick_check) 后才会发布。展柜从单独的 JSON 文件读取，两个文件的采集时间可能不同。如果必须让两者停在同一业务时刻，请停止写入后再备份。

命令退出码为 0 才表示成功。保留整个备份目录，包括隐藏的 `.env.town.sqlite`、可选的 `crafts.json` 和记录时间及 SHA-256 的 `manifest.json`。复制时只使用 `*` 可能遗漏隐藏数据库。备份可能包含私人信件，文件未经加密，需限制访问并在受保护的存储中另存副本。浏览器本地的旅人凭据、私藏、手记以及内存中的实时会话不在备份中。

## 离线恢复到独立目录

先保留原数据。正式切换前停掉写入该小镇的服务，确认目标是新目录或空目录。可在隔离环境中先演练一次。

```sh
snapshot=/srv/backups/poptown/20261220T030000Z
restored=/srv/poptown/restored-20261220
node scripts/backup.mjs restore "$snapshot" "$restored"
```

将示例时间改成实际备份名。恢复命令只读取指定备份，忽略原服务的数据路径环境变量。它在临时目录校验文件摘要、数据库和展柜，成功后按标准文件名写出。两种命令都拒绝非空目标、指向已有文件的路径，以及 `public`、`dist` 和指向它们的目录链接。若校验失败，请检查缺失文件或改用另一份完整备份。摘要可以检查意外损坏，恢复时仍应使用来源可信的备份。

确认恢复成功后，将服务的 `POPTOWN_DATA_DIR` 改为恢复目录。清除旧的两个文件路径覆盖项，或将它们也指向恢复出的对应文件。使用原来的服务启动方式和域名，检查已有作品、小票及手作展柜。若需回退，先停止服务，再恢复原有路径配置。切换后的新写入不会自动合并到原目录。

## 回归检查

```sh
node --test checks/backup.test.mjs
```

测试在系统临时目录中生成示例数据，覆盖在线 WAL 快照、文件路径覆盖、可选展柜、误覆盖、网站目录和损坏备份。不会连接生产服务。
