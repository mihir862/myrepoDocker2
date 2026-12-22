# Security and Deployment Architecture — Decision Notes

Status: **Draft / decisions pending**  
Scope: the isolated DevOps AI starter application in this repository.  
This document records the next design decisions; it does not enable public access, add infrastructure, or change runtime behavior.

## Current baseline

- The frontend proxies submissions to the Flask backend.
- Request bodies and field lengths are bounded and validated.
- Backend response fields and known validation messages are allowlisted before reaching the frontend.
- Unexpected upstream failures are sanitized; timeout and generic upstream failure responses are mapped separately.
- The current rate limiter is in-memory and process-local.
- The application does not currently persist submissions.
- No authentication or authorization layer is configured.
- CI validates dependency audit, Compose configuration, loopback-only browser-test port binding, builds, frontend/backend tests, and smoke-test behavior. Check the latest PR head and its matching Push and Pull Request workflow runs before reporting CI status; successful runs on older commits do not validate newer commits. GitHub-hosted runs do not constitute browser-engine, Desktop 1/2, VM1, cloud failover, or production verification.
- Express applies a same-origin Content-Security-Policy (`default-src 'self'`, `base-uri 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`) plus `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `X-Frame-Options: DENY`; HTTP integration tests assert these headers.
- Both frontend and backend Compose services run with a read-only root filesystem, all Linux capabilities dropped, no-new-privileges, a bounded writable /tmp, and CPU/memory/PID limits. Both images also run as non-root users.

## Container hardening and dependency review

The Compose configuration and image definitions specify non-root users, read-only root filesystems, dropped Linux capabilities, no-new-privileges, bounded writable /tmp, and CPU/memory/PID limits. GitHub Actions has successfully validated Compose configuration, built both images, run frontend/backend tests, performed dependency audit, and smoke-tested the services. This verifies the tested configuration on the GitHub Actions runner only; it does not verify Desktop 1/2, another host, or production runtime behavior.

The frontend no longer imports or enables CORS middleware, and the unused `cors` dependency has been removed from both `frontend/package.json` and `frontend/package-lock.json`. CORS should remain disabled unless a documented browser cross-origin requirement is approved and implemented with an explicit origin allowlist.

Resource limits (256 MiB and 1 CPU per service) are starter defaults and must be load-tested and sized for the target host.

### Network exposure note

The base Compose configuration publishes the frontend as `3000:3000`. Docker normally binds this published port on all host interfaces, so do not use the base file alone on an untrusted or shared network. For the documented local browser check, combine it with `compose.browser-local.yml`, which replaces the port list with `127.0.0.1:3000:3000`; CI asserts this merged binding. Any shared/public exposure requires a separately approved firewall/reverse proxy with TLS and access controls. The backend has no host-published port and is attached only to the Compose application network.

## Decisions required before production use

### 1. Intended audience

Choose one:
- **Internal-only:** access is limited to an identified team or organization.
- **Public-facing:** unauthenticated visitors may reach the application, with explicit abuse controls.
- **Mixed:** public intake plus authenticated administrative access.

Do not expose the service publicly until this is decided and the corresponding access controls are implemented and tested.

### 2. Authentication and authorization

Possible approaches:
- Organization identity provider using OIDC/OAuth (preferred when an existing provider is available).
- Managed identity/authentication service (requires provider, data-processing, and cost review).
- Self-managed accounts (adds password storage, reset, MFA, and operational responsibilities).

Before implementation, decide who signs in, which roles exist, and which routes each role may access. Authentication alone does not define authorization.

### 3. Submission storage and retention

Current behavior is non-persistent. If submissions must be retained, decide:
- Whether persistence is required at all.
- Which fields are necessary and whether any should be removed or masked.
- Approved storage location and access roles.
- Retention and deletion period.
- Backup, restore, and export requirements.
- Applicable privacy notice and consent requirements.

Do not add a database or send submissions to a third-party service until these choices and any associated costs are approved.

### 4. Rate limiting and scaling

The current in-memory limiter is per process and resets when the process restarts. It is not a shared limit across multiple replicas.

Options:
- Keep a single application instance and document the operational limit.
- Add a shared rate-limit store such as Redis only if multi-instance deployment is required and its hosting, security, and cost are approved.
- Enforce additional limits at a trusted reverse proxy or gateway, while retaining application-level validation.

If deployed behind a proxy, configure forwarded-IP trust only for known proxy hops and verify it with tests. Do not enable broad proxy trust by default.

### 5. Production edge controls

Before real users or sensitive data:
- Terminate HTTPS at a trusted reverse proxy or gateway.
- Verify the browser security-header policy against the actual served assets in supported browsers and at the deployment edge; the current static page uses same-origin CSS/JavaScript, but source inspection and HTTP header assertions are not browser verification.
- Enable HSTS only after HTTPS, certificate renewal, and redirect behavior are verified.
- Restrict backend reachability to the frontend/service network.
- Define allowed origins if browser cross-origin access is needed; do not enable permissive CORS by default.
- Set deployment-specific request, connection, and rate limits.
- Add health, error-rate, and resource monitoring without logging credentials or unnecessary personal data.
- Define incident response and backup/restore ownership.

## Safe implementation sequence

1. Confirm audience and identity provider.
2. Agree on roles and route permissions.
3. Decide whether submissions are stored; approve fields and retention.
4. Decide expected deployment topology (single instance or multiple replicas).
5. Select rate-limit enforcement appropriate to that topology.
6. Implement the smallest isolated change with tests and CI.
7. Review privacy, security, operational cost, and rollback before deployment.

## Explicitly not done

- No authentication provider or credentials have been configured.
- No database, Redis, or external service has been added.
- No public exposure, deployment, merge, or production configuration change has been made.
- No secrets or credential files are required by this design note.

## Data collection and privacy notice — source review

The current frontend form requests Full Name, Email, and Department (`frontend/public/index.html`). The backend validates these fields and returns a response without persisting them, but the values are still transmitted to and processed by the backend. The current demo form now displays a visible notice: use synthetic test data; the form sends name, email, and department to the backend for processing; the current backend does not save submissions; do not enter real personal information. The browser-verification test asserts that this notice is present and exposed as a note.

This demo notice is not approval for production personal-data collection and does not replace a purpose-specific privacy notice or consent flow. Do not use real personal data until the project owner approves the collection purpose, fields, processing/recipients, retention and deletion behavior, contact route, and appropriate user-facing notice. If real submissions are required, implement the approved notice/acknowledgement flow in a separate tested change.
## Open questions

The first blocking decision is whether the application is internal-only, public-facing, or mixed. The identity provider and persistence requirements should be selected only after that audience is known.

## Decision record — owner input required

No option below is selected. These are release-blocking product/operations decisions, not assumptions for implementation.

| Decision | Options to select | Current status |
|---|---|---|
| Intended audience | Internal-only / Public-facing / Mixed | Pending owner decision |
| Sign-in and roles | Existing organization OIDC provider / Managed identity service / Self-managed accounts; list required roles and route permissions | Pending owner decision |
| Form data lifecycle | Do not retain / Retain approved minimum fields; specify purpose, access, retention and deletion | Pending owner decision |
| Deployment topology | Single instance / Multiple replicas | Pending owner decision |
| Public/shared network edge | Keep local-only / Approved reverse proxy or gateway with TLS, firewall and access controls | Pending owner decision |

### Decision dependencies

- Select the audience before choosing identity and route permissions.
- Decide whether submissions must be retained before selecting a datastore or adding backups.
- Select single-instance versus multi-replica topology before changing the process-local rate limiter or introducing a shared store.
- Approve the network edge and access controls before any shared or public exposure.
- Any managed/paid service requires a written cost estimate in INR and explicit owner approval before provisioning.

Until these decisions are recorded, keep the starter demo-only, use synthetic data, preserve the no-persistence behavior, and do not expose or deploy it publicly.

## Code-level readiness review — 2026-12-23

This review inspected the current frontend Express server, Flask backend, process-local rate limiter and tests, Dockerfiles, and Compose configuration. It is a source review, not a penetration test or runtime/production certification.

### Findings and disposition

| Priority | Finding | Current evidence | Required action before production |
|---|---|---|---|
| Blocker | No authentication or authorization | No identity middleware or route permissions are configured. | Decide audience and roles; implement and test route-level authorization before any non-public/admin route or sensitive data is exposed. |
| Blocker if data retention is required | Submissions are not persisted | Flask validates input and returns a response; no database is configured. | Decide whether storage is needed. If yes, approve minimum fields, access, retention/deletion, privacy notice, backups and restore before selecting a datastore. |
| High for multiple replicas | Rate limiting is process-local | The limiter stores timestamps in a process-local Map; it resets on restart and each replica has an independent counter. | For a single instance, document the limit. For multiple replicas, use a trusted gateway or approved shared store and test cross-replica enforcement. |
| High before shared/public exposure | Compose publishes frontend port on all host interfaces by default | Base Compose maps 3000:3000; the backend port is not host-published. | Keep local use loopback-only. For shared/public access, approve TLS termination, firewall, host/origin policy and access controls before exposure. |
| Medium | Forwarded client-IP trust is not configured | Express uses its default proxy trust behavior; the limiter keys on req.ip/socket address. | Do not enable broad trust proxy. If deployed behind a proxy, configure only known proxy hops and add spoofed-forwarded-header tests. |
| Medium | Frontend health endpoint is liveness only | /healthz does not check backend readiness. | Keep liveness separate; add a bounded readiness/dependency check only if the orchestrator requires it, with outage and timeout tests. |
| Medium | Starter resource limits need host validation | Compose currently sets 256 MiB, 1 CPU and 100 PIDs per service. | Load-test on the actual target host and tune only from measurements. |

### Positive controls confirmed in source

- Flask rejects non-object JSON, missing/blank fields, overlong values, and invalid email syntax; request size is bounded.
- Express bounds JSON and URL-encoded request bodies, applies a request timeout to the backend call, and maps backend/parser failures to sanitized responses.
- The rate limiter has a bounded tracked-client map, expires old entries, returns 429 with Retry-After, and fails closed with 503 for new clients when tracking capacity remains full. Unit tests cover these behaviors.
- Both images run as non-root users. Compose uses read-only root filesystems, drops Linux capabilities, enables no-new-privileges, bounds /tmp, and sets CPU/memory/PID limits.
- Backend service port is not published to the host.

### Recommended next implementation sequence

1. Record the intended audience (internal-only, public-facing, or mixed) and the required user/administrator roles.
2. Decide whether the form data should be retained. If not, keep the no-persistence behavior and document the privacy/retention statement. If yes, approve the data model and lifecycle first.
3. Decide single-instance versus multi-replica deployment. Do not add Redis or a paid managed service before topology and cost approval.
4. Implement only the selected access-control/data requirements in isolated, tested changes.
5. Verify the actual deployment edge (TLS, firewall, host/origin policy), proxy trust, readiness behavior and target-host resource limits before release.

### Review limitations

No secrets were accessed. No host, cloud, firewall, runtime, database, identity provider, or deployment configuration was changed. This review does not authorize public exposure, merge, or deployment.
