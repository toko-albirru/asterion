"use strict";
(() => {
  // src/combobox.ts
  var COLUMN_TO_POS_NEG = {
    AIRSPACE_OPACITY: {
      positive: "airspace opacity",
      negative: "no evidence of airspace disease"
    },
    PNEUMOTHORAX: {
      positive: "small pneumothorax",
      negative: "no pneumothorax"
    },
    EFFUSION: {
      positive: "large pleural effusion",
      negative: "no pleural effusion"
    },
    PULMONARY_EDEMA: {
      positive: "moderate pulmonary edema",
      negative: "no pulmonary edema"
    },
    FRACTURE: {
      positive: "fracture",
      negative: "no fracture"
    },
    CONSOLIDATION: {
      positive: "consolidation",
      negative: "no consolidation"
    },
    ATELECTASIS: {
      positive: "atelectasis",
      negative: "normal study"
    }
  };
  var POSITIVE_SEARCH_IDS = [
    "positive-prompt-select-search",
    "pos-prompt-search"
  ];
  var NEGATIVE_SEARCH_IDS = [
    "negative-prompt-select-search",
    "neg-prompt-search"
  ];
  var DEFAULT_PLACEHOLDER = "Search or type a custom prompt";
  var comboControllers = /* @__PURE__ */ new WeakMap();
  var activeControllers = /* @__PURE__ */ new Set();
  function findPromptSearchInput(candidateIds) {
    for (const id of candidateIds) {
      const el = document.getElementById(id);
      if (el instanceof HTMLInputElement) {
        return el;
      }
    }
    return null;
  }
  function getVisibleListItems(dropdownList) {
    const visible = [];
    for (const child of dropdownList.children) {
      if (child instanceof HTMLLIElement && child.style.display !== "none") {
        visible.push(child);
      }
    }
    return visible;
  }
  function setActiveItem(visibleItems, activeIndex) {
    for (let i = 0; i < visibleItems.length; i++) {
      const item = visibleItems[i];
      if (!item) {
        continue;
      }
      const isActive = i === activeIndex;
      item.classList.toggle("active", isActive);
      item.setAttribute("aria-selected", String(isActive));
    }
  }
  function resolveDropdownList(comboBox, dropdownListId) {
    if (dropdownListId) {
      return document.getElementById(dropdownListId);
    }
    const list = comboBox.querySelector(".dropdown-list");
    return list instanceof HTMLElement ? list : null;
  }
  function buildPlaceholder(selectField) {
    if (selectField instanceof HTMLSelectElement) {
      const firstOptionText = selectField.options[0]?.textContent?.trim() ?? "";
      if (/^select\s+/i.test(firstOptionText)) {
        return firstOptionText.replace(/^select\s+/i, "Search or type ");
      }
    }
    return DEFAULT_PLACEHOLDER;
  }
  function setupComboBox(id, items, dropdownListId) {
    const selectField = document.getElementById(id);
    if (!selectField) {
      return;
    }
    const parentEl = selectField.parentElement;
    if (!parentEl) {
      return;
    }
    const resolvedList = resolveDropdownList(parentEl, dropdownListId);
    if (!resolvedList) {
      return;
    }
    const comboBox = parentEl;
    const dropdownList = resolvedList;
    const previousController = comboControllers.get(comboBox);
    if (previousController) {
      previousController.abort();
      activeControllers.delete(previousController);
    }
    const existingSearch = document.getElementById(`${id}-search`);
    if (existingSearch && existingSearch.parentElement === comboBox) {
      existingSearch.remove();
    }
    dropdownList.replaceChildren();
    const controller = new AbortController();
    const { signal } = controller;
    comboControllers.set(comboBox, controller);
    activeControllers.add(controller);
    selectField.classList.add("hidden");
    dropdownList.setAttribute("role", "listbox");
    const searchInput = document.createElement("input");
    searchInput.type = "text";
    searchInput.id = `${id}-search`;
    searchInput.autocomplete = "off";
    searchInput.placeholder = buildPlaceholder(selectField);
    searchInput.classList.add("search-input");
    searchInput.setAttribute("role", "combobox");
    searchInput.setAttribute("aria-autocomplete", "list");
    searchInput.setAttribute("aria-haspopup", "listbox");
    searchInput.setAttribute("aria-expanded", "false");
    if (dropdownList.id) {
      searchInput.setAttribute("aria-controls", dropdownList.id);
    }
    comboBox.insertBefore(searchInput, selectField);
    let activeIndex = -1;
    function applyFilter(rawQuery) {
      const filterValue = rawQuery.toLowerCase();
      for (const child of dropdownList.children) {
        if (!(child instanceof HTMLLIElement)) {
          continue;
        }
        const text = (child.textContent ?? "").toLowerCase();
        child.style.display = text.includes(filterValue) ? "block" : "none";
        child.classList.remove("active");
        child.setAttribute("aria-selected", "false");
      }
      activeIndex = -1;
    }
    function closeDropdown(restoreFocus = false) {
      dropdownList.classList.remove("show");
      searchInput.setAttribute("aria-expanded", "false");
      setActiveItem(getVisibleListItems(dropdownList), -1);
      activeIndex = -1;
      if (restoreFocus) {
        searchInput.focus();
      }
    }
    function openDropdown(filterQuery) {
      dropdownList.classList.add("show");
      searchInput.setAttribute("aria-expanded", "true");
      if (filterQuery !== void 0) {
        applyFilter(filterQuery);
      }
    }
    function selectOption(option) {
      searchInput.value = option;
      if (selectField instanceof HTMLSelectElement) {
        selectField.value = option;
      }
      searchInput.dispatchEvent(new Event("change"));
      closeDropdown(false);
      comboBox.classList.toggle("filled", Boolean(option.trim()));
    }
    function moveHighlight(delta) {
      const visible = getVisibleListItems(dropdownList);
      if (visible.length === 0) {
        activeIndex = -1;
        return;
      }
      if (activeIndex < 0) {
        activeIndex = delta > 0 ? 0 : visible.length - 1;
      } else {
        activeIndex = (activeIndex + delta + visible.length) % visible.length;
      }
      setActiveItem(visible, activeIndex);
    }
    for (const option of items) {
      const li = document.createElement("li");
      li.textContent = option;
      li.style.display = "block";
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");
      li.addEventListener(
        "click",
        () => {
          selectOption(option);
        },
        { signal }
      );
      dropdownList.appendChild(li);
    }
    searchInput.addEventListener(
      "click",
      () => {
        if (!dropdownList.classList.contains("show")) {
          openDropdown("");
        }
      },
      { signal }
    );
    searchInput.addEventListener(
      "input",
      () => {
        openDropdown(searchInput.value);
        comboBox.classList.toggle("filled", Boolean(searchInput.value.trim()));
      },
      { signal }
    );
    searchInput.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          if (!dropdownList.classList.contains("show")) {
            openDropdown("");
          }
          moveHighlight(1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          if (!dropdownList.classList.contains("show")) {
            openDropdown("");
          }
          moveHighlight(-1);
        } else if (event.key === "Enter") {
          if (!dropdownList.classList.contains("show")) {
            return;
          }
          event.preventDefault();
          const visible = getVisibleListItems(dropdownList);
          const chosen = activeIndex >= 0 ? visible[activeIndex] : void 0;
          if (chosen && chosen.textContent !== null) {
            selectOption(chosen.textContent);
          } else {
            closeDropdown(false);
            searchInput.dispatchEvent(new Event("change"));
          }
        } else if (event.key === "Escape") {
          event.preventDefault();
          closeDropdown(true);
        }
      },
      { signal }
    );
    dropdownList.addEventListener(
      "click",
      (event) => {
        event.stopPropagation();
      },
      { signal }
    );
    document.addEventListener(
      "click",
      (event) => {
        if (!comboBox.isConnected) {
          controller.abort();
          activeControllers.delete(controller);
          return;
        }
        if (event.target instanceof Node && !comboBox.contains(event.target)) {
          closeDropdown(false);
        }
      },
      { signal }
    );
    searchInput.addEventListener(
      "change",
      () => {
        comboBox.classList.toggle("filled", Boolean(searchInput.value.trim()));
      },
      { signal }
    );
  }
  function setComboBoxDefault(diagnosis) {
    const posInput = findPromptSearchInput(POSITIVE_SEARCH_IDS);
    const negInput = findPromptSearchInput(NEGATIVE_SEARCH_IDS);
    if (!posInput || !negInput) {
      return;
    }
    const pair = Object.hasOwn(COLUMN_TO_POS_NEG, diagnosis) ? COLUMN_TO_POS_NEG[diagnosis] : void 0;
    if (!pair) {
      posInput.value = "";
      negInput.value = "";
      posInput.dispatchEvent(new Event("change"));
      negInput.dispatchEvent(new Event("change"));
      return;
    }
    posInput.value = pair.positive;
    negInput.value = pair.negative;
    posInput.dispatchEvent(new Event("change"));
    negInput.dispatchEvent(new Event("change"));
  }
  function getSelectedPrompts() {
    const posInput = findPromptSearchInput(POSITIVE_SEARCH_IDS);
    const negInput = findPromptSearchInput(NEGATIVE_SEARCH_IDS);
    return {
      positive: posInput?.value.trim() ?? "",
      negative: negInput?.value.trim() ?? ""
    };
  }
  function disposeComboBoxes() {
    for (const controller of activeControllers) {
      controller.abort();
    }
    activeControllers.clear();
  }

  // src/ml_metrics.ts
  function computeRocData(scoresAndLabels) {
    if (scoresAndLabels.length === 0) {
      return [];
    }
    const sorted = [...scoresAndLabels].sort((a, b) => b.score - a.score);
    let totalPositives = 0;
    for (const entry of sorted) {
      if (entry.label === 1) {
        totalPositives++;
      }
    }
    const totalNegatives = sorted.length - totalPositives;
    let tp = 0;
    let fp = 0;
    const rocData = [];
    for (let i = 0; i < sorted.length; i++) {
      const current = sorted[i];
      if (current == null) {
        continue;
      }
      if (current.label === 1) {
        tp++;
      } else {
        fp++;
      }
      const next = sorted[i + 1];
      if (next == null || next.score !== current.score) {
        const tpr = totalPositives > 0 ? tp / totalPositives : 0;
        const fpr = totalNegatives > 0 ? fp / totalNegatives : 0;
        rocData.push({ x: fpr, y: tpr, threshold: current.score });
      }
    }
    rocData.sort((a, b) => a.threshold - b.threshold);
    return rocData;
  }
  function computeAuc(rocData) {
    const firstPoint = rocData[0];
    if (firstPoint == null) {
      return 0;
    }
    let auc = 0;
    let previousPoint = firstPoint;
    for (let i = 1; i < rocData.length; i++) {
      const currentPoint = rocData[i];
      if (currentPoint == null) {
        continue;
      }
      const heightAverage = (currentPoint.y + previousPoint.y) / 2;
      const width = previousPoint.x - currentPoint.x;
      auc += heightAverage * width;
      previousPoint = currentPoint;
    }
    auc += previousPoint.y / 2 * previousPoint.x;
    return auc;
  }
  function findClosestRocData(rocData, targetThreshold) {
    const firstPoint = rocData[0];
    if (firstPoint == null) {
      return null;
    }
    if (targetThreshold < firstPoint.threshold) {
      return firstPoint;
    }
    for (let i = 0; i < rocData.length; i++) {
      const current = rocData[i];
      if (current == null) {
        continue;
      }
      const next = rocData[i + 1];
      if (current.threshold <= targetThreshold && (next == null || next.threshold > targetThreshold)) {
        return current;
      }
    }
    return null;
  }

  // src/roc_chart.ts
  var DEFAULT_CANVAS_ID = "rocChart";
  var ROC_PRIMARY_COLOR = "#0B57D0";
  var ROC_POINT_BORDER_COLOR = "#FFFFFF";
  var ROC_HIGHLIGHT_POINT_RADIUS = 7;
  function resolveCanvas(canvas) {
    if (canvas !== void 0) {
      return canvas;
    }
    const el = document.getElementById(DEFAULT_CANVAS_ID);
    return el instanceof HTMLCanvasElement ? el : null;
  }
  function destroyRocChart(state) {
    if (state.rocChart) {
      state.rocChart.destroy();
      state.rocChart = void 0;
    }
  }
  function plotRoc(options) {
    const { state, rocData } = options;
    destroyRocChart(state);
    const ChartCtor = window.Chart;
    if (!ChartCtor) {
      return;
    }
    const canvasEl = resolveCanvas(options.canvas);
    if (!canvasEl) {
      return;
    }
    const ctx = canvasEl.getContext("2d");
    if (!ctx) {
      return;
    }
    const curvePoints = rocData.map((point) => ({
      x: point.x,
      y: point.y
    }));
    const highlightTarget = options.initialPoint ?? rocData[0];
    const highlightPoints = highlightTarget ? [{ x: highlightTarget.x, y: highlightTarget.y }] : [];
    state.rocChart = new ChartCtor(ctx, {
      data: {
        datasets: [
          {
            type: "line",
            label: "ROC Curve",
            data: curvePoints,
            fill: false,
            borderColor: ROC_PRIMARY_COLOR,
            tension: 0
          },
          {
            type: "scatter",
            data: highlightPoints,
            fill: false,
            borderColor: ROC_PRIMARY_COLOR,
            pointRadius: ROC_HIGHLIGHT_POINT_RADIUS,
            pointBackgroundColor: ROC_PRIMARY_COLOR,
            pointBorderColor: ROC_POINT_BORDER_COLOR,
            tension: 0
          }
        ]
      },
      options: {
        maintainAspectRatio: true,
        aspectRatio: 1,
        responsive: true,
        scales: {
          x: {
            type: "linear",
            position: "bottom",
            title: {
              display: true,
              text: "False Positive Rate (1 - Specificity)"
            },
            min: 0,
            max: 1
          },
          y: {
            title: {
              display: true,
              text: "True Positive Rate (Sensitivity)"
            },
            min: 0,
            max: 1
          }
        },
        plugins: {
          legend: {
            display: false
          }
        }
      }
    });
  }
  function highlightRocPoint(state, point) {
    if (!state.rocChart) {
      return;
    }
    const highlightDataset = state.rocChart.data.datasets[1];
    if (!highlightDataset) {
      return;
    }
    highlightDataset.data = [{ x: point.x, y: point.y }];
    state.rocChart.update();
  }

  // src/state.ts
  var DEFAULT_TERMINOLOGY_TAGS = ["absent", "present"];
  var GT_CSS_CLASSES = ["negative", "positive"];
  var AI_CSS_CLASSES = ["ai-negative", "ai-positive"];
  var IMAGES_PER_CONDITION = 40;
  var IMAGES_PER_CLASS = 20;
  function createInitialState() {
    return {
      terminologyTags: DEFAULT_TERMINOLOGY_TAGS,
      threshold: 0.5,
      trainingSetPct: 0.5,
      generalImageEmbArr: [],
      contrastiveImgEmbArr: [],
      base64PngArr: [],
      trainingIndices: [],
      evaluationIndices: [],
      sortedRocData: [],
      model: void 0,
      resultsArr: [],
      loadGeneration: 0,
      runGeneration: 0,
      embeddingsGeneration: void 0,
      isTraining: false,
      rocChart: void 0,
      textEmbeddings: /* @__PURE__ */ new Map()
    };
  }
  var appState = createInitialState();
  function captureRunToken(state) {
    return {
      loadGeneration: state.loadGeneration,
      runGeneration: state.runGeneration
    };
  }
  function isRunCurrent(state, token) {
    return token.loadGeneration === state.loadGeneration && token.runGeneration === state.runGeneration;
  }
  function clearResultState(state) {
    state.sortedRocData = [];
    state.resultsArr = [];
    state.runGeneration += 1;
  }
  function resetDatasetState(state) {
    state.generalImageEmbArr = [];
    state.contrastiveImgEmbArr = [];
    state.base64PngArr = [];
    state.trainingIndices = [];
    state.evaluationIndices = [];
    state.sortedRocData = [];
    if (state.model && !state.isTraining) {
      state.model.dispose();
    }
    state.model = void 0;
    state.resultsArr = [];
    state.trainingSetPct = 0.5;
    state.loadGeneration += 1;
    state.runGeneration += 1;
  }

  // src/utils.ts
  function getApiBaseUrl() {
    return "/demo/cxr";
  }
  function downloadStringAsFile(options) {
    const { content, fileName } = options;
    const mimeType = options.mimeType ?? "text/plain;charset=utf-8";
    const element = document.createElement("a");
    element.setAttribute(
      "href",
      `data:${mimeType},${encodeURIComponent(content)}`
    );
    element.setAttribute("download", fileName);
    element.style.display = "none";
    document.body.appendChild(element);
    try {
      element.click();
    } finally {
      document.body.removeChild(element);
    }
  }
  function base64ToFloats(base64) {
    const binaryString = atob(base64);
    const byteLength = binaryString.length;
    if (byteLength % Float32Array.BYTES_PER_ELEMENT !== 0) {
      throw new RangeError(
        `Decoded base64 byte length (${byteLength}) must be a multiple of ${Float32Array.BYTES_PER_ELEMENT}.`
      );
    }
    const bytes = new Uint8Array(byteLength);
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return Array.from(new Float32Array(bytes.buffer));
  }

  // src/text_embeddings.ts
  function isObjectRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
  function isTextEmbeddingPayload(value) {
    return typeof value === "object" && value !== null && "data" in value && typeof value.data === "string" && "shape" in value && Array.isArray(value.shape) && value.shape.every((dim) => typeof dim === "number") && "dtype" in value && typeof value.dtype === "string";
  }
  function decodeEmbeddingRecord(record) {
    const parsed = /* @__PURE__ */ new Map();
    for (const [key, entry] of Object.entries(record)) {
      if (!isTextEmbeddingPayload(entry)) {
        console.warn(`Unexpected format for key: ${key}. Skipping.`);
        continue;
      }
      const lowerKey = key.toLowerCase();
      if (!parsed.has(lowerKey) || key === lowerKey) {
        parsed.set(lowerKey, base64ToFloats(entry.data));
      }
    }
    return parsed;
  }
  async function loadTextEmbeddings(state, fetchFn) {
    const url = `${getApiBaseUrl()}/get_text_embeddings`;
    const response = fetchFn ? await fetchFn(url) : await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const raw = await response.json();
    if (!isObjectRecord(raw)) {
      throw new Error("Unexpected text embeddings response format.");
    }
    const decoded = decodeEmbeddingRecord(raw);
    state.textEmbeddings = decoded;
    return decoded;
  }
  async function ensureTextEmbeddings(state, prompts, fetchFn) {
    const missing = [];
    const seenMissing = /* @__PURE__ */ new Set();
    for (const rawPrompt of prompts) {
      const trimmed = rawPrompt.trim();
      if (!trimmed) {
        continue;
      }
      const lower = trimmed.toLowerCase();
      if (state.textEmbeddings.has(lower) || seenMissing.has(lower)) {
        continue;
      }
      seenMissing.add(lower);
      missing.push(trimmed);
    }
    if (missing.length === 0) {
      return state.textEmbeddings;
    }
    void fetchFn;
    throw new Error("Prompt buatan sendiri belum tersedia di salinan ini. Pakai prompt bawaan: " + missing.join(", "));
  }
  function cosineSimilarity(vecA, vecB) {
    if (vecA.length !== vecB.length) {
      throw new Error("Vectors must have the same length for cosine similarity.");
    }
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
      const a = vecA[i] ?? 0;
      const b = vecB[i] ?? 0;
      dotProduct += a * b;
      normA += a * a;
      normB += b * b;
    }
    const magA = Math.sqrt(normA);
    const magB = Math.sqrt(normB);
    if (magA === 0 || magB === 0) {
      return 0;
    }
    return dotProduct / (magA * magB);
  }
  function zeroShotScore(imageEmbedding, posEmbedding, negEmbedding) {
    const posCosine = cosineSimilarity(imageEmbedding, posEmbedding);
    const negCosine = cosineSimilarity(imageEmbedding, negEmbedding);
    return posCosine - negCosine;
  }
  function computeSimilarityScores(imageEmbeddings, prompts, textEmbeddings) {
    const { positive, negative } = prompts;
    const posEmbedding = textEmbeddings.get(positive.toLowerCase());
    const negEmbedding = textEmbeddings.get(negative.toLowerCase());
    if (posEmbedding == null || negEmbedding == null) {
      throw new Error(
        `Text embedding not found for either ${positive} or ${negative}`
      );
    }
    return imageEmbeddings.map(
      (imageEmbedding) => zeroShotScore(imageEmbedding, posEmbedding, negEmbedding)
    );
  }

  // src/types/models.ts
  var DIAGNOSIS_CXR14 = [
    "AIRSPACE_OPACITY",
    "ATELECTASIS",
    "CARDIOMEGALY",
    "CONSOLIDATION",
    "EFFUSION",
    "FRACTURE",
    "PNEUMOTHORAX",
    "PULMONARY_EDEMA"
  ];

  // src/ui.ts
  var TOAST_FADE_IN_MS = 10;
  var TOAST_FADE_OUT_MS = 500;
  var DEFAULT_TOAST_DURATION_MS = 3e3;
  var EMPTY_METRIC_PLACEHOLDER = "\u2013";
  var GT_BADGE_TOOLTIP = "Reference label. Click to flip it.";
  var filterControllers = /* @__PURE__ */ new WeakMap();
  function isFilterMode(value) {
    return value === "all" || value === "present" || value === "absent" || value === "disagree";
  }
  function setElementText(id, text) {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = text;
    }
  }
  function countTilesWithClass(gridEl, className) {
    if (!gridEl) {
      return 0;
    }
    let count = 0;
    for (const tile of gridEl.children) {
      if (tile.classList.contains(className)) {
        count += 1;
      }
    }
    return count;
  }
  function countDisagreeingTiles(gridEl) {
    if (!gridEl) {
      return 0;
    }
    const gtNeg = GT_CSS_CLASSES[0];
    const gtPos = GT_CSS_CLASSES[1];
    const aiNeg = AI_CSS_CLASSES[0];
    const aiPos = AI_CSS_CLASSES[1];
    let count = 0;
    for (const tile of gridEl.children) {
      const falsePositive = tile.classList.contains(aiPos) && tile.classList.contains(gtNeg);
      const falseNegative = tile.classList.contains(aiNeg) && tile.classList.contains(gtPos);
      if (falsePositive || falseNegative) {
        count += 1;
      }
    }
    return count;
  }
  function updateGalleryCountsAndDisagree(hasResults) {
    const gridEl = document.getElementById("dicomImage");
    const total = gridEl ? gridEl.children.length : 0;
    const present = countTilesWithClass(gridEl, GT_CSS_CLASSES[1]);
    const absent = total - present;
    setElementText(
      "counts",
      total > 0 ? `${total} images \xB7 ${present} present \xB7 ${absent} absent` : ""
    );
    const filtersEl = document.getElementById("filters");
    const differChip = filtersEl?.querySelector('[data-filter="disagree"]');
    if (differChip instanceof HTMLButtonElement) {
      const differ = countDisagreeingTiles(gridEl);
      differChip.disabled = !hasResults;
      differChip.textContent = hasResults ? `AI differs from label (${differ})` : "AI differs from label";
    }
    if (!hasResults && gridEl?.dataset.filter === "disagree") {
      applyGalleryFilter("all");
    }
  }
  function scrollWindowToTop() {
    try {
      window.scrollTo(0, 0);
    } catch {
    }
  }
  function formatDiagnosisName(diagnosis) {
    const text = diagnosis.replace(/_/g, " ").toLowerCase();
    if (!text) {
      return "";
    }
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  function showToast(message, durationMs = DEFAULT_TOAST_DURATION_MS) {
    let toastContainer = document.getElementById("toast-container");
    if (!toastContainer) {
      toastContainer = document.createElement("div");
      toastContainer.id = "toast-container";
      document.body.appendChild(toastContainer);
    }
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "1";
    }, TOAST_FADE_IN_MS);
    const containerRef = toastContainer;
    setTimeout(() => {
      toast.style.opacity = "0";
      setTimeout(() => {
        if (toast.parentNode === containerRef) {
          containerRef.removeChild(toast);
        }
      }, TOAST_FADE_OUT_MS);
    }, durationMs);
  }
  function setWaiting(isWaiting) {
    const spinnerEl = document.getElementById("spinner");
    if (spinnerEl) {
      spinnerEl.className = isWaiting ? "loader" : "";
    }
    const demoEl = document.getElementById("demo-container");
    if (demoEl) {
      demoEl.classList.toggle("busy", isWaiting);
    }
    updateStepperState({ isBusy: isWaiting });
  }
  function updateBadgeTerminology(badgeEl, isPositive, terminologyTags) {
    badgeEl.textContent = terminologyTags[isPositive ? 1 : 0];
  }
  function updateTerminology(state, input = "") {
    if (input) {
      const prefix = input.toLowerCase();
      state.terminologyTags = [
        `${prefix} ${DEFAULT_TERMINOLOGY_TAGS[0]}`,
        `${prefix} ${DEFAULT_TERMINOLOGY_TAGS[1]}`
      ];
    } else {
      state.terminologyTags = DEFAULT_TERMINOLOGY_TAGS;
    }
    for (let i = 0; i < 2; i++) {
      const gtClass = GT_CSS_CLASSES[i];
      const aiClass = AI_CSS_CLASSES[i];
      const labelText = state.terminologyTags[i];
      if (gtClass === void 0 || aiClass === void 0 || labelText === void 0) {
        continue;
      }
      for (const badgeEl of document.querySelectorAll(`.${gtClass} .badge.gt`)) {
        badgeEl.textContent = labelText;
      }
      for (const badgeEl of document.querySelectorAll(`.${aiClass} .badge.ai`)) {
        badgeEl.textContent = labelText;
      }
    }
  }
  function updateTrainingSetDisplay(state, totalImages) {
    const displayEl = document.getElementById("trainingSetPctShow");
    if (!displayEl) {
      return;
    }
    const pct = Math.round(state.trainingSetPct * 100);
    if (state.trainingIndices.length > 0 || state.evaluationIndices.length > 0) {
      displayEl.textContent = `${pct}% \xB7 ${state.trainingIndices.length} training, ${state.evaluationIndices.length} evaluation`;
      return;
    }
    if (totalImages != null && totalImages > 0) {
      const trainCount = Math.min(
        totalImages,
        Math.round(totalImages * state.trainingSetPct)
      );
      const evalCount = totalImages - trainCount;
      displayEl.textContent = `${pct}% \xB7 ${trainCount} training, ${evalCount} evaluation`;
      return;
    }
    displayEl.textContent = `${pct}%`;
  }
  function resetStatsPanel() {
    setElementText("stat-auc", EMPTY_METRIC_PLACEHOLDER);
    setElementText("stat-tpr", EMPTY_METRIC_PLACEHOLDER);
    setElementText("stat-fpr", EMPTY_METRIC_PLACEHOLDER);
    setElementText("stat-threshold", EMPTY_METRIC_PLACEHOLDER);
    const metricsEl = document.getElementById("metrics");
    if (metricsEl) {
      metricsEl.replaceChildren();
    }
  }
  function updateStatsPanel(options) {
    const { auc, rocPoint, threshold, results, terminologyTags, state } = options;
    const tags = terminologyTags ?? state?.terminologyTags ?? DEFAULT_TERMINOLOGY_TAGS;
    if (results) {
      for (const result of results) {
        const isPositive = result.score >= threshold;
        result.viewerEl.classList.toggle(AI_CSS_CLASSES[1], isPositive);
        result.viewerEl.classList.toggle(AI_CSS_CLASSES[0], !isPositive);
        const aiBadge = result.viewerEl.querySelector(".badge.ai") ?? result.viewerEl.querySelector(".ai");
        if (aiBadge instanceof HTMLElement) {
          updateBadgeTerminology(aiBadge, isPositive, tags);
        }
      }
    }
    const thresholdText = threshold.toPrecision(2);
    setElementText("thresholdShowValue", thresholdText);
    setElementText("rocThreshold", thresholdText);
    if (rocPoint) {
      setElementText("stat-auc", auc.toFixed(2));
      setElementText("stat-tpr", rocPoint.y.toFixed(2));
      setElementText("stat-fpr", rocPoint.x.toFixed(2));
      setElementText("stat-threshold", thresholdText);
      const metricsEl = document.getElementById("metrics");
      if (metricsEl) {
        const title = document.createElement("span");
        title.style.fontWeight = "900";
        title.textContent = "Metrics:";
        const rows = [
          `Threshold: ${thresholdText}`,
          `AUC: ${auc.toFixed(2)}`,
          `TPR: ${rocPoint.y.toFixed(2)}`,
          `FPR: ${rocPoint.x.toFixed(2)}`
        ];
        const paragraphs = [];
        for (const rowText of rows) {
          const p = document.createElement("p");
          p.textContent = rowText;
          paragraphs.push(p);
        }
        metricsEl.replaceChildren(title, ...paragraphs);
      }
    }
    if (state) {
      updateGallerySummary(state);
    } else {
      const demoEl = document.getElementById("demo-container");
      const hasResults = (demoEl?.classList.contains("model-trained") ?? false) || results != null && results.length > 0;
      updateGalleryCountsAndDisagree(hasResults);
    }
  }
  function buildConditionChips(onSelectDiagnosis) {
    const conditionChipsEl = document.getElementById("condition-chips");
    if (!conditionChipsEl) {
      return;
    }
    const selectEl = document.getElementById("diagnosis-cxr14");
    const diagnosisValues = [];
    if (selectEl instanceof HTMLSelectElement) {
      for (const option of selectEl.options) {
        if (option.value) {
          diagnosisValues.push(option.value);
        }
      }
    }
    if (diagnosisValues.length === 0) {
      for (const diagnosis of DIAGNOSIS_CXR14) {
        diagnosisValues.push(diagnosis);
      }
    }
    conditionChipsEl.replaceChildren();
    for (const value of diagnosisValues) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.dataset.value = value;
      chip.textContent = formatDiagnosisName(value);
      chip.setAttribute("role", "radio");
      chip.setAttribute("aria-checked", "false");
      chip.addEventListener("click", () => {
        if (chip.classList.contains("selected")) {
          return;
        }
        setActiveConditionChip(value);
        onSelectDiagnosis(value);
      });
      conditionChipsEl.appendChild(chip);
    }
  }
  function setActiveConditionChip(diagnosis) {
    const selectEl = document.getElementById("diagnosis-cxr14");
    if (selectEl instanceof HTMLSelectElement) {
      selectEl.value = diagnosis;
    }
    const conditionChipsEl = document.getElementById("condition-chips");
    if (conditionChipsEl) {
      for (const chip of conditionChipsEl.children) {
        if (!(chip instanceof HTMLElement)) {
          continue;
        }
        const isSelected = Boolean(diagnosis) && chip.dataset.value === diagnosis;
        chip.classList.toggle("selected", isSelected);
        chip.setAttribute("aria-checked", String(isSelected));
      }
    }
    const demoEl = document.getElementById("demo-container");
    const hasCondition = Boolean(diagnosis);
    if (demoEl) {
      demoEl.classList.toggle("has-condition", hasCondition);
    }
    applyGalleryFilter("all");
    updateStepperState({ hasCondition });
  }
  function applyGalleryFilter(filter) {
    const gridEl = document.getElementById("dicomImage");
    if (gridEl) {
      gridEl.dataset.filter = filter;
    }
    const filtersEl = document.getElementById("filters");
    if (filtersEl) {
      for (const chip of filtersEl.children) {
        if (!(chip instanceof HTMLElement)) {
          continue;
        }
        const isSelected = chip.dataset.filter === filter;
        chip.classList.toggle("selected", isSelected);
        chip.setAttribute("aria-checked", String(isSelected));
      }
    }
  }
  function setupFilterControls(onFilterChange) {
    const filtersEl = document.getElementById("filters");
    if (!filtersEl) {
      return;
    }
    const previous = filterControllers.get(filtersEl);
    if (previous) {
      previous.abort();
    }
    const controller = new AbortController();
    filterControllers.set(filtersEl, controller);
    for (const chip of filtersEl.children) {
      if (!(chip instanceof HTMLElement)) {
        continue;
      }
      chip.addEventListener(
        "click",
        () => {
          if (chip instanceof HTMLButtonElement && chip.disabled) {
            return;
          }
          const filterValue = chip.dataset.filter;
          if (!isFilterMode(filterValue)) {
            return;
          }
          applyGalleryFilter(filterValue);
          onFilterChange?.(filterValue);
        },
        { signal: controller.signal }
      );
    }
  }
  function updateGallerySummary(state) {
    const demoEl = document.getElementById("demo-container");
    const hasResults = (demoEl?.classList.contains("model-trained") ?? false) || state.resultsArr.length > 0;
    updateGalleryCountsAndDisagree(hasResults);
  }
  function updateStepperState(options = {}) {
    const demoEl = document.getElementById("demo-container");
    const gridEl = document.getElementById("dicomImage");
    const selectEl = document.getElementById("diagnosis-cxr14");
    if (demoEl) {
      if (options.hasCondition !== void 0) {
        demoEl.classList.toggle("has-condition", options.hasCondition);
      }
      if (options.imagesLoaded !== void 0) {
        demoEl.classList.toggle("images-loaded", options.imagesLoaded);
      }
      if (options.embeddingsComputed !== void 0) {
        demoEl.classList.toggle(
          "embeddings-computed",
          options.embeddingsComputed
        );
      }
      if (options.modelTrained !== void 0) {
        demoEl.classList.toggle("model-trained", options.modelTrained);
      }
      if (options.isBusy !== void 0) {
        demoEl.classList.toggle("busy", options.isBusy);
      }
    }
    const selectValue = selectEl instanceof HTMLSelectElement ? selectEl.value : "";
    const hasCondition = options.hasCondition ?? ((demoEl?.classList.contains("has-condition") ?? false) || Boolean(selectValue));
    const imagesLoaded = options.imagesLoaded ?? (demoEl?.classList.contains("images-loaded") ?? false);
    const embeddingsComputed = options.embeddingsComputed ?? (demoEl?.classList.contains("embeddings-computed") ?? false);
    const isBusy = options.isBusy ?? (demoEl?.classList.contains("busy") ?? false);
    const loadedCount = options.loadedCount ?? (gridEl ? gridEl.children.length : 0);
    const embeddedCount = options.embeddedCount ?? countTilesWithClass(gridEl, "embedding");
    const expectedTotal = options.expectedTotal ?? IMAGES_PER_CONDITION;
    let statusText = "";
    let fraction = 0;
    if (!hasCondition) {
      statusText = "";
      fraction = 0;
    } else if (!imagesLoaded) {
      statusText = `Loading images: ${loadedCount} of ${expectedTotal}`;
      fraction = expectedTotal > 0 ? loadedCount / expectedTotal : 0;
    } else if (embeddingsComputed) {
      statusText = `Embeddings ready for ${loadedCount} images`;
      fraction = 1;
    } else if (embeddedCount > 0 || isBusy) {
      statusText = `Computing embeddings: ${embeddedCount} of ${loadedCount}`;
      fraction = loadedCount > 0 ? embeddedCount / loadedCount : 0;
    } else {
      statusText = `${loadedCount} images loaded`;
      fraction = 1;
    }
    setElementText("status", statusText);
    const progressFill = document.getElementById("progress-fill");
    if (progressFill) {
      const clamped = Math.min(1, Math.max(0, fraction));
      progressFill.style.width = `${Math.round(clamped * 100)}%`;
    }
    const embeddingsButton = document.getElementById("embeddingsButton");
    if (embeddingsButton) {
      embeddingsButton.textContent = embeddingsComputed ? "Embeddings computed" : "Compute Embeddings";
    }
    if (embeddingsButton instanceof HTMLButtonElement) {
      embeddingsButton.disabled = !imagesLoaded || isBusy || embeddingsComputed;
    }
    for (const runButton of document.querySelectorAll(".run-button")) {
      if (runButton instanceof HTMLButtonElement) {
        runButton.disabled = isBusy;
      }
    }
    const skeletonsEl = document.getElementById("skeletons");
    if (skeletonsEl) {
      const wanted = hasCondition && !imagesLoaded ? Math.max(0, expectedTotal - loadedCount) : 0;
      while (skeletonsEl.children.length > wanted && skeletonsEl.lastChild) {
        skeletonsEl.lastChild.remove();
      }
      while (skeletonsEl.children.length < wanted) {
        const placeholder = document.createElement("div");
        placeholder.className = "skeleton";
        skeletonsEl.appendChild(placeholder);
      }
    }
    if (gridEl) {
      for (const badge of gridEl.querySelectorAll(".badge.gt")) {
        if (badge instanceof HTMLElement && !badge.title) {
          badge.title = GT_BADGE_TOOLTIP;
        }
      }
    }
    if (options.state) {
      updateGallerySummary(options.state);
    } else {
      const hasResults = options.modelTrained ?? (demoEl?.classList.contains("model-trained") ?? false);
      updateGalleryCountsAndDisagree(hasResults);
    }
  }
  function setMode(mode, callbacks) {
    document.body.classList.remove("demo-classifier", "demo-zeroshot");
    document.body.classList.add(`demo-${mode}`);
    for (const tab of document.querySelectorAll(".tabs button")) {
      if (tab instanceof HTMLElement) {
        tab.setAttribute("aria-selected", String(tab.dataset.mode === mode));
      }
    }
    const demoEl = document.getElementById("demo-container");
    if (demoEl) {
      demoEl.classList.remove("model-trained");
    }
    const gridEl = document.getElementById("dicomImage");
    if (gridEl) {
      for (const tile of gridEl.children) {
        tile.classList.remove(AI_CSS_CLASSES[0], AI_CSS_CLASSES[1]);
      }
    }
    if (callbacks?.state) {
      clearResultState(callbacks.state);
    }
    resetStatsPanel();
    applyGalleryFilter("all");
    callbacks?.onClearResults?.();
    const sliderEl = document.getElementById("trainingSetPct");
    let sliderPct = 0.5;
    if (sliderEl instanceof HTMLInputElement) {
      const parsed = Number(sliderEl.value);
      if (!Number.isNaN(parsed)) {
        sliderPct = parsed / 100;
      }
    }
    const nextTrainingPct = mode === "classifier" ? sliderPct : 0;
    if (callbacks?.state) {
      callbacks.state.trainingSetPct = nextTrainingPct;
    }
    callbacks?.onModeChange?.(mode, nextTrainingPct);
    if (gridEl && gridEl.children.length > 0) {
      callbacks?.onUpdateTrainingSet?.();
      if (callbacks?.state) {
        updateTrainingSetDisplay(callbacks.state, gridEl.children.length);
      }
    }
    updateStepperState({ modelTrained: false, state: callbacks?.state });
  }
  function startDemo(mode, callbacks) {
    setMode(mode, callbacks);
    scrollWindowToTop();
  }
  function goHome(state, callbacks) {
    const selectEl = document.getElementById("diagnosis-cxr14");
    if (selectEl instanceof HTMLSelectElement) {
      selectEl.selectedIndex = 0;
    }
    resetDatasetState(state);
    callbacks?.onClearDicoms?.();
    const gridEl = document.getElementById("dicomImage");
    if (gridEl) {
      gridEl.replaceChildren();
      gridEl.classList.remove("childPopup");
    }
    const sliderEl = document.getElementById("trainingSetPct");
    if (sliderEl instanceof HTMLInputElement) {
      sliderEl.value = "50";
    }
    setElementText("trainingSetPctShow", "50%");
    resetStatsPanel();
    const demoEl = document.getElementById("demo-container");
    if (demoEl) {
      demoEl.classList.remove(
        "images-loaded",
        "embeddings-computed",
        "model-trained",
        "has-condition"
      );
    }
    setWaiting(false);
    document.body.classList.remove("demo-classifier", "demo-zeroshot");
    setActiveConditionChip("");
    updateGallerySummary(state);
    callbacks?.onReset?.();
    scrollWindowToTop();
  }

  // src/viewer.ts
  var DEFAULT_GRID_ID = "dicomImage";
  var DEFAULT_BACKDROP_ID = "backdrop";
  var MAX_WEB_WORKERS = 4;
  function resolveGridContainer(container) {
    if (container !== void 0) {
      return container;
    }
    return document.getElementById(DEFAULT_GRID_ID);
  }
  function isActivationKey(event) {
    return event.key === "Enter" || event.key === " ";
  }
  function toggleGroundTruthLabel(containerEl, gtBadgeEl, state, onLabelToggle) {
    containerEl.classList.toggle(GT_CSS_CLASSES[1]);
    containerEl.classList.toggle(GT_CSS_CLASSES[0]);
    const newLabel = containerEl.classList.contains(
      GT_CSS_CLASSES[1]
    ) ? 1 : 0;
    containerEl.dataset.label = String(newLabel);
    containerEl.dataset.gt = GT_CSS_CLASSES[newLabel];
    gtBadgeEl.textContent = state.terminologyTags[newLabel];
    onLabelToggle?.(containerEl, newLabel);
  }
  function initCornerstone() {
    const loader = window.cornerstoneWADOImageLoader;
    if (!loader) {
      return;
    }
    loader.webWorkerManager.initialize({
      maxWebWorkers: MAX_WEB_WORKERS,
      startWebWorkersOnDemand: true,
      webWorkerTaskPaths: [],
      taskConfiguration: {
        decodeTask: {
          initializeCodecsOnStartup: true,
          strict: true
        }
      }
    });
    if (window.cornerstone) {
      loader.external.cornerstone = window.cornerstone;
    }
    if (window.dicomParser) {
      loader.external.dicomParser = window.dicomParser;
    }
  }
  function displayLoadedImageInElement(image, targetEl) {
    const cornerstone = window.cornerstone;
    if (!cornerstone) {
      return;
    }
    const viewport = cornerstone.getDefaultViewportForImage(targetEl, image);
    cornerstone.displayImage(targetEl, image, viewport);
    cornerstone.resize(targetEl, true);
    const tools = window.cornerstoneTools;
    if (tools) {
      tools.mouseInput.enable(targetEl);
      tools.wwwc.activate(targetEl, 1);
      tools.pan.activate(targetEl, 2);
      tools.zoom.activate(targetEl, 4);
    }
  }
  function extractBase64Png(image) {
    const pixelData = image.getPixelData();
    const { width, height } = image;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      return null;
    }
    const imageData = context.createImageData(width, height);
    for (let i = 0; i < pixelData.length; i++) {
      const pixel = pixelData[i] ?? 0;
      imageData.data[i * 4] = pixel;
      imageData.data[i * 4 + 1] = pixel;
      imageData.data[i * 4 + 2] = pixel;
      imageData.data[i * 4 + 3] = 255;
    }
    context.putImageData(imageData, 0, 0);
    return canvas.toDataURL("image/png");
  }
  function createViewerElement(options) {
    const gridEl = resolveGridContainer(options.container);
    const tileIndex = gridEl ? gridEl.children.length : 0;
    const gtClass = GT_CSS_CLASSES[options.label];
    const containerEl = document.createElement("div");
    containerEl.className = `viewer-container ${gtClass}`;
    containerEl.dataset.fileName = options.fileName;
    containerEl.dataset.label = String(options.label);
    containerEl.dataset.gt = gtClass;
    containerEl.title = `${options.fileName}
Window with left mouse button. Pan with middle. Zoom with right.`;
    const viewerEl = document.createElement("div");
    viewerEl.id = `dicomImage${tileIndex}`;
    viewerEl.className = "viewer";
    containerEl.appendChild(viewerEl);
    const zoomEl = document.createElement("div");
    zoomEl.className = "zoomButton";
    zoomEl.textContent = "\u26F6";
    zoomEl.setAttribute("role", "button");
    zoomEl.tabIndex = 0;
    zoomEl.setAttribute("aria-label", "Toggle enlarged image view");
    zoomEl.setAttribute("aria-expanded", "false");
    zoomEl.addEventListener("click", () => {
      toggleImagePopup(viewerEl, gridEl);
    });
    zoomEl.addEventListener("keydown", (event) => {
      if (isActivationKey(event)) {
        event.preventDefault();
        toggleImagePopup(viewerEl, gridEl);
      }
    });
    viewerEl.appendChild(zoomEl);
    const gtBadgeEl = document.createElement("div");
    gtBadgeEl.className = "badge gt";
    gtBadgeEl.title = "Reference label. Click to flip it.";
    gtBadgeEl.setAttribute("role", "button");
    gtBadgeEl.tabIndex = 0;
    gtBadgeEl.textContent = options.state.terminologyTags[options.label];
    gtBadgeEl.addEventListener("click", () => {
      toggleGroundTruthLabel(
        containerEl,
        gtBadgeEl,
        options.state,
        options.onLabelToggle
      );
    });
    gtBadgeEl.addEventListener("keydown", (event) => {
      if (isActivationKey(event)) {
        event.preventDefault();
        toggleGroundTruthLabel(
          containerEl,
          gtBadgeEl,
          options.state,
          options.onLabelToggle
        );
      }
    });
    containerEl.appendChild(gtBadgeEl);
    const aiBadgeEl = document.createElement("div");
    aiBadgeEl.className = "badge ai";
    containerEl.appendChild(aiBadgeEl);
    const datasetBadgeEl = document.createElement("div");
    datasetBadgeEl.className = "badge dataset training";
    containerEl.appendChild(datasetBadgeEl);
    if (gridEl) {
      gridEl.appendChild(containerEl);
    }
    window.cornerstone?.enable(viewerEl);
    return { containerEl, viewerEl };
  }
  function resolvePopupContainer(viewerEl, gridContainer) {
    if (gridContainer !== void 0) {
      return gridContainer;
    }
    const closest = viewerEl.closest(`#${DEFAULT_GRID_ID}`);
    if (closest instanceof HTMLElement) {
      return closest;
    }
    return document.getElementById(DEFAULT_GRID_ID);
  }
  function showImagePopup(viewerEl, gridContainer) {
    const container = resolvePopupContainer(viewerEl, gridContainer);
    closeImagePopup(container);
    viewerEl.classList.add("popup");
    const zoomBtn = viewerEl.querySelector(".zoomButton");
    if (zoomBtn) {
      zoomBtn.setAttribute("aria-expanded", "true");
    }
    if (container) {
      container.classList.add("childPopup");
    }
  }
  function closeImagePopup(gridContainer) {
    const container = resolveGridContainer(gridContainer);
    const searchRoot = container ?? document;
    const popupEl = searchRoot.querySelector(".popup");
    if (popupEl) {
      popupEl.classList.remove("popup");
      const zoomBtn = popupEl.querySelector(".zoomButton");
      if (zoomBtn) {
        zoomBtn.setAttribute("aria-expanded", "false");
      }
    }
    if (container) {
      container.classList.remove("childPopup");
    }
  }
  function toggleImagePopup(viewerEl, gridContainer) {
    if (viewerEl.classList.contains("popup")) {
      closeImagePopup(gridContainer);
    } else {
      showImagePopup(viewerEl, gridContainer);
    }
  }
  function setupPopupListeners(gridContainer, backdropEl) {
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        closeImagePopup(gridContainer);
      }
    };
    const onBackdropClick = () => {
      closeImagePopup(gridContainer);
    };
    document.addEventListener("keydown", onKeyDown);
    const backdrop = backdropEl !== void 0 ? backdropEl : document.getElementById(DEFAULT_BACKDROP_ID);
    if (backdrop) {
      backdrop.addEventListener("click", onBackdropClick);
    }
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (backdrop) {
        backdrop.removeEventListener("click", onBackdropClick);
      }
    };
  }
  function clearViewerTiles(container) {
    const gridEl = resolveGridContainer(container);
    if (!gridEl) {
      return;
    }
    gridEl.replaceChildren();
    gridEl.classList.remove("childPopup");
  }
  function updateTilePredictionStyle(tileEl, isPositive, terminologyTags) {
    const predictedLabel = isPositive ? 1 : 0;
    const activeClass = AI_CSS_CLASSES[predictedLabel];
    const inactiveClass = AI_CSS_CLASSES[isPositive ? 0 : 1];
    tileEl.classList.add(activeClass);
    tileEl.classList.remove(inactiveClass);
    tileEl.dataset.ai = activeClass;
    const aiBadge = tileEl.querySelector(".badge.ai");
    if (aiBadge) {
      aiBadge.textContent = terminologyTags[predictedLabel];
    }
  }
  function clearTilePredictionStyles(container) {
    const gridEl = resolveGridContainer(container);
    if (!gridEl) {
      return;
    }
    for (const child of gridEl.children) {
      if (!(child instanceof HTMLElement)) {
        continue;
      }
      child.classList.remove(AI_CSS_CLASSES[0], AI_CSS_CLASSES[1]);
      delete child.dataset.ai;
      const aiBadge = child.querySelector(".badge.ai");
      if (aiBadge) {
        aiBadge.textContent = "";
      }
    }
  }
  function getTileElements(container) {
    const gridEl = resolveGridContainer(container);
    if (!gridEl) {
      return [];
    }
    const tiles = [];
    for (const child of gridEl.children) {
      if (child instanceof HTMLElement) {
        tiles.push(child);
      }
    }
    return tiles;
  }
  function getTileFileName(tileEl) {
    return tileEl.dataset.fileName ?? "";
  }
  function getTileLabel(tileEl) {
    return tileEl.classList.contains(GT_CSS_CLASSES[1]) ? 1 : 0;
  }

  // src/classifier.ts
  var DEFAULT_MAX_RETRIES = 3;
  var DEFAULT_TRAIN_DELAY_MS = 50;
  var DEFAULT_TRAIN_EPOCHS = 100;
  var DEFAULT_TRAIN_BATCH_SIZE = 100;
  function isObjectRecord2(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
  function isNumberMatrix(value) {
    return Array.isArray(value) && value.every(
      (row) => Array.isArray(row) && row.every((item) => typeof item === "number")
    );
  }
  function extractPredictionEmbeddings(raw) {
    if (!isObjectRecord2(raw)) {
      throw new Error("Unexpected prediction response format.");
    }
    const errorText = typeof raw["error"] === "string" ? raw["error"] : void 0;
    const predictions = raw["predictions"];
    if (!Array.isArray(predictions) || predictions.length === 0) {
      throw new Error(errorText ?? "Embedding not available.");
    }
    const first = predictions[0];
    if (!isObjectRecord2(first)) {
      throw new Error(errorText ?? "Embedding not available.");
    }
    const general = first["general_img_emb"];
    if (!isNumberMatrix(general) || general.length === 0) {
      throw new Error(errorText ?? "Embedding not available.");
    }
    const rawContrastive = first["contrastive_img_emb"];
    const contrastive = isNumberMatrix(rawContrastive) ? rawContrastive : [];
    return { general, contrastive };
  }
  function delay(ms) {
    if (ms <= 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }
  function scrollStepIntoView(stepId) {
    const stepEl = document.getElementById(stepId);
    if (stepEl && typeof stepEl.scrollIntoView === "function") {
      stepEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }
  function syncThresholdSlider(state) {
    const rocCount = state.sortedRocData.length;
    if (rocCount === 0) {
      return null;
    }
    const midIndex = Math.floor(rocCount / 2);
    const sliderEl = document.getElementById("threshold");
    if (sliderEl instanceof HTMLInputElement) {
      sliderEl.min = "0";
      sliderEl.max = String(rocCount - 1);
      sliderEl.value = String(midIndex);
    }
    return applyThresholdByIndex(state, midIndex);
  }
  function globalAveragePooling1D(embeddings) {
    const firstRow = embeddings[0];
    if (!firstRow || firstRow.length === 0) {
      return [];
    }
    const embeddingSize = firstRow.length;
    const sums = [];
    for (let col = 0; col < embeddingSize; col++) {
      sums.push(0);
    }
    for (const row of embeddings) {
      for (let col = 0; col < embeddingSize; col++) {
        const current = sums[col] ?? 0;
        const value = row[col] ?? 0;
        sums[col] = current + value;
      }
    }
    const rowCount = embeddings.length;
    return sums.map((total) => total / rowCount);
  }
  function splitTrainingSet(labels, trainingSetPct) {
    const positiveIndices = [];
    const negativeIndices = [];
    for (let i = 0; i < labels.length; i++) {
      if (labels[i] === 1) {
        positiveIndices.push(i);
      } else {
        negativeIndices.push(i);
      }
    }
    const clampedPct = Math.min(1, Math.max(0, trainingSetPct));
    const numPosTrain = Math.ceil(positiveIndices.length * clampedPct);
    const numNegTrain = Math.ceil(negativeIndices.length * clampedPct);
    const trainingIndices = [
      ...positiveIndices.slice(0, numPosTrain),
      ...negativeIndices.slice(0, numNegTrain)
    ];
    const evaluationIndices = [
      ...positiveIndices.slice(numPosTrain),
      ...negativeIndices.slice(numNegTrain)
    ];
    return { trainingIndices, evaluationIndices };
  }
  function updateTrainingSet(state, container) {
    const tiles = getTileElements(container);
    const labels = tiles.map((tile) => getTileLabel(tile));
    const split = splitTrainingSet(labels, state.trainingSetPct);
    state.trainingIndices = [...split.trainingIndices];
    state.evaluationIndices = [...split.evaluationIndices];
    for (const idx of state.trainingIndices) {
      const tile = tiles[idx];
      if (tile) {
        tile.classList.add("training");
        tile.classList.remove("eval");
      }
    }
    for (const idx of state.evaluationIndices) {
      const tile = tiles[idx];
      if (tile) {
        tile.classList.add("eval");
        tile.classList.remove("training");
      }
    }
    updateTrainingSetDisplay(state, tiles.length);
    return split;
  }
  function packageResults(state, scores, container) {
    const tiles = getTileElements(container);
    const results = [];
    for (let i = 0; i < scores.length; i++) {
      const tile = tiles[i];
      const score = scores[i];
      if (!tile || score === void 0) {
        continue;
      }
      results.push({
        fileName: getTileFileName(tile),
        label: getTileLabel(tile),
        viewerEl: tile,
        score
      });
    }
    state.resultsArr = results;
    return results;
  }
  async function computeEmbeddings(state, options) {
    const generation = state.loadGeneration;
    if (state.embeddingsGeneration === generation) {
      return false;
    }
    state.embeddingsGeneration = generation;
    try {
      return await fetchTileEmbeddings(state, generation, options);
    } finally {
      if (state.embeddingsGeneration === generation) {
        state.embeddingsGeneration = void 0;
      }
    }
  }
  async function fetchTileEmbeddings(state, generation, options) {
    const tiles = getTileElements(options?.container);
    const demoEl = document.getElementById("demo-container");
    const imagesReady = demoEl == null || demoEl.classList.contains("images-loaded");
    if (!imagesReady || tiles.length === 0) {
      setWaiting(false);
      return false;
    }
    const fetchFn = options?.fetchFn ?? fetch;
    const maxRetries = Math.max(1, options?.maxRetries ?? DEFAULT_MAX_RETRIES);
    let activeTile;
    try {
      setWaiting(true);
      for (let i = state.generalImageEmbArr.length; i < tiles.length; i++) {
        const tile = tiles[i];
        if (!tile) {
          continue;
        }
        activeTile = tile;
        tile.classList.add("loading");
        const normalizedPath = getTileFileName(tile).replace(/^\/+/, "");
        const url = `${getApiBaseUrl()}/predict/${normalizedPath}`;
        let generalEmb;
        let contrastiveEmb = [];
        let attemptsLeft = maxRetries;
        while (generalEmb === void 0 && attemptsLeft > 0) {
          try {
            const response = await fetchFn(url);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            const rawJson = await response.json();
            const extracted = extractPredictionEmbeddings(rawJson);
            generalEmb = globalAveragePooling1D(extracted.general);
            contrastiveEmb = globalAveragePooling1D(extracted.contrastive);
          } catch (error) {
            attemptsLeft -= 1;
            if (attemptsLeft <= 0) {
              throw error;
            }
          }
        }
        if (generation !== state.loadGeneration) {
          tile.classList.remove("loading");
          return false;
        }
        if (generalEmb === void 0) {
          throw new Error("Embedding not available.");
        }
        tile.classList.add("embedding");
        tile.classList.remove("loading");
        activeTile = void 0;
        state.generalImageEmbArr.push(generalEmb);
        state.contrastiveImgEmbArr.push(contrastiveEmb);
        updateStepperState({
          embeddedCount: state.generalImageEmbArr.length,
          loadedCount: tiles.length,
          isBusy: true,
          state
        });
      }
    } catch (error) {
      activeTile?.classList.remove("loading");
      if (generation !== state.loadGeneration) {
        return false;
      }
      setWaiting(false);
      if (!(error instanceof Error)) {
        throw error;
      }
      console.error("Error during computeEmbeddings:", error);
      showToast(`Error during computeEmbeddings: ${error.message}`);
      return false;
    }
    if (generation !== state.loadGeneration) {
      return false;
    }
    setWaiting(false);
    updateStepperState({
      embeddingsComputed: true,
      isBusy: false,
      loadedCount: tiles.length,
      embeddedCount: state.generalImageEmbArr.length,
      state
    });
    scrollStepIntoView("step2");
    updateTrainingSet(state, options?.container);
    return true;
  }
  function applyThreshold(state, threshold) {
    state.threshold = threshold;
    for (const result of state.resultsArr) {
      updateTilePredictionStyle(
        result.viewerEl,
        result.score >= threshold,
        state.terminologyTags
      );
    }
    const auc = computeAuc(state.sortedRocData);
    const rocPoint = findClosestRocData(state.sortedRocData, threshold);
    if (rocPoint !== null) {
      highlightRocPoint(state, rocPoint);
    }
    updateStatsPanel({
      auc,
      rocPoint,
      threshold,
      terminologyTags: state.terminologyTags,
      state
    });
    return rocPoint;
  }
  function applyThresholdByIndex(state, sliderIndex) {
    const point = state.sortedRocData[sliderIndex];
    if (!point) {
      return null;
    }
    return applyThreshold(state, point.threshold);
  }
  async function trainModel(state, options) {
    if (state.isTraining) {
      return false;
    }
    updateTrainingSet(state, options?.container);
    updateStepperState({ modelTrained: false, state });
    const tiles = getTileElements(options?.container);
    const trainLabels = [];
    for (const idx of state.trainingIndices) {
      const tile = tiles[idx];
      if (tile) {
        trainLabels.push(getTileLabel(tile));
      }
    }
    const evalLabels = [];
    for (const idx of state.evaluationIndices) {
      const tile = tiles[idx];
      if (tile) {
        evalLabels.push(getTileLabel(tile));
      }
    }
    if (!trainLabels.includes(1)) {
      showToast(`Training set has no "${state.terminologyTags[1]}" samples.`);
      return false;
    }
    if (!trainLabels.includes(0)) {
      showToast(`Training set has no "${state.terminologyTags[0]}" samples.`);
      return false;
    }
    const requiredLabels = [1, 0];
    for (const labelValue of requiredLabels) {
      if (!evalLabels.includes(labelValue)) {
        showToast(
          `Eval set has no "${state.terminologyTags[labelValue]}" samples, can not evaluate.`
        );
        return false;
      }
    }
    const tf = window.tf;
    if (!tf) {
      showToast("TensorFlow.js is not loaded.");
      return false;
    }
    const trainingEmbeddings = [];
    for (const idx of state.trainingIndices) {
      const emb = state.generalImageEmbArr[idx];
      if (!emb || emb.length === 0) {
        showToast("Embeddings are not ready for all training images.");
        return false;
      }
      trainingEmbeddings.push(emb);
    }
    if (state.generalImageEmbArr.length < tiles.length) {
      showToast("Embeddings are not ready for all images.");
      return false;
    }
    const token = captureRunToken(state);
    setWaiting(true);
    state.isTraining = true;
    await delay(options?.delayMs ?? DEFAULT_TRAIN_DELAY_MS);
    if (!isRunCurrent(state, token)) {
      state.isTraining = false;
      if (token.loadGeneration === state.loadGeneration) {
        setWaiting(false);
      }
      return false;
    }
    let xs;
    let ys;
    let allEmbeddings;
    let predictions;
    let trainedModel;
    try {
      xs = tf.tensor(trainingEmbeddings);
      ys = tf.tensor(trainLabels);
      if (state.model) {
        state.model.dispose();
        state.model = void 0;
      }
      const inputDim = xs.shape[1] ?? trainingEmbeddings[0]?.length ?? 0;
      trainedModel = tf.sequential();
      state.model = trainedModel;
      trainedModel.add(
        tf.layers.dense({
          units: 512,
          activation: "relu",
          inputShape: [inputDim]
        })
      );
      trainedModel.add(tf.layers.dense({ units: 256, activation: "relu" }));
      trainedModel.add(tf.layers.dense({ units: 1, activation: "sigmoid" }));
      trainedModel.compile({
        optimizer: "adam",
        loss: "binaryCrossentropy",
        metrics: ["accuracy"]
      });
      await trainedModel.fit(xs, ys, {
        epochs: options?.epochs ?? DEFAULT_TRAIN_EPOCHS,
        batchSize: options?.batchSize ?? DEFAULT_TRAIN_BATCH_SIZE
      });
      allEmbeddings = tf.tensor(state.generalImageEmbArr);
      predictions = trainedModel.predict(allEmbeddings);
      const rawScores = await predictions.array();
      if (!isRunCurrent(state, token)) {
        return false;
      }
      const scores = rawScores.map((row) => row[0] ?? 0);
      packageResults(state, scores, options?.container);
      const evalResults = [];
      for (const idx of state.evaluationIndices) {
        const result = state.resultsArr[idx];
        if (result) {
          evalResults.push(result);
        }
      }
      state.sortedRocData = computeRocData(evalResults);
      plotRoc({
        state,
        rocData: state.sortedRocData,
        canvas: options?.canvas
      });
      syncThresholdSlider(state);
      updateStepperState({ modelTrained: true, isBusy: false, state });
      scrollStepIntoView("step3");
      return true;
    } catch (error) {
      if (!isRunCurrent(state, token)) {
        return false;
      }
      if (!(error instanceof Error)) {
        throw error;
      }
      console.error("Error during training:", error);
      showToast(`Error during training: ${error.message}`);
      return false;
    } finally {
      const tensorsToDispose = [];
      for (const tensor of [xs, ys, allEmbeddings, predictions]) {
        if (tensor) {
          tensorsToDispose.push(tensor);
        }
      }
      if (tensorsToDispose.length > 0) {
        tf.dispose(tensorsToDispose);
      }
      state.isTraining = false;
      if (token.loadGeneration === state.loadGeneration) {
        setWaiting(false);
      }
      if (!isRunCurrent(state, token) && trainedModel) {
        trainedModel.dispose();
        if (state.model === trainedModel) {
          state.model = void 0;
        }
      }
    }
  }
  async function evalZeroshot(state, options) {
    state.trainingSetPct = 0;
    updateTrainingSet(state, options?.container);
    const prompts = options?.prompts ?? getSelectedPrompts();
    const positivePrompt = prompts.positive.trim();
    const negativePrompt = prompts.negative.trim();
    const posKey = positivePrompt.toLowerCase();
    const negKey = negativePrompt.toLowerCase();
    if (!positivePrompt) {
      showToast("Positive prompt not selected.");
      return false;
    }
    if (!negativePrompt) {
      showToast("Negative prompt not selected.");
      return false;
    }
    if (posKey === negKey) {
      showToast("Positive prompt and negative prompt should be different.");
      return false;
    }
    const tiles = getTileElements(options?.container);
    const labels = tiles.map((tile) => getTileLabel(tile));
    const requiredLabels = [1, 0];
    for (const labelValue of requiredLabels) {
      if (!labels.includes(labelValue)) {
        showToast(
          `No "${state.terminologyTags[labelValue]}" samples, can not evaluate.`
        );
        return false;
      }
    }
    const imageEmbeddings = [];
    for (let i = 0; i < tiles.length; i++) {
      const emb = state.contrastiveImgEmbArr[i];
      if (!emb || emb.length === 0) {
        showToast("Embeddings are not ready for all images.");
        return false;
      }
      imageEmbeddings.push(emb);
    }
    const token = captureRunToken(state);
    const needsTextEmbed = !state.textEmbeddings.has(posKey) || !state.textEmbeddings.has(negKey);
    try {
      setWaiting(true);
      if (needsTextEmbed) {
        await ensureTextEmbeddings(
          state,
          [positivePrompt, negativePrompt],
          options?.fetchFn
        );
        if (!isRunCurrent(state, token)) {
          return false;
        }
      }
      const scores = computeSimilarityScores(
        imageEmbeddings,
        { positive: positivePrompt, negative: negativePrompt },
        state.textEmbeddings
      );
      packageResults(state, scores, options?.container);
      state.sortedRocData = computeRocData(state.resultsArr);
      if (state.sortedRocData.length > 0) {
        plotRoc({
          state,
          rocData: state.sortedRocData,
          canvas: options?.canvas
        });
        syncThresholdSlider(state);
      }
      updateStepperState({ modelTrained: true, isBusy: false, state });
      scrollStepIntoView("step3");
      return true;
    } catch (error) {
      if (!isRunCurrent(state, token)) {
        return false;
      }
      if (!(error instanceof Error)) {
        throw error;
      }
      console.error("Error during zero-shot evaluation:", error);
      showToast(`Error during zero-shot evaluation: ${error.message}`);
      return false;
    } finally {
      if (token.loadGeneration === state.loadGeneration) {
        setWaiting(false);
      }
    }
  }
  function buildResultsCsv(state) {
    const lines = ["dataset,filename,label,score"];
    const hasSplit = state.evaluationIndices.length > 0 || state.trainingIndices.length > 0;
    if (hasSplit) {
      for (const idx of state.evaluationIndices) {
        const row = state.resultsArr[idx];
        if (row) {
          lines.push(`eval,${row.fileName},${row.label},${row.score}`);
        }
      }
      for (const idx of state.trainingIndices) {
        const row = state.resultsArr[idx];
        if (row) {
          lines.push(`training,${row.fileName},${row.label},${row.score}`);
        }
      }
    } else {
      for (const row of state.resultsArr) {
        lines.push(`eval,${row.fileName},${row.label},${row.score}`);
      }
    }
    return `${lines.join("\n")}
`;
  }
  function downloadRawResults(state) {
    downloadStringAsFile({
      content: buildResultsCsv(state),
      fileName: "predictions.csv",
      mimeType: "text/csv;charset=utf-8"
    });
  }

  // src/cxr14_database.ts
  var LABELS_CSV_PATH = "/cxr14/labels.csv";
  var INPUTS_PATH_PREFIX = "/cxr14/inputs/";
  var DICOM_PREAMBLE_BYTES = 128;
  var DICOM_MAGIC_BYTES = [68, 73, 67, 77];
  function populateDiagnosisSelect(selectEl) {
    for (const diagnosis of DIAGNOSIS_CXR14) {
      const option = document.createElement("option");
      option.text = diagnosis;
      option.value = diagnosis;
      selectEl.add(option);
    }
  }
  function parseLabelsCsv(csvText) {
    const normalized = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const lines = normalized.split("\n");
    const headerLine = lines[0];
    if (!headerLine || headerLine.trim() === "") {
      return [];
    }
    const headers = headerLine.split(",").map((header) => header.trim());
    const rows = [];
    for (let lineIdx = 1; lineIdx < lines.length; lineIdx++) {
      const line = lines[lineIdx];
      if (line === void 0 || line.trim() === "") {
        continue;
      }
      const columns = line.split(",");
      const row = {};
      for (let colIdx = 0; colIdx < headers.length; colIdx++) {
        const key = headers[colIdx];
        if (key !== void 0 && key !== "") {
          row[key] = (columns[colIdx] ?? "").trim();
        }
      }
      rows.push(row);
    }
    return rows;
  }
  function selectBalancedRecords(rows, diagnosis, limitPerClass = IMAGES_PER_CLASS) {
    if (limitPerClass <= 0) {
      return [];
    }
    const negativeRecords = [];
    const positiveRecords = [];
    for (const row of rows) {
      const rawValue = row[diagnosis];
      const imageId = row["image_id"];
      if (!rawValue || !imageId) {
        continue;
      }
      const parsed = Number(rawValue);
      if (Number.isNaN(parsed)) {
        continue;
      }
      const value = parsed === 1 ? 1 : 0;
      const remoteDicomFile = `${INPUTS_PATH_PREFIX}${imageId.replace(
        /\.png$/i,
        ".dcm"
      )}`;
      if (value === 0 && negativeRecords.length < limitPerClass) {
        negativeRecords.push({ value, remoteDicomFile });
      } else if (value === 1 && positiveRecords.length < limitPerClass) {
        positiveRecords.push({ value, remoteDicomFile });
      }
      if (negativeRecords.length >= limitPerClass && positiveRecords.length >= limitPerClass) {
        break;
      }
    }
    return [...negativeRecords, ...positiveRecords];
  }
  function isValidDicomBuffer(buffer) {
    const minLength = DICOM_PREAMBLE_BYTES + DICOM_MAGIC_BYTES.length;
    if (buffer.byteLength < minLength) {
      return false;
    }
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < DICOM_MAGIC_BYTES.length; i++) {
      if (bytes[DICOM_PREAMBLE_BYTES + i] !== DICOM_MAGIC_BYTES[i]) {
        return false;
      }
    }
    return true;
  }
  async function fetchCxr14Dataset(options) {
    const { state, diagnosis } = options;
    const limitPerClass = options.limitPerClass ?? IMAGES_PER_CLASS;
    const generation = options.generation ?? state.loadGeneration;
    const baseUrl = options.baseUrl ?? "/demo/cxr";
    const fetchFn = options.fetchFn ?? fetch;
    const isStale = () => generation !== state.loadGeneration;
    try {
      const csvResponse = await fetchFn(`${baseUrl}${LABELS_CSV_PATH}`);
      if (isStale()) {
        return false;
      }
      if (!csvResponse.ok) {
        const bodyText = await csvResponse.text();
        if (isStale()) {
          return false;
        }
        const detail = csvResponse.statusText || bodyText;
        console.error("fetchCxr14Dataset error:", csvResponse.status, detail);
        options.onError?.(`Failed to fetch the CSV file: ${detail}`);
        return false;
      }
      const csvText = await csvResponse.text();
      if (isStale()) {
        return false;
      }
      const rows = parseLabelsCsv(csvText);
      const records = selectBalancedRecords(rows, diagnosis, limitPerClass);
      const totalCount = records.length;
      let loadedCount = 0;
      for (const record of records) {
        if (isStale()) {
          return false;
        }
        try {
          const dicomResponse = await fetchFn(
            `${baseUrl}${record.remoteDicomFile}`
          );
          if (isStale()) {
            return false;
          }
          if (!dicomResponse.ok) {
            console.error(
              `Failed to fetch file: ${record.remoteDicomFile}`,
              dicomResponse.statusText
            );
            continue;
          }
          const blob = await dicomResponse.blob();
          if (isStale()) {
            return false;
          }
          const arrayBuffer = await blob.arrayBuffer();
          if (isStale()) {
            return false;
          }
          if (!isValidDicomBuffer(arrayBuffer)) {
            console.warn(
              `File ${record.remoteDicomFile} is not a valid DICOM file.`
            );
            continue;
          }
          const loader = window.cornerstoneWADOImageLoader;
          const cornerstone = window.cornerstone;
          if (!loader || !cornerstone) {
            continue;
          }
          const imageId = loader.wadouri.fileManager.add(
            blob,
            record.remoteDicomFile
          );
          if (!imageId) {
            continue;
          }
          const image = await cornerstone.loadImage(imageId);
          if (isStale()) {
            return false;
          }
          const tile = createViewerElement({
            fileName: record.remoteDicomFile,
            label: record.value,
            state,
            container: options.container,
            onLabelToggle: options.onLabelToggle
          });
          displayLoadedImageInElement(image, tile.viewerEl);
          const base64Png = extractBase64Png(image);
          if (base64Png !== null) {
            state.base64PngArr.push(base64Png);
          }
          loadedCount += 1;
          options.onImageLoaded?.({
            index: loadedCount - 1,
            fileName: record.remoteDicomFile,
            label: record.value,
            containerEl: tile.containerEl,
            viewerEl: tile.viewerEl,
            loadedCount,
            totalCount
          });
        } catch (error) {
          console.error(`Error loading ${record.remoteDicomFile}:`, error);
        }
      }
      if (isStale()) {
        return false;
      }
      options.onComplete?.(loadedCount);
      return true;
    } catch (error) {
      if (isStale()) {
        return false;
      }
      if (!(error instanceof Error)) {
        throw error;
      }
      console.error("Error fetching CXR14 dataset:", error);
      options.onError?.(error.message);
      return false;
    }
  }

  // src/main.ts
  function isDemoMode(value) {
    return value === "classifier" || value === "zeroshot";
  }
  function clearDatasetUi(state) {
    resetDatasetState(state);
    destroyRocChart(state);
    clearViewerTiles();
    const sliderEl = document.getElementById("trainingSetPct");
    if (sliderEl instanceof HTMLInputElement) {
      sliderEl.value = "50";
    }
    const sliderShowEl = document.getElementById("trainingSetPctShow");
    if (sliderShowEl) {
      sliderShowEl.textContent = "50%";
    }
    resetStatsPanel();
    const demoEl = document.getElementById("demo-container");
    if (demoEl) {
      demoEl.classList.remove(
        "images-loaded",
        "embeddings-computed",
        "model-trained"
      );
    }
  }
  async function initTextEmbeddings(state, signal, fetchFn) {
    let prompts = [];
    try {
      const embeddings = await loadTextEmbeddings(state, fetchFn);
      if (signal.aborted) {
        return;
      }
      prompts = Array.from(embeddings.keys());
    } catch (error) {
      console.error("Error fetching or processing text embeddings:", error);
      if (signal.aborted) {
        return;
      }
    }
    setupComboBox("positive-prompt-select", prompts, "positive-prompt-list");
    setupComboBox("negative-prompt-select", prompts, "negative-prompt-list");
    const selectEl = document.getElementById("diagnosis-cxr14");
    const selectedDiagnosis = selectEl instanceof HTMLSelectElement ? selectEl.value : "";
    setComboBoxDefault(selectedDiagnosis);
  }
  function bootstrapApp(options) {
    const state = options?.state ?? appState;
    const fetchFn = options?.fetchFn;
    const controller = new AbortController();
    const { signal } = controller;
    initCornerstone();
    const diagnosisSelectEl = document.getElementById("diagnosis-cxr14");
    if (diagnosisSelectEl instanceof HTMLSelectElement && diagnosisSelectEl.options.length <= 1) {
      populateDiagnosisSelect(diagnosisSelectEl);
    }
    async function handleDiagnosisSelection(diagnosis) {
      setWaiting(true);
      clearDatasetUi(state);
      setActiveConditionChip(diagnosis);
      const generation = state.loadGeneration;
      if (!diagnosis) {
        setWaiting(false);
        updateStepperState({
          hasCondition: false,
          imagesLoaded: false,
          embeddingsComputed: false,
          modelTrained: false,
          isBusy: false,
          state
        });
        return;
      }
      updateTerminology(state, "");
      setComboBoxDefault(diagnosis);
      updateStepperState({
        hasCondition: true,
        imagesLoaded: false,
        embeddingsComputed: false,
        modelTrained: false,
        isBusy: true,
        loadedCount: 0,
        state
      });
      await fetchCxr14Dataset({
        state,
        diagnosis,
        limitPerClass: IMAGES_PER_CLASS,
        generation,
        fetchFn,
        onImageLoaded: (info) => {
          updateStepperState({
            hasCondition: true,
            imagesLoaded: false,
            isBusy: true,
            loadedCount: info.loadedCount,
            expectedTotal: info.totalCount,
            state
          });
        },
        onLabelToggle: () => {
          if (state.trainingIndices.length > 0 || state.evaluationIndices.length > 0) {
            updateTrainingSet(state);
          }
          updateGallerySummary(state);
        },
        onError: (message) => {
          showToast(message);
        }
      });
      if (generation !== state.loadGeneration) {
        return;
      }
      setWaiting(false);
      const loadedTiles = getTileElements();
      if (loadedTiles.length > 0) {
        updateStepperState({
          hasCondition: true,
          imagesLoaded: true,
          isBusy: false,
          loadedCount: loadedTiles.length,
          state
        });
        updateTrainingSetDisplay(state, loadedTiles.length);
      } else {
        updateStepperState({
          hasCondition: true,
          imagesLoaded: false,
          isBusy: false,
          loadedCount: 0,
          state
        });
        showToast("No images could be loaded for this condition.");
      }
    }
    const modeCallbacks = {
      state,
      onClearResults: () => {
        destroyRocChart(state);
        clearTilePredictionStyles();
      },
      onUpdateTrainingSet: () => {
        updateTrainingSet(state);
      }
    };
    buildConditionChips((diagnosis) => {
      void handleDiagnosisSelection(diagnosis);
    });
    if (diagnosisSelectEl instanceof HTMLSelectElement) {
      diagnosisSelectEl.addEventListener(
        "change",
        () => {
          void handleDiagnosisSelection(diagnosisSelectEl.value);
        },
        { signal }
      );
    }
    setupFilterControls();
    const cleanupPopup = setupPopupListeners();
    updateTrainingSetDisplay(state);
    updateTerminology(state, "");
    const initialDiagnosis = diagnosisSelectEl instanceof HTMLSelectElement ? diagnosisSelectEl.value : "";
    setActiveConditionChip(initialDiagnosis);
    void initTextEmbeddings(state, signal, fetchFn);
    const openNewTabBtn = document.getElementById("open-new-tab-btn");
    if (openNewTabBtn) {
      openNewTabBtn.addEventListener(
        "click",
        () => {
          window.open(window.self.location.href, "_blank");
        },
        { signal }
      );
    }
    for (const card of document.querySelectorAll("[data-start-demo]")) {
      if (!(card instanceof HTMLElement)) {
        continue;
      }
      card.addEventListener(
        "click",
        () => {
          const mode = card.dataset.startDemo;
          if (isDemoMode(mode)) {
            startDemo(mode, modeCallbacks);
          }
        },
        { signal }
      );
    }
    const backHomeBtn = document.getElementById("back-home-btn");
    if (backHomeBtn) {
      backHomeBtn.addEventListener(
        "click",
        () => {
          goHome(state, {
            onClearDicoms: () => {
              destroyRocChart(state);
              clearViewerTiles();
            },
            onReset: () => {
              setComboBoxDefault("");
            }
          });
        },
        { signal }
      );
    }
    for (const tab of document.querySelectorAll(".tabs button[data-mode]")) {
      if (!(tab instanceof HTMLElement)) {
        continue;
      }
      tab.addEventListener(
        "click",
        () => {
          const mode = tab.dataset.mode;
          if (isDemoMode(mode)) {
            setMode(mode, modeCallbacks);
          }
        },
        { signal }
      );
    }
    const embeddingsBtn = document.getElementById("embeddingsButton");
    if (embeddingsBtn) {
      embeddingsBtn.addEventListener(
        "click",
        () => {
          void computeEmbeddings(state, { fetchFn });
        },
        { signal }
      );
    }
    const trainModelBtn = document.getElementById("trainModelButton");
    if (trainModelBtn) {
      trainModelBtn.addEventListener(
        "click",
        () => {
          void trainModel(state);
        },
        { signal }
      );
    }
    const evalZeroshotBtn = document.getElementById("evalZeroshotButton");
    if (evalZeroshotBtn) {
      let isEvaluatingZeroshot = false;
      async function handleEvalZeroshotClick() {
        if (isEvaluatingZeroshot) {
          return;
        }
        isEvaluatingZeroshot = true;
        try {
          await evalZeroshot(state, { fetchFn });
        } finally {
          isEvaluatingZeroshot = false;
        }
      }
      evalZeroshotBtn.addEventListener(
        "click",
        () => {
          void handleEvalZeroshotClick();
        },
        { signal }
      );
    }
    const trainingSliderEl = document.getElementById("trainingSetPct");
    if (trainingSliderEl instanceof HTMLInputElement) {
      trainingSliderEl.addEventListener(
        "input",
        () => {
          const pct = Number(trainingSliderEl.value);
          if (Number.isNaN(pct)) {
            return;
          }
          state.trainingSetPct = pct / 100;
          if (getTileElements().length > 0) {
            updateTrainingSet(state);
          } else {
            updateTrainingSetDisplay(state);
          }
        },
        { signal }
      );
    }
    const thresholdSliderEl = document.getElementById("threshold");
    if (thresholdSliderEl instanceof HTMLInputElement) {
      thresholdSliderEl.addEventListener(
        "input",
        () => {
          const idx = Number(thresholdSliderEl.value);
          if (Number.isNaN(idx)) {
            return;
          }
          applyThresholdByIndex(state, Math.trunc(idx));
        },
        { signal }
      );
    }
    const exportResultsBtn = document.getElementById("exportResultsButton");
    if (exportResultsBtn) {
      exportResultsBtn.addEventListener(
        "click",
        () => {
          downloadRawResults(state);
        },
        { signal }
      );
    }
    return () => {
      controller.abort();
      cleanupPopup();
      disposeComboBoxes();
    };
  }
  function shouldAutoBootstrap() {
    if (typeof document === "undefined") {
      return false;
    }
    return document.getElementById("demo-container") !== null;
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        if (shouldAutoBootstrap()) {
          bootstrapApp();
        }
      });
    } else if (shouldAutoBootstrap()) {
      bootstrapApp();
    }
  }
})();
/**
 * @fileoverview Accessible searchable and free-text combo-box controls for
 * selecting or typing positive and negative zero-shot text prompts.
 * @license
 * Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @fileoverview Functions to compute binary classification ROC and AUC metrics.
 * @license
 * Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @fileoverview Chart.js Receiver Operating Characteristic (ROC) curve
 * plotting, operating-point highlighting, and lifecycle cleanup.
 * @license
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @fileoverview Centralized runtime state and shared UI constants for the CXR
 * classification demo.
 * @license
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @fileoverview Shared utility functions for API URL resolution, file
 * downloads, and base64 float decoding.
 * @license
 * Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @fileoverview Text embedding decoding, loading, and zero-shot similarity
 * scoring utilities.
 * @license
 * Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @fileoverview Shared domain models and constants for the CXR classification
 * demo.
 * @license
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @fileoverview UI controllers for toasts, loading indicators, terminology
 * labels, condition chips, gallery filters, metrics panel, stepper status, and
 * demo navigation.
 * @license
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @fileoverview Cornerstone DICOM viewer initialization, tile rendering, popup
 * modal controls, and prediction badge styling.
 * @license
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @fileoverview Image embedding retrieval, TF.js classifier training,
 * zero-shot evaluation, ROC threshold adjustment, and CSV prediction export.
 * @license
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @fileoverview NIH ChestX-ray14 dataset CSV parsing, balanced sampling,
 * DICOM validation, and asynchronous dataset loading.
 * @license
 * Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/**
 * @fileoverview Browser application entry point wiring Cornerstone, CXR14
 * dataset loading, text embeddings, UI controls, and classifier/zero-shot
 * workflows.
 * @license
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
