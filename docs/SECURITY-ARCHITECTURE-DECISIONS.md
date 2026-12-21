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
- CI validates builds, tests, and smoke-test behavior.
- Both frontend and backend Compose services run with a read-only root filesystem, all Linux capabilities dropped, `no-new-privileges`, a bounded writable `/tmp`, and CPU/memory/PID limits.

## Latest container-hardening verification

The Compose hardening commit was tested by GitHub Actions on commit `6a7adec8b79ed07e35ee06964f75ba8cada604b8`. Both workflow runs completed successfully. The checks included Compose configuration validation, image builds, frontend and backend unit tests, dependency audit, and a running frontend/backend smoke test.

This verifies the tested Compose configuration on the GitHub Actions runner. It does not verify behavior on Desktop 1/2, another host, or a production environment. Resource limits (256 MiB and 1 CPU per service) are starter defaults and must be load-tested and sized for the target host.

### Network exposure note

Compose currently publishes the frontend as `3000:3000`. Docker normally binds this published port on all host interfaces, so a host on an untrusted or shared network may make the frontend reachable beyond localhost. Before running it on such a host, either bind the port explicitly to loopback (`127.0.0.1:3000:3000`) when local-only access is intended, or put it behind an approved firewall/reverse proxy with TLS and access controls. The backend has no host-published port and is attached only to the Compose application network.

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


## Container image and dependency review

Source review confirms that the frontend image runs as the unprivileged `node` user and the backend image runs as the unprivileged `app` user. This complements the Compose read-only filesystem, dropped capabilities, no-new-privileges setting, and resource limits; it is a source-level configuration review, not a runtime host verification.

The frontend application no longer imports or enables CORS middleware, but `frontend/package.json` still declares the `cors` package. Treat this as dependency hygiene: remove it in a separate, tested dependency-only change after confirming no other code path relies on it. No dependency or runtime behavior was changed by this review.
