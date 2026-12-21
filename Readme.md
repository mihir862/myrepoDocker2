# myrepoDocker2 — isolated starter

A small Express frontend with a Flask JSON API, intended as a reusable development scaffold.

## Run locally with Docker Compose

```sh
docker compose up --build
```

Open http://localhost:3000. The Flask service is reachable only inside the Compose network; the host exposes the frontend port.

## Health checks and startup

- `GET /healthz` on the frontend returns `{"status":"ok","service":"starter-frontend"}` and checks frontend liveness only.
- `GET /` on the backend returns a basic JSON health response; Compose uses it for the backend container healthcheck.
- Compose waits for the backend healthcheck to pass before starting the frontend.
- The frontend healthcheck calls its own `/healthz` endpoint. It does not prove that the backend remains available after startup.

Check container status with:

```sh
docker compose ps
```

## API

- `GET /` on the Flask service returns a basic JSON health response.
- `POST /submit` expects a JSON object with non-empty `name`, `email`, and `department` strings.
- The frontend validates and allowlists successful backend response fields and known validation messages. Unexpected upstream responses and errors are replaced with generic `502 Bad Gateway` responses; backend request timeouts return `504 Gateway Timeout` after the 5-second request limit.

## Security status

This branch improves input validation, request-size limits, allowlisted backend response handling, same-origin frontend behavior, and container network exposure. It is **not production-ready**: add authentication/authorization, durable storage, privacy and retention rules, shared rate limiting for multiple replicas, TLS/reverse-proxy configuration, and operational monitoring before real users or sensitive data. Do not commit credentials or environment files.

This is an isolated starter branch; it does not replace or deploy the main DevOps Agent project.
