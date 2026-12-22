# Contributing to PopTown

## Pick the right extension point

A visitor can host a gallery, relay, garden, swap or guessing game from [Resident shops](./docs/LIVING_WORLD.md). This works on a running town without editing the repository. A new built-in shop on `/main` is a code contribution. New map activities, control schemes and server capabilities also go through review.

Start with Node.js 24, pnpm 11.22.0 and `pnpm install --frozen-lockfile`. Run `pnpm dev` and use the local URL printed by Vite.

## Add a built-in Main Street shop

1. Copy [the template](./shops/_template.ts) to a new file under `shops/`. Give it a unique lowercase ID and choose an unused slot from [the street layout](./src/packs/main-street.ts). Check [the shop list](./shops/index.ts) first. The default open lots are `east-4` and `east-5`.
2. Write a name, tagline, greeting and replies in both languages. Choose a supported facade and drops from [the pocket catalog](./src/core/pocket.ts). Treat all client-side codes and URLs as public.
3. Register the shop in `MAIN_STREET_SHOPS`. Run `pnpm test tests/shops.test.ts` and visit [the local street](http://127.0.0.1:5176/main). Check the sign, interaction and item collection with a fresh profile.
4. Include a screenshot or a short reproduction guide, any asset credits and the checks you ran.

## Change town behavior

| Change | Start here | Verify |
| --- | --- | --- |
| Add a location | [Shared IDs](./shared/places.mjs), [map](./src/packs/districts.ts) and [activities](./src/game/trails/) | Route to it, make a work there and follow its link |
| Add a resident shop rule | [Blueprint](./shared/blueprint.mjs), [server validation](./server/place-rule.mjs) and [editor](./src/game/living/) | Valid and malformed drafts, owner confirmation, closing and copying |
| Add a service | [Routes](./shared/routes.mjs) and [room dispatch](./server/room-api.mjs) | Room selection, authorization, missing bindings and both runtimes |
| Change storage | [Room setup](./server/room-api.mjs) and [Worker adapter](./worker/bridge.ts) | Existing database upgrade, restart, withdrawal and rollback plan |

Read [the architecture](./ARCHITECTURE.md) before changing a cross-room operation. Show who can see the data, who may write it and what happens on retry. Test with separate browser profiles. Never include a real traveler credential, pairing URL, production data or deployment identifiers in fixtures, logs or screenshots.

## Before opening a pull request

```sh
pnpm check:public
python3 hardware/check-controller.py
pnpm verify
```

Run `pnpm verify:cloudflare` for changes to the gateway, storage, routing or realtime protocols. If local sockets are unavailable, `pnpm build` followed by `pnpm test:streams` exercises the HTTP and WebSocket handlers over in-process streams. State that limitation in the pull request. Real socket checks still run in CI.

Use original or appropriately licensed assets and keep third-party notices. Add reviewed public guides to [the source file list](./scripts/public-files.mjs) and link them from the relevant entry points. A release includes eligible untracked files in the working tree. Inspect the diff and archive before distribution.

## Cutting a release

Use the version in `package.json` and a matching heading in `CHANGELOG.md`. Review a candidate branch with the full release checks. Only a push to `main` with the exact first line `Release PopTown vX.Y.Z` matching the manifest can create a release after both CI jobs pass. The publishing job checks the head commit, rejects existing tags and uploads the checked source, Node archives and their SHA-256 files. This workflow does not deploy the live service. A failed check leaves the live deployment alone.
