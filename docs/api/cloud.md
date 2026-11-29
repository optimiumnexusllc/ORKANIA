---
title: Cloud Stacks
summary: List the Orkania Cloud stacks of the signed-in Cloud tenant user
---

This endpoint is available only on an Orkania Cloud stack. It requires a
trusted Cloud tenant session. Board API keys and agent keys cannot use it.

## List Stacks

```
GET /api/cloud/stacks
```

The server reads the user's stack portfolio from Orkania Cloud and returns
Cloud's JSON payload unchanged. Responses use `Cache-Control: no-store`. A
successful portfolio is cached on the server for 30 seconds per user.

## Errors

Error bodies have the usual `error` message and a `code`.

| Status | Code | Meaning |
|--------|------|---------|
| 403 | `cloud_tenant_required` | The caller is not a trusted Cloud tenant user |
| 404 | — | This server is not an Orkania Cloud stack |
| 429 | `cloud_portfolio_rate_limited` | Orkania Cloud is rate limiting portfolio reads |
| 502 | `cloud_portfolio_upstream_error` | Orkania Cloud failed or could not be reached |
| 502 | `cloud_portfolio_invalid_response` | Orkania Cloud returned invalid JSON |
| 503 | `cloud_portfolio_not_configured` | The stack's Cloud connection is not configured |

A `429` response includes `Retry-After` in whole seconds when Orkania Cloud
supplied a valid hint. The value is between 1 and 300. Wait at least that long
before you try again. A `429` is not cached, so the next request asks Orkania
Cloud again.
