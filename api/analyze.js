const MODELS = ["gemini-3.5-flash-lite", "gemini-2.5-flash"];
const REQUEST_TIMEOUT_MS = 9000;

const TEMPLATE_GUIDANCE = {
  general: "Standard software/digital project scoping.",
  "web-dev": "Focus closely on pages/routes, responsive breakpoints, CMS/hosting, SEO, domain ownership, and browser support.",
  "mobile-app": "Focus closely on platforms (iOS/Android), authentication, offline support, push notifications, APIs, and store publishing.",
  branding: "Focus closely on brand deliverables (logo, palette, typography, guidelines), file formats (SVG/PNG/Figma), usage rights, and revision rounds."
};

function verifyQuotes(reviewList, originalText) {
  const lower = originalText.toLowerCase();
  return (Array.isArray(reviewList) ? reviewList : []).map((item) => {
    const raw = typeof item.quote === "string" ? item.quote.trim() : "";
    if (!raw || item.status === "Missing") return { ...item, quote: "", verified: item.status === "Missing" };
    const idx = lower.indexOf(raw.toLowerCase());
    if (idx !== -1) return { ...item, quote: originalText.slice(idx, idx + raw.length), verified: true };
    return { ...item, quote: "", verified: false };
  });
}

function calcScore(reviewList) {
  if (!Array.isArray(reviewList) || !reviewList.length) return 0;
  let pts = 0;
  for (const item of reviewList) {
    if (item.status === "Confirmed") pts += 1;
    else if (item.status === "Unclear") pts += 0.4;
  }
  return Math.round((pts / reviewList.length) * 100);
}

async function callGemini({ model, apiKey, prompt }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, responseMimeType: "application/json" }
        }),
        signal: controller.signal
      }
    );
    if (!res.ok) return { ok: false, model, status: res.status, error: (await res.text()).slice(0, 300) };
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
    return { ok: true, data: parsed, model };
  } catch (err) {
    return { ok: false, model, status: err.name === "AbortError" ? 504 : 500, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { return res.status(400).json({ error: "Invalid JSON" }); }
  }

  const { text, template = "general", customVagueTerms = [] } = body || {};
  if (!text || typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "Client request text is required." });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return res.status(500).json({ error: "GEMINI_API_KEY is not configured." });

  const extraVague = Array.isArray(customVagueTerms) && customVagueTerms.length
    ? `Also flag these custom vague terms if present: ${customVagueTerms.slice(0, 20).join(", ")}.`
    : "";

  const prompt = `You are BriefReady, a strict, source-grounded project brief reviewer.
Context: ${TEMPLATE_GUIDANCE[template] || TEMPLATE_GUIDANCE.general}
${extraVague}

RULES:
1. NEVER invent or assume any detail not written in the client text.
2. For "Confirmed" or "Unclear" items, "quote" MUST be an exact verbatim substring from the client text. For "Missing", set "quote" to "".
3. In "brief", write "To be confirmed" for anything unstated or vague.
4. Return ONLY valid JSON:
{
  "review": [{"field": "Project Goal | Target Users | Pages & Features | Design & Style | Content & Assets | Timeline | Budget | Definition of Done", "status": "Confirmed | Unclear | Missing", "detail": "Short factual note", "quote": "Exact substring or empty"}],
  "brief": {"projectGoal": "", "targetUsers": "", "confirmedFeatures": "", "designStyle": "", "contentOwnership": "", "timeline": "", "budget": "", "definitionOfDone": ""},
  "deliverables": ["Item 1"],
  "questions": [{"priority": "High | Medium", "question": "Clear client question"}]
}

CLIENT REQUEST:
"""
${text}
"""`;

  const errors = [];
  for (const model of MODELS) {
    const result = await callGemini({ model, apiKey, prompt });
    if (result.ok) {
      const verified = verifyQuotes(result.data.review, text);
      return res.status(200).json({
        ...result.data,
        review: verified,
        readinessScore: calcScore(verified),
        meta: { engine: "gemini", model: result.model, template }
      });
    }
    errors.push({ model: result.model, status: result.status, error: result.error });
  }

  console.error("Gemini API errors:", errors);
  return res.status(502).json({ error: "Gemini API failed", details: errors });
}
