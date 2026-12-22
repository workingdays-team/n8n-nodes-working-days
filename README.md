# n8n-nodes-working-days

Calculate business-day deadlines, analyse periods and retrieve day information using the [Working Days API v1.3](https://api.workingdays.org/1.3/api-documentation).

[**✓ Verified by n8n**](https://n8n.io/integrations/working-days/) · Available on **n8n Cloud** and **self-hosted n8n**.

## Installation

### n8n Cloud and self-hosted n8n

The instance owner installs Working Days once for everyone on the instance.

1. Open a workflow and select **+** to add a node.
2. Search for **Working Days** and select the result with the verified badge.
3. Select **Install**, then choose a Working Days action and [connect your API key](#credentials).

If Working Days is missing, ask your instance owner to check that [verified community nodes are enabled](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/).

### Alternative installation for self-hosted n8n

If your instance allows community packages, open **Settings → Community nodes**, select **Install** and enter `n8n-nodes-working-days`.

## Credentials

Create a **Working Days API** credential using a direct API key from Working Days. RapidAPI keys are not supported. The key is stored using n8n credentials and sent in the `key` HTTP header, never in the query URL.

Authenticated requests include the static header `X-WorkingDays-Client: n8n` for aggregate usage statistics. It contains no workflow or instance identifier.

Testing the credential makes one authenticated day-information request and consumes one day of API quota. Never embed keys in workflow examples or issue reports.

## Operations

| Operation | Purpose | Main inputs |
| --- | --- | --- |
| Get Day Information | Retrieve working hours, holidays and commemorations | Date |
| Add Working Days | Calculate a deadline forwards or backwards | Start Date, Working Days |
| Analyse Period | Count days and working hours over an inclusive period | Start Date, End Date |

All operations share country, preset configuration or custom profile, and holiday language selections. Available countries, configurations and languages are loaded from the API catalogue. An empty configuration or language means the country default. A custom profile is selected instead of a preset and must belong to the selected country.

In new nodes, **Options → Add Option** contains **Include Start Date** (Add Working Days), **Start Time** and **End Time** (Analyse Period), and **Holiday Language Name or ID** (all operations). Omitting these options uses the API defaults described below.

### Existing workflows

Updating the npm package preserves existing workflows: saved nodes with `typeVersion: 1` continue to use their original top-level fields, expressions and defaults. Newly added nodes and the bundled examples use `typeVersion: 2` with the Options collection. No automatic workflow migration is performed. To replace an old node with a new one, copy its optional settings and expressions into Options before removing the old node; do not simply change `typeVersion` in exported JSON.

Dates use `YYYY-MM-DD` without UTC conversion. For today's date, use the n8n expression `{{ $now.toFormat('yyyy-MM-dd') }}`; it follows the workflow time zone. Start and end times use local `HH:MM` values.

**Add Working Days:** use a non-zero integer. Negative values move backwards. Include Start Date is enabled by default, matching the API: the start date counts if it is a working day. Disable it to count strictly after (or before) that date. When chaining deadlines, disable it in the following node to avoid counting the previous result again.

**Analyse Period:** both dates are included. Default times `00:00` and `23:59` cover complete boundary days. The end must not precede the start.

The API response is returned unchanged. Commemorations do not themselves make a date a public holiday or custom date. n8n processes each input item separately and supports expressions for parameters.

## Examples

Import a JSON workflow from [`examples`](examples), select your own credential on the Working Days node, then execute it:

- `get-day-information.json`: Australia's Remembrance Day, 11 November 2026.
- `add-working-days.json`: add 10 working days after today using the US default calendar.
- `analyse-period.json`: analyse 5–9 January 2026 using the US default calendar (five working days).

These workflows contain no credentials and are inactive. They use the package-installed node identifier. For a development instance loading `dist` through `N8N_CUSTOM_EXTENSIONS`, n8n uses `CUSTOM.workingDays`: add the node manually there, or replace the example node type with that identifier before importing. Do not mix the custom-directory and package-installed copies in one workflow.

## Quota and errors

API quota is based on days analysed, not simply on request count. Period analyses and deadline calculations can consume multiple days. Each input item, manual rerun or retry can consume additional quota. API access and quotas are separate from n8n hosting costs.

HTTP errors are handled by n8n's standard mechanisms; the node does not add automatic retries. Handle invalid keys, invalid parameters, quota exhaustion and service outages explicitly. A failed request must not be interpreted as a non-working day.

## Development

```sh
npm ci --ignore-scripts --legacy-peer-deps
npm run build
npm run lint
npm test
npm pack
```

The lockfile pins development dependencies. The release was tested locally with Node.js 22.15.0 and n8n 2.8.4. Other versions have not yet been validated.

On Windows, with n8n installed globally, run `./start-local.ps1` in PowerShell to load the compiled `dist` directory and listen on localhost only. Open http://localhost:5678. Restart n8n after rebuilding and refresh the browser. Data and credentials remain in n8n's standard user directory.

Alternatively, `docker compose up -d` starts the development container. The compose file tracks the stable image and is not a reproducible release-test environment. Do not run both instances on port 5678. `docker compose down` stops it; keep the volume to retain your data.

Automated tests cover metadata loading, credentials, operation routing, version-specific option visibility and preservation of existing workflow settings. The optional `tests/core-routing.cjs` integration suite exercises the host n8n routing and expression engines without sending HTTP requests: set `N8N_CORE_ROUTING_FILE` to the host installation's `n8n-core/dist/execution-engine/routing-node.js`, then run `node --test tests/core-routing.cjs`. This suite was also validated on n8n 2.8.4 for version 0.2.0. The three operations, deadline chaining and additional edge cases were also tested successfully by the maintainer in the local n8n interface. Automated tests do not replace authenticated end-to-end testing.

## Support and license

Report connector issues through [GitHub Issues](https://github.com/workingdays-team/n8n-nodes-working-days/issues), without keys, credentials or personal data. For API account questions, contact contact@workingdays.org.

[MIT](LICENSE). Copyright 2026 WorkingDays.

## Publishing releases

Releases are published by `.github/workflows/publish.yml` on version tags such as `v0.2.0`. The tag must match `package.json`. GitHub Actions runs lint, tests and the build before publishing with npm provenance.

Configure the npm Trusted Publisher once: owner `workingdays-team`, repository `n8n-nodes-working-days`, workflow `publish.yml`, environment left blank. No npm token is stored in GitHub. After setup, update both package manifests and the changelog, commit, and push the matching version tag. Do not publish verification candidates from a local machine.
