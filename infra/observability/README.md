# SIPFAS observability stack

The API gateway exposes an internal Prometheus endpoint at `/metrics`. The endpoint is intentionally excluded from the public `/api/v1` prefix and should only be reachable on the private compose network or a protected operator network.

Run the full local stack from the repository root:

```powershell
docker compose --env-file infra/.env -f infra/docker-compose.yml -f infra/compose.observability.yaml config
docker compose --env-file infra/.env -f infra/docker-compose.yml -f infra/compose.observability.yaml up --build
```

The services are bound to loopback by default:

- API gateway: `http://127.0.0.1:3000`
- Prometheus: `http://127.0.0.1:9090`
- Grafana: `http://127.0.0.1:3001`
- Alertmanager: `http://127.0.0.1:9093`

Set `GRAFANA_ADMIN_PASSWORD` and the existing application secrets in `infra/.env`; secrets are not committed. Alertmanager currently has a local receiver with no external notification integration. Add an approved webhook, email, or incident-management receiver before staging/production.

The current application still uses in-memory report, object-storage, and recovery stores. Readiness reports those as `not-required` by default and only marks them unhealthy when the corresponding `*_REQUIRED=true` gate is enabled. Durable database, outbox, workflow backlog, SLA, resource-pool, and crew gauges must be wired when those runtimes are activated; the dashboards deliberately show a gap note instead of fabricated zeroes.
