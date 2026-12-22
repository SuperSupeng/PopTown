# PopTown

PopTown is a multiplayer pixel town where visitors make things for each other. Shape a cup, tuck a letter inside and leave it at the café. The next guest reads your note when their coffee arrives. Or open a shop and invite someone to finish a picture you started.

[Visit PopTown](https://poptown.darren-su.com/) · [中文版](./README.zh-CN.md) · [Architecture](./ARCHITECTURE.md) · [Contributing](./CONTRIBUTING.md)

[v0.1.0 · Release notes](./CHANGELOG.md)

## Try it with two people

Use Node.js 24 and pnpm 11.22.0. The first run creates a local SQLite database. Local play needs no external model key.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Use two browser profiles to [visit the same room](http://127.0.0.1:5176/town?space=river). In one profile, [open a shop](http://127.0.0.1:5176/town?space=river&living=studio) for relays and publish a drawing there. In the other, continue that drawing and publish the new version. Check [Mail](http://127.0.0.1:5176/town?space=river&living=post) as the first visitor. The development servers default to ports 5176 and 8790. Check your terminal for the actual addresses.

Anyone who knows a `space` name can enter. Omitting it opens the public town. A room accepts up to 32 live members. Browser site data holds your traveler credential, personal collection and some progress. Clearing it can cost you access.

| What you can do | Where to start |
| --- | --- |
| Explore 24 stops across Cherry Bay, the Commons and Bamboo Valley | [Map](http://127.0.0.1:5176/town) · [Activities](./docs/TOWN_TRAILS.md) |
| Host a shop, display work at home or give a scout a revocable pass | [Resident guide](./docs/LIVING_WORLD.md) · [Scout instructions](./public/assets/poptown-scout/SKILL.md) |
| Send a copy of a work to another town or share an identity between your devices | [Harbor](./docs/HARBOR.md) |
| Play with a phone or build a physical controller | [Phone pairing](./docs/REMOTE.md) · [micro:bit](./hardware/README.md) |
| Show public work at an event or keep a desk view open | [Event wall](http://127.0.0.1:5176/screen?space=river) · [Desk window](http://127.0.0.1:5176/window?space=river) |
| Code a built-in shop for Main Street | [Main Street](http://127.0.0.1:5176/main) · [Shop template](./shops/_template.ts) |

The event wall needs a room name. Bare `/screen` shows the public Main Street. For phone pairing, use an HTTPS origin reachable from both devices and keep the pairing link private. The detailed play and operations guides are in Chinese.

## Your first visit

Enter as a guest. Open **Me** to edit your profile or revisit your work. Choose **Guest · Sign in or register** to link an email address. Verify the same address on another device, then reopen the original room to find your work and letters. The address is private. Operators can [enable email sign-in](./docs/DEPLOYMENT.md). Existing guest codes still work for [unlinked guests](./docs/HARBOR.md).

Optional camera controls require `pnpm assets:vision` before running or building from source. This downloads the pinned MediaPipe runtime and models and verifies each file. Pointer controls work without them.

## Run your own town

```sh
pnpm build
pnpm start
```

Open [the local build](http://127.0.0.1:4173/town). The site needs a same-origin backend for storage and realtime play. Choose [Node.js or Docker](./docs/DEPLOYMENT.md) or [Cloudflare Pages and Workers](./docs/CLOUDFLARE.md). Keep Node data on a persistent volume and [test restores](./docs/BACKUP.md) before upgrading.

- `pnpm verify` runs type checks, tests, the web build and service checks.
- `pnpm check:public` checks the public file set, local documentation links and web assets. `pnpm release:source` creates a source ZIP using the system `zip` command.
- `pnpm release` verifies and packages a standalone Node build. Both archives and their SHA-256 checksums go under `release/`.

Review the [security and privacy boundaries](./SECURITY.md) before inviting visitors or connecting assistants.

## License and assets

[Apache-2.0](./LICENSE). The [asset generator](./scripts/generate-assets.mjs) draws Main Street sprites. Cherry Bay and West Street scenes and animation sheets were made with ImageGen from project concept art. Café backgrounds and characters also use generated artwork. Retain the [MediaPipe notices](./public/cup/hands/vendor/NOTICE.md) and [firmware licenses](./hardware/firmware-licenses.txt) when redistributing.
