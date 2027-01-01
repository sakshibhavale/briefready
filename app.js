(() => {
  "use strict";

  const DEFAULT_VAGUE_TERMS = [
    "modern", "clean", "simple", "nice", "great", "awesome", "cool",
    "fast", "asap", "soon", "quick", "easy", "user-friendly", "intuitive",
    "professional", "sleek", "premium", "affordable", "reasonable",
    "flexible", "scalable", "etc", "stuff", "things", "something like"
  ];

  const EXAMPLES = {
    website: {
      template: "web-dev",
      text: "Hi! We need a modern, clean website for our boutique coffee roastery in Pune. It should look premium and be super easy to use. We want a home page, about us, and a menu/shop section where customers can order beans online. Need it launched ASAP before next month's festival. Let's keep the budget reasonable."
    },
    mobile: {
      template: "mobile-app",
      text: "Looking to build a simple mobile app for college students to track attendance and share notes. Should work smoothly and have a cool UI. Students should be able to log in with college email, upload PDFs, and get reminders. We haven't finalized the budget yet, maybe around 40k-50k INR, and we want it live in 6 weeks."
    },
    ecommerce: {
      template: "web-dev",
      text: "We want to redesign our existing handmade jewelry store to make it look more professional and fast. Currently checkout is confusing. We need product filtering by price and material, Razorpay payment integration, and WhatsApp order notifications. We already have all product photos ready. Target launch is 15 February. Budget is 60,000 INR."
    },
    branding: {
      template: "branding",
      text: "Starting a new eco-friendly skincare brand called Verdant. We need a fresh, minimalist logo and complete brand identity that feels trustworthy and luxurious. Need colors, fonts, and packaging stuff for Instagram and boxes. Would love to see some concepts soon!"
    }
  };

  const BRIEF_FIELDS = [
    { key: "projectGoal", label: "Project Goal", reviewField: "Project Goal" },
    { key: "targetUsers", label: "Target Users", reviewField: "Target Users" },
    { key: "confirmedFeatures", label: "Pages & Features", reviewField: "Pages & Features" },
    { key: "designStyle", label: "Design & Style", reviewField: "Design & Style" },
    { key: "contentOwnership", label: "Content & Assets", reviewField: "Content & Assets" },
    { key: "timeline", label: "Timeline", reviewField: "Timeline" },
    { key: "budget", label: "Budget", reviewField: "Budget" },
    { key: "definitionOfDone", label: "Definition of Done", reviewField: "Definition of Done" }
  ];

  const state = {
    template: "general",
    customVagueTerms: JSON.parse(localStorage.getItem("br_custom_terms") || "[]"),
    analysis: null,
    deliverables: [],
    isAnalyzing: false
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    themeToggle: $("themeToggle"),
    engineBadge: $("engineBadge"),
    clientInput: $("clientInput"),
    charCount: $("charCount"),
    analyzeBtn: $("analyzeBtn"),
    clearBtn: $("clearBtn"),
    customTermInput: $("customTermInput"),
    addTermBtn: $("addTermBtn"),
    customTermsList: $("customTermsList"),
    highlightBox: $("highlightBox"),
    vagueCount: $("vagueCount"),
    loadingState: $("loadingState"),
    resultsArea: $("resultsArea"),
    readinessScoreValue: $("readinessScoreValue"),
    readinessBarFill: $("readinessBarFill"),
    readinessSummary: $("readinessSummary"),
    copyEmailBtn: $("copyEmailBtn"),
    exportMdBtn: $("exportMdBtn"),
    exportPdfBtn: $("exportPdfBtn"),
    reviewList: $("reviewList"),
    briefForm: $("briefForm"),
    deliverablesList: $("deliverablesList"),
    newDeliverableInput: $("newDeliverableInput"),
    addDeliverableBtn: $("addDeliverableBtn"),
    questionsList: $("questionsList"),
    toastContainer: $("toastContainer")
  };

  function escapeHtml(str = "") {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeRegex(str = "") {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function showToast(msg) {
    if (!els.toastContainer) return;
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    els.toastContainer.appendChild(t);
    requestAnimationFrame(() => t.classList.add("show"));
    setTimeout(() => {
      t.classList.remove("show");
      setTimeout(() => t.remove(), 220);
    }, 2600);
  }

  function initTheme() {
    const saved = localStorage.getItem("br_theme") || "dark";
    document.documentElement.setAttribute("data-theme", saved);
    if (els.themeToggle) els.themeToggle.textContent = saved === "dark" ? "☀️ Light" : "🌙 Dark";
  }

  function toggleTheme() {
    const curr = document.documentElement.getAttribute("data-theme") || "dark";
    const next = curr === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("br_theme", next);
    if (els.themeToggle) els.themeToggle.textContent = next === "dark" ? "☀️ Light" : "🌙 Dark";
  }

  function getAllVagueTerms() {
    return Array.from(new Set([...DEFAULT_VAGUE_TERMS, ...state.customVagueTerms]))
      .sort((a, b) => b.length - a.length);
  }

  function renderCustomTerms() {
    if (!els.customTermsList) return;
    if (state.customVagueTerms.length === 0) {
      els.customTermsList.innerHTML = `<span class="muted small-text">No custom terms yet.</span>`;
      return;
    }
    els.customTermsList.innerHTML = state.customVagueTerms
      .map((term) => `<span class="term-chip">${escapeHtml(term)} <button type="button" class="remove-term-btn" data-term="${escapeHtml(term)}">×</button></span>`)
      .join("");
  }

  function updateHighlightPreview() {
    const text = els.clientInput?.value || "";
    if (els.charCount) els.charCount.textContent = `${text.length} / 8,000`;
    if (!els.highlightBox) return;

    if (!text.trim()) {
      els.highlightBox.innerHTML = `<span class="muted">Subjective words like "modern", "ASAP", or "reasonable" will highlight here automatically...</span>`;
      if (els.vagueCount) els.vagueCount.textContent = "0 vague terms";
      return;
    }

    const pattern = new RegExp(`\\b(${getAllVagueTerms().map(escapeRegex).join("|")})\\b`, "gi");
    let count = 0;
    const html = escapeHtml(text).replace(pattern, (m) => {
      count += 1;
      return `<mark class="vague-mark">${m}</mark>`;
    });
    els.highlightBox.innerHTML = html.replace(/\n/g, "<br>");
    if (els.vagueCount) els.vagueCount.textContent = `${count} vague ${count === 1 ? "term" : "terms"}`;
  }

  function runFallback(text, template) {
    const sentences = text.split(/(?<=[.!?])\s+|\n+/).filter(Boolean);
    const find = (re) => {
      for (const s of sentences) {
        const m = s.match(re);
        if (m) return { sentence: s.trim(), match: m[0] };
      }
      return null;
    };

    const goal = find(/\b(build|create|redesign|website|app|store|brand|logo|launch)\b/i);
    const users = find(/\b(customers?|students?|users?|clients?|buyers?|shoppers?)\b/i);
    const feat = find(/\b(page|login|log in|checkout|payment|filter|upload|reminder|menu|shop|notification|packaging|colors|fonts)\b/i);
    const style = find(/\b(modern|clean|minimalist|premium|simple|cool|professional|luxurious|fresh)\b/i);
    const content = find(/\b(photos?|copy|text|content|images?|assets?|pdfs?)\b/i);
    const time = find(/\b(\d+\s*(weeks?|days?|months?)|asap|soon|february|january|march|next month|deadline|launch)\b/i);
    const budget = find(/\b(₹|\$|inr|usd|rs\.?|budget|\d+k|\d{2,3},000|reasonable|affordable)\b/i);
    const done = find(/\b(live|launched|approved|acceptance|criteria|testing|deployed)\b/i);

    const vagueTime = time && /\b(asap|soon|next month)\b/i.test(time.match);
    const vagueBudget = budget && /\b(reasonable|affordable|haven't finalized|maybe)\b/i.test(budget.sentence);

    const review = [
      { field: "Project Goal", status: goal ? "Confirmed" : "Missing", detail: goal ? "Core objective is stated." : "No clear project goal found.", quote: goal ? goal.sentence : "", verified: Boolean(goal) },
      { field: "Target Users", status: users ? "Confirmed" : "Missing", detail: users ? "Target audience is referenced." : "Target users are not specified.", quote: users ? users.sentence : "", verified: Boolean(users) },
      { field: "Pages & Features", status: feat ? "Confirmed" : "Missing", detail: feat ? "Key features or pages mentioned." : "No concrete features listed.", quote: feat ? feat.sentence : "", verified: Boolean(feat) },
      { field: "Design & Style", status: style ? "Unclear" : "Missing", detail: style ? "Subjective adjectives used without visual references." : "No design direction provided.", quote: style ? style.sentence : "", verified: Boolean(style) },
      { field: "Content & Assets", status: content ? "Confirmed" : "Missing", detail: content ? "Content/asset availability mentioned." : "Unclear who provides copy, images, or logos.", quote: content ? content.sentence : "", verified: Boolean(content) },
      { field: "Timeline", status: !time ? "Missing" : vagueTime ? "Unclear" : "Confirmed", detail: !time ? "No deadline stated." : vagueTime ? "Timeline is vague without a fixed date." : "Concrete timeline stated.", quote: time ? time.sentence : "", verified: Boolean(time) },
      { field: "Budget", status: !budget ? "Missing" : vagueBudget ? "Unclear" : "Confirmed", detail: !budget ? "No budget mentioned." : vagueBudget ? "Budget is subjective or unfinalized." : "Budget figure stated.", quote: budget ? budget.sentence : "", verified: Boolean(budget) },
      { field: "Definition of Done", status: done ? "Unclear" : "Missing", detail: done ? "Launch mentioned, but sign-off criteria missing." : "No acceptance criteria or revision limits defined.", quote: done ? done.sentence : "", verified: Boolean(done) }
    ];

    const getVal = (f) => {
      const r = review.find((x) => x.field === f);
      return r && r.status === "Confirmed" ? r.quote : "To be confirmed";
    };

    const brief = {
      projectGoal: getVal("Project Goal"),
      targetUsers: getVal("Target Users"),
      confirmedFeatures: getVal("Pages & Features"),
      designStyle: getVal("Design & Style"),
      contentOwnership: getVal("Content & Assets"),
      timeline: getVal("Timeline"),
      budget: getVal("Budget"),
      definitionOfDone: getVal("Definition of Done")
    };

    const deliverables = [];
    if (feat) deliverables.push(feat.sentence);
    if (template === "web-dev") deliverables.push("Responsive frontend & deployment (To be confirmed)");
    if (template === "mobile-app") deliverables.push("iOS/Android build & store release (To be confirmed)");
    if (template === "branding") deliverables.push("Logo files (SVG/PNG) & brand guide (To be confirmed)");
    if (deliverables.length === 0) deliverables.push("Core project deliverables (To be confirmed)");

    const qMap = {
      "Project Goal": "What is the primary business goal and how will we measure success?",
      "Target Users": "Who are the primary end-users for this product?",
      "Pages & Features": "Could you share the exact list of must-have pages/features for Phase 1?",
      "Design & Style": "Could you share 2–3 reference links or brand guidelines you like?",
      "Content & Assets": "Will you provide all final copy, images, and logos?",
      "Timeline": "What is your exact target launch date?",
      "Budget": "What is your approved budget range for this project?",
      "Definition of Done": "What are the final sign-off criteria and included revision rounds?"
    };

    const questions = review
      .filter((r) => r.status !== "Confirmed")
      .map((r) => ({
        priority: ["Budget", "Timeline", "Pages & Features", "Project Goal"].includes(r.field) ? "High" : "Medium",
        question: qMap[r.field]
      }));

    return {
      review,
      brief,
      deliverables,
      questions,
      readinessScore: computeScore(review),
      meta: { engine: "fallback", model: "rule-checker", template }
    };
  }

  function computeScore(review) {
    if (!review || !review.length) return 0;
    let pts = 0;
    review.forEach((r) => {
      if (r.status === "Confirmed") pts += 1;
      else if (r.status === "Unclear") pts += 0.4;
    });
    return Math.round((pts / review.length) * 100);
  }

  async function analyzeBrief() {
    const text = (els.clientInput?.value || "").trim();
    if (!text) {
      showToast("Please paste a client request or click an example!");
      return;
    }
    if (state.isAnalyzing) return;
    state.isAnalyzing = true;
    els.analyzeBtn.disabled = true;
    els.analyzeBtn.textContent = "Analyzing...";
    els.loadingState.hidden = false;
    els.resultsArea.hidden = true;

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, template: state.template, customVagueTerms: state.customVagueTerms })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data?.review || !data?.brief) throw new Error("Invalid schema");

      state.analysis = {
        ...data,
        readinessScore: typeof data.readinessScore === "number" ? data.readinessScore : computeScore(data.review)
      };
      els.engineBadge.className = "engine-badge engine-live";
      els.engineBadge.textContent = `● Live AI (${data.meta?.model || "Gemini"})`;
      showToast("Analyzed with live Gemini AI!");
    } catch {
      state.analysis = runFallback(text, state.template);
      els.engineBadge.className = "engine-badge engine-fallback";
      els.engineBadge.textContent = "● Rule-Checker Mode";
      showToast("Analyzed with instant Rule-Checker!");
    } finally {
      state.deliverables = (state.analysis.deliverables || []).map((d) => ({ text: String(d), done: false }));
      state.isAnalyzing = false;
      els.analyzeBtn.disabled = false;
      els.analyzeBtn.textContent = "✦ Analyze Brief";
      els.loadingState.hidden = true;
      renderAll();
      els.resultsArea.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function renderAll() {
    if (!state.analysis) return;
    els.resultsArea.hidden = false;
    renderReadiness();
    renderReview();
    renderBrief();
    renderDeliverables();
    renderQuestions();
  }

  function renderReadiness(counts) {
    const rev = state.analysis.review || [];
    const c = counts || {
      confirmed: rev.filter((r) => r.status === "Confirmed").length,
      unclear: rev.filter((r) => r.status === "Unclear").length,
      missing: rev.filter((r) => r.status === "Missing").length
    };
    const score = state.analysis.readinessScore ?? 0;
    els.readinessScoreValue.textContent = `${score}%`;
    els.readinessBarFill.style.width = `${score}%`;
    els.readinessBarFill.className = "progress-fill " + (score >= 75 ? "score-high" : score >= 45 ? "score-mid" : "score-low");
    els.readinessSummary.textContent = `${c.confirmed} Confirmed • ${c.unclear} Unclear • ${c.missing} Missing`;
  }

  function renderReview() {
    els.reviewList.innerHTML = (state.analysis.review || [])
      .map((item) => {
        const st = (item.status || "Missing").toLowerCase();
        const quote = item.quote
          ? `<div class="quote-box">"${escapeHtml(item.quote)}" ${item.verified ? `<span class="verified-tag">✓ Verified</span>` : ""}</div>`
          : "";
        return `
          <div class="review-card status-${st}">
            <div class="row-between">
              <strong>${escapeHtml(item.field)}</strong>
              <span class="badge badge-${st}">${escapeHtml(item.status)}</span>
            </div>
            <p class="muted small-text">${escapeHtml(item.detail)}</p>
            ${quote}
          </div>`;
      })
      .join("");
  }

  function renderBrief() {
    const brief = state.analysis.brief || {};
    els.briefForm.innerHTML = BRIEF_FIELDS.map(({ key, label }) => {
      const val = brief[key] || "To be confirmed";
      const isTbc = !val.trim() || /^to be confirmed$/i.test(val.trim());
      return `
        <div class="brief-field ${isTbc ? "is-tbc" : "is-resolved"}">
          <div class="row-between">
            <label for="bf-${key}"><strong>${escapeHtml(label)}</strong></label>
            <span class="badge ${isTbc ? "badge-unclear" : "badge-confirmed"}">${isTbc ? "To confirm" : "Resolved"}</span>
          </div>
          <textarea id="bf-${key}" data-key="${key}" rows="2">${escapeHtml(val)}</textarea>
        </div>`;
    }).join("");

    els.briefForm.querySelectorAll("textarea").forEach((ta) => {
      ta.addEventListener("input", (e) => {
        const key = e.target.dataset.key;
        state.analysis.brief[key] = e.target.value;
        const box = e.target.closest(".brief-field");
        const badge = box.querySelector(".badge");
        const isTbc = !e.target.value.trim() || /^to be confirmed$/i.test(e.target.value.trim());
        box.classList.toggle("is-tbc", isTbc);
        box.classList.toggle("is-resolved", !isTbc);
        badge.className = `badge ${isTbc ? "badge-unclear" : "badge-confirmed"}`;
        badge.textContent = isTbc ? "To confirm" : "Resolved";

        let confirmed = 0, unclear = 0, missing = 0;
        BRIEF_FIELDS.forEach((f) => {
          const v = (state.analysis.brief[f.key] || "").trim();
          if (v && !/^to be confirmed$/i.test(v)) confirmed += 1;
          else {
            const orig = state.analysis.review.find((r) => r.field === f.reviewField);
            if (orig?.status === "Unclear") unclear += 1;
            else missing += 1;
          }
        });
        state.analysis.readinessScore = Math.round(((confirmed + unclear * 0.4) / BRIEF_FIELDS.length) * 100);
        renderReadiness({ confirmed, unclear, missing });
      });
    });
  }

  function renderDeliverables() {
    els.deliverablesList.innerHTML = state.deliverables
      .map((d, i) => `
        <li class="deliverable-item ${d.done ? "is-done" : ""}">
          <label><input type="checkbox" data-idx="${i}" ${d.done ? "checked" : ""} /> <span>${escapeHtml(d.text)}</span></label>
          <button type="button" class="icon-remove-btn" data-remove="${i}">×</button>
        </li>`)
      .join("");
  }

  function renderQuestions() {
    const qs = state.analysis.questions || [];
    if (!qs.length) {
      els.questionsList.innerHTML = `<p class="muted">No clarifying questions needed — all details confirmed!</p>`;
      return;
    }
    els.questionsList.innerHTML = qs
      .map((q, i) => `
        <div class="question-card">
          <div class="row-between">
            <span class="badge ${q.priority === "High" ? "badge-high" : "badge-amber"}">${escapeHtml(q.priority || "Medium")} Priority</span>
            <button type="button" class="btn btn-secondary btn-sm copy-q-btn" data-q="${i}">Copy</button>
          </div>
          <p>${escapeHtml(q.question)}</p>
        </div>`)
      .join("");
  }

  function copyText(text, msg) {
    navigator.clipboard.writeText(text).then(() => showToast(msg)).catch(() => showToast("Copy failed"));
  }

  // Event Bindings
  els.themeToggle?.addEventListener("click", toggleTheme);
  els.clientInput?.addEventListener("input", updateHighlightPreview);
  els.analyzeBtn?.addEventListener("click", analyzeBrief);

  els.clearBtn?.addEventListener("click", () => {
    els.clientInput.value = "";
    state.analysis = null;
    els.resultsArea.hidden = true;
    updateHighlightPreview();
    showToast("Cleared!");
  });

  document.querySelectorAll(".template-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".template-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.template = btn.dataset.template;
    });
  });

  // Auto-Example Cards: Fill + Auto-Analyze!
  document.querySelectorAll(".example-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ex = EXAMPLES[btn.dataset.example];
      if (!ex) return;
      els.clientInput.value = ex.text;
      state.template = ex.template;
      document.querySelectorAll(".template-pill").forEach((b) => {
        b.classList.toggle("active", b.dataset.template === ex.template);
      });
      updateHighlightPreview();
      analyzeBrief();
    });
  });

  els.addTermBtn?.addEventListener("click", () => {
    const val = (els.customTermInput.value || "").trim().toLowerCase();
    if (!val || state.customVagueTerms.includes(val)) return;
    state.customVagueTerms.push(val);
    localStorage.setItem("br_custom_terms", JSON.stringify(state.customVagueTerms));
    els.customTermInput.value = "";
    renderCustomTerms();
    updateHighlightPreview();
    showToast(`Added "${val}"`);
  });

  els.customTermsList?.addEventListener("click", (e) => {
    const btn = e.target.closest(".remove-term-btn");
    if (!btn) return;
    state.customVagueTerms = state.customVagueTerms.filter((t) => t !== btn.dataset.term);
    localStorage.setItem("br_custom_terms", JSON.stringify(state.customVagueTerms));
    renderCustomTerms();
    updateHighlightPreview();
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".tab-panel").forEach((p) => {
        p.hidden = p.id !== `tab-${btn.dataset.tab}`;
      });
    });
  });

  els.addDeliverableBtn?.addEventListener("click", () => {
    const v = (els.newDeliverableInput.value || "").trim();
    if (!v) return;
    state.deliverables.push({ text: v, done: false });
    els.newDeliverableInput.value = "";
    renderDeliverables();
  });

  els.deliverablesList?.addEventListener("change", (e) => {
    if (e.target.matches("input[type='checkbox']")) {
      state.deliverables[Number(e.target.dataset.idx)].done = e.target.checked;
      renderDeliverables();
    }
  });

  els.deliverablesList?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove]");
    if (btn) {
      state.deliverables.splice(Number(btn.dataset.remove), 1);
      renderDeliverables();
    }
  });

  els.questionsList?.addEventListener("click", (e) => {
    const btn = e.target.closest(".copy-q-btn");
    if (btn) copyText(state.analysis.questions[Number(btn.dataset.q)].question, "Question copied!");
  });

  els.copyEmailBtn?.addEventListener("click", () => {
    const qs = (state.analysis?.questions || []).map((q, i) => `${i + 1}. ${q.question}`).join("\n");
    copyText(`Hi,\n\nThanks for sharing the project details! Before we finalize scope, could you clarify:\n\n${qs}\n\nBest regards,`, "Client email copied!");
  });

  els.exportMdBtn?.addEventListener("click", () => {
    const b = state.analysis?.brief || {};
    const md = [
      `# Project Brief — BriefReady (${state.analysis.readinessScore}% Ready)`,
      "",
      ...BRIEF_FIELDS.map((f) => `- **${f.label}:** ${b[f.key] || "To be confirmed"}`),
      "",
      "## Deliverables",
      ...state.deliverables.map((d) => `- [${d.done ? "x" : " "}] ${d.text}`),
      "",
      "## Client Questions",
      ...(state.analysis.questions || []).map((q, i) => `${i + 1}. [${q.priority}] ${q.question}`)
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = "BriefReady-Brief.md";
    a.click();
    showToast("Downloaded Markdown!");
  });

  els.exportPdfBtn?.addEventListener("click", () => window.print());

  initTheme();
  renderCustomTerms();
  updateHighlightPreview();
})();
