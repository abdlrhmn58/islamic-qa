# n8n Workflows

Three ready-to-import n8n workflows for monitoring the Islamic QA system.

## Setup

1. Deploy [n8n](https://n8n.io/) (self-hosted or cloud)
2. Add a **Telegram Bot** credential in n8n (Settings → Credentials → New → Telegram API)
3. Replace `REPLACE_WITH_TELEGRAM_CREDENTIAL_ID` in each JSON with your real credential ID
4. In each workflow, set `$env.APP_URL` to your deployed app URL (e.g. `https://islamic-qa.example.com`)
5. Import each JSON via n8n → Workflows → Import

## Workflows

| File | Trigger | What it does |
|------|---------|-------------|
| `01-error-alerts.json` | Webhook (POST) | Routes incoming errors to Telegram by level (critical vs error) |
| `02-daily-digest.json` | Daily at 8am | Fetches 7-day metrics + health, sends formatted Telegram report |
| `03-health-monitor.json` | Every 5 min | Polls `/api/health`, alerts on degraded/unhealthy |

## Connecting error alerts

Set `N8N_WEBHOOK_URL` in your `.env` to the webhook URL from workflow `01-error-alerts`.
The app will POST errors to that URL automatically.

```
N8N_WEBHOOK_URL=https://your-n8n.example.com/webhook/islamic-qa-error
N8N_API_KEY=your-n8n-api-key   # optional, adds X-N8N-API-KEY header
```

## Telegram message format

Critical error:
```
🚨 CRITICAL ERROR — Islamic QA
Service: orchestrator
Workflow: chain_verification
Error: LLMTimeoutError
Message: LLM request timed out after 30000ms
```

Daily digest:
```
📊 Islamic QA Daily Report — ٢٢ مايو ٢٠٢٦
Last 7 Days:
  • Total requests: 469
  • Total cost: $6.1250
  • Avg duration: 2680ms
By Workflow:
  • standard_path: 294 reqs, $4.4450, 2400ms avg
  • fast_path: 126 reqs, $0.0140, 380ms avg
  • parallel_comparison: 49 reqs, $1.7150, 4900ms avg
```
