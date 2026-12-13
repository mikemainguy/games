# Deploying

Every push to `main` that passes CI deploys the portal to Cloudflare as a Worker: the launcher, plus every **live** game at `/games/<slug>/` (dec-qakw8pj), as static assets from `apps/portal/dist`. Its one script runs only for `/assets/*`, serving the games' binary assets from the R2 bucket `games-assets` (dec-z2j927f, [assets.md](assets.md)); every other path never runs it. Pull requests never deploy. There are no per-game deploys.

The `deploy` job in `.github/workflows/ci.yml`:
1. runs only after the `check` job passes (pri-jjea527);
2. builds with `PORTAL_ENV=production`, so drafts and the template are left out, and refuses to publish if a draft slipped through;
3. runs `wrangler deploy` (wrangler is pinned exactly in `apps/portal`);
4. smoke-tests the deployment: HTTP 200, serving the launcher, and `/assets/` answering 404 for an unknown key.

It is **skipped** until the repo variable `CLOUDFLARE_WORKER_NAME` is set.

## One-time setup

Secrets go only into GitHub, never into the repo, Vrek or a commit message: this repo and its history are public (dec-epg93qp). Do every step while signed in to the Cloudflare account that should host the games.

1. **API token.** My Profile → API Tokens → Create Token → the **"Edit Cloudflare Workers"** template, plus **Workers R2 Storage: Edit** (the Worker binds the bucket). Set Account Resources to that one account, and Zone Resources to none, or the zone of a custom domain if you add one.
2. **Account ID.** The `<account-id>` in the dashboard URL (`dash.cloudflare.com/<account-id>/…`), or Workers & Pages → right-hand sidebar.
3. **The Worker** doesn't have to exist beforehand. The first deploy creates it. If one with that name already exists, the deploy replaces its content.
4. **GitHub settings,** from the repo root:
   ```sh
   gh secret set CLOUDFLARE_API_TOKEN      # paste the token when asked
   gh secret set CLOUDFLARE_ACCOUNT_ID     # paste the account id when asked
   gh variable set CLOUDFLARE_WORKER_NAME --body games
   ```
5. **Smoke-test URL.** By default the job tests the `https://<name>.<subdomain>.workers.dev` URL that wrangler prints. If you turn workers.dev off and use only a custom domain, set `gh variable set PORTAL_URL --body https://your.domain`.
6. **Optional, later:** a custom domain (dashboard → the Worker → Settings → Domains & Routes). No code changes needed.

## Testing a deploy config locally

`pnpm turbo run build --filter @app/portal`, then `pnpm --filter @app/portal exec wrangler deploy --dry-run --name games` checks the config and lists what would be uploaded, without credentials.

Limits to keep in mind: each asset file must be under 25 MiB, which includes source maps; the template's largest is ~22 MB (iss-jc4h4bd).
