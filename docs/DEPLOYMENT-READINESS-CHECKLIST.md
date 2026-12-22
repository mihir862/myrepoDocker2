# Deployment Readiness Checklist — Isolated Starter

Status: **Not approved for production**
Scope: `myrepoDocker2` starter branch only. This checklist is a planning and verification aid; it does not deploy services, change host settings, or authorize public exposure.

## Current verified baseline

- Latest reviewed PR head `d8a07fdca2f7617ae0eb5b4f1325bcddd67973c7` passed both matching GitHub Actions Push run [#51136841757](https://github.com/mihir862/myrepoDocker2/actions/runs/51136841757) and Pull Request run [#51136855276](https://github.com/mihir862/myrepoDocker2/actions/runs/51136855276). Both runs passed frontend/backend dependency audits, Compose build and smoke tests, native AMD64 and ARM64 builds with per-architecture tests, and Chromium browser verification. Earlier baseline runs on `d36829a` are historical; use the latest-head runs above for current CI evidence. GitHub-hosted CI does not prove Desktop 1/2, VM, cloud failover, target-host behavior, manual cross-browser behavior, deployment-edge/TLS, or production behavior.
- Express emits a same-origin Content-Security-Policy plus `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Frame-Options: DENY`; HTTP integration tests assert these response headers. GitHub-hosted Chromium browser verification passed on the current PR head. Verification on additional supported browsers and the intended deployment edge remains pending.
- Frontend HTTP integration coverage verifies `/api/submit` rate limiting: the first 10 requests from one client are accepted and the next is rejected with HTTP 429 and `Retry-After`.
- Frontend and backend container images define non-root runtime users; Compose config specifies read-only root filesystems, dropped Linux capabilities, no-new-privileges, bounded `/tmp`, and CPU, memory, and PID limits.
- The backend port is not published to the host; it is exposed on the Compose application network.
- The base Compose frontend publishes host port `3000` as `3000:3000`. Docker normally binds published ports on all host interfaces. Do not use the base mapping on a shared or untrusted network without an approved exposure design; the browser-test override replaces it with a loopback-only binding.
- Frontend `/healthz` is a liveness check; it does not prove backend readiness after startup.
- The application has no authentication/authorization and does not persist submissions.
- Frontend and backend Dockerfiles pin multi-platform OCI image-index digests. Matching successful CI runs built images natively on AMD64 and ARM64 and verified each resulting image architecture; this does not establish that the pinned images are vulnerability-free.

CI success proves the tested behavior on GitHub Actions runners only. It does not prove runtime behavior on Desktop 1/2 or a production host.

### Data-collection check from current UI source

- The current form asks for Full Name, Email, and Department. A privacy notice is not present in `frontend/public/index.html` at the reviewed branch head.
- Although the current backend does not persist submissions, the form still transmits these fields to the backend for processing. Do not use real personal data until the purpose, processing, recipients, retention/deletion, contact route, and appropriate notice are approved and presented to users.
- If the project owner decides that the starter must remain test-only, label it clearly as a demo and use synthetic test data. If it will collect real submissions, add the approved notice and any consent/acknowledgement UX in a separately reviewed change.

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
- [x] Verify response headers, same-origin assets, CSP violations, form labels, required validation, and JavaScript/console errors in GitHub-hosted Chromium CI on the current PR head.
- [ ] Repeat on every supported browser and at the intended deployment edge; see the browser verification runbook and evidence template.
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

## Docker base-image digest pinning procedure

The current CI manifest inspection proves that the moving tags resolve to manifests for `linux/amd64` and `linux/arm64`; it does not make future builds reproducible. Do not copy a platform-specific manifest digest from a registry page into a shared Dockerfile. For a multi-architecture build, pin the complete multi-platform image-index digest.

In a trusted Docker environment, record the output and date for each official image:

```sh
docker buildx imagetools inspect node:22-alpine
docker buildx imagetools inspect --raw node:22-alpine
docker buildx imagetools inspect python:3.11-slim
docker buildx imagetools inspect --raw python:3.11-slim
```

Before changing either Dockerfile:

1. Confirm the full index digest from the current official image manifest, not a shortened digest or a child platform manifest.
2. Confirm that the index contains both `linux/amd64` and `linux/arm64` and record the exact child digests for audit evidence.
3. Review image provenance, release/version, base distribution, and vulnerability findings; do not treat a digest as proof that an image is vulnerability-free.
4. Pin the Dockerfile reference as `image:tag@sha256:<full-index-digest>`, preserving the readable version tag.
5. Update CI to build both target platforms explicitly and run the available tests/smoke checks for each platform. A manifest-inspection step alone is not a multi-platform build.
6. Recheck upstream security updates on a defined cadence and update pins through a reviewed PR; immutable pinning must not become a reason to keep vulnerable images indefinitely.

Selected index digests are recorded above and applied to the two Dockerfiles after successful OCI index inspection in CI run #317. The pinning commits still require their own CI validation. Registry tags can move; refresh the index and submit a reviewed pin-update PR when taking upstream security updates. A digest is not proof that an image is vulnerability-free.

## Explicitly not performed by this document

- No deployment, merge, host command, firewall change, service restart, or public exposure.
- No paid cloud resource, database, Redis, identity provider, or third-party service.
- No secrets or credential files accessed.
