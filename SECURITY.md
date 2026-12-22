# PopTown security

## Reporting a concern

Contact the operator of the affected town privately. For source code issues, use private vulnerability reporting on the repository if the maintainer has enabled it. Include the version, deployment type, affected feature and the expected access boundary. Use fictional data. Leave out credentials, device links, message bodies, live databases and backups.

## Who can see what

A room name selects a town. Anyone who knows it can join. Main Street, public displays and anonymous discovery have their own public views. A block filters interactions between two room identities. It cannot recall copies already delivered to other devices or control what an anonymous spectator can see. Use an authenticated gateway for a closed event and restrict every browser, API and WebSocket entry point.

An unlinked guest browser holds the traveler credential. Anyone with access to that browser profile or a valid copy of the credential can act as the traveler. Use separate profiles on shared hardware. Protect pairing links, transfer codes and assistant passes. Revoke unwanted passes. Give an assistant only its dedicated pass. Treat every title, message and work it reads as untrusted content and require independent authorization for external actions.

Operators can read stored data, including private conversations. Protect the data volume and backups with restricted permissions and encryption. Do not put them in the web tree. Avoid logging authorization headers, bodies, complete URLs or WebSocket frames.

## Email sign-in and devices

The same verified mailbox controls registration and sign-in. The backend sends the address and one-time code to the mail provider. SQLite retains a keyed address index and a masked hint. Keep the deployment key separate from the database. Protect both, including restored copies. Mailbox compromise can give an attacker access to the account. No manual nickname-based recovery is available.

Codes expire in ten minutes and allow at most five incorrect attempts. Successful verification issues a short-lived, single-use confirmation bound to the requesting traveler and operation. Login preserves room ownership and keeps the arriving guest separate. Registered access needs a device marker and a matching HttpOnly cookie, marked Secure outside loopback development. Never log cookies or mail payloads.

Signing out revokes the device. Removal denies subsequent authenticated requests, including requests from named rooms. It cannot erase copies already downloaded, cancel previously authorized operations, terminate unrelated street sockets or revoke separate assistant passes. Review these separately. Profile revisions prevent stale edits from overwriting a newer profile.

## Guest recovery and shared devices

A random transfer code lasts five minutes. A saved recovery code remains valid until replaced, revoked or spent. Secure it separately from the browser. Either grants access to private letters and room ownership across this deployment. Replacing a code does not invalidate a credential already received on another device. A recovery can retry delivery to the original browser for two minutes with the same key and code until local acknowledgment. Create a fresh backup after recovery.

A guest’s local sign-out removes PopTown data from the current browser, including the previous identity and drafts. It cannot sign out other devices or delete server records. Restoring a database snapshot can also restore older authorization state. Review outstanding passes and recovery credentials before reopening a restored service.

## Deploying a town

- Serve the app and backend over a single HTTPS origin. Preserve the original host and origin, keep internal services off the public network and disable shared caching of API responses.
- Set request and connection limits at the public edge. Monitor rejected requests, concurrent sockets, storage growth, error rates and backup recovery. Browser identities are inexpensive to replace.
- Use a dedicated origin for the town. Never serve third-party uploads as executable files on it. Run `pnpm check:public` before packaging and `pnpm audit --audit-level=high` with a current registry connection.
- Use the [Node deployment guide](./docs/DEPLOYMENT.md), [Cloudflare guide](./docs/CLOUDFLARE.md) and [restore procedure](./docs/BACKUP.md) for platform settings.

## Retrying writes

For room commands, send a new random `Idempotency-Key` per intended operation. Reuse it with the same identity, URL and JSON contents after uncertain delivery. A conflicting use returns HTTP 409. Room receipts survive restarts for a 24-hour replay window. Expired records are pruned on subsequent keyed writes. Responses use current visibility or a minimal acknowledgment. A replay never issues another one-time credential.

Main Street keeps the most recent 256 keyed commands per live visitor in memory. Restarts, hibernation and session expiry can clear this history. The browser can reuse a pending key for up to two minutes while the page is open. Requests without a key, joins, assistant tool calls and live socket events have no general replay guarantee. After losing a key or restoring a backup, check current state before submitting again.
