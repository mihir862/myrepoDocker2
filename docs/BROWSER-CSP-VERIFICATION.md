# Browser CSP Verification Runbook

Status: **Prepared; browser execution pending**  
Scope: local, non-production verification of the starter frontend's current same-origin policy. This runbook does not deploy the application or change runtime configuration.

## Why this is separate from CI

The current GitHub Actions checks validate HTTP response headers and smoke-test the service with command-line requests. They do **not** launch a browser engine, evaluate page scripts, or inspect browser CSP violation reports. A passing CI run must not be described as browser verification.

## Preconditions

- Use a disposable local checkout of the reviewed PR branch.
- Use a local development machine or isolated test VM; do not point this procedure at a production service.
- Docker Engine and Docker Compose plugin available.
- A current stable Chromium-based browser (Chrome or Edge) available.
- Do not enter real personal information into the form. The starter form is only for test data.
- Use the loopback-only override below. Do not start the base Compose file by itself for this browser check: its default `3000:3000` mapping can expose the frontend on host network interfaces.

## Start the local test instance

From the repository root, use both Compose files so the frontend is bound only to localhost:

```sh
docker compose -f docker-compose.yml -f compose.browser-local.yml config --quiet
docker compose -f docker-compose.yml -f compose.browser-local.yml up --build -d
docker compose -f docker-compose.yml -f compose.browser-local.yml ps
```

Confirm the frontend reports healthy at `http://127.0.0.1:3000/healthz`. If the service is unavailable, stop and inspect local Compose logs; do not change firewall or host-wide settings as part of this check.

The override file `compose.browser-local.yml` changes only the frontend published-port binding to `127.0.0.1:3000:3000`; it does not alter the base Compose file or backend network exposure.

## Browser checks

1. Open a fresh private/incognito browser window and navigate to `http://127.0.0.1:3000/`.
2. Open Developer Tools before reloading. In **Network**, select the document request and verify:
   - `Content-Security-Policy` is exactly the expected same-origin baseline:
     `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'`
   - `X-Content-Type-Options: nosniff`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `X-Frame-Options: DENY`
3. In Network, confirm `style.css` and `script.js` load successfully from the same origin. Check that no unexpected third-party script, stylesheet, font, image, frame, or API request is required by the page.
4. In **Console**, reload and confirm there are no CSP violations and no JavaScript errors caused by blocked resources.
5. Confirm the page renders, form controls are usable, keyboard focus is visible, and browser-native required-field validation works. Do not submit real data.
6. Inspect the form's accessible names with the browser accessibility pane or an accessibility audit. The Full Name, Email, and Department controls have visible labels associated with their input/select IDs in the reviewed source. Confirm those labels are exposed as the controls' accessible names in the browser; source markup alone is not browser verification.
7. Repeat in the other supported browser/version selected by the project owner. Record browser name/version, OS, test date, and any console/network/accessibility findings.
8. Record each browser's results in [BROWSER-VERIFICATION-EVIDENCE-TEMPLATE.md](BROWSER-VERIFICATION-EVIDENCE-TEMPLATE.md). Keep the result as **Not run** until a human tester actually completes the checks.

## Pass criteria

- All four response headers are present with the expected values on the document response.
- Same-origin CSS and JavaScript load and execute.
- No required application resource is blocked by CSP.
- No CSP violation or relevant browser-console error appears during the basic page load and interaction check.
- Each form control exposes its associated visible label as its accessible name.
- Results are recorded separately for each tested browser.

## Failure handling

- Do not weaken CSP with `unsafe-inline`, `unsafe-eval`, wildcards, or broad third-party origins just to silence a warning.
- Identify the exact blocked resource and its owner first. If a legitimate external resource is required, document the business need and propose the narrowest directive change in a separate review.
- If the policy changes, update HTTP integration assertions and repeat browser checks.
- Do not enable HSTS until HTTPS, certificate renewal, and redirect behavior are verified on the intended deployment edge.

## Cleanup

After recording results, stop only this local Compose test stack, using the same two files:

```sh
docker compose -f docker-compose.yml -f compose.browser-local.yml down
```

Do not use volume deletion flags. Do not run this cleanup against a shared or production environment.

## Current evidence status

- HTTP integration assertions: covered by the frontend integration test.
- GitHub Actions run [#150](https://github.com/mihir862/myrepoDocker2/actions/runs/50905724774) completed successfully as a `pull_request` event on commit `bfc5f268abd4c6301ee213022d8a172d00f49dae`.
- GitHub Actions run [#152](https://github.com/mihir862/myrepoDocker2/actions/runs/50906114797) completed successfully on commit `c99bd0f9896313ceef6d34cdc67179dbeb4c0a5c`.
- GitHub Actions run [#156](https://github.com/mihir862/myrepoDocker2/actions/runs/50906312745) completed successfully on commit `2d3fe5f77d555456d29fd2db53d4c1f2fb4c434d`.
- GitHub Actions run [#160](https://github.com/mihir862/myrepoDocker2/actions/runs/50906574600) completed successfully on commit `8765c31f1e1364f87661caffd5fd76bafb7b449d`.
- GitHub Actions run [#162](https://github.com/mihir862/myrepoDocker2/actions/runs/50906799351) completed successfully on commit `661c3fac328a513e81420f1c43042840df936d7a`.
- GitHub Actions run [#163](https://github.com/mihir862/myrepoDocker2/actions/runs/50907212654) completed successfully on commit `f36635717dfe20f3f09b17c1eccecee7094b157f`.
- GitHub Actions run [#166](https://github.com/mihir862/myrepoDocker2/actions/runs/50907549869) completed successfully on PR head `34b5cc089faa6496f4dfbb22a9a08b1cb863fbc3`: dependency audit, Compose validation, frontend/backend image builds, frontend/backend tests, and smoke test.
- GitHub Actions run [#168](https://github.com/mihir862/myrepoDocker2/actions/runs/50907775296) completed successfully for the branch push at PR head `d0f98084b149eb43e598746e0b50efdea5d1a98f`.
- GitHub Actions run [#169](https://github.com/mihir862/myrepoDocker2/actions/runs/50907781057) completed successfully for pull-request validation associated with PR head `d0f98084b149eb43e598746e0b50efdea5d1a98f`.
- CI runs on GitHub-hosted runners; it does not verify Desktop 1/2, another deployment host, or production behavior.
- Source review confirms visible Full Name, Email, and Department labels are associated with their controls; browser accessibility-tree verification remains pending.
- Real browser execution and cross-browser results: **not yet performed**.
- Production edge/TLS verification: **not performed**.
