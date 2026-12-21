# Browser CSP Verification Runbook

Status: **Prepared; execution pending**  
Scope: local, non-production verification of the starter frontend's current same-origin policy. This runbook does not deploy the application or change runtime configuration.

## Why this is separate from CI

The current GitHub Actions checks validate HTTP response headers and smoke-test the service with command-line requests. They do **not** launch a browser engine, evaluate page scripts, or inspect browser CSP violation reports. A passing CI run must not be described as browser verification.

## Preconditions

- Use a disposable local checkout of the reviewed PR branch.
- Use a local development machine or isolated test VM; do not point this procedure at a production service.
- Docker Engine and Docker Compose plugin available.
- A current stable Chromium-based browser (Chrome or Edge) available.
- Do not enter real personal information into the form. The starter form is only for test data.

## Start the local test instance

From the repository root:

```sh
docker compose config --quiet
docker compose up --build -d
docker compose ps
```

Confirm the frontend reports healthy at `http://127.0.0.1:3000/healthz`. If the service is unavailable, stop and inspect local Compose logs; do not change firewall or host-wide settings as part of this check.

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
6. Inspect the form's accessible names with the browser accessibility pane or an accessibility audit. Each input and select should have a persistent visible label or an appropriate programmatic label; a placeholder alone is not a sufficient label. **Known source-review finding:** the current form uses placeholders without associated labels, so record this as an accessibility issue rather than misclassifying it as a CSP failure.
7. Repeat in the other supported browser/version selected by the project owner. Record browser name/version, OS, test date, and any console/network/accessibility findings.

## Pass criteria

- All four response headers are present with the expected values on the document response.
- Same-origin CSS and JavaScript load and execute.
- No required application resource is blocked by CSP.
- No CSP violation or relevant browser-console error appears during the basic page load and interaction check.
- Results are recorded separately for each tested browser.
- Accessibility findings are recorded separately; the known missing-label issue must not be marked as passed until corrected and retested.

## Failure handling

- Do not weaken CSP with `unsafe-inline`, `unsafe-eval`, wildcards, or broad third-party origins just to silence a warning.
- Identify the exact blocked resource and its owner first. If a legitimate external resource is required, document the business need and propose the narrowest directive change in a separate review.
- If the policy changes, update HTTP integration assertions and repeat browser checks.
- Do not enable HSTS until HTTPS, certificate renewal, and redirect behavior are verified on the intended deployment edge.

## Cleanup

After recording results, stop only this local Compose test stack:

```sh
docker compose down
```

Do not use volume deletion flags. Do not run this cleanup against a shared or production environment.

## Current evidence status

- HTTP integration assertions: covered by the frontend integration test.
- GitHub Actions run [50902940768](https://github.com/mihir862/myrepoDocker2/actions/runs/50902940768) on commit `ce80aeab3826f2ad34985866811db1eff06aebd2`: dependency audit, Compose validation, image builds, frontend tests, backend tests, and Compose smoke test all passed.
- Real browser execution and cross-browser results: **not yet performed**.
- Production edge/TLS verification: **not performed**.
