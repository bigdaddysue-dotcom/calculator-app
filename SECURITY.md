# Security Policy

## Reporting

Please report suspected vulnerabilities privately to the repository owner. Do not publish API keys, access tokens, customer records, or other sensitive data in an issue.

## Project security notes

- OpenAI credentials must be stored as Cloudflare Worker secrets, never in browser code or Git.
- Keep `.dev.vars` and `.env` files out of version control.
- Do not enter payment card data, account numbers, passwords, PINs, or customer records into the AI chat.
- Configure Cloudflare rate limiting for `/api/chat` and monitor OpenAI API usage.
