# infra/app

The production Static Web App, applied by the `infra-apply` workflow: the read-only plan identity plans, then the apply identity applies that saved plan after the reviewer's approval in the `infra-prod` environment. The resource group, its budget, the identities and the GitHub environments come from [infra/bootstrap](../bootstrap/README.md). Copied from Sixes, which adapted it from hu-transit-mcp-remote's (MIT-0); the layout follows [ADR 0001](../../docs/adr/0001-hosting-and-deploys.md).

| File | Resources |
| --- | --- |
| `main.tf` | Static Web App `stapp-wyrmkeep` on the Free plan, in `eastus2`, through azapi: a plain read lists no secrets, so no identity needs `listSecrets` and no state holds the deployment token. Preview environments on (`previews`) |
| `domain.tf` | With `custom_domain`: `SITE_HOSTNAME` as the app's custom domain, validated through its CNAME, with a managed DigiCert certificate. |

The site's routes, caching and security headers aren't here: they're `public/staticwebapp.config.json`, deployed with the site.

## Inputs

From the bootstrap's GitHub secrets and variables, passed as `TF_VAR_*` by the workflows: `TF_STATE_*` and `SITE_HOSTNAME`. One repository variable is set by hand: `CUSTOM_DOMAIN` (`true` once dg-dns publishes the CNAME), then run `infra-apply` by hand.

## Workflows

| Workflow | When | Identity |
| --- | --- | --- |
| `infra-plan` | every pull request (a required check); plans only when `infra/app`, the plan scripts or the tools changed, after approval in the `plan` environment | plan |
| `infra-apply` | pushes to `main` that change `infra/app`, and by hand | plan, then apply (`infra-prod`, reviewer) |
| `drift` | Mondays, and by hand: fails if Azure differs from the code, or if the custom domain's certificate expires within 30 days | plan |

Each posts change counts and resource addresses only, never the plan: the repository is public.

## First apply

1. The bootstrap has run (`just bootstrap-first-run`, `bootstrap-apply`, `bootstrap-migrate`).
2. Merge this root, or run `infra-apply` by hand. The plan job finds no state yet, so the apply job plans with the state lock itself (`scripts/infra-apply.sh`) and applies, after your approval in `infra-prod`.
3. The job summary prints the dg-dns entry: the app's default host name, which is the CNAME target.
4. Run the `app` workflow by hand on `main`: it deploys the site.

Until the custom domain is on, the site is at its generated `*.azurestaticapps.net` address.

## The custom domain

`wyrmkeep.gergodrazsdik.com`. The zone is managed by dg-dns, and nothing in this repository touches DNS.

**The record.** A CNAME named `wyrmkeep` pointing at the Static Web App's default host name (`<generated-name>.azurestaticapps.net`). For Sixes, dg-dns doesn't keep it as a static entry: its `static_web_apps` reader (`dns/static_web_apps.tf` there) reads the live app and writes the CNAME from its `defaultHostname`, so the record follows the app if it's replaced. Wyrmkeep needs the same entry, for `stapp-wyrmkeep` in `rg-wyrmkeep-prod`, and Reader on that resource group for dg-dns's identities. CNAME validation needs no `asuid` TXT record, and the zone's CAA records already allow DigiCert, which issues the certificate.

**Who adds it.** The `@dns` peer session: the Claude Code session named `dns`, started with `just claude` in `~/projects/dg-dns`. If no `dns` session is running, give the maintainer the request to pass on. If the app's resource group, name or hostname ever change, tell it.

**The order:**

1. Apply `infra/app` with `CUSTOM_DOMAIN` unset. The app exists and has its default host name.
2. dg-dns gets Reader on `rg-wyrmkeep-prod` and its `static_web_apps` entry, and publishes the CNAME.
3. Set the repository variable `CUSTOM_DOMAIN` to `true` and run `infra-apply` by hand. Azure validates the CNAME, issues the certificate, and renews it for as long as the CNAME stays.
