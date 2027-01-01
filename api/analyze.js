(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. Constants, Default Vague Terms & Example Briefs
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // 2. Application State
  // ---------------------------------------------------------------------------
  const state = {
    template: "general",
    customVagueTerms: JSON.parse(localStorage.getItem("br_custom_terms") || "[]"),
    analysis: null, // { review, brief, deliverables, questions, readinessScore, meta }
    deliverables: [], // [{ text, done }]
    activeTab: "review",
    isAnalyzing: false
  };

  // ---------------------------------------------------------------------------
  // 3. DOM Elements Helper
  // ---------------------------------------------------------------------------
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
    emptyState: $("emptyState"),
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

  // ---------------------------------------------------------------------------
  // 4. Utilities
  // ---------------------------------------------------------------------------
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

  function showToast(message, type = "info") {
    if (!els.toastContainer) return;
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 250);
    }, 2800);
  }

  function getAllVagueTerms() {
    const merged = new Set([
      ...DEFAULT_VAGUE_TERMS,
      ...state.customVagueTerms.map((t) => t.toLowerCase())
    ]);
    return Array.from(merged).sort((a, b) => b.length - a.length);
  }

  // ---------------------------------------------------------------------------
  // 5. Theme Management
  // ---------------------------------------------------------------------------
  function initTheme() {
    const saved = localStorage.getItem("br_theme") || "light";
    document.documentElement.setAttribute("data-theme", saved);
    updateThemeIcon(saved);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("br_theme", next);
    updateThemeIcon(next);
  }

  function updateThemeIcon(theme) {
    if (!els.themeToggle) return;
    els.themeToggle.textContent = theme === "dark" ? "☀️ Light" : "🌙 Dark";
  }

  // ---------------------------------------------------------------------------
  // 6. Vague Term Highlighting & Custom Rules
  // ---------------------------------------------------------------------------
  function renderCustomTerms() {
    if (!els.customTermsList) return;
    if (state.customVagueTerms.length === 0) {
      els.customTermsList.innerHTML = `<span class="muted-hint">No custom terms added yet.</span>`;
      return;
    }
    els.customTermsList.innerHTML = state.customVagueTerms
      .map(
        (term) => `
        <span class="term-chip">
          ${escapeHtml(term)}
          <button type="button" class="remove-term-btn" data-term="${escapeHtml(term)}" aria-label="Remove ${escapeHtml(term)}">×</button>
        </span>`
      )
      .join("");
  }

  function addCustomTerm() {
    const raw = (els.customTermInput?.value || "").trim().toLowerCase();
    if (!raw) return;
    if (state.customVagueTerms.includes(raw) || DEFAULT_VAGUE_TERMS.includes(raw)) {
      showToast(`"${raw}" is already tracked.`, "info");
      els.customTermInput.value = "";
      return;
    }
    state.customVagueTerms.push(raw);
    localStorage.setItem("br_custom_terms", JSON.stringify(state.customVagueTerms));
    els.customTermInput.value = "";
    renderCustomTerms();
    updateHighlightPreview();
    showToast(`Added custom vague term: "${raw}"`, "success");
  }

  function removeCustomTerm(term) {
    state.customVagueTerms = state.customVagueTerms.filter((t) => t !== term);
    localStorage.setItem("br_custom_terms", JSON.stringify(state.customVagueTerms));
    renderCustomTerms();
    updateHighlightPreview();
  }

  function updateHighlightPreview() {
    const text = els.clientInput?.value || "";
    if (els.charCount) els.charCount.textContent = `${text.length} / 8,000`;

    if (!els.highlightBox) return;
    if (!text.trim()) {
      els.highlightBox.innerHTML = `<span class="muted-hint">Vague or subjective terms will be highlighted here automatically...</span>`;
      if (els.vagueCount) els.vagueCount.textContent = "0 vague
