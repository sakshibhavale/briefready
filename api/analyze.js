export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { text } = req.body || {};
  if (!text || typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "Client request text is required." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not configured." });
  }

  const prompt = `You are BriefReady, a strict, source-grounded project brief reviewer.
Analyze the following raw client project request.

STRICT RULES:
1. NEVER invent, assume, or hallucinate any detail not explicitly written in the client text.
2. For every "Confirmed" or "Unclear" item in "review", the "quote" MUST be an EXACT verbatim substring copied from the client text. If it is "Missing", set "quote" to "".
3. In "brief", ONLY fill in facts explicitly confirmed in the client text. For anything unstated or vague, write exactly "To be confirmed".
4. Return ONLY valid JSON matching this exact structure (no markdown fences, no extra text):

{
  "review": [
    {
      "field": "Project Goal | Target Users | Pages & Features | Design & Style | Content & Assets | Timeline | Budget | Definition of Done",
      "status": "Confirmed | Unclear | Missing",
      "detail": "Short factual explanation",
      "quote": "Exact substring from client text or empty string"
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

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json"
          }
        })
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return res.status(502).json({ error: "Gemini API failed", details: errText });
    }

    const data = await response.json();
    const rawOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const cleaned = rawOutput.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: "Failed to analyze request", message: err.message });
  }
}
