const SAMPLES = {
  website:
    "Hey! We need a modern website for our bakery ASAP. Keep it simple and clean, with a menu page and a contact form. We want it to look great on phones too. Let us know when you can start!",
  app:
    "Hi, looking for a developer to build a fast fitness tracking app for our gym members. Users should be able to log workouts and view weekly progress. Make the UI super intuitive and sleek. Budget is flexible, need it done quickly.",
  redesign:
    "We want to redesign our existing Shopify store to boost sales. Currently the checkout feels clunky and product pages need better layout. We'll share the brand logo later. Hoping to launch before next month's sale."
};

const VAGUE_TERMS = [
  "modern", "simple", "clean", "asap", "quickly", "fast", "soon",
  "sleek", "intuitive", "great", "better", "flexible", "nice",
  "professional", "user-friendly", "clunky", "minimal", "stylish"
];

const clientInput = document.getElementById("clientInput");
const analyzeBtn = document.getElementById("analyzeBtn");
const clearBtn = document.getElementById("clearBtn");
const statusText = document.getElementById("statusText");
const workspace = document.getElementById("workspace");

const highlightedOriginal = document.getElementById("highlightedOriginal");
const vagueCountBadge = document.getElementById("vagueCountBadge");
const vagueTermsList = document.getElementById("vagueTermsList");
const verificationSummary = document.getElementById("verificationSummary");

const countConfirmed = document.getElementById("countConfirmed");
const countUnclear = document.getElementById("countUnclear");
const countMissing = document.getElementById("countMissing");
const reviewItems = document.getElementById("reviewItems");

const editableBrief = document.getElementById("editableBrief");
const deliverablesList = document.getElementById("deliverablesList");
const questionsList = document.getElementById("questionsList");

const copyBriefBtn = document.getElementById("copyBriefBtn");
const copyQuestionsBtn = document.getElementById("copyQuestionsBtn");

// Sample buttons
document.querySelectorAll(".btn-chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    const key = btn.dataset.sample;
    if (SAMPLES[key]) {
      clientInput.value = SAMPLES[key];
      statusText.textContent = "Sample loaded. Click 'Analyze Request' to review.";
    }
  });
});

// Tabs
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById(`tab-${tab.dataset.tab}`).classList.add("active");
  });
});

// Clear
clearBtn.addEventListener("click", () => {
  clientInput.value = "";
  workspace.classList.add("hidden");
  statusText.textContent = "Cleared. Paste a client request to begin.";
});

// Analyze
analyzeBtn.addEventListener("click", async () => {
  const rawText = clientInput.value.trim();
  if (!rawText) {
    statusText.textContent = "Please paste a client request first.";
    return;
  }

  analyzeBtn.disabled = true;
  analyzeBtn.textContent = "Analyzing...";
  statusText.textContent = "Running source-grounded analysis & quote verification...";

  let result = null;
  let usedFallback = false;

  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: rawText })
    });
    if (!res.ok) throw new Error("API error");
    result = await res.json();
    if (!result || !Array.isArray(result.review)) throw new Error("Invalid schema");
  } catch (err) {
    usedFallback = true;
    result = runLocalFallback(rawText);
  }

  renderResults(rawText, result, usedFallback);
  analyzeBtn.disabled = false;
  analyzeBtn.textContent = "Analyze Request";
});

// Escape HTML
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Detect vague terms in original text
function detectVagueTerms(text) {
  const found = [];
  VAGUE_TERMS.forEach((term) => {
    const regex = new RegExp(`\\b${term}\\b`, "i");
    if (regex.test(text)) found.push(term);
  });
  return found;
}

// Highlight vague terms in original text
function highlightText(text, vagueFound) {
  let safe = escapeHtml(text);
  vagueFound.forEach((term) => {
    const regex = new RegExp(`\\b(${term})\\b`, "gi");
    safe = safe.replace(regex, `<mark class="vague-mark">$1</mark>`);
  });
  return safe;
}

// Programmatic substring verification (prevents AI hallucinations)
function verifyQuotes(rawText, reviewArr) {
  const lowerRaw = rawText.toLowerCase();
  let verifiedCount = 0;
  let flaggedCount = 0;

  const verifiedReview = reviewArr.map((item) => {
    const quote = (item.quote || "").trim();
    if (item.status === "Missing" || !quote) {
      return { ...item, quoteVerified: true };
    }
    const exists = lowerRaw.includes(quote.toLowerCase());
    if (exists) {
      verifiedCount++;
      return { ...item, quoteVerified: true };
    } else {
      flaggedCount++;
      return {
        ...item,
        quoteVerified: false,
        quote: ""
      };
    }
  });

  return { verifiedReview, verifiedCount, flaggedCount };
}

