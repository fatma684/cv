#!/bin/sh
# Imports the CareerPilot workflows (n8n/workflows/*.json) into the running n8n container.
# Re-running updates workflows with the same id. Activate them afterwards in the n8n editor.
set -e
docker compose exec n8n n8n import:workflow --separate --input=/workflows
echo "Done. Open http://localhost:${N8N_PORT:-5678}, add SMTP (and Telegram) credentials, then activate W1–W5."
