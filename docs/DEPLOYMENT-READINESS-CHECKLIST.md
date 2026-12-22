# Deployment Readiness Checklist — Isolated Starter

Status: **Not approved for production**
Scope: `myrepoDocker2` starter branch only. This checklist is a planning and verification aid; it does not deploy services, change host settings, or authorize public exposure.

## Current verified baseline

- Push CI [#244](https://github.com/mihir862/myrepoDocker2/actions/runs/51055560693) and PR CI [#245](https://github.com/mihir862/myrepoDocker2/actions/runs/51055569157) passed on exact current PR head `1cd19b169037f808da2479b7fd6e54990f956d4e`: dependency audit, Compose validation, loopback-only merged browser-test port assertion, frontend/backend image builds, frontend/backend tests, and smoke tests. These GitHub-hosted CI results do not replace browser verification or prove Desktop 1/2 or production behavior.
- Express emits a same-origin Content-Security-Policy plus `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Frame-Options: DENY`; HTTP integration tests assert these response headers. Browser-rendered verification on supported browsers and the intended deployment edge remains pending.
- Frontend HTTP integration coverage verifies `/api/submit` rate limiting: the first 10 requests from one client are accepted and the next is rejected with HTTP 429 and `Retry-After`.
- Frontend and backend container images define non-root runtime users; Compose config specifies read-only root filesystems, dropped Linux capabilities, no-new-privileges, bounded `/tmp`, and CPU, memory, and PID limits.
- The backend port is not published to the host; it is exposed on the Compose application network.
- The base Compose frontend publishes host port `3000` as `3000:3000`. Docker normally binds published ports on all host interfaces. Do not use the base mapping on a shared or untrusted network without an approved exposure design; the browser-test override replaces it with a loopback-only binding.
- Frontend `/healthz` is a liveness check; it does not prove backend readiness after startup.
- The application has no authentication/authorization and does not persist submissions.
- The rate limiter is process-local, resets on restart, and is not shared across replicas.
- Frontend and backend Dockerfiles currently use moving version tags (`node:22-alpine` and `python:3.11-slim`). Pinning immutable image digests is a separate hardening task: first confirm the intended CPU architecture/platforms, select trusted upstream digests, and verify rebuilds on CI. No digest pinning was applied in this PR.

CI success proves the tested behavior on GitHub Actions runners only. It does not prove runtime behavior on Desktop 1/2 or a production host.

## Gate 1 — Product and access decisions

- [ ] Select intended audience: internal-only, public-facing, or mixed.
- [ ] Identify user types and administrative roles.
- [ ] Select an identity provider only after audience and existing organizational identity options are known.
- [ ] Define route-level permissions and account lifecycle (provisioning, removal, recovery, MFA where applicable).
- [ ] Decide whether submissions should be stored at all.
- [ ] Before collecting real user data, approve and display a privacy notice covering purpose, fields collected, recipients/processors, retention/deletion, contact/rights route, and the current no-persistence behavior. Have the responsible privacy/legal owner review the wording.
- [ ] If stored, approve minimum fields, data owner, access roles, privacy notice, retention/deletion, backup, and restore requirements.

**Blocker:** Do not implement authentication, persistence, or expose the service publicly until these decisions are approved.

## Gate 2 — Network and edge controls

- [ ] Decide the intended exposure boundary (localhost, private network, or public edge).
- [ ] For local-only use, bind the frontend to loopback (for example, `127.0.0.1:3000:3000`) in an approved deployment override; do not silently change the shared baseline.
- [ ] For shared/public access, approve a TLS-terminating reverse proxy or gateway, firewall rules, allowed hosts/origins, request limits, and access controls.
- [x] Implement baseline CSP, `X-Content-Type-Options`, `Referrer-Policy`, and frame protection in Express and assert them in HTTP integration tests.
- [ ] Verify the headers, required assets, CSP console behavior, and accessible names in actual supported browsers and at the intended deployment edge; see the browser verification runbook and evidence template.
- [ ] Enable HSTS only after HTTPS is correctly deployed and certificate/redirect behavior is verified.
- [ ] Keep Flask reachable only from the application/service network; do not publish port 5000.
- [ ] If behind a proxy, trust only known proxy hops and test forwarded-header spoofing.
- [ ] Verify DNS, TLS certificate renewal, inbound rules, and external reachability from an authorized test location.

## Gate 3 — Runtime and capacity validation

- [ ] Run Compose validation and image builds on the intended host.
- [ ] Verify effective container user, read-only filesystem, dropped capabilities, no-new-privileges, tmpfs, and resource limits at runtime.
- [ ] Load-test the 256 MiB / 1 CPU starter limits; adjust only with measured evidence and approval.
- [ ] Confirm backend health and frontend liveness/readiness behavior under backend outage and restart.
- [ ] Decide single-instance versus multi-replica topology.
- [ ] If multiple replicas are required, select and cost-review trusted gateway limits or a shared rate-limit store; do not assume the current in-memory limiter is distributed.
- [ ] Test backup/restore only if persistence is introduced.

## Gate 4 — Operations and incident readiness

- [ ] Define service owner, on-call contact, and incident escalation path.
- [ ] Add monitoring for availability, backend failures, rate-limit responses, resource saturation, and certificate expiry.
- [ ] Ensure logs exclude credentials, tokens, and unnecessary personal data.
- [ ] Define patch cadence, dependency update review, vulnerability response, and rollback procedure.
- [ ] Document recovery steps and verify they work in a non-production environment.

## Gate 5 — Release authorization

- [ ] All audience, identity, data, network, and operations decisions are approved.
- [ ] Security tests cover the actual deployment topology.
- [ ] CI passes on the exact release commit.
- [ ] A reviewer approves the release and rollback plan.
- [ ] Explicit deployment approval is recorded.

Until every applicable gate is complete, keep the pull request isolated and Draft. Do not treat this checklist as a production approval.

## Explicitly not performed by this document

- No deployment, merge, host command, firewall change, service restart, or public exposure.
- No paid cloud resource, database, Redis, identity provider, or third-party service.
- No secrets or credential files accessed.
