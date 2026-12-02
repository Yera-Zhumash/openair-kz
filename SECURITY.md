# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue. Report privately through GitHub:
open the **Security** tab of this repository and choose **Report a vulnerability**.
We aim to reply within 7 days.

## Supported versions

Only the latest version on `main` receives security fixes.

## Security and privacy practices

- The public map and read-only API require no account. No personal data is collected from visitors.
- There are no user accounts and no passwords stored by the application.
- A sensor record contains only an ID, a name, coordinates and measured values (PM2.5, PM10, time).
- Submitting measurements requires a secret `INGEST_TOKEN`, compared in constant time. If the token is not configured, submitting is disabled.
- All incoming data is validated (value ranges, coordinates, timestamps not in the future).
- Secrets are read from environment variables. The real `.env` file is excluded from Git; only `.env.example` with placeholder values is published.
- **Deployment note:** the application itself does not terminate HTTPS. For public use, run it behind a reverse proxy with HTTPS, set a strong `POSTGRES_PASSWORD` and `INGEST_TOKEN`, and do not expose the database port.
- **Sensor locations:** coordinates are published as submitted. Operators of sensors at private homes should submit an approximate location.
