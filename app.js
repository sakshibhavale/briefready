(() => {
  "use strict";

  const DEFAULT_VAGUE = [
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

  const FIELDS = [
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
    customTerms: JSON.parse(localStorage.getItem("br_custom_terms") || "[]"),
    analysis: null,
    deliverables: [],
    busy: false
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s = "") =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const escRe = (s = "") => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  function toast(msg) {
    const box = $("toastContainer");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    box.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.remove(), 220);
    }, 2500);
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(successMsg)).catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      toast(successMsg);
    } catch {
      toast("Copy failed — please select and copy manually.");
    }
    ta.remove();
  }

  function initTheme() {
    const t = localStorage.getItem("br_theme_v2") || "light";
    document.documentElement.setAttribute("data-theme", t);
    if ($("themeToggle")) $("themeToggle").textContent = t === "dark" ? "☀️ Light" : "🌙 Dark";
  }

  $("themeToggle")?.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("br_theme_v2", next);
    $("themeToggle").textContent = next === "dark" ? "☀️ Light" : "🌙 Dark";
  });

  function renderCustomTerms() {
    const list = $("customTermsList");
    if (!list) return;
    if (!state.customTerms.length) {
      list.innerHTML = `<span class="muted small-text">No custom terms yet.</span>`;
      return;
    }
    list.innerHTML = state.customTerms
      .map((t) => `<span class="term-chip">${esc(t)} <button type="button" class="remove-term-btn" data-term="${esc(t)}">×</button></span>`)
      .join("");
  }

  function addCustomTerm() {
    const input = $("customTermInput");
    const v = (input?.value || "").trim().toLowerCase();
    if (!v) return;
    if (state.customTerms.includes(v) || DEFAULT_VAGUE.includes(v)) {
      toast(`"${v}" is already tracked.`);
      input.value = "";
      return;
    }
    state.customTerms.push(v);
    localStorage.setItem("br_custom_terms", JSON.stringify(state.customTerms));
    input.value = "";
    renderCustomTerms();
    updateScanner();
    toast(`Added "${v}"`);
  }

  function updateScanner() {
    const text = $("clientInput")?.value || "";
    if ($("charCount")) $("charCount").textContent = `${text.length} / 8,000`;
    if (!$("highlightBox")) return;
    if (!text.trim()) {
      $("highlightBox").innerHTML = `<span class="muted">Subjective words like "modern", "ASAP", or "reasonable" will highlight here automatically...</span>`;
      if ($("vagueCount")) $("vagueCount").textContent = "0 vague terms";
      return;
    }
    const all = Array.from(new Set([...DEFAULT_VAGUE, ...state.customTerms])).sort((a, b) => b.length - a.length);
    const re = new RegExp(`\\b(${all.map(escRe).join("|")})\\b`, "gi");
    let n = 0;
    $("highlightBox").innerHTML = esc(text)
      .replace(re, (m) => {
        n++;
        return `<mark class="vague-mark">${m}</mark>`;
      })
      .replace(/\n/g, "<br>");
    if ($("vagueCount")) $("vagueCount").textContent = `${n} vague ${n === 1 ? "term" : "terms"}`;
  }

  function calcScore(rev) {
    if (!rev || !rev.length) return 0;
    let p = 0;
    rev.forEach((r) => {
      if (r.status === "Confirmed") p += 1;
      else if (r.status === "Unclear") p += 0.4;
    });
    return Math.round((p / rev.length) * 100);
  }

  function runFallback(text, template) {
    const sents = text.split(/(?<=[.!?])\s+|\n+/).filter(Boolean);
    const find = (re, excludeRe = null) => {
      for (const s of sents) {
        if (excludeRe && excludeRe.test(s)) continue;
        const m = s.match(re);
        if (m) return { s: s.trim(), m: m[0] };
      }
      return null;
    };
    const findSmart = (labelRe, keywordRe, excludeRe = null) =>
      find(labelRe) || find(keywordRe, excludeRe);

    const goal = findSmart(
      /^\s*project goal\s*:/i,
      /\b(build|create|redesign|website|app|store|brand|logo|launch)\b/i
    );
    const users = findSmart(
      /^\s*target users\s*:/i,
      /\b(customers?|students?|users?|clients?|buyers?|shoppers?|patients?)\b/i
    );
    const feat = findSmart(
      /^\s*(required\s+)?pages\s*(and|&)\s*features\s*:/i,
      /\b(page|login|log in|checkout|payment|filter|upload|reminder|menu|shop|notification|packaging|colors|fonts|booking)\b/i
    );

    const concreteStyle = find(
      /(#[0-9a-f]{3,6}\b|brand guideline|figma|wireframe|style guide|reference (site|link)|https?:\/\/)/i,
      /^\s*(project goal|target users|content|timeline|budget|definition of done)\s*:/i
    );
    const vagueStyle = find(/\b(modern|clean|minimalist|premium|simple|cool|professional|luxurious|fresh)\b/i);
    const style = concreteStyle || vagueStyle;
    const styleConfirmed = Boolean(concreteStyle);

    const content = findSmart(
      /^\s*content\s*(and|&)\s*assets\s*:/i,
      /\b(photos?|copy|text|content|images?|assets?|pdfs?|svg logo|domain|hosting)\b/i
    );
    const time = findSmart(
      /^\s*timeline\s*:/i,
      /\b(\d+\s*(weeks?|days?|months?)|asap|soon|january|february|march|april|may|june|july|august|september|october|november|december|next month|deadline|launch)\b/i
    );
    const budget = findSmart(
      /^\s*budget\s*:/i,
      /\b(₹|\$|inr|usd|rs\.?|budget|\d+k|\d{2,3},000|reasonable|affordable)\b/i
    );

    const doneLabel = find(/^\s*(definition of done|acceptance criteria|sign-off criteria)\s*:/i);
    const explicitDone =
      doneLabel ||
      find(
        /\b(acceptance criteria|sign-off|written acceptance|revision rounds?|cross-browser testing)\b/i,
        /^\s*(timeline|budget|project goal)\s*:/i
      );
    const partialDone = find(
      /\b(live|launched|deployed|testing)\b/i,
      /^\s*(timeline|budget|project goal)\s*:/i
    );
    const done = explicitDone || partialDone;
    const doneConfirmed = Boolean(explicitDone);

    const vagueTime = time && /\b(asap|soon|next month|tbd|to be decided)\b/i.test(time.s);
    const vagueBudget =
      budget &&
      /\b(reasonable|affordable|haven't finalized|maybe|flexible|no fixed budget|tbd|to be decided)\b/i.test(budget.s);

    const review = [
      { field: "Project Goal", status: goal ? "Confirmed" : "Missing", detail: goal ? "Core objective is stated." : "No clear project goal found.", quote: goal ? goal.s : "", verified: Boolean(goal) },
      { field: "Target Users", status: users ? "Confirmed" : "Missing", detail: users ? "Target audience is referenced." : "Target users are not specified.", quote: users ? users.s : "", verified: Boolean(users) },
      { field: "Pages & Features", status: feat ? "Confirmed" : "Missing", detail: feat ? "Key features or pages mentioned." : "No concrete features listed.", quote: feat ? feat.s : "", verified: Boolean(feat) },
      { field: "Design & Style", status: !style ? "Missing" : styleConfirmed ? "Confirmed" : "Unclear", detail: !style ? "No design direction provided." : styleConfirmed ? "Concrete design specs or references provided." : "Subjective adjectives used without visual references.", quote: style ? style.s : "", verified: Boolean(style) },
      { field: "Content & Assets", status: content ? "Confirmed" : "Missing", detail: content ? "Content/asset availability mentioned." : "Unclear who provides copy, images, or logos.", quote: content ? content.s : "", verified: Boolean(content) },
      { field: "Timeline", status: !time ? "Missing" : vagueTime ? "Unclear" : "Confirmed", detail: !time ? "No deadline stated." : vagueTime ? "Timeline is vague without a fixed date." : "Concrete timeline stated.", quote: time ? time.s : "", verified: Boolean(time) },
      { field: "Budget", status: !budget ? "Missing" : vagueBudget ? "Unclear" : "Confirmed", detail: !budget ? "No budget mentioned." : vagueBudget ? "Budget is subjective or unfinalized." : "Budget figure stated.", quote: budget ? budget.s : "", verified: Boolean(budget) },
      { field: "Definition of Done", status: !done ? "Missing" : doneConfirmed ? "Confirmed" : "Unclear", detail: !done ? "No acceptance criteria or revision limits defined." : doneConfirmed ? "Acceptance criteria, testing, or sign-off terms are stated." : "Launch mentioned, but sign-off criteria missing.", quote: done ? done.s : "", verified: Boolean(done) }
    ];

    const val = (f) => {
      const r = review.find((x) => x.field === f);
      return r && r.status === "Confirmed" ? r.quote : "To be confirmed";
    };

    const brief = {
      projectGoal: val("Project Goal"),
      targetUsers: val("Target Users"),
      confirmedFeatures: val("Pages & Features"),
      designStyle: val("Design & Style"),
      contentOwnership: val("Content & Assets"),
      timeline: val("Timeline"),
      budget: val("Budget"),
      definitionOfDone: val("Definition of Done")
    };

    const deliverables = [];
    if (feat) deliverables.push(feat.s);
    if (template === "web-dev") deliverables.push("Responsive frontend & deployment (To be confirmed)");
    if (template === "mobile-app") deliverables.push("iOS/Android build & store release (To be confirmed)");
    if (template === "branding") deliverables.push("Logo files (SVG/PNG) & brand guide (To be confirmed)");
    if (!deliverables.length) deliverables.push("Core project deliverables (To be confirmed)");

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

    return { review, brief, deliverables, questions, readinessScore: calcScore(review) };
  }

  async function analyzeBrief() {
    const text = ($("clientInput")?.value || "").trim();
    if (!text) {
      toast("Please paste a client request or tap an example!");
      return;
    }
    if (state.busy) return;
    state.busy = true;
    $("analyzeBtn").disabled = true;
    $("analyzeBtn").textContent = "Analyzing...";
    $("loadingState").hidden = false;
    $("resultsArea").hidden = true;

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, template: state.template, customVagueTerms: state.customTerms })
      });
      if (!res.ok) throw new Error("API error");
      const data = await res.json();
      if (!data?.review || !data?.brief) throw new Error("Invalid schema");
      state.analysis = {
        ...data,
        readinessScore: typeof data.readinessScore === "number" ? data.readinessScore : calcScore(data.review)
      };
      $("engineBadge").className = "engine-badge engine-live";
      $("engineBadge").textContent = `● Live AI (${data.meta?.model || "Gemini"})`;
      toast("Analyzed with Live Gemini AI!");
    } catch {
      state.analysis = runFallback(text, state.template);
      $("engineBadge").className = "engine-badge engine-fallback";
      $("engineBadge").textContent = "● Rule-Checker Mode";
      toast("Analyzed with Instant Rule-Checker!");
    } finally {
      state.deliverables = (state.analysis.deliverables || []).map((d) => ({ text: String(d), done: false }));
      state.busy = false;
      $("analyzeBtn").disabled = false;
      $("analyzeBtn").textContent = "Analyze Brief →";
      $("loadingState").hidden = true;
      renderAll();
      $("resultsArea").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function renderReadiness(counts) {
    const rev = state.analysis.review || [];
    const c = counts || {
      confirmed: rev.filter((r) => r.status === "Confirmed").length,
      unclear: rev.filter((r) => r.status === "Unclear").length,
      missing: rev.filter((r) => r.status === "Missing").length
    };
    const sc = state.analysis.readinessScore ?? 0;
    $("readinessScoreValue").textContent = `${sc}%`;
    $("readinessBarFill").style.width = `${sc}%`;
    $("readinessBarFill").className =
      "progress-fill " + (sc >= 75 ? "score-high" : sc >= 45 ? "score-mid" : "score-low");
    $("readinessSummary").textContent = `${c.confirmed} Confirmed • ${c.unclear} Unclear • ${c.missing} Missing`;
  }

  function renderAll() {
    $("resultsArea").hidden = false;
    renderReadiness();

    $("reviewList").innerHTML = (state.analysis.review || [])
      .map((item) => {
        const st = (item.status || "Missing").toLowerCase();
        const q = item.quote
          ? `<div class="quote-box">"${esc(item.quote)}" ${item.verified ? `<span class="verified-tag">✓ Verified</span>` : ""}</div>`
          : "";
        return `<div class="review-card status-${st}"><div class="row-between"><strong>${esc(item.field)}</strong><span class="badge badge-${st}">${esc(item.status)}</span></div><p class="muted small-text">${esc(item.detail)}</p>${q}</div>`;
      })
      .join("");

    const b = state.analysis.brief || {};
    $("briefForm").innerHTML = FIELDS.map(({ key, label }) => {
      const v = b[key] || "To be confirmed";
      const tbc = !v.trim() || /^to be confirmed$/i.test(v.trim());
      return `<div class="brief-field ${tbc ? "is-tbc" : "is-resolved"}"><div class="row-between"><label for="bf-${key}"><strong>${esc(label)}</strong></label><span class="badge ${tbc ? "badge-unclear" : "badge-confirmed"}">${tbc ? "To confirm" : "Resolved"}</span></div><textarea id="bf-${key}" data-key="${key}" rows="2">${esc(v)}</textarea></div>`;
    }).join("");

    $("briefForm").querySelectorAll("textarea").forEach((ta) => {
      ta.addEventListener("input", (e) => {
        state.analysis.brief[e.target.dataset.key] = e.target.value;
        const box = e.target.closest(".brief-field");
        const badge = box.querySelector(".badge");
        const tbc = !e.target.value.trim() || /^to be confirmed$/i.test(e.target.value.trim());
        box.classList.toggle("is-tbc", tbc);
        box.classList.toggle("is-resolved", !tbc);
        badge.className = `badge ${tbc ? "badge-unclear" : "badge-confirmed"}`;
        badge.textContent = tbc ? "To confirm" : "Resolved";
        let confirmed = 0, unclear = 0, missing = 0;
        FIELDS.forEach((f) => {
          const val = (state.analysis.brief[f.key] || "").trim();
          if (val && !/^to be confirmed$/i.test(val)) confirmed++;
          else if ((state.analysis.review || []).find((r) => r.field === f.reviewField)?.status === "Unclear") unclear++;
          else missing++;
        });
        state.analysis.readinessScore = Math.round(((confirmed + unclear * 0.4) / FIELDS.length) * 100);
        renderReadiness({ confirmed, unclear, missing });
      });
    });

    renderDeliverables();

    const qs = state.analysis.questions || [];
    $("questionsList").innerHTML = qs.length
      ? qs
          .map((q, i) => `<div class="question-card"><div class="row-between"><span class="badge ${q.priority === "High" ? "badge-high" : "badge-amber"}">${esc(q.priority || "Medium")} Priority</span><button type="button" class="btn btn-secondary btn-sm copy-q-btn" data-q="${i}">Copy</button></div><p>${esc(q.question)}</p></div>`)
          .join("")
      : `<p class="muted">No clarifying questions needed — all details confirmed!</p>`;
  }

  function renderDeliverables() {
    $("deliverablesList").innerHTML = state.deliverables
      .map((d, i) => `<li class="deliverable-item ${d.done ? "is-done" : ""}"><label><input type="checkbox" data-idx="${i}" ${d.done ? "checked" : ""} /> <span>${esc(d.text)}</span></label><button type="button" class="icon-remove-btn" data-remove="${i}">×</button></li>`)
      .join("");
  }

  function addDeliverable() {
    const input = $("newDeliverableInput");
    const v = (input?.value || "").trim();
    if (!v) return;
    state.deliverables.push({ text: v, done: false });
    input.value = "";
    renderDeliverables();
  }

  // Event Bindings
  $("clientInput")?.addEventListener("input", updateScanner);
  $("analyzeBtn")?.addEventListener("click", analyzeBrief);
  $("clearBtn")?.addEventListener("click", () => {
    $("clientInput").value = "";
    state.analysis = null;
    state.deliverables = [];
    $("resultsArea").hidden = true;
    updateScanner();
    toast("Cleared!");
  });

  document.querySelectorAll(".template-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".template-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.template = btn.dataset.template;
    });
  });

  document.querySelectorAll(".example-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ex = EXAMPLES[btn.dataset.example];
      if (!ex) return;
      $("clientInput").value = ex.text;
      state.template = ex.template;
      document.querySelectorAll(".template-pill").forEach((b) => b.classList.toggle("active", b.dataset.template === ex.template));
      updateScanner();
      analyzeBrief();
    });
  });

  $("addTermBtn")?.addEventListener("click", addCustomTerm);
  $("customTermInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addCustomTerm();
    }
  });

  $("customTermsList")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".remove-term-btn");
    if (!btn) return;
    state.customTerms = state.customTerms.filter((t) => t !== btn.dataset.term);
    localStorage.setItem("br_custom_terms", JSON.stringify(state.customTerms));
    renderCustomTerms();
    updateScanner();
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".tab-panel").forEach((p) => {
        p.hidden = p.id !== `tab-${btn.dataset.tab}`;
      });
    });
  });

  $("addDeliverableBtn")?.addEventListener("click", addDeliverable);
  $("newDeliverableInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addDeliverable();
    }
  });

  $("deliverablesList")?.addEventListener("change", (e) => {
    if (e.target.matches("input[type='checkbox']")) {
      const idx = Number(e.target.dataset.idx);
      if (state.deliverables[idx]) {
        state.deliverables[idx].done = e.target.checked;
        renderDeliverables();
      }
    }
  });

  $("deliverablesList")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove]");
    if (btn) {
      state.deliverables.splice(Number(btn.dataset.remove), 1);
      renderDeliverables();
    }
  });

  $("questionsList")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".copy-q-btn");
    const q = state.analysis?.questions?.[Number(btn?.dataset.q)];
    if (q) copyText(q.question, "Question copied!");
  });

  $("copyEmailBtn")?.addEventListener("click", () => {
    if (!state.analysis) return;
    const qs = (state.analysis.questions || []).map((q, i) => `${i + 1}. ${q.question}`).join("\n");
    copyText(
      `Hi,\n\nThanks for sharing the project details! Before we lock in the scope, could you clarify:\n\n${qs}\n\nBest regards,`,
      "Client email copied!"
    );
  });

  $("exportMdBtn")?.addEventListener("click", () => {
    if (!state.analysis) return;
    const b = state.analysis.brief || {};
    const md = [
      `# Project Brief — BriefReady (${state.analysis.readinessScore}% Ready)`,
      "",
      ...FIELDS.map((f) => `- **${f.label}:** ${b[f.key] || "To be confirmed"}`),
      "",
      "## Deliverables",
      ...state.deliverables.map((d) => `- [${d.done ? "x" : " "}] ${d.text}`),
      "",
      "## Client Questions",
      ...(state.analysis.questions || []).map((q, i) => `${i + 1}. [${q.priority}] ${q.question}`)
    ].join("\n");
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "BriefReady-Brief.md";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("Downloaded Markdown!");
  });

  $("exportPdfBtn")?.addEventListener("click", () => {
    if (!state.analysis) return;
    window.print();
  });

  initTheme();
  renderCustomTerms();
  updateScanner();
})();
