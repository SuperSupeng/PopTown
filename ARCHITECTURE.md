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

The map lives in [src/packs](./src/packs/). Under [src/game](./src/game/), the town canvas and movement remain at the top level. Feature directories hold their UI, protocol clients, styles and local helpers.

| Feature | Client | Server |
| --- | --- | --- |
| Resident shops, homes, mail and event displays | [living](./src/game/living/) | [living.mjs](./server/living.mjs), [visiting.mjs](./server/visiting.mjs) |
| Works, relays, games and invitations | [trails](./src/game/trails/) | [cup-store.mjs](./server/cup-store.mjs), [cup-play.mjs](./server/cup-play.mjs), [cup-market.mjs](./server/cup-market.mjs), [cup-meet.mjs](./server/cup-meet.mjs) |
| Cross-town exchange and passports | [harbor](./src/game/harbor/) | [harbor.mjs](./server/harbor.mjs) |
| Phone, motion and controller input | [remote](./src/game/remote/), [motion](./src/game/motion/) | [bay-live.mjs](./server/bay-live.mjs) relays paired phone messages. Sensor processing stays on the device |
| Main Street and West Street rendering | [street](./src/game/street/) | [main-world.mjs](./server/main-world.mjs) owns the public Main Street simulation |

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
