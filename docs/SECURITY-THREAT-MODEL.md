# Security Threat Model — Starter Application

Status: **Review draft**
Scope: the isolated frontend/Flask starter in this repository. This is an engineering review, not a certification or production approval. It records risks visible in the current source and controls to verify before deployment.

## Assets and trust boundaries

- **Submission data:** name, email, and department supplied by an HTTP client.
- **Frontend process:** Express parses requests, applies a process-local submission limit, and proxies to Flask.
- **Backend process:** Flask validates fields and returns a limited response; it currently does not persist submissions.
- **Build pipeline:** GitHub Actions checks dependencies, builds containers, and runs tests.
- **Network boundary:** Compose publishes the frontend; the backend has no host-published port and is intended to remain on the internal service network.

Treat every request body and every upstream response as untrusted. Do not log credentials, tokens, or unnecessary personal data.

## Threats, existing controls, and remaining work

| Threat | Existing control | Remaining risk / required follow-up |
|---|---|---|
| Oversized or malformed request | 16 KB parser/body limits; safe 400/413 mapping; tests | Recheck limits at any reverse proxy or gateway. |
| Invalid or abusive field values | Required-field, type, length, and email validation in Flask | Add abuse monitoring and CAPTCHA or equivalent only if public exposure requires it. |
| Upstream error leaks internal details | Frontend allowlists success fields and known validation messages; generic unexpected-error mapping | Keep allowlists synchronized with intentional API changes and test every new response shape. |
| Submission flooding | 10 requests per minute per client IP in one process; tracked-client map capped at 10,000 keys. Unit tests cover limiter behavior, and an HTTP integration test exercises the `/api/submit` middleware boundary, including the 11th-request 429 response and `Retry-After` header. At capacity, expired entries are pruned; if still full, new client keys receive a generic 503 while tracked clients continue to be rate-limited. | Limiter is process-local, resets on restart, and is not shared across replicas. Capacity exhaustion can temporarily reject legitimate new clients. Before public or multi-replica exposure, validate the cap against expected traffic and use an appropriately trusted gateway or approved shared limiter if needed. |
| Incorrect client-IP attribution behind proxy | Express does not enable broad proxy trust by default | If deployed behind a proxy, configure only known trusted hops and test spoofed forwarded headers. Do not trust arbitrary forwarded-IP headers. |
| Unauthorized access or administrative misuse | No admin capability is currently configured | No authentication/authorization exists. Decide audience, identity provider, roles, and route permissions before protected features or public deployment. |
| Data exposure or retention beyond need | No submission persistence currently exists; success response omits email | If storage is introduced, approve minimum fields, access roles, retention/deletion, backups, and privacy notice first. |
| Backend direct access | Compose does not publish the backend port to the host; backend is attached to the application network | Verify deployed network/security-group rules; do not publish backend port. |
| Compromised dependencies or build drift | Lockfile-based install, dependency audit, pinned workflow actions, Dependabot | Review update PRs and audit findings; CI success is not a substitute for runtime patching. |
| Container escape or excessive container privilege | Frontend and backend run as non-root users; Compose sets read-only root filesystems, drops all Linux capabilities, enables no-new-privileges, and applies bounded tmpfs, PID, memory, and CPU settings. | These are source/configuration controls verified in CI, not proof of host/runtime isolation. Validate compatibility and effective settings on the target host; consider additional platform-specific controls as needed. |
| Availability / false health signal | Frontend `/healthz` endpoint; Compose health checks for frontend and backend | Frontend `/healthz` checks frontend liveness only, not backend readiness. Use backend health/dependency checks where orchestration needs readiness. |
| Browser-side protections and transparency | Express sets a same-origin Content-Security-Policy (`default-src 'self'`, `base-uri 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Frame-Options: DENY`; HTTP integration tests assert these headers. Push CI [#244](https://github.com/mihir862/myrepoDocker2/actions/runs/50919235254) and PR CI [#245](https://github.com/mihir862/myrepoDocker2/actions/runs/50919239639) both passed on exact PR head `72b034eb083210b726d1b95917cf33d7d3e777b6`, including dependency audit, Compose validation, image builds, frontend/backend tests, and smoke tests. These runs validate GitHub-hosted CI only, not browser behavior, Desktop 1/2, or production. | This is a conservative source-level baseline, not browser-rendered verification across supported browsers or a deployed edge. Recheck policy when assets/features change and verify on the target topology before release. Add a clear privacy notice explaining purpose, recipients, retention (including that this starter currently does not store submissions), and contact/rights details before collecting real user data. Do not enable HSTS until HTTPS is correctly deployed. |

## Deployment prerequisites

1. Decide whether the app is internal-only, public-facing, or mixed.
2. Define authentication, authorization, and administrative roles where required.
3. Keep Flask reachable only from the frontend/service network.
4. Terminate TLS at a trusted edge and set explicit request/time limits.
5. Choose single-instance versus multi-replica topology; select rate limiting accordingly.
6. Decide whether submissions are retained; document privacy, retention, deletion, and backup controls.
7. Add operational monitoring and an incident/rollback owner.
8. Run security tests against the actual deployment topology before real users or sensitive data.

## Safe implementation notes

- Do not add Redis, a database, an identity provider, or another paid/external service until requirements and costs are approved.
- Do not enable permissive CORS or broad proxy trust as a shortcut.
- Do not treat a green CI run as proof that authentication, privacy, or production edge controls exist.
- Keep this branch isolated and the pull request in Draft until the open architecture decisions are resolved.

## Review status

This is a source-based threat inventory. It does not represent a penetration test, external audit, live-host inspection, or production deployment verification.
