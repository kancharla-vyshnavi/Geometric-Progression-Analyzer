/**
 * Geometric Progression Calculator — Client Application
 * Communicates exclusively with Python Flask REST API (/api/*) via Fetch API.
 * Strictly Slate & White visual presentation.
 */

(() => {
  "use strict";

  const VALID_ROUTES = ["home", "calculator", "steps", "formula", "history"];
  const MAX_POSITION = 1000;

  const state = {
    currentRoute: "home",
    activeDerivation: null,
    activeSourceLabel: "Latest",
    activeRecordId: null,
    historyRecords: [],
    searchTimer: null,
    toastTimer: null,
  };

  // DOM References
  const els = {
    views: document.querySelectorAll(".page-view"),
    routeTriggers: document.querySelectorAll("[data-route]"),
    navLinks: document.querySelectorAll(".nav-link"),
    mobileNavLinks: document.querySelectorAll(".mobile-nav-link"),
    footerLinks: document.querySelectorAll(".footer-link"),
    mobileMenuToggle: document.getElementById("mobile-menu-toggle"),
    mobileNav: document.getElementById("mobile-nav"),
    serverStatus: document.getElementById("server-status"),

    // Calculator Form
    form: document.getElementById("gp-form"),
    inputA: document.getElementById("input-a"),
    inputR: document.getElementById("input-r"),
    inputN: document.getElementById("input-n"),
    errorA: document.getElementById("error-a"),
    errorR: document.getElementById("error-r"),
    errorN: document.getElementById("error-n"),
    formAlert: document.getElementById("form-alert"),
    btnCalculate: document.getElementById("btn-calculate"),
    btnReset: document.getElementById("btn-reset"),

    // Result Panel
    resultStatusBadge: document.getElementById("result-status-badge"),
    resultPlaceholder: document.getElementById("result-placeholder"),
    resultContent: document.getElementById("result-content"),
    resultTermLabel: document.getElementById("result-term-label"),
    resultBehaviorTag: document.getElementById("result-behavior-tag"),
    resultFinalValue: document.getElementById("result-final-value"),
    resultInputs: document.getElementById("result-inputs"),
    resultFormula: document.getElementById("result-formula"),
    resultSubstitution: document.getElementById("result-substitution"),
    resultExponent: document.getElementById("result-exponent"),
    resultPower: document.getElementById("result-power"),
    resultFinalEq: document.getElementById("result-final-eq"),

    // Automatic Solution Panel (Calculator Page)
    calcSolutionSection: document.getElementById("calc-solution-section"),
    solutionSubtitle: document.getElementById("solution-subtitle"),
    solutionRecordBadge: document.getElementById("solution-record-badge"),
    calcStepsList: document.getElementById("calc-steps-list"),
    calcGraphCaption: document.getElementById("calc-graph-caption"),
    calcGraphContainer: document.getElementById("calc-graph-container"),

    // Steps View
    stepsViewContext: document.getElementById("steps-view-context"),
    stepsEmpty: document.getElementById("steps-empty"),
    stepsContent: document.getElementById("steps-content"),
    stepsValA: document.getElementById("steps-val-a"),
    stepsValR: document.getElementById("steps-val-r"),
    stepsValN: document.getElementById("steps-val-n"),
    stepsValResult: document.getElementById("steps-val-result"),
    stepsSourceBadge: document.getElementById("steps-source-badge"),
    stepsPageList: document.getElementById("steps-page-list"),
    stepsBehaviorBadge: document.getElementById("steps-behavior-badge"),
    stepsGraphContainer: document.getElementById("steps-graph-container"),
    stepsBehaviorDesc: document.getElementById("steps-behavior-desc"),

    // History View
    historySearch: document.getElementById("history-search"),
    historyFilter: document.getElementById("history-filter"),
    historyCount: document.getElementById("history-count"),
    historyError: document.getElementById("history-error"),
    historyTbody: document.getElementById("history-tbody"),
    btnRefreshHistory: document.getElementById("btn-refresh-history"),
    btnClearHistory: document.getElementById("btn-clear-history"),

    // Modal & Toast
    confirmModal: document.getElementById("confirm-modal"),
    modalCancel: document.getElementById("modal-cancel"),
    modalConfirm: document.getElementById("modal-confirm"),
    toast: document.getElementById("toast"),
  };

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 3200);
  }

  function formatTimestamp(isoString) {
    if (!isoString) return "—";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return isoString;
    }
    try {
      return new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(date);
    } catch {
      return date.toLocaleString();
    }
  }

  function renderStepEquationHtml(step) {
    const sub = escapeHtml(step.lhs_sub ?? "n");
    const parts = step.rhs_parts || {};

    switch (parts.type) {
      case "general":
        return `a<sub>n</sub> = a &times; r<sup>(n &minus; 1)</sup>`;
      case "substitute":
        return `a<sub>${sub}</sub> = ${escapeHtml(parts.a)} &times; ${escapeHtml(parts.r)}<sup>(${escapeHtml(parts.n)} &minus; 1)</sup>`;
      case "exponent":
        return `a<sub>${sub}</sub> = ${escapeHtml(parts.a)} &times; ${escapeHtml(parts.r)}<sup>${escapeHtml(parts.exp)}</sup>`;
      case "power":
        return `a<sub>${sub}</sub> = ${escapeHtml(parts.a)} &times; ${escapeHtml(parts.power)}`;
      case "final":
        return `a<sub>${sub}</sub> = ${escapeHtml(parts.result)}`;
      default:
        return escapeHtml(step.expression || "");
    }
  }

  function renderStepsIntoList(listElement, steps) {
    if (!listElement) return;
    if (!Array.isArray(steps) || steps.length === 0) {
      listElement.innerHTML = "";
      return;
    }

    listElement.innerHTML = steps
      .map((step) => {
        const isFinal = step.step_number === 5;
        return `
          <li class="step-card${isFinal ? " is-final" : ""}">
            <div class="step-num" aria-hidden="true">${escapeHtml(step.step_number)}</div>
            <div class="step-body">
              <div class="step-header">
                <span class="step-title">Step ${escapeHtml(step.step_number)}: ${escapeHtml(step.title)}</span>
              </div>
              <p class="step-desc">${escapeHtml(step.description)}</p>
              <div class="step-equation">${renderStepEquationHtml(step)}</div>
            </div>
          </li>
        `;
      })
      .join("");
  }

  function formatAxisTick(value) {
    if (value === 0) return "0";
    const abs = Math.abs(value);
    if (abs >= 1e5 || (abs > 0 && abs < 1e-3)) {
      return value.toExponential(1).replace("+", "");
    }
    const rounded = Number(value.toPrecision(4));
    return String(rounded);
  }

  /**
   * Render a crisp Slate-toned SVG progression plot for sequence points returned by Flask.
   * Uses strictly Slate & White tokens (#0F172A, #334155, #475569, #64748B, #CBD5E1, #E2E8F0).
   */
  function renderProgressionChart(container, sequencePoints, height = 240) {
    if (!container) return;

    const validPoints = (sequencePoints || []).filter(
      (pt) => typeof pt.numeric === "number" && Number.isFinite(pt.numeric)
    );

    if (validPoints.length === 0) {
      container.innerHTML = `
        <div class="chart-fallback">
          Sequence magnitude exceeds standard graphical plotting range. Refer to the exact numerical steps.
        </div>
      `;
      return;
    }

    const width = 440;
    const padLeft = 58;
    const padRight = 24;
    const padTop = 28;
    const padBottom = 38;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const yValues = validPoints.map((p) => p.numeric);
    let minY = Math.min(...yValues);
    let maxY = Math.max(...yValues);

    if (minY > 0) minY = 0;
    if (maxY < 0) maxY = 0;

    if (minY === maxY) {
      const delta = minY === 0 ? 1 : Math.abs(minY) * 0.5;
      minY -= delta;
      maxY += delta;
    } else {
      const span = maxY - minY;
      maxY += span * 0.1;
      if (minY < 0) minY -= span * 0.1;
    }

    const scaleX = (idx) => {
      if (validPoints.length === 1) return padLeft + plotW / 2;
      return padLeft + (idx / (validPoints.length - 1)) * plotW;
    };

    const scaleY = (val) => {
      return padTop + ((maxY - val) / (maxY - minY)) * plotH;
    };

    const zeroY = scaleY(0);
    const tickCount = 4;
    const gridLines = [];
    for (let i = 0; i <= tickCount; i += 1) {
      const ratio = i / tickCount;
      const yVal = maxY - ratio * (maxY - minY);
      const yPos = padTop + ratio * plotH;
      gridLines.push(`
        <line x1="${padLeft}" y1="${yPos.toFixed(1)}" x2="${width - padRight}" y2="${yPos.toFixed(1)}" stroke="#E2E8F0" stroke-width="1" stroke-dasharray="3 3" />
        <text x="${padLeft - 8}" y="${(yPos + 3.5).toFixed(1)}" fill="#64748B" font-family="JetBrains Mono, monospace" font-size="10" text-anchor="end">${escapeHtml(formatAxisTick(yVal))}</text>
      `);
    }

    const coords = validPoints.map((pt, idx) => ({
      ...pt,
      x: scaleX(idx),
      y: scaleY(pt.numeric),
    }));

    const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");

    const stems = coords
      .map(
        (c) => `
        <line x1="${c.x.toFixed(1)}" y1="${zeroY.toFixed(1)}" x2="${c.x.toFixed(1)}" y2="${c.y.toFixed(1)}" stroke="#CBD5E1" stroke-width="1" stroke-dasharray="2 2" />
      `
      )
      .join("");

    // Avoid overlapping x-axis labels if there are many points
    const labelStride = coords.length > 8 ? 2 : 1;

    const markers = coords
      .map((c, idx) => {
        const isTarget = Boolean(c.is_target);
        const radius = isTarget ? 5.5 : 3.8;
        const fill = isTarget ? "#0F172A" : "#FFFFFF";
        const stroke = isTarget ? "#334155" : "#475569";
        const strokeW = isTarget ? 2.5 : 2;
        const showXLabel = idx % labelStride === 0 || idx === coords.length - 1;
        const shortVal = c.value.length > 12 ? `${c.value.slice(0, 11)}…` : c.value;
        const labelY = c.y < padTop + 18 ? c.y + 16 : c.y - 10;

        return `
          <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}">
            <title>n=${escapeHtml(c.k)}: ${escapeHtml(c.value)}</title>
          </circle>
          ${
            isTarget
              ? `<text x="${Math.min(c.x, width - padRight - 14).toFixed(1)}" y="${labelY.toFixed(1)}" fill="#0F172A" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="600" text-anchor="${c.x > width - 80 ? "end" : "middle"}">${escapeHtml(shortVal)}</text>`
              : ""
          }
          ${
            showXLabel
              ? `<text x="${c.x.toFixed(1)}" y="${height - 12}" fill="${isTarget ? "#0F172A" : "#64748B"}" font-family="JetBrains Mono, monospace" font-size="10" font-weight="${isTarget ? "600" : "400"}" text-anchor="middle">n=${escapeHtml(c.k)}</text>`
              : ""
          }
        `;
      })
      .join("");

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="chart-svg" role="img" aria-label="Geometric progression sequence plot">
        ${gridLines.join("")}
        <line x1="${padLeft}" y1="${padTop}" x2="${padLeft}" y2="${height - padBottom}" stroke="#94A3B8" stroke-width="1.2" />
        <line x1="${padLeft}" y1="${zeroY.toFixed(1)}" x2="${width - padRight}" y2="${zeroY.toFixed(1)}" stroke="#64748B" stroke-width="1.2" />
        ${stems}
        ${
          coords.length > 1
            ? `<polyline points="${polylinePoints}" fill="none" stroke="#475569" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`
            : ""
        }
        ${markers}
      </svg>
    `;
  }

  // -------------------------------------------------------------------------
  // Navigation & Routing
  // -------------------------------------------------------------------------

  function navigate(route, updateHash = true) {
    const target = VALID_ROUTES.includes(route) ? route : "home";
    state.currentRoute = target;

    els.views.forEach((view) => {
      const isMatch = view.id === `view-${target}`;
      view.hidden = !isMatch;
      view.classList.toggle("is-active", isMatch);
    });

    const syncActive = (nodes) => {
      nodes.forEach((node) => {
        node.classList.toggle("is-active", node.dataset.route === target);
      });
    };

    syncActive(els.navLinks);
    syncActive(els.mobileNavLinks);
    syncActive(els.footerLinks);

    // Close mobile menu after navigating
    if (els.mobileNav && !els.mobileNav.hidden) {
      els.mobileNav.hidden = true;
      els.mobileMenuToggle.setAttribute("aria-expanded", "false");
    }

    if (updateHash && window.location.hash !== `#${target}`) {
      history.replaceState(null, "", `#${target}`);
    }

    if (target === "history") {
      fetchHistory();
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // -------------------------------------------------------------------------
  // Server Health Check (Authentic Status Only)
  // -------------------------------------------------------------------------

  function setServerStatus(mode, text) {
    if (!els.serverStatus) return;
    els.serverStatus.classList.remove("status-checking", "status-online", "status-offline");
    els.serverStatus.classList.add(`status-${mode}`);
    const label = els.serverStatus.querySelector(".status-label");
    if (label) label.textContent = text;
  }

  async function checkServerHealth() {
    try {
      const res = await fetch("/api/health", {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        setServerStatus("offline", `Server Error (${res.status})`);
        return false;
      }
      const data = await res.json();
      if (data && data.status === "ok") {
        setServerStatus("online", "Server Online");
        return true;
      }
      setServerStatus("offline", "Server Degraded");
      return false;
    } catch {
      setServerStatus("offline", "Server Offline");
      return false;
    }
  }

  // -------------------------------------------------------------------------
  // Calculator Validation & API Execution
  // -------------------------------------------------------------------------

  function isValidRealOrFraction(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return false;
    if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(trimmed)) return true;
    if (/^[+-]?\d+\s*\/\s*[+-]?\d+$/.test(trimmed)) {
      const denom = Number(trimmed.split("/")[1].trim());
      return denom !== 0;
    }
    return false;
  }

  function setFieldError(inputEl, errorEl, message) {
    if (message) {
      inputEl.classList.add("is-invalid");
      errorEl.textContent = message;
      errorEl.hidden = false;
    } else {
      inputEl.classList.remove("is-invalid");
      errorEl.textContent = "";
      errorEl.hidden = true;
    }
  }

  function clearFormAlerts() {
    setFieldError(els.inputA, els.errorA, "");
    setFieldError(els.inputR, els.errorR, "");
    setFieldError(els.inputN, els.errorN, "");
    els.formAlert.hidden = true;
    els.formAlert.textContent = "";
  }

  function validateCalculatorInputs() {
    clearFormAlerts();
    let valid = true;

    const aVal = els.inputA.value.trim();
    const rVal = els.inputR.value.trim();
    const nVal = els.inputN.value.trim();

    if (!aVal) {
      setFieldError(els.inputA, els.errorA, "Enter a value for the first term (a).");
      valid = false;
    } else if (!isValidRealOrFraction(aVal)) {
      setFieldError(els.inputA, els.errorA, "Enter a valid number or fraction (e.g., 2, -3.5, or 1/2).");
      valid = false;
    }

    if (!rVal) {
      setFieldError(els.inputR, els.errorR, "Enter a value for the common ratio (r).");
      valid = false;
    } else if (!isValidRealOrFraction(rVal)) {
      setFieldError(els.inputR, els.errorR, "Enter a valid number or fraction (e.g., 2, 0.5, or -1/2).");
      valid = false;
    }

    if (!nVal) {
      setFieldError(els.inputN, els.errorN, "Enter a positive integer for position (n).");
      valid = false;
    } else if (!/^\d+$/.test(nVal)) {
      setFieldError(els.inputN, els.errorN, "Position (n) must be a positive whole integer.");
      valid = false;
    } else {
      const parsedN = Number(nVal);
      if (parsedN < 1 || parsedN > MAX_POSITION) {
        setFieldError(els.inputN, els.errorN, `Position (n) must be between 1 and ${MAX_POSITION}.`);
        valid = false;
      }
    }

    return valid ? { a: aVal, r: rVal, n: Number(nVal) } : null;
  }

  function renderCalculatorResult(payload) {
    const derivation = payload.derivation;
    const recordId = payload.id;

    // Update Result Panel
    els.resultPlaceholder.hidden = true;
    els.resultContent.hidden = false;
    els.resultStatusBadge.textContent = "Computed & Saved";

    els.resultTermLabel.innerHTML = `Final Nth Term (a<sub>${escapeHtml(derivation.position)}</sub>)`;
    els.resultBehaviorTag.textContent = derivation.behavior?.label || "Geometric Progression";
    els.resultFinalValue.textContent = derivation.nth_term;

    els.resultInputs.textContent = `a = ${derivation.first_term}, r = ${derivation.common_ratio}, n = ${derivation.position}`;
    els.resultFormula.innerHTML = `a<sub>n</sub> = a &times; r<sup>(n &minus; 1)</sup>`;
    els.resultSubstitution.innerHTML = renderStepEquationHtml(derivation.steps[1]);
    els.resultExponent.innerHTML = renderStepEquationHtml(derivation.steps[2]);
    els.resultPower.innerHTML = renderStepEquationHtml(derivation.steps[3]);
    els.resultFinalEq.innerHTML = renderStepEquationHtml(derivation.steps[4]);

    // Update Automatic Step-by-Step Solution Panel below calculator
    els.calcSolutionSection.hidden = false;
    els.solutionSubtitle.textContent = `Complete derivation for a = ${derivation.first_term}, r = ${derivation.common_ratio}, n = ${derivation.position}.`;
    els.solutionRecordBadge.textContent = recordId ? `Record #${recordId}` : "Derived";
    renderStepsIntoList(els.calcStepsList, derivation.steps);
    els.calcGraphCaption.textContent = `a = ${derivation.first_term}, r = ${derivation.common_ratio}`;
    renderProgressionChart(els.calcGraphContainer, derivation.sequence, 235);

    // Sync Dedicated Steps View
    setActiveStepsDerivation(derivation, recordId ? `Record #${recordId}` : "Latest", recordId);
  }

  function setActiveStepsDerivation(derivation, sourceLabel, recordId = null) {
    state.activeDerivation = derivation;
    state.activeSourceLabel = sourceLabel;
    state.activeRecordId = recordId;

    if (!derivation) {
      els.stepsEmpty.hidden = false;
      els.stepsContent.hidden = true;
      els.stepsViewContext.textContent = "Complete five-step algebraic breakdown and visual progression sequence.";
      return;
    }

    els.stepsEmpty.hidden = true;
    els.stepsContent.hidden = false;
    els.stepsViewContext.textContent = `Inspecting five-step mathematical derivation for a = ${derivation.first_term}, r = ${derivation.common_ratio}, n = ${derivation.position}.`;

    els.stepsValA.textContent = derivation.first_term;
    els.stepsValR.textContent = derivation.common_ratio;
    els.stepsValN.textContent = String(derivation.position);
    els.stepsValResult.textContent = derivation.nth_term;
    els.stepsSourceBadge.textContent = sourceLabel;
    els.stepsBehaviorBadge.textContent = derivation.behavior?.label || "Sequence";
    els.stepsBehaviorDesc.textContent = derivation.behavior?.description || "";

    renderStepsIntoList(els.stepsPageList, derivation.steps);
    renderProgressionChart(els.stepsGraphContainer, derivation.sequence, 290);
  }

  async function handleCalculateSubmit(event) {
    event.preventDefault();
    const values = validateCalculatorInputs();
    if (!values) return;

    const btnLabel = els.btnCalculate.querySelector(".btn-label");
    els.btnCalculate.disabled = true;
    if (btnLabel) btnLabel.textContent = "Calculating...";
    els.resultStatusBadge.textContent = "Calculating...";

    try {
      const response = await fetch("/api/calculate", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(values),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data || data.status !== "success") {
        const message = (data && data.error) || `Server returned HTTP ${response.status}.`;
        els.formAlert.textContent = message;
        els.formAlert.hidden = false;
        els.resultStatusBadge.textContent = "Error";
        return;
      }

      setServerStatus("online", "Server Online");
      renderCalculatorResult(data);
      showToast(`Calculated a${data.derivation.position} = ${data.derivation.nth_term}`);
    } catch {
      els.formAlert.textContent = "Unable to reach the Flask server. Verify the server is running and try again.";
      els.formAlert.hidden = false;
      els.resultStatusBadge.textContent = "Offline";
      setServerStatus("offline", "Server Offline");
    } finally {
      els.btnCalculate.disabled = false;
      if (btnLabel) btnLabel.textContent = "Calculate";
    }
  }

  function handleResetCalculator() {
    els.form.reset();
    clearFormAlerts();
    els.resultPlaceholder.hidden = false;
    els.resultContent.hidden = true;
    els.resultStatusBadge.textContent = "Ready";
    els.calcSolutionSection.hidden = true;
    els.inputA.focus();
  }

  // -------------------------------------------------------------------------
  // History API & Table Rendering
  // -------------------------------------------------------------------------

  async function fetchHistory() {
    const search = els.historySearch ? els.historySearch.value.trim() : "";
    const filter = els.historyFilter ? els.historyFilter.value : "all";

    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (filter && filter !== "all") params.set("filter", filter);

    const url = params.toString() ? `/api/history?${params.toString()}` : "/api/history";

    els.historyError.hidden = true;
    els.historyError.textContent = "";

    try {
      const response = await fetch(url, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data || data.status !== "success") {
        const msg = (data && data.error) || `Unable to load history (HTTP ${response.status}).`;
        els.historyError.textContent = msg;
        els.historyError.hidden = false;
        return;
      }

      setServerStatus("online", "Server Online");
      state.historyRecords = data.history || [];
      renderHistoryTable(state.historyRecords);
    } catch {
      els.historyError.textContent = "Unable to fetch calculation history. Check that the Flask server is running.";
      els.historyError.hidden = false;
      setServerStatus("offline", "Server Offline");
    }
  }

  function renderHistoryTable(records) {
    const count = records.length;
    els.historyCount.textContent = `${count} ${count === 1 ? "record" : "records"}`;
    els.btnClearHistory.disabled = count === 0 && !els.historySearch.value.trim() && els.historyFilter.value === "all";

    if (count === 0) {
      const isFiltered = Boolean(els.historySearch.value.trim()) || els.historyFilter.value !== "all";
      els.historyTbody.innerHTML = `
        <tr>
          <td colspan="7" class="table-empty-cell">
            ${
              isFiltered
                ? "No saved calculations match your current search or filter."
                : "No calculations recorded yet. Perform a calculation to populate your history."
            }
          </td>
        </tr>
      `;
      return;
    }

    els.historyTbody.innerHTML = records
      .map(
        (rec) => `
        <tr data-record-id="${escapeHtml(rec.id)}">
          <td class="cell-id math-mono">#${escapeHtml(rec.id)}</td>
          <td class="math-mono">${escapeHtml(rec.first_term)}</td>
          <td class="math-mono">${escapeHtml(rec.common_ratio)}</td>
          <td class="math-mono">${escapeHtml(rec.position)}</td>
          <td class="cell-result math-mono">${escapeHtml(rec.nth_term)}</td>
          <td class="cell-date">${escapeHtml(formatTimestamp(rec.created_at))}</td>
          <td class="cell-actions">
            <div class="row-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-action="inspect" data-id="${escapeHtml(rec.id)}">
                Inspect
              </button>
              <button type="button" class="btn btn-danger-outline btn-sm" data-action="delete" data-id="${escapeHtml(rec.id)}">
                Delete
              </button>
            </div>
          </td>
        </tr>
      `
      )
      .join("");
  }

  async function inspectHistoryRecord(recordId) {
    try {
      const response = await fetch(`/api/history/${encodeURIComponent(recordId)}`, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data || data.status !== "success" || !data.record?.derivation) {
        showToast((data && data.error) || "Unable to inspect calculation record.");
        return;
      }

      setActiveStepsDerivation(data.record.derivation, `Saved Record #${recordId}`, recordId);
      navigate("steps");
    } catch {
      showToast("Unable to reach server to inspect this record.");
    }
  }

  async function deleteHistoryRecord(recordId) {
    try {
      const response = await fetch(`/api/history/${encodeURIComponent(recordId)}`, {
        method: "DELETE",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data || data.status !== "success") {
        showToast((data && data.error) || "Unable to delete calculation record.");
        return;
      }

      showToast(`Deleted calculation #${recordId}.`);
      fetchHistory();
    } catch {
      showToast("Unable to reach server to delete record.");
    }
  }

  function openClearModal() {
    els.confirmModal.hidden = false;
    els.modalCancel.focus();
  }

  function closeClearModal() {
    els.confirmModal.hidden = true;
  }

  async function confirmClearHistory() {
    els.modalConfirm.disabled = true;
    try {
      const response = await fetch("/api/history", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data || data.status !== "success") {
        showToast((data && data.error) || "Unable to clear history.");
        return;
      }

      closeClearModal();
      showToast(data.message || "Calculation history cleared.");
      fetchHistory();
    } catch {
      showToast("Unable to reach server to clear history.");
    } finally {
      els.modalConfirm.disabled = false;
    }
  }

  // -------------------------------------------------------------------------
  // Event Binding & Bootstrapping
  // -------------------------------------------------------------------------

  function bindEvents() {
    els.routeTriggers.forEach((trigger) => {
      trigger.addEventListener("click", (e) => {
        if (trigger.tagName === "A") e.preventDefault();
        navigate(trigger.dataset.route);
      });
    });

    if (els.mobileMenuToggle) {
      els.mobileMenuToggle.addEventListener("click", () => {
        const isHidden = els.mobileNav.hidden;
        els.mobileNav.hidden = !isHidden;
        els.mobileMenuToggle.setAttribute("aria-expanded", String(isHidden));
      });
    }

    if (els.form) {
      els.form.addEventListener("submit", handleCalculateSubmit);
    }

    if (els.btnReset) {
      els.btnReset.addEventListener("click", handleResetCalculator);
    }

    [els.inputA, els.inputR, els.inputN].forEach((input) => {
      if (!input) return;
      input.addEventListener("input", () => {
        input.classList.remove("is-invalid");
        const errEl = document.getElementById(`error-${input.name}`);
        if (errEl) {
          errEl.hidden = true;
          errEl.textContent = "";
        }
      });
    });

    if (els.historySearch) {
      els.historySearch.addEventListener("input", () => {
        clearTimeout(state.searchTimer);
        state.searchTimer = setTimeout(fetchHistory, 220);
      });
    }

    if (els.historyFilter) {
      els.historyFilter.addEventListener("change", fetchHistory);
    }

    if (els.btnRefreshHistory) {
      els.btnRefreshHistory.addEventListener("click", () => {
        fetchHistory();
        showToast("History refreshed.");
      });
    }

    if (els.btnClearHistory) {
      els.btnClearHistory.addEventListener("click", openClearModal);
    }

    if (els.historyTbody) {
      els.historyTbody.addEventListener("click", (event) => {
        const btn = event.target.closest("button[data-action]");
        if (!btn) return;
        const { action, id } = btn.dataset;
        if (action === "inspect") {
          inspectHistoryRecord(id);
        } else if (action === "delete") {
          deleteHistoryRecord(id);
        }
      });
    }

    if (els.modalCancel) {
      els.modalCancel.addEventListener("click", closeClearModal);
    }
    if (els.modalConfirm) {
      els.modalConfirm.addEventListener("click", confirmClearHistory);
    }
    if (els.confirmModal) {
      els.confirmModal.addEventListener("click", (event) => {
        if (event.target === els.confirmModal) closeClearModal();
      });
    }

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !els.confirmModal.hidden) {
        closeClearModal();
      }
    });

    window.addEventListener("hashchange", () => {
      const hashRoute = window.location.hash.replace(/^#/, "");
      if (VALID_ROUTES.includes(hashRoute) && hashRoute !== state.currentRoute) {
        navigate(hashRoute, false);
      }
    });
  }

  function init() {
    bindEvents();
    const initialRoute = window.location.hash.replace(/^#/, "");
    navigate(VALID_ROUTES.includes(initialRoute) ? initialRoute : "home", false);
    checkServerHealth();
    setInterval(checkServerHealth, 30000);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
