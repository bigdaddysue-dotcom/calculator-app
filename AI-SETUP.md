# Qikcalculator AI — first phase (Loan assistant)

This adds a floating AI chat assistant. The assistant uses the OpenAI Responses API function-calling flow. The model interprets the question; the Cloudflare Worker validates the inputs and calculates the loan figures in deterministic JavaScript. The OpenAI API key stays in a Cloudflare Worker secret and is never sent to the browser..

## What is included

- `public/index.html`: your existing calculator page with an AI chat panel added.
- `worker.js`: `/api/chat` endpoint, input validation, OpenAI Responses API call, and the loan calculation function.
- `wrangler.jsonc`: Cloudflare Worker + static asset configuration.
- `package.json`: local development and deploy commands.

## Before deploying

1. Keep a backup of the current GitHub repository.
2. Confirm that the Cloudflare Worker named `calculator-app` is the one serving `calculator-app.phanhasuk168.workers.dev`. This config deploys to that Worker name.
3. In Cloudflare, create an OpenAI API key from your OpenAI API account. Do not paste it into HTML, JavaScript, GitHub, or chat.
4. In the repository root, install the development dependency with `npm install`.
5. Add the key as a Worker secret: `npx wrangler secret put OPENAI_API_KEY`. Paste the key only into the terminal prompt.
6. Optionally set the model secret/config separately. The default is `gpt-5-mini`; change `OPENAI_MODEL` in the Worker environment only if you intentionally want another API model.
7. Run `npm run dev` for local testing, then `npm run deploy` when ready.

## GitHub / Cloudflare deployment

The current page files are placed in `public/` for Cloudflare Workers Static Assets. If you use Cloudflare's Git integration, make sure it uses the repository root and deploys with Wrangler using `wrangler.jsonc`. If your existing deployment is configured differently, do not overwrite it until the current Worker settings have been checked.

## Test prompts

- `Calculate a USD 3,500 loan at 7% APR for 12 months using annuity.`
- `Compare annuity and linear for USD 5,000 at 8% APR over 24 months.`
- `What is my monthly payment for a KHR 20,000,000 loan at 10% for 60 months?`
- `Can you calculate a loan?` (should ask for missing details rather than guess.)

## Security and operating notes

- Never enter card numbers, account numbers, passwords, PINs, or customer records into the chat.
- The API route accepts only same-origin browser requests, limits message count/length, validates the loan inputs, and does not store Responses API conversations (`store: false`).
- Configure a Cloudflare rate-limiting rule for `/api/chat` and set usage/billing limits or alerts on your OpenAI API account before sharing the site publicly. This sample does not implement a durable per-user quota.
- The calculation is an estimate. It excludes fees, insurance, taxes, penalties, and lender-specific rounding rules.
- The loan engine in the Worker mirrors the annuity/linear formula in the current page's `computeLoanState()` function. Keep both in sync if the formula changes.
