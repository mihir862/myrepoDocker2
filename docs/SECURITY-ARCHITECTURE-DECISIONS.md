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
- CI validates dependency audit, Compose configuration, loopback-only browser-test port binding, builds, frontend/backend tests, and smoke-test behavior. Push CI [#244](https://github.com/mihir862/myrepoDocker2/actions/runs/50919447532) and PR CI [#245](https://github.com/mihir862/myrepoDocker2/actions/runs/50919457075) passed on exact current PR head `7d5875267e3996cd377b67b10cde5d2af7f95fbe`. These GitHub-hosted runs do not constitute browser-engine, Desktop 1/2, or production verification.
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

## Open questions

The first blocking decision is whether the application is internal-only, public-facing, or mixed. The identity provider and persistence requirements should be selected only after that audience is known.
