# Simply Weather

## Local development

Run `npm ci`, `npm run db:local`, then `npm run dev`. Vite dev and preview
share Wrangler's local D1 state under `.wrangler/`. Repeat the local migration
after changing the database ID or adding migrations.

## Deploy to Cloudflare Workers with D1

1. Run `npx wrangler login`.
2. Run `npx wrangler d1 create weather-analytics` or use an existing database.
3. Replace the all-zero database ID in `wrangler.jsonc` with the database UUID.
   Keep one binding named `DB` and match the database name to the remote database.
4. Run `npm run db:remote` to apply migrations.
5. Run `npm run deploy` to build and publish the Worker and static assets.

## Install analytics

The browser sends JSON to `POST /api/analytics` when it fires `appinstalled`.
The Worker accepts `pwa_installed` with an ISO timestamp and returns 204
after inserting the browser time and server receipt time into `installs`.
Reports can repeat or be spoofed. Consider rate limiting this public route.

Count reports locally with the following command. Use `--remote` in place
of `--local` for production.

```sh
npx wrangler d1 execute DB --local --command="SELECT COUNT(*) FROM installs"
```
