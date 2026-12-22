# Browser CSP Verification Runbook

Status: **Automated GitHub-hosted Chromium verification is part of CI; check the matching workflow runs for the exact PR head before marking it passed. Manual local and additional-browser verification remain pending.**  
Scope: local, non-production verification of the starter frontend's current same-origin policy. This runbook does not deploy the application or change runtime configuration.

## Why this is separate from CI

GitHub Actions now launches Chromium against an isolated loopback-only Compose stack and checks response headers, same-origin assets, labels, required validation, CSP violations, and JavaScript/console errors. The successful run is evidence for that exact PR head and GitHub-hosted environment only; it does not replace manual local verification or testing in additional supported browsers and the intended deployment edge.

## Preconditions

- Use a disposable local checkout of the reviewed PR branch.
- Use a local development machine or isolated test VM; do not point this procedure at a production service.
- Docker Engine and Docker Compose plugin **v2.24.4 or newer** are required because the override uses Compose's `!override` tag to replace, not append to, the base port list.
- A current stable Chromium-based browser (Chrome or Edge) available.
- Do not enter real personal information into the form. The starter form is only for test data.
- Use the loopback-only override below. Do not start the base Compose file by itself for this browser check: its default `3000:3000` mapping can expose the frontend on host network interfaces.

## Start the local test instance

From the repository root, use both Compose files. First inspect the merged port configuration; it must contain exactly one frontend published-port entry with host IP `127.0.0.1`:

```sh
docker compose version
docker compose -f docker-compose.yml -f compose.browser-local.yml config
docker compose -f docker-compose.yml -f compose.browser-local.yml up --build -d
docker compose -f docker-compose.yml -f compose.browser-local.yml ps
```

If the rendered configuration shows any frontend port binding other than `127.0.0.1:3000->3000/tcp`, stop and do not start the stack. CI independently asserts that the merged frontend port list contains exactly the loopback binding.

Confirm the frontend reports healthy at `http://127.0.0.1:3000/healthz`. If the service is unavailable, stop and inspect local Compose logs; do not change firewall or host-wide settings as part of this check.

The override file `compose.browser-local.yml` uses Compose `!override` so it replaces the base frontend port list with only `127.0.0.1:3000:3000`; it does not alter the base Compose file or backend network exposure.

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

- The merged Compose configuration publishes the frontend only on `127.0.0.1:3000`.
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
- Check the PR's **latest head commit** and its associated Push and Pull Request workflow runs before reporting CI status; older successful runs do not prove that a newer head passed.
- CI checks dependency audit, merged Compose loopback-binding validation, image builds, frontend/backend tests, and smoke tests. These are GitHub-hosted CI results, not browser-engine verification.
- CI runs on GitHub-hosted runners; it does not verify Desktop 1/2, another deployment host, or production behavior.
- Source review confirms visible Full Name, Email, and Department labels are associated with their controls; browser accessibility-tree verification remains pending.
- Automated Chromium execution in GitHub Actions: **configured**. Verify the matching Push and Pull Request workflow results for the exact current PR head before recording a pass.
- Manual local browser execution and additional supported-browser results: **not yet performed**.
- Production edge/TLS verification: **not performed**.
