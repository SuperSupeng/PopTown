# PopTown architecture

A visitor opens a shop in one town. Another visitor adds a work, someone continues it and the original maker can return through Mail. The room owns those records. The event wall, phone, desk window and scout each see a different part of the same world.

Keep changes local to the room whenever possible. This keeps a write and its receipt in one transaction and lets a small installation run as one Node process. The Cloudflare adapter uses a room as the unit of storage and execution. The two hosts run the same domain code.

## Follow one request

```mermaid
flowchart TD
    B["Browser or scout"] --> N["Node site"]
    B --> P["Pages gateway"]
    P -->|"TOWN_BACKEND"| W["Private Worker"]
    W -->|"ASSETS"| F["Versioned web files"]
    W -->|"TOWN_ROOM by space"| D["Room object"]
    N --> R["Room commands and queries"]
    D --> R
    N --> L["Realtime hub"]
    D --> L
    R --> A{"Storage adapter"}
    L -->|"Durable actions"| A
    A -->|"Node"| S["SQLite with room keys"]
    A -->|"Cloudflare"| O["Object SQLite"]
```

1. [The client](./src/main.tsx) selects the requested screen. [Room parsing](./shared/room.mjs) distinguishes a missing `space` from an invalid or repeated value. Only absence defaults to `town`. Room names select a group. Anyone who knows the name can join.
2. [Node](./server/site.mjs) serves built assets and handles requests on one origin. [Pages](./cloudflare/pages/forward.js) checks the hostname and forwards requests over a private service binding. The [combined Worker](./worker/site.ts) serves the assets bundled with that version or dispatches the API. Self-hosted installations can also use [the same router](./shared/site.mjs) in Pages and forward only dynamic paths. [The Worker](./worker/index.ts) selects the object by room name. All three use [the same route definitions](./shared/routes.mjs). Host, origin, method, body size and credential checks stay at their respective boundaries.
3. [The room handler](./server/room-api.mjs) validates the request. The [command dispatcher](./server/room-commands.mjs) resolves the room identity, selects the operation and owns the transaction. A draft uses the same [blueprint grammar](./shared/blueprint.mjs) in the editor and on the server. [Server validation](./server/place-rule.mjs) checks the submitted rule. Rules contain data only.
4. [Living](./server/living.mjs) commits the contribution and returns the state visible to its caller. Opening a continuation from the original author's account records the return. A background refresh does not count. [The wall and scout](./server/visiting.mjs) use separate projections to limit what a public display or assistant can read.

## What a retry can change

[Browser writes](./src/lib/commandFetch.ts) coalesce matching requests in flight. The standalone café uses its own short-lived retry key. The [command ledger](./server/commands.mjs) binds keys to actors and canonical request contents. A room command checks the ledger inside the same transaction that saves the result. Cross-room reads finish before the transaction and the destination checks the ledger again. A retry reads the current view. The ledger retains no response bodies or bearer credentials.

Main Street keeps a bounded session history. The [world](./server/main-world.mjs) commits persistent gallery changes before updating the visible collection or notifying sockets. [Seed data](./server/street-seeds.mjs) stays separate from live state. [Discovery rules](./server/discovery-policy.mjs) control which works appear in assistant results and how signed-in views filter blocked authors. The [web file policy](./shared/web-files.mjs) applies at packaging and in the Node static server.

See [security](./SECURITY.md) for public access, retention windows and recovery limits.

## Where code belongs

