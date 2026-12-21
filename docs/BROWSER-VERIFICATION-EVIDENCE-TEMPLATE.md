# Browser Verification Evidence Record

Status: **Template only — no browser test has been executed or attested by this record.**

Use one copy of this record per browser and per tested commit. Keep the record in the review branch until a project owner decides whether it should become a release artifact. Do not include real form submissions, personal data, cookies, authorization headers, screenshots containing secrets, or machine identifiers.

## Test identity

| Field | Value |
|---|---|
| Repository / PR | `mihir862/myrepoDocker2` / PR #2 |
| Branch | `security/browser-headers-tests` |
| Commit tested | `<full commit SHA>` |
| Test date (with timezone) | `<YYYY-MM-DD HH:MM TZ>` |
| Tester | `<role or initials; no personal account details>` |
| Operating system | `<OS and version>` |
| Browser | `<Chrome or Edge>` |
| Browser version | `<full version>` |
| Test target | `http://127.0.0.1:3000/` (local only) |
| Compose override | `compose.browser-local.yml` |

## Preconditions and isolation

- [ ] Disposable checkout of the recorded commit.
- [ ] Docker Compose plugin v2.24.4 or newer.
- [ ] Merged Compose configuration validated with both base and loopback override files.
- [ ] Merged frontend port list contains exactly one binding: host IP `127.0.0.1`, host port `3000`, container port `3000`.
- [ ] No public tunnel, router port-forward, shared-network exposure, or production endpoint used.
- [ ] Test data only; no real personal information submitted.
- [ ] Browser opened in a fresh private/incognito session.

## Response-header results

Record observed values from the document response in Developer Tools → Network. Mark Pass only when the actual value matches exactly.

| Header | Expected value | Result (Pass/Fail) | Observed value / notes |
|---|---|---|---|
| Content-Security-Policy | `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'` | `<>` | `<>` |
| X-Content-Type-Options | `nosniff` | `<>` | `<>` |
| Referrer-Policy | `strict-origin-when-cross-origin` | `<>` | `<>` |
| X-Frame-Options | `DENY` | `<>` | `<>` |

## Browser behavior and accessibility

| Check | Result (Pass/Fail/Not run) | Evidence / notes |
|---|---|---|
| Main document loads successfully | `<>` | `<>` |
| Same-origin CSS loads successfully | `<>` | `<>` |
| Same-origin JavaScript loads and executes | `<>` | `<>` |
| No required resource blocked by CSP | `<>` | `<>` |
| No CSP violation in Console | `<>` | `<>` |
| No relevant JavaScript errors | `<>` | `<>` |
| Full Name control has accessible name | `<>` | `<>` |
| Email control has accessible name | `<>` | `<>` |
| Department control has accessible name | `<>` | `<>` |
| Keyboard focus is visible and usable | `<>` | `<>` |
| Required-field validation works without submission | `<>` | `<>` |

## Findings

- Console findings: `<none / describe without secrets>`
- Network findings: `<none / describe>`
- Accessibility findings: `<none / describe>`
- Defects filed (issue/PR links): `<none / links>`

## Result

Choose one:

- [ ] **Pass** — all required checks passed in this browser.
- [ ] **Fail** — one or more required checks failed; attach a sanitized defect reference.
- [ ] **Blocked** — environment or prerequisite prevented execution.
- [ ] **Not run** — no browser test was performed.

Tester notes: `<>`

## Cleanup confirmation

- [ ] Stopped only the local test stack using the same Compose files.
- [ ] Did not delete volumes or change host firewall/security settings.
- [ ] No secrets or personal data were added to this record.

## Evidence boundary

A filled record is a tester's report for the exact commit/browser/environment above. It does not prove production-edge behavior, TLS/HSTS correctness, authentication/authorization, penetration-test coverage, or Desktop 1/2 execution. Repeat after relevant changes and separately for every supported browser.
