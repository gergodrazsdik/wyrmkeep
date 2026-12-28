# 0001: Hosting and deploys work as in Sixes

- Status: accepted (maintainer, 2026-12-28, with the implementation plan)
- Date: 2026-12-28

## Context

Wyrmkeep is a static site with the same needs as Sixes: the Azure Static Web Apps Free plan, infrastructure in OpenTofu, deploys from a public repository. Sixes weighed the options in [its ADR 0001](https://github.com/gergodrazsdik/sixes/blob/main/docs/adr/0001-static-web-app-and-deploys.md) and has run on the result since.

The main constraint is the deployment token. There is one per app, it can deploy to production and to every preview, and it can't be scoped.

## Decision

The same setup, with Wyrmkeep's own identities, state and resource groups:

- **`infra/app` owns the Static Web App through azapi.** Its reads list no secrets, so the plan identity is a plain Reader and no state holds the token. azurerm is used for the custom domain only.
- **Deploys fetch the token when they run**, as a deploy identity that signs in with GitHub's OIDC. GitHub holds no copy.
- **Previews come from a trusted `workflow_run` workflow** on `main`. It deploys a pull request's built files as data and runs none of its code.
- **Production deploys on merge** without a further approval. `infra-apply`, which changes Azure, waits for the maintainer.

## Consequences

- The maintainer runs `infra/bootstrap` once before anything deploys. Until then the deploy, preview and plan jobs skip.
- Dependabot's pull requests get no preview, because its runs get no secrets.
- The Free plan allows three previews at a time and ten apps per subscription.
- A fix to this setup in one of the two repositories probably belongs in the other as well.
