# Privacy defaults

ORKANIA sends nothing to Paperclip or to Optimium Nexus by default. Every
outbound reporting channel is off until an operator configures a destination
they run.

| Channel | Default | Turn on with |
|---|---|---|
| Product telemetry (server and CLI) | Off, no built-in collector | `PAPERCLIP_TELEMETRY_ENABLED=1` (or `telemetry.enabled: true` in the config file) **and** `PAPERCLIP_TELEMETRY_ENDPOINT=<your collector URL>` |
| Shared AI-output feedback | Off, upload refused | `PAPERCLIP_FEEDBACK_EXPORT_BACKEND_URL=<your backend URL>` |
| In-app announcements feed | Off | `PAPERCLIP_ANNOUNCEMENTS_FEED_URL=<your feed URL>` |
| Browser product analytics | Off on self-hosted instances | Managed-cloud configuration only |

Opt-out flags still win: `PAPERCLIP_TELEMETRY_DISABLED=1`, `DO_NOT_TRACK=1`,
or a CI environment keep telemetry off even when it is opted in.

Integrations you connect yourself (GitHub, Slack, model providers, MCP
servers) call those services as part of the work you ask them to do.