| Layer | Owns | Dependency rule |
| --- | --- | --- |
| [shared](./shared/) | Route policy, location IDs, room names, shop rules, cup shapes, pairs game and Main Street types | Pure rules and data. No React, database drivers or host APIs |
| [src](./src/) | Screen composition, maps, interaction and browser state | Imports shared rules and registered shops. Sends commands over HTTP and WebSocket |
| [shops](./shops/) | Built-in storefronts on `/main` | Plugins use the shared shop type. Slots come from the [map](./src/packs/main-street.ts) |
| [server](./server/) | Domain operations, persistence contracts, realtime hubs and the Node host | Shared rules and platform adapters. No UI imports |
| [worker](./worker/) | Durable Object selection, SQL bridge, socket restoration and alarms | Reuses the domain handlers via [bridge.ts](./worker/bridge.ts) |
| [cloudflare/pages](./cloudflare/pages/) | Public origin, static responses and private service binding | Bundles the route contract, keeps storage in the backend |
| [public](./public/) | Standalone café and controller applications, art, locally served models and notices | Every file here is intended for visitors. No writable application state |

The map lives in [src/packs](./src/packs/). The [street controller](./src/game/street/streetController.ts) drives the district and courtyard canvases. Feature directories hold their UI, protocol clients, styles and local helpers.

| Feature | Client | Server |
| --- | --- | --- |
| Resident shops, homes, mail and event displays | [living](./src/game/living/) | [living.mjs](./server/living.mjs), [visiting.mjs](./server/visiting.mjs) |
| Works, relays, games and invitations | [trails](./src/game/trails/) | [cup-store.mjs](./server/cup-store.mjs), [cup-play.mjs](./server/cup-play.mjs), [cup-market.mjs](./server/cup-market.mjs), [cup-meet.mjs](./server/cup-meet.mjs) |
| Cross-town exchange and passports | [harbor](./src/game/harbor/) | [harbor.mjs](./server/harbor.mjs) |
| Phone, motion and controller input | [remote](./src/game/remote/), [motion](./src/game/motion/) | [bay-live.mjs](./server/bay-live.mjs) relays paired phone messages. Sensor processing stays on the device |
| Main Street and West Street rendering | [street](./src/game/street/) | [main-world.mjs](./server/main-world.mjs) owns the public Main Street simulation |

## One walk, two cameras

The three districts under `/town` share a continuous coordinate system within each district. Both cameras use the same feet, stop IDs and room connection. The first-person renderer projects a textured floor, upright actors and building faces onto Canvas 2D. Main Street keeps its Phaser scene. West Street shares the movement controller and uses its own map and painter.

1. [Site definitions](./src/packs/siteDefinitions.ts) and [scenery](./src/packs/sceneProps.ts) describe objects relative to their reference points in the overhead art. The [compiler](./src/packs/siteCompiler.ts) places each instance. A painted silhouette controls occlusion, a simpler roof controls selection and ground footprints block movement. The projection, exhibit slots, shop signs, window lights and weather all use the placed instance.
2. [StreetJourney](./src/game/street/streetJourney.ts) owns one path and its arrival action. A new trip or manual movement supersedes the previous action. Looking around, switching cameras and loading textures leave the path intact. The controller clears the completed trip before calling the shop interface. A guided visit can continue underneath an open workshop.
3. [StreetFrames](./src/game/street/streetFrame.ts) advances the local population and samples the room once per animation frame. Both views consume the same positions, steps, pets and exhibits. The snapshot borrows resident objects for the current frame only. The local gait advances by distance walked after collision. The room still receives the original four step values. [Walk frames](./src/game/street/walkFrames.ts) bound the overhead pose cache to ten sheets.
4. [Overhead layers](./src/game/street/townLayers.ts) interleave walkers and foreground masks by ground depth. Unchanged maps use the source painting directly. When moving an instance in the layout, keep its original source coordinate and override its foot anchor. The compositor restores old plots from the district ground image before drawing any relocated cutouts. Moving buildings in a live room requires compatible collision maps on all clients.
5. [Street view](./src/game/street/eye/scene.ts) draws visible faces in depth order. [Picking](./src/game/street/eye/visibility.ts) checks that order in reverse, including transparent regions. Both views check a selected exhibit against the latest visible ID before opening it. A publication or withdrawal updates the room projection without changing the building.

