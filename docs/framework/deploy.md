# Deploying

Every push to `main` that passes CI deploys the portal to Cloudflare Pages: the launcher, plus every **live** game at `/games/<slug>/` (dec-qakw8pj). Pull requests never deploy. There are no per-game deploys.

The `deploy` job in `.github/workflows/ci.yml`:
1. runs only after the `check` job passes (pri-jjea527);
2. builds with `PORTAL_ENV=production`, so drafts and the template are left out, and refuses to publish if a draft slipped through;
3. runs `wrangler pages deploy` (wrangler is pinned exactly in `apps/portal`);
4. smoke-tests the new deployment's URL: HTTP 200, serving the launcher.

It is **skipped** until the repo variable `CLOUDFLARE_PAGES_PROJECT` is set.

## One-time setup

Secrets go only into GitHub, never into the repo, Vrek or a commit message: this repo and its history are public (dec-epg93qp).

1. **API token.** In the Cloudflare dashboard, go to My Profile → API Tokens → Create Token → Custom token. Permission: **Account → Cloudflare Pages → Edit**, limited to your account. Nothing else.
2. **Account ID.** Cloudflare dashboard → Workers & Pages, in the right-hand sidebar.
3. **Pages project.** Create it once, with production branch `main`: dashboard → Workers & Pages → Create → Pages → Direct Upload, or `pnpm --filter @app/portal exec wrangler pages project create <name> --production-branch main`. If `<name>.pages.dev` is taken, Cloudflare adds a suffix. The deploy job reads the real URL from wrangler's output.
4. **GitHub settings,** from the repo root:
   ```sh
   gh secret set CLOUDFLARE_API_TOKEN      # paste the token when asked
   gh secret set CLOUDFLARE_ACCOUNT_ID     # paste the account id when asked
   gh variable set CLOUDFLARE_PAGES_PROJECT --body <name>
   ```
5. **Optional, later:** a custom domain on the Pages project (dashboard → the project → Custom domains). No code changes needed.

The next push to `main` deploys. The run's `deploy` job links the deployment, and GitHub shows it under Environments → production.
