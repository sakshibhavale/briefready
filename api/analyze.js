const MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];
const REQUEST_TIMEOUT_MS = 4500;

const TEMPLATE_GUIDANCE = {
  general: "Standard software/digital project scoping.",
  "web-dev":
    "Focus closely on pages/routes, responsive breakpoints, CMS/hosting, SEO, domain ownership, and browser support.",
  "mobile-app":
    "Focus closely on platforms (iOS/Android), authentication, offline support, push notifications, APIs, and App Store/Play Store publishing.",
  branding:
    "Focus closely on brand deliverables (logo, palette, typography, guidelines), file formats (SVG/PNG/Figma), usage rights, and revision rounds."
};

function verifyQuotes(reviewList, originalText) {
  const lowerOriginal = originalText.toLowerCase();
  return (Array.isArray(reviewList) ? reviewList : []).map((item) => {
    const rawQuote = typeof item.quote === "string" ? item.quote.trim() : "";
    if (!rawQuote || item.status === "Missing") {
      return { ...item, quote: "", verified: item.status === "Missing" };
    }
    const idx = lowerOriginal.indexOf(rawQuote.toLowerCase());
    if (idx !== -1) {
      const exactMatch = originalText.slice(idx, idx + rawQuote.length);
      return { ...item, quote: exactMatch, verified: true };
    }
    return { ...item, quote: "", verified: false };
  });
}

function calculateReadinessScore(reviewList) {
  if (!Array.isArray(reviewList) || reviewList.length === 0) return 0;
  let points = 0;
  for (const item of reviewList) {
    if (item.status === "Confirmed") points += 1;
    else if (item.status === "Unclear") points += 0.4;
  }
  return Math.round((points / reviewList.length) * 100);
}

async function callGeminiModel({ model, apiKey, prompt, expectJson = true }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const generationConfig = { temperature: 0.1 };
  if (expectJson) {
    generationConfig.responseMimeType = "application/json";
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const errBody = await response.text();
      return { ok: false, status: response.status, error: errBody };
    }

    const data = await response.json();
    const rawOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!expectJson) {
      return { ok: true, data: rawOutput, model };
    }
    const cleaned = rawOutput.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);
    return { ok: true, data: parsed, model };
  } catch (err) {
    return {
      ok: false,
      status: err.name === "AbortError" ? 504 : 500,
      error: err.message
    };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  // Browser health-check: visit /api/analyze directly to test key & model
  if (req.method === "GET") {
    if (!apiKey) {
      return res.status(200).json({
        ok: false,
        hasApiKey: false,
        message: "GEMINI_API_KEY is missing in Vercel Environment Variables."
      });
    }
    const test = await callGeminiModel({
      model: MODELS[0],
      apiKey,
      prompt: "Reply with the single word: OK",
      expectJson: false
    });
    return res.status(200).json({
      ok: test.ok,
      hasApiKey: true,
      keyLength: apiKey.length,
      modelTested: MODELS[0],
      status: test.ok ? 200 : test.status,
      replyOrError: test.ok ? test.data : test.error
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Invalid JSON payload." });
    }
  }

  const { text, template = "general", customVagueTerms = [] } = body || {};

  if (!text || typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "Client request text is required." });
  }

  if (text.length > 8000) {
    return res.status(400).json({ error: "Client request is too long (max 8,000 characters)." });
  }

  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not configured in Vercel." });
  }

  const templateNote = TEMPLATE_GUIDANCE[template] || TEMPLATE_GUIDANCE.general;
  const extraVague =
    Array.isArray(customVagueTerms) && customVagueTerms.length > 0
      ? `Also specifically watch for and flag these custom vague terms if present: ${customVagueTerms.slice(0, 20).join(", ")}.`
      : "";

  const prompt = `You are BriefReady, a strict, source-grounded project brief reviewer.
Project Context: ${templateNote}
${extraVague}

Analyze the following raw client project request.

STRICT RULES:
1. NEVER invent, assume, or hallucinate any detail not explicitly written in the client text.
2. For every "Confirmed" or "Unclear" item in "review", the "quote" MUST be an EXACT verbatim substring copied character-for-character from the client text. If "Missing", set "quote" to "".
3. In "brief", ONLY fill in facts explicitly confirmed in the client text. For anything unstated or vague, write exactly "To be confirmed".
4. Return ONLY valid JSON matching this exact structure (no markdown fences, no extra text):
{
  "review": [
    {
      "field": "Project Goal | Target Users | Pages & Features | Design & Style | Content & Assets | Timeline | Budget | Definition of Done",
      "status": "Confirmed | Unclear | Missing",
      "detail": "Short factual explanation",
      "quote": "Exact verbatim substring from client text or empty string"
    }
  ],
  "brief": {
    "projectGoal": "Confirmed goal or To be confirmed",
    "targetUsers": "Confirmed users or To be confirmed",
    "confirmedFeatures": "Confirmed features or To be confirmed",
    "designStyle": "Confirmed style or To be confirmed",
    "contentOwnership": "Confirmed ownership or To be confirmed",
    "timeline": "Confirmed date or To be confirmed",
    "budget": "Confirmed budget or To be confirmed",
    "definitionOfDone": "Confirmed criteria or To be confirmed"
  },
  "deliverables": ["List of confirmed deliverables or 'To be confirmed' items"],
  "questions": [
    {
      "priority": "High | Medium",
      "question": "Clear, polite clarifying question for the client"
    }
  ]
}

CLIENT REQUEST:
"""
${text}
"""`;

  const errors = [];
  for (const model of MODELS) {
    const result = await callGeminiModel({ model, apiKey, prompt, expectJson: true });
    if (result.ok) {
      const verifiedReview = verifyQuotes(result.data.review, text);
      const readinessScore = calculateReadinessScore(verifiedReview);

      return res.status(200).json({
        ...result.data,
        review: verifiedReview,
        readinessScore,
        meta: {
          engine: "gemini",
          model: result.model,
          template
        }
      });
    }
    errors.push({ model, status: result.status, error: result.error });
  }

  return res.status(502).json({
    error: "Gemini API failed across all models",
    diagnostics: errors
  });
}