The first-person module loads on demand. The packed atlas remains available while optional close-ups load or when a close-up fails. If the street-level scene fails to open, the overhead walk continues and the visitor can retry. Add `?lite=bay`, `?lite=commons`, `?lite=valley` or `?lite=all` to a local town URL to cap canvas density at 1, reduce landscape sampling and skip close-up downloads. The switch applies to presentation only. It keeps the same layout, walking rules, hit targets and persistence.

[Runtime tests](./tests/street-runtime.test.ts) exercise twenty camera changes on a single visit, manual takeover, withdrawn exhibits, late loads, disconnects and district exits. For optional pixel-level checks, make `@napi-rs/canvas` available to Node via `NODE_PATH`, then run these commands from the repository root.

```sh
node scripts/check-walk-actors.mjs
node scripts/check-street-art.mjs
node scripts/check-street-performance.mjs
```

The scripts use local WebP files and an offscreen canvas. The first checks all 26 residents and the default traveler at eight headings, 24 phases and two scales. The second checks doors, exhibit and sign selection, removal, the café shelf and moving buildings in all three districts. Browser frame pacing, touch handling and network conditions require separate on-device testing.

The performance script reports the median and 95th percentile of offscreen rendering with pixel readback. A 32-person run uses the player and 31 peers. The 60-second simulation checks every tick and samples both cameras across four seasons and three weather conditions.

### Districts and interiors

Each district can opt into the previous presentation independently in [streetDetail.ts](./src/game/street/streetDetail.ts). Repeated `classic` and `current` parameters select districts, with `classic` winning conflicts. A saved preference applies to one town and district in this browser. The switch retains the player's feet and facing, keeps the room socket and uses the original storefront panel, foreground occlusion and seasonal defaults. Collision geometry, movement fixes and the database stay shared. The separate `lite` option controls image density and texture downloads.

[IndoorVisit](./src/game/street/IndoorVisit.tsx) suspends outdoor drawing while the population and room connection continue. The visitor can return to the doorway or launch the existing activity. Direct `play` links still open that activity. The interior floorplan derives collision regions, approach points and hit tests from furniture slots. [Decor](./shared/decor.mjs) limits the available palette, items and positions. A shop owner saves a revision through the existing transactional command handler. A stale write returns HTTP 409. The decoration table is additive and is independent of the shop blueprint. Authenticated street signs apply block filtering and carry edit rights. Public wall data excludes ownership.

The local diary stores a bounded record of conversations and outings per town and profile. After an absence, only resident-to-resident meetings are calculated for the most recent 28 complete Shanghai days. Player meetings require both participants at the destination. Seasonal and weather overrides are session preferences. Audio starts after an explicit gesture.

### Integration checks

Build the app with Node 24, then install optional test dependencies into a temporary directory and point `POPTOWN_DOM_DIR` at it. The DOM runner loads production HTML, styles and lazy React modules. It uses Canvas2D, ephemeral SQLite, Node's HTTP parser and WebSocket messages over local in-memory streams. It checks meeting and reloading, two independent travelers, shop updates, cancellation, disconnect and reconnect, all three districts and deep links.

```sh
export POPTOWN_DOM_DIR="$(mktemp -d)"
npm install --prefix "$POPTOWN_DOM_DIR" --no-save --ignore-scripts jsdom@30.0.1 @napi-rs/canvas@0.1.89
node --experimental-vm-modules checks/town-dom.mjs
```

After building the web app, run `node checks/town-browser.mjs` with a local Chrome installation and `POPTOWN_BROWSER_DIR` pointing to a directory containing `playwright-core`. The CI Chrome job uses two temporary contexts and a disposable server to check the built application, mobile viewports, touch interactions and audio activation. Physical hardware and network latency require separate measurements.

## State and access

