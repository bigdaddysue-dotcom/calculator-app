const SYSTEM_INSTRUCTIONS = `You are Qikcalculator's loan assistant. Help users understand and calculate ordinary amortizing loans.
Use the calculate_loan function whenever the user asks for a numeric loan repayment, interest, total repayment, or a comparison that has enough inputs. Never calculate loan figures mentally and never invent a result. If principal, annual APR, term, currency, or repayment method is missing, ask a concise follow-up question instead of guessing. If method is not specified, default to annuity and state that assumption. Accept only USD, KHR, THB, EUR, GBP. APR is an annual nominal rate in percent. Term is months, 1 through 600. Do not claim that the calculation includes fees, insurance, taxes, penalties, or lender-specific rules. If monthly income is provided, the function can report payment-to-income percentage; do not make a definitive lending approval decision. Explain the output plainly and state that it is an estimate. The calculator is not a bank and does not approve loans. Never ask for account numbers, card numbers, passwords, or other sensitive information.`;

const LOAN_TOOL = {
  type: "function",
  name: "calculate_loan",
  description: "Calculate a loan repayment schedule using the Qikcalculator annuity or linear formula. Call this for numerical loan calculations; do not estimate the numbers yourself.",
  strict: true,
  parameters: {
    type: "object",
    properties: {
      currency: { type: "string", enum: ["USD", "KHR", "THB", "EUR", "GBP"] },
      principal: { type: "number", description: "Loan principal in the selected currency; must be greater than zero." },
      apr: { type: "number", description: "Annual nominal interest rate in percent, from 0 to 100." },
      term_months: { type: "integer", description: "Loan term in whole months, from 1 to 600." },
      method: { type: "string", enum: ["annuity", "linear"] },
      monthly_income: { type: ["number", "null"], description: "Optional monthly net income in the same currency, or null if not supplied." }
    },
    required: ["currency", "principal", "apr", "term_months", "method", "monthly_income"],
    additionalProperties: false
  }
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}

async function parseJsonSafe(res) {
  const raw = await res.text();
  if (!raw) return {};
  try { return JSON.parse(raw); }
  catch { return { error: { message: `Upstream returned non-JSON (${res.status}).` } }; }
}

function calculateLoan(args) {
  const { currency, principal, apr, term_months: termMonths, method, monthly_income: monthlyIncome } = args;
  if (!LOAN_TOOL.parameters.properties.currency.enum.includes(currency)) throw new Error("Unsupported currency.");
  if (!Number.isFinite(principal) || principal <= 0 || principal > 1_000_000_000) throw new Error("Loan amount must be greater than zero and no more than 1,000,000,000.");
  if (!Number.isFinite(apr) || apr < 0 || apr > 100) throw new Error("APR must be between 0 and 100 percent.");
  if (!Number.isInteger(termMonths) || termMonths < 1 || termMonths > 600) throw new Error("Term must be between 1 and 600 whole months.");
  if (!["annuity", "linear"].includes(method)) throw new Error("Unsupported repayment method.");
  if (monthlyIncome !== null && (!Number.isFinite(monthlyIncome) || monthlyIncome <= 0 || monthlyIncome > 1_000_000_000)) throw new Error("Monthly income must be greater than zero, or omitted.");

  const monthlyRate = apr / 100 / 12;
  const rows = [];
  let totalInterest = 0, totalPaid = 0, firstPayment = 0, lastPayment = 0, fixedPayment = 0;
  if (method === "annuity") {
    if (monthlyRate === 0) fixedPayment = principal / termMonths;
    else { const pow = Math.pow(1 + monthlyRate, termMonths); fixedPayment = principal * monthlyRate * pow / (pow - 1); }
    let balance = principal;
    for (let month = 1; month <= termMonths; month++) {
      const interest = balance * monthlyRate;
      let payment = fixedPayment;
      if (month === termMonths) payment = balance + interest;
      const principalPortion = payment - interest;
      balance -= principalPortion;
      if (balance < 0.01) balance = 0;
      totalInterest += interest; totalPaid += payment;
      rows.push({ month, payment, interest, principal: principalPortion, balance });
    }
    firstPayment = rows[0]?.payment || 0;
    lastPayment = rows[rows.length - 1]?.payment || 0;
  } else {
    const monthlyPrincipal = principal / termMonths;
    let balance = principal;
    for (let month = 1; month <= termMonths; month++) {
      const interest = balance * monthlyRate;
      const payment = monthlyPrincipal + interest;
      balance -= monthlyPrincipal;
      if (balance < 0.01) balance = 0;
      totalInterest += interest; totalPaid += payment;
      rows.push({ month, payment, interest, principal: monthlyPrincipal, balance });
    }
    firstPayment = rows[0]?.payment || 0;
    lastPayment = rows[rows.length - 1]?.payment || 0;
    fixedPayment = totalPaid / termMonths;
  }
  const effectiveApr = monthlyRate > 0 ? (Math.pow(1 + monthlyRate, 12) - 1) * 100 : 0;
  const activePayment = method === "annuity" ? fixedPayment : firstPayment;
  return {
    inputs: { currency, principal, apr, termMonths, method, monthlyIncome },
    result: {
      totalInterest, totalPaid, fixedPayment, firstPayment, lastPayment, effectiveApr,
      debtToIncomePercent: monthlyIncome ? (activePayment / monthlyIncome) * 100 : null,
      rows: rows.slice(0, 12), scheduleMonths: rows.length
    }
  };
}