function renderResults(rawText, data, usedFallback) {
  workspace.classList.remove("hidden");

  // 1. Left Panel: Original + Vague Terms
  const vagueFound = detectVagueTerms(rawText);
  highlightedOriginal.innerHTML = highlightText(rawText, vagueFound);
  vagueCountBadge.textContent = `${vagueFound.length} vague term${vagueFound.length === 1 ? "" : "s"}`;

  vagueTermsList.innerHTML = vagueFound.length
    ? vagueFound.map((t) => `<span class="vague-tag">Flagged: "${escapeHtml(t)}"</span>`).join("")
    : `<span class="label-muted">No common vague terms detected.</span>`;

  // 2. Verify Quotes
  const { verifiedReview, verifiedCount, flaggedCount } = verifyQuotes(rawText, data.review || []);
  verificationSummary.innerHTML = `
    <strong>Quote Verification:</strong> ${verifiedCount} exact quote(s) verified in original text.
    ${flaggedCount > 0 ? `${flaggedCount} unverified quote(s) stripped to prevent hallucination.` : "Zero hallucinations detected."}
    ${usedFallback ? "<br><em>Mode: Deterministic Rule-Checker (Offline/Fallback)</em>" : "<br><em>Mode: Gemini AI + Deterministic Rule-Checker</em>"}
  `;

  // 3. Tab 1: Structured Review
  let cConf = 0, cUnc = 0, cMiss = 0;
  reviewItems.innerHTML = verifiedReview
    .map((item) => {
      const st = (item.status || "Missing").toLowerCase();
      if (st === "confirmed") cConf++;
      else if (st === "unclear") cUnc++;
      else cMiss++;

      const pillClass =
        st === "confirmed" ? "pill-confirmed" : st === "unclear" ? "pill-unclear" : "pill-missing";

      return `
        <div class="review-item">
          <div class="review-item-head">
            <span class="review-field">${escapeHtml(item.field || "Detail")}</span>
            <span class="pill ${pillClass}">${escapeHtml(item.status || "Missing")}</span>
          </div>
          <div class="review-detail">${escapeHtml(item.detail || "")}</div>
          ${
            item.quote
              ? `<div class="review-quote">"${escapeHtml(item.quote)}" ✓ Verified</div>`
              : ""
          }
        </div>
      `;
    })
    .join("");

  countConfirmed.textContent = `${cConf} Confirmed`;
  countUnclear.textContent = `${cUnc} Unclear`;
  countMissing.textContent = `${cMiss} Missing`;

  // 4. Tab 2: Editable Brief & Checklist
  const brief = data.brief || {};
  const briefFields = [
    { key: "projectGoal", label: "Project Goal" },
    { key: "targetUsers", label: "Target Users / Audience" },
    { key: "confirmedFeatures", label: "Confirmed Pages / Features" },
    { key: "designStyle", label: "Design & Brand Requirements" },
    { key: "contentOwnership", label: "Content & Asset Ownership" },
    { key: "timeline", label: "Timeline & Deadline" },
    { key: "budget", label: "Budget & Constraints" },
    { key: "definitionOfDone", label: "Definition of Done / Acceptance Criteria" }
  ];

  editableBrief.innerHTML = briefFields
    .map(({ key, label }) => {
      const val = brief[key] && String(brief[key]).trim() ? brief[key] : "To be confirmed";
      return `
        <div class="brief-field">
          <label for="bf-${key}">${label}</label>
          <input type="text" id="bf-${key}" data-label="${label}" value="${escapeHtml(val)}" />
        </div>
      `;
    })
    .join("");

  const deliverables = Array.isArray(data.deliverables) && data.deliverables.length
    ? data.deliverables
    : ["Confirm final scope & deliverables with client"];

  deliverablesList.innerHTML = deliverables
    .map(
      (d) => `
      <li>
        <input type="checkbox" />
        <span contenteditable="true">${escapeHtml(d)}</span>
      </li>
    `
    )
    .join("");

  // 5. Tab 3: Prioritised Questions
  const questions = Array.isArray(data.questions) && data.questions.length
    ? data.questions
    : [{ priority: "High", question: "Could you share the exact list of required pages/features and your target launch date?" }];

  questionsList.innerHTML = questions
    .map((q) => {
      const isHigh = String(q.priority || "").toLowerCase() === "high";
      return `
        <li>
          <span class="q-priority ${isHigh ? "q-high" : "q-med"}">${escapeHtml(q.priority || "High")}</span>
          <span>${escapeHtml(q.question || q)}</span>
        </li>
      `;
    })
    .join("");

  statusText.textContent = "Analysis complete! Review tabs on the right or edit any brief field.";
}

