# FUNY PIN realtime lounge staging prototype

Synthetic-only movement server for the Trade Lounge. This is not connected to production FUNY PIN accounts, Supabase, chat, or binders. It creates no public user data and must remain isolated until the integration and security tests pass.

## Local
Use Node.js 22+ and `npm ci`. Run `npm test` for the engine, signed ticket, and 6/25/50/100/120-attempt simulations. Create a local `.dev.vars` with two independently generated random secrets, each at least 32 characters:
```
TEST_INVITE=<random staging invite>
TICKET_SECRET=<different random signing secret>
```
Never commit either value. Run `npm run dev`; open the local URL, enter the staging invite, and test with two tabs or devices through an approved staging deployment. `npm run dev` requires a runtime that permits local network sockets.

## Cloudflare staging
`npx wrangler login` (authorize access personally in your browser). Check that the correct account is selected, then use `npx wrangler deploy --dry-run` to compile; deploy only the **funypin-lounge-realtime-staging** Worker on a Free account if possible. Before allowing any test joins, configure `TEST_INVITE` and `TICKET_SECRET` as Worker secrets using `npx wrangler secret put NAME` and a privately generated value. No secrets are stored in the repository. Workers.dev staging URL is returned by deployment. Disable or remove the staging endpoint when no longer needed. Note: there is no API route for registering real users and the room path is restricted to trade-staging. Never raise limits or enter a paid plan without authorization.

## Architecture and planned integration
- Authoritative 20Hz server tick; max nominal 5Hz direction input; clamp vectors, ignore old sequence numbers, stop on stale input, collision against the existing Trade Lounge layout.
- 10Hz per-viewer batched frames; near and same-table states prioritized, complete state every 500ms. The browser uses visual interpolation. This prototype uses a simple canvas to test the transport; it deliberately does not change the existing lounge UI.
- Private test invite → two-minute signed, room-bound, single-use admission ticket → WebSocket first message. No credentials in URLs, no public ticket generation.
- Production step: replace synthetic tickets with verified FUNY PIN room membership and short-lived server-issued tickets; revalidate/expire rooms and sessions, add server-side block visibility and revocations. Same-table binder authority must be based on trusted server state; keep current Supabase access and per-binder toggle / chat policies. Batch heartbeat/checkpoints without full roster reads. Implement controlled fallback, hibernation/restore, telemetry and real client integration behind a feature flag. Do not expose production auth until verified.
- Tests: deterministic local simulated 30 seconds per size including 100 accepted and 20 rejected over capacity at 120 attempts; these are computational simulations, not a live network load test. Use 6/25/50/100 clients on real isolated Cloudflare deployment and inspect latency, reconnect, errors, mobile FPS. Never run load tests against production.