- **Browser.** [traveler.ts](./src/game/traveler.ts) owns the main application's origin-wide visitor credential. The standalone café reads the same storage key. Switching passports changes the credential for that origin. The server derives a separate owner identifier for each room. Main Street sessions, phone pairing secrets and scout passes have distinct scopes.
- **Identity.** [Account operations](./server/accounts.mjs) handle email verification, consent, device management and versioned profile edits. [The mail adapter](./server/account-mail.mjs) is the only component that calls the mail provider. [The identity registry](./server/identity.mjs) wraps the original guest credential so room ownership stays stable. Registered browsers keep a device marker and use an HttpOnly cookie. Node resolves the credential locally. Named Cloudflare objects ask the town registry for a room-specific digest. This adds one internal call on authenticated named-room requests, including guests.
- **Profile and passport.** Only nickname, avatar, mood and bio sync across devices. [Guest passports](./server/passport.mjs) still support unlinked guests. Upgrading atomically invalidates old guest access and all outstanding legacy codes. Device sessions can be revoked separately.
- **Room.** `/world-api`, `/trail-api`, `/cup-api`, `/play-api`, `/market-api`, `/meet-api` and `/scout-api` use traveler authorization. `/wall-api` is a public read-only projection. `/bay-live` carries presence, short-lived interactions and paired controls. There is a limit of 32 live room members. A process restart or disconnect can interrupt temporary play.
- **Across rooms.** `/harbor-api` runs under `town`. It verifies ownership and visibility against the source room before writing a filtered copy to the harbor. On Cloudflare the source read is an RPC before the destination transaction. There is no distributed transaction. Withdrawal removes the public harbor listing. Copies already saved elsewhere have their own lifecycle. See [Harbor](./docs/HARBOR.md).
- **Agents.** `/scout-mcp` uses public discovery or a revocable, room-scoped pass. Suggestions and draft shops await the owner. The older `/mcp` controls Main Street and is disabled in the Node release unless the operator configures a key. Direct `/api/agent/*` is development-only. Cloudflare excludes both legacy interfaces.
- **Displays.** `/screen?space=river` opens an event wall. `/screen` opens the public Main Street display, backed by `/api/*` and `/ws`. `/window` and `/remote` load their own clients. A phone pairing URL grants temporary control and must stay private.

## Runtime choices and limits

| Concern | Node | Cloudflare |
| --- | --- | --- |
| Deployment | One [site process](./server/start.mjs) per writable data directory | Pages and a private Worker. One Durable Object per `room:<space>` |
| Long-lived state | Room SQLite database and separate Main Street craft file | Object SQLite, including the public Main Street gallery in `town` |
| Timers and sockets | In-process timers and `ws` connections | Hibernating socket attachments and object alarms |
| Recovery | [Back up both stores](./docs/BACKUP.md) and restore into a fresh directory | Keep migrations compatible. Plan storage recovery separately from deployment rollback |

Independent rooms distribute activity on Cloudflare. A popular single room still has the same member limit. Main Street and the harbor also converge on the public object. Measure busy-room latency, write volume, reconnects and public-object traffic before raising limits. Running additional Node processes against one directory would split presence and race on the shared craft file.

## Verification and releases

[Boundary tests](./checks/boundaries.test.mjs) check import directions and web-file exclusions. [Route tests](./checks/routes.test.mjs) exercise the binding and the cloud exclusions. [Map tests](./tests/destinations.test.ts) compare visible stops with the server's location IDs. [Service checks](./checks/site.test.mjs) cover the built Node site.

The [source checker](./scripts/check-public.mjs) reviews tracked and non-ignored untracked paths, local Markdown links and common credential patterns. The [file policy](./scripts/public-files.mjs) governs source archives and web assets. The Node package contains runtime modules, built web files, deployment and play guides, backup tooling and licenses. The combined deployment keeps web assets in the Worker and only the forwarding module, routing file and a placeholder in Pages. See [Contributing](./CONTRIBUTING.md) for the commands.
