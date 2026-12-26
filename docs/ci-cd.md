# CI/CD

| Push to | Checks | Deploys to |
|---|---|---|
| `pre-prod` | lint, types, build | dev: watchtower.dev.serwise.co.in |
| `production` | same | prod: watchtower.serwise.co.in |

Nothing deploys if a check fails. Pull requests into either branch run the checks only.
Workflow: `.github/workflows/ci-cd.yml`. Each run's summary shows the commit it deployed.

`vercel.json` turns off Vercel's own deploy-on-push, so GitHub Actions is the only automatic
deployer. Set up everything below **before** pushing these files to `pre-prod`, or deploys stop.

## Setup (GitHub repo -> Settings -> Secrets and variables -> Actions)

Secrets:
- `VERCEL_TOKEN` - created in Vercel by `devops-5753` (Account Settings -> Tokens), scoped to the Serwise team

Variables:
- `VERCEL_ORG_ID` = `team_wFqZaBaghuT2QXrSZnVBdb8L`
- `VERCEL_PROJECT_ID_DEV` = Project ID of `watchtower-dev` (Vercel -> project -> Settings -> General)
- `VERCEL_PROJECT_ID_PROD` = `prj_2OZL8zuAiHnqiKQcWxedaEcs6lPP`

## Rolling back

In Vercel, open the project's Deployments and promote the previous one, or revert the commit and push.