// Copy Brief
copyBriefBtn.addEventListener("click", () => {
  const lines = ["PROJECT BRIEF (Generated via BriefReady)", "========================================"];
  editableBrief.querySelectorAll("input").forEach((inp) => {
    lines.push(`${inp.dataset.label}: ${inp.value}`);
  });
  lines.push("", "DELIVERABLES CHECKLIST:");
  deliverablesList.querySelectorAll("li span").forEach((sp) => {
    lines.push(`- [ ] ${sp.textContent.trim()}`);
  });
  navigator.clipboard.writeText(lines.join("\n"));
  copyBriefBtn.textContent = "Copied!";
  setTimeout(() => (copyBriefBtn.textContent = "Copy Brief"), 1800);
});

// Copy Questions
copyQuestionsBtn.addEventListener("click", () => {
  const lines = [
    "Hi! Thanks for sharing the project details. Before we finalize the scope and timeline, could you please clarify a few quick points?",
    ""
  ];
  questionsList.querySelectorAll("li").forEach((li, idx) => {
    const qText = li.querySelector("span:last-child").textContent.trim();
    lines.push(`${idx + 1}. ${qText}`);
  });
  navigator.clipboard.writeText(lines.join("\n"));
  copyQuestionsBtn.textContent = "Copied!";
  setTimeout(() => (copyQuestionsBtn.textContent = "Copy Questions for Client"), 1800);
});

// Deterministic Local Fallback (ensures app never crashes even without API key)
function runLocalFallback(text) {
  const vagueFound = detectVagueTerms(text);
  const lower = text.toLowerCase();

  const review = [
    {
      field: "Project Type & Goal",
      status: "Confirmed",
      detail: "Client described the core project request in their message.",
      quote: text.split(/[.!?]/)[0].trim().slice(0, 90)
    },
    {
      field: "Design & Subjective Terms",
      status: vagueFound.length ? "Unclear" : "Missing",
      detail: vagueFound.length
        ? `Contains subjective/vague terms (${vagueFound.join(", ")}) that need concrete examples.`
        : "No visual style or design references provided.",
      quote: vagueFound[0] || ""
    },
    {
      field: "Timeline & Deadline",
      status: /asap|quickly|soon|next month|week/i.test(lower) ? "Unclear" : "Missing",
      detail: /asap|quickly|soon|next month|week/i.test(lower)
        ? "Urgency is mentioned without a fixed calendar date."
        : "No target launch date or milestone schedule mentioned.",
      quote: (text.match(/asap|quickly|soon|next month/i) || [""])[0]
    },
    {
      field: "Budget & Pricing Constraints",
      status: /budget|cost|price|\$|₹/i.test(lower) ? "Unclear" : "Missing",
      detail: /budget|cost|price|\$|₹/i.test(lower)
        ? "Budget is referenced but no exact range is stated."
        : "No budget range or billing model mentioned.",
      quote: (text.match(/budget[^.!?]*/i) || [""])[0]
    },
    {
      field: "Content & Asset Ownership",
      status: /logo|content|copy|images|text/i.test(lower) ? "Unclear" : "Missing",
      detail: "Unclear who will provide final copy, images, and brand assets.",
      quote: (text.match(/logo[^.!?]*/i) || [""])[0]
    },
    {
      field: "Definition of Done / Acceptance Criteria",
      status: "Missing",
      detail: "No measurable sign-off or launch criteria stated.",
      quote: ""
    }
  ];

  return {
    review,
    brief: {
      projectGoal: text.split(/[.!?]/)[0].trim(),
      targetUsers: "To be confirmed",
      confirmedFeatures: "To be confirmed (verify exact list with client)",
      designStyle: "To be confirmed",
      contentOwnership: "To be confirmed",
      timeline: "To be confirmed",
      budget: "To be confirmed",
      definitionOfDone: "To be confirmed"
    },
    deliverables: [
      "Finalized scope & requirements sign-off",
      "Core implementation based on confirmed features",
      "Client review & handoff (criteria to be confirmed)"
    ],
    questions: [
      { priority: "High", question: "What is the exact list of pages or features required for launch?" },
      { priority: "High", question: "Do you have a specific target launch date and budget range in mind?" },
      { priority: "Medium", question: "Who will provide the final text, images, and brand assets (logo, colors)?" },
      { priority: "Medium", question: "Could you share 1–2 reference websites or apps that match the look you want?" }
    ]
  };
}