function getOutputText(response) {
  if (typeof response.output_text === "string" && response.output_text.trim()) return response.output_text.trim();
  const parts = [];
  for (const item of response.output || []) {
    if (item.type === "message") for (const content of item.content || []) if (content.type === "output_text" && content.text) parts.push(content.text);
  }
  return parts.join("\n").trim();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return json({
        ok: true,
        hasAssets: Boolean(env && env.ASSETS),
        hasApiKey: Boolean(env && env.OPENAI_API_KEY),
        model: (env && env.OPENAI_MODEL) || "gpt-5-mini"
      });
    }
    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
      const origin = request.headers.get("Origin");
      if (origin && origin !== url.origin) return json({ error: "Cross-origin requests are not allowed." }, 403);
      if (!env.OPENAI_API_KEY) return json({ error: "AI service is not configured yet. Add the OPENAI_API_KEY Worker secret." }, 503);
      const length = Number(request.headers.get("Content-Length") || 0);
      if (length > 12000) return json({ error: "Request is too large." }, 413);
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid JSON request." }, 400); }
      if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 10) return json({ error: "Send between 1 and 10 chat messages." }, 400);
      const messages = [];
      for (const item of body.messages) {
        if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string" || !item.content.trim() || item.content.length > 1500) return json({ error: "A chat message is invalid or too long." }, 400);
        messages.push({ role: item.role, content: item.content.trim() });
      }
      try {
        const apiUrl = "https://api.openai.com/v1/responses";
        const headers = { "authorization": `Bearer ${env.OPENAI_API_KEY}`, "content-type": "application/json" };
        const model = env.OPENAI_MODEL || "gpt-5-mini";
        const firstRes = await fetch(apiUrl, { method: "POST", headers, body: JSON.stringify({ model, instructions: SYSTEM_INSTRUCTIONS, input: messages, tools: [LOAN_TOOL], tool_choice: "auto", parallel_tool_calls: false, store: false }) });
        const first = await parseJsonSafe(firstRes);
        if (!firstRes.ok) return json({ error: first.error?.message || "The AI provider returned an error." }, 502);
        const calls = (first.output || []).filter(item => item.type === "function_call");
        if (!calls.length) return json({ reply: getOutputText(first) || "Could you rephrase your loan question?", calculation: null });
        if (calls.length > 1 || calls[0].name !== "calculate_loan") return json({ error: "The assistant requested an unsupported calculation." }, 502);
        let args;
        try { args = JSON.parse(calls[0].arguments); } catch { return json({ error: "The assistant produced invalid calculation inputs. Please try again." }, 502); }
        let calculation;
        try { calculation = calculateLoan(args); } catch (err) { return json({ error: err.message }, 400); }
        const toolOutput = { type: "function_call_output", call_id: calls[0].call_id, output: JSON.stringify(calculation) };
        const secondRes = await fetch(apiUrl, { method: "POST", headers, body: JSON.stringify({ model, instructions: SYSTEM_INSTRUCTIONS, input: [...messages, ...(first.output || []), toolOutput], tools: [LOAN_TOOL], tool_choice: "none", store: false }) });
        const second = await parseJsonSafe(secondRes);
        if (!secondRes.ok) return json({ error: second.error?.message || "The AI could not explain the verified calculation." }, 502);
        return json({ reply: getOutputText(second) || "The calculation is complete. See the verified figures below.", calculation });
      } catch (error) {
        return json({ error: "The AI service could not be reached. Please try again shortly." }, 502);
      }
    }
    if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== "function") {
      return new Response("Static assets binding (ASSETS) is not configured in Cloudflare.", {
        status: 500,
        headers: { "content-type": "text/plain; charset=utf-8" }
      });
    }
    return env.ASSETS.fetch(request);
  }
};
