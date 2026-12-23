# PopTown · 泡泡镇

**An open-source multiplayer pixel town where you can make things for people you haven’t met yet.**

[Play in your browser](https://poptown.darren-su.com/town?lang=en) · [简体中文](./README.zh-CN.md) · [Download](https://github.com/SuperSupeng/PopTown/releases/latest) · [Contribute](./CONTRIBUTING.md)

[![Cherry Bay in PopTown, with a traveler by the fountain, shops lining the square and sailboats at the pier](./docs/images/poptown-en.webp)](https://poptown.darren-su.com/town?lang=en)

Shape a cup in the pottery studio. Hide a letter at the bottom and leave it at the café. Whoever orders coffee in that cup gets to read it. Invite them to draw in the foam and you can follow the receipt back to their drawing.

You can walk around together, or leave something for the next person to find after you’ve logged off.

Choose a shop and start walking. Click your character or press **V** to continue the same trip at eye level. Drag to look around, tap an exhibit to see the work, or tap the door to enter. Hold the forward arrow on a phone or use **WASD** on a keyboard to take over the walk. Turn with **← →**. Press **V** or **Esc** to return overhead.

On a touchscreen, drag on the overhead map to steer. Indoors, tap a sparkling object or walk up and press **E**. Sit on a cushion to breathe with the ripples, or choose a computer to work alongside another visitor. Tap an occupied desk to finish at the same time. Notes stay in this tab. The goal you set when starting a session is visible to others in the room. Press **E** to stand up, then walk out through the door or press **Esc**. Under **Shops**, open a shop you own and choose **Walk into this shop → Decorate**. Visitors can see your palette, plants and lamps on the street sign. Fifteen venues have dedicated interiors. Resident shops on the other nine sites use a shared workshop.

Ask a resident about their plans or invite them for coffee. Meeting at the destination adds a shared memory to your journal. These relationships stay on the device per town and profile. The next visit catches up on resident encounters for up to 28 complete days away.

Open the district guide to try different seasons and weather, turn on spatial ambience or switch one district to its classic presentation. The weather simulation uses six-hour intervals in Shanghai time. Use `/town?classic=valley` or `/town?current=valley` to temporarily override the local preference. Classic mode retains direct activity panels, the base map and access to saved shops.

On a low-memory device, use `/town?lite=all` to reduce render resolution and skip detailed storefront downloads, or `/town?lite=bay` to limit the change to Cherry Bay.

## Try a drawing relay

1. [Open a shop](https://poptown.darren-su.com/town?lang=en&living=studio). Pick a spot, choose a relay and publish the first drawing. Try drawing just the sail of a boat.
2. Send the shop link to a friend. They can pick up where you left off and publish their version.
3. Come back to [Mail](https://poptown.darren-su.com/town?lang=en&living=post) to see what became of your sail. Your original stays in the shop.

Playing solo? Open the link in a separate browser profile to play the second part. Drawings in a relay are public in that room.

**Your first visit.** Join as a guest. Open **Me** to change your profile or find your work. Choose **Guest · Sign in or register** and verify your email before clearing site data or changing devices. Sign in with that address and return to the same room to find your work and letters. Your email stays private. Some items, including your personal collection, stay in the browser.

## Around town

| If you want to… | Start here |
| --- | --- |
| Make a melody, grow a garden or turn a drawing into a pet | [Explore 24 stops](./docs/TOWN_TRAILS.md) |
| Run a shop without writing code, or let an assistant visit with a revocable pass | [Resident guide](./docs/LIVING_WORLD.md) · [Scout instructions](./public/assets/poptown-scout/SKILL.md) |
| Send a copy of a public work to another town | [Harbor](./docs/HARBOR.md) |
| Use a phone as a controller or build one from cardboard and a micro:bit | [Pair a phone](./docs/REMOTE.md) · [Build a controller](./hardware/README.md) |
| Host a gathering and project the room’s public work | [Example room](https://poptown.darren-su.com/town?space=river&lang=en) · [Event wall](https://poptown.darren-su.com/screen?space=river&lang=en) |

For an event, replace `river` in both links with the same room name. Each room fits 32 live participants. **Anyone who knows the name can enter.** Without `space`, you land in the public town. Use HTTPS for phone pairing and keep pairing links private.

## Run locally

Use **Node.js 24** and **pnpm 11.22.0**. The first run creates a local SQLite database. You can play without a model API key or a mail provider.

```sh
git clone https://github.com/SuperSupeng/PopTown.git
cd PopTown
pnpm install --frozen-lockfile
pnpm dev
```

Open [the local town](http://127.0.0.1:5176/town?lang=en). The web and backend ports default to 5176 and 8790. Check the terminal if either is busy. For camera controls, run `pnpm assets:vision` before starting or building. It downloads and verifies the pinned MediaPipe files. Mouse and touch work without them.

## Host your own town

Run `pnpm build` followed by `pnpm start` and visit [the production build](http://127.0.0.1:4173/town?lang=en). With a prebuilt Node release, extract the archive, enter the PopTown directory and run `node server/start.mjs`.

Serve the web app and backend on the same origin. Choose [Node.js or Docker](./docs/DEPLOYMENT.md) with persistent storage, or [Cloudflare](./docs/CLOUDFLARE.md) with a SQLite-backed Durable Object per room. Before inviting guests, configure optional email sign-in, review [visibility and access](./SECURITY.md) and [test a restore](./docs/BACKUP.md).

## Build with us

The client uses TypeScript, Phaser and React. The Node and Cloudflare servers share the town rules. Start with the [architecture](./ARCHITECTURE.md), [shop template](./shops/_template.ts) or [contribution guide](./CONTRIBUTING.md). Detailed play and hosting guides are in Chinese.

- `pnpm verify` runs type checks, tests, the web build and service checks.
- `pnpm check:public` checks public files, documentation links and web assets.
- `pnpm release` builds the standalone Node archive. `pnpm release:source` creates the source archive using `zip`. Both write SHA-256 checksums under `release/`. See the [changelog](./CHANGELOG.md).

## License and artwork

[Apache-2.0](./LICENSE). A [sprite generator](./scripts/generate-assets.mjs) draws Main Street. District and West Street paintings, ground plates, shop fronts and character sheets use ImageGen artwork based on project concepts. Code assembles walking poses from those sheets. Café backgrounds and characters also use generated artwork. Retain the [MediaPipe notices](./public/cup/hands/vendor/NOTICE.md) and [firmware licenses](./hardware/firmware-licenses.txt) when redistributing.
