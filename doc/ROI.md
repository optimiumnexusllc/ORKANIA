# ROI report

`/roi` (API: `GET /api/companies/:companyId/costs/roi`) shows what a company's
agents delivered over 30 days, 90 days or 12 months.

| Figure | Source |
|---|---|
| Tasks completed by agents | Tasks assigned to an agent, status `done`, completed in the period (measured) |
| AI spend | The cost module's summary for the period (measured) |
| Review rejection rate | Approvals decided in the period: (rejected + revision requested) / decided (measured) |
| Hours saved | tasks × minutes per task (estimate) |
| Human-equivalent cost | hours saved × loaded hourly cost (estimate) |
| Estimated savings | human-equivalent cost − AI spend |
| Return per $1 of AI | human-equivalent cost ÷ AI spend |

Minutes per task and hourly cost are assumptions the viewer states; they travel
in the page link (`?days=&minutes=&rate=`) so a shared link shows the same
numbers. When `pricingComplete` is false, some usage is unpriced: AI spend is
understated and savings overstated, and the page says so. Access follows the
cost reports: board users who can read company costs.
