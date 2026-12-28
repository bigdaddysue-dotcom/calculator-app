# Qikcalculator

Qikcalculator is a browser-based financial calculator with Salary, Standard Calculator, CASA, Term Deposit, Credit Card, Loan, and Date/Hours sections. The production site is served as Cloudflare Worker static assets from `public/`.

## AI loan assistant

The first AI feature is a loan assistant. It uses the OpenAI Responses API with function calling: the model interprets natural-language questions, while `worker.js` validates inputs and calculates repayment figures deterministically. The browser never receives the OpenAI API key. See [AI-SETUP.md](./AI-SETUP.md) for deployment and setup instructions.

## Local development

1. Install Node.js (LTS).
2. Run `npm install`.
3. Copy `.dev.vars.example` to `.dev.vars` and add your own OpenAI API key to the local file. Never commit `.dev.vars`.
4. Run `npm run dev`.

## Deploy

Set the production secret with `npx wrangler secret put OPENAI_API_KEY`, then run `npm run deploy`. Check the existing Cloudflare Worker configuration before deploying over a live service.
