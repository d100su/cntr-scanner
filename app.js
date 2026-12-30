(function () {
  const DEFAULT_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwGUS9km5agKuxf7wqOaDF8wL9hhoo7ppRb852fvsqTp6zwCSR5VmfmsgAxY3Pqul8/exec";
  const DEFAULT_OCR_WORKER_URL = "https://cntr-ocr.ireru00.workers.dev";
  const DEFAULT_SHEET1_URL = "https://docs.google.com/spreadsheets/d/1HZSMrea5HEB8EWUNomgNykyTewDEV-LaTSm7nfvJ82M/edit";
  const DEFAULT_SHEET2_URL = "https://docs.google.com/spreadsheets/d/1X6apFsFeBQ2vKLSIKOLriN28QsXNbS7EqepaP27JKcw/edit";

  const STORAGE_CFG = "cntr_pwa_cfg_v1";
  const STORAGE_CACHE = "cntr_pwa_rows_v1";
  const STORAGE_BLANK = "cntr_pwa_blank_rows_v1";
  const STORAGE_RECENT = "cntr_pwa_recent_v1";
  const STORAGE_TODAY_SEARCH = "cntr_pwa_today_search_v1";
  const STORAGE_WORK = "cntr_pwa_work_status_v1";
  const STORAGE_WORK_META = "cntr_pwa_work_meta_v1";
  const STORAGE_PAST_DONE = "cntr_pwa_past_done_v1";
  const STORAGE_PIVOT_MISSING = "cntr_pwa_pivot_missing_v1";
  const STORAGE_QUARTER = "cntr_pwa_last_quarter_v1";
  const STORAGE_DAY = "cntr_pwa_last_day_v1";
  const STORAGE_CAM_ID = "cntr_pwa_preferred_cam_id_v1";

  const state = {
    cfg: {
      apps_script_url: DEFAULT_APPS_SCRIPT_URL,
      sheet1_url: DEFAULT_SHEET1_URL,
      sheet2_url: DEFAULT_SHEET2_URL,
      sheet1_label: "현황",
      sheet1_updated_at: "-",
      sheet2_updated_at: "-",
      sheet1_rows: 0,
      sheet2_rows: 0,
    },
    rows: [],
    blankRows: [],
    recent: [],
    todaySearch: [],
    todaySearchDate: "",
    historyTab: "recent",
    workStatus: {},
    workMeta: {},
    pastDone: {},
    pivotMissing: {},
    filter: "all",
    workTypeFilter: "",
    query: "",
    busy: false,
    stream: null,
    ocrWorker: null,
  };

  const el = {
    metaRow: document.getElementById("metaRow"),
    statusBanner: document.getElementById("statusBanner"),
    linksPanel: document.getElementById("linksPanel"),
    toggleLinksBtn: document.getElementById("toggleLinksBtn"),
    refreshBtn: document.getElementById("refreshBtn"),
    sheet1Input: document.getElementById("sheet1Input"),
    sheet2Input: document.getElementById("sheet2Input"),
    scriptUrlInput: document.getElementById("scriptUrlInput"),
    saveLinksBtn: document.getElementById("saveLinksBtn"),
    saveAndLoadBtn: document.getElementById("saveAndLoadBtn"),
    searchInput: document.getElementById("searchInput"),
    clearBtn: document.getElementById("clearBtn"),
    searchBtn: document.getElementById("searchBtn"),
    autoScanBtn: document.getElementById("autoScanBtn"),
    switchCameraBtn: document.getElementById("switchCameraBtn"),
    cameraFileInput: document.getElementById("cameraFileInput"),
    albumFileInput: document.getElementById("albumFileInput"),
    ocrDetected: document.getElementById("ocrDetected"),
    filterChips: document.getElementById("filterChips"),
    openRemainModalBtn: document.getElementById("openRemainModalBtn"),
    remainPill: document.getElementById("remainPill"),
    remainModal: document.getElementById("remainModal"),
    remainModalSub: document.getElementById("remainModalSub"),
    remainModalBody: document.getElementById("remainModalBody"),
    closeRemainModalBtn: document.getElementById("closeRemainModalBtn"),
    confirmRemainCloseBtn: document.getElementById("confirmRemainCloseBtn"),
    refreshRemainBtn: document.getElementById("refreshRemainBtn"),
    copyRemainBtn: document.getElementById("copyRemainBtn"),
    resultCount: document.getElementById("resultCount"),
    resultList: document.getElementById("resultList"),
    scannerModal: document.getElementById("scannerModal"),
    scannerTitle: document.getElementById("scannerTitle"),
    closeCameraBtn: document.getElementById("closeCameraBtn"),
    closeCameraBackBtn: document.getElementById("closeCameraBackBtn"),
    liveVideo: document.getElementById("liveVideo"),
    previewImage: document.getElementById("previewImage"),
    scanDots: document.getElementById("scanDots"),
    guideFrame: document.getElementById("guideFrame"),
    guideLabel: document.getElementById("guideLabel"),
    snapNowBtn: document.getElementById("snapNowBtn"),
    scannerStatus: document.getElementById("scannerStatus"),
    workCanvas: document.getElementById("workCanvas"),
    toast: document.getElementById("toast"),
  };

  function todayMD() {
    try {
      const fmt = new Intl.DateTimeFormat("ko-KR", {
        timeZone: "Asia/Seoul",
        month: "2-digit",
        day: "2-digit",
      });
      const parts = fmt.formatToParts(new Date());
      const m = parts.find((p) => p.type === "month")?.value || "";
      const d = parts.find((p) => p.type === "day")?.value || "";
      if (m && d) return `${m}/${d}`;
    } catch (_) {}
    const n = new Date();
    return `${String(n.getMonth() + 1).padStart(2, "0")}/${String(n.getDate()).padStart(2, "0")}`;
  }

  function nowStamp() {
    const n = new Date();
    return `${String(n.getMonth() + 1).padStart(2, "0")}/${String(n.getDate()).padStart(2, "0")} ${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`;
  }

  function currentQuarterInfo() {
    try {
      const fmt = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      const parts = fmt.formatToParts(new Date());
      const get = (t) => parts.find((p) => p.type === t)?.value || "";
      const ymd = `${get("year")}-${get("month")}-${get("day")}`;
      const hh = Number(get("hour")) % 24;
      const mm = Number(get("minute"));
      const mins = hh * 60 + mm;
      if (mins >= 480 && mins < 600) return { tag: `${ymd}_Q1`, label: "1쿼터" };   // 08:00 ~ 10:00
      if (mins >= 630 && mins < 710) return { tag: `${ymd}_Q2`, label: "2쿼터" };   // 10:30 ~ 11:50
      if (mins >= 775 && mins < 900) return { tag: `${ymd}_Q3`, label: "3쿼터" };   // 12:55 ~ 15:00
      if (mins >= 930 && mins < 1010) return { tag: `${ymd}_Q4`, label: "4쿼터" };  // 15:30 ~ 16:50
      return null;
    } catch (_) {
      return null;
    }
  }

  function todayYmdKst() {
    try {
      const fmt = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
      return fmt.format(new Date());
    } catch (_) {
      return "";
    }
  }

  function isWeekendKst() {
    try {
      const wd = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Seoul",
        weekday: "short",
      }).format(new Date());
      return wd === "Sat" || wd === "Sun";
    } catch (_) {
      return false;
    }
  }

  function checkQuarterAutoRefresh() {
    if (state.busy) return false;
    const ymd = todayYmdKst();
    const q = currentQuarterInfo();
    let lastDay = "";
    let lastTag = "";
    try {
      lastDay = localStorage.getItem(STORAGE_DAY) || "";
      lastTag = localStorage.getItem(STORAGE_QUARTER) || "";
    } catch (_) {}

    // 1) 당일 첫 접속 (오전 8시 이전 등 쿼터 외 시간 포함) → 무조건 1회 자동 갱신
    if (ymd && lastDay !== ymd) {
      try {
        localStorage.setItem(STORAGE_DAY, ymd);
        if (q) localStorage.setItem(STORAGE_QUARTER, q.tag);
      } catch (_) {}
      refreshAll(q ? q.label : "당일 첫 접속", q ? q.tag : `${ymd}_FIRST`);
      return true;
    }

    // 2) 각 쿼터(Q1~Q4) 시작 후 첫 접속 → 1회 자동 갱신
    if (!q) return false;
    if (lastTag === q.tag) return false;
    try {
      localStorage.setItem(STORAGE_QUARTER, q.tag);
    } catch (_) {}
    refreshAll(q.label, q.tag);
    return true;
  }

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("show"), 1600);
  }

  function setBanner(kind, text) {
    if (!text) {
      el.statusBanner.className = "status-banner";
      el.statusBanner.textContent = "";
      return;
    }
    el.statusBanner.className = `status-banner show ${kind}`;
    el.statusBanner.textContent = text;
  }

  function extractSheetId(raw) {
    const s = String(raw || "").trim();
    const m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/);
    if (m) return m[1];
    if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
    return "";
  }

  function normCntr(v) {
    return String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function isValidCntr(key) {
    return key.length >= 8 && key.length <= 16 && /[A-Z]/.test(key) && /\d/.test(key);
  }

  function mapYard(y) {
    const s = String(y || "").trim();
    if (s === "신") return "부산";
    if (s === "북") return "북항";
    if (s === "DT" || s === "KI") return "광양";
    return s;
  }

  function normDate(v) {
    if (v === null || v === undefined) return "";
    if (v instanceof Date && !isNaN(v.getTime())) {
      return `${String(v.getMonth() + 1).padStart(2, "0")}/${String(v.getDate()).padStart(2, "0")}`;
    }
    const s = String(v).trim();
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (m) return `${String(Number(m[2])).padStart(2, "0")}/${String(Number(m[3])).padStart(2, "0")}`;
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})$/);
    if (m) return `${String(Number(m[1])).padStart(2, "0")}/${String(Number(m[2])).padStart(2, "0")}`;
    return s;
  }

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadLocal() {
    try {
      const cfg = JSON.parse(localStorage.getItem(STORAGE_CFG) || "null");
      if (cfg) state.cfg = { ...state.cfg, ...cfg };
      const rows = JSON.parse(localStorage.getItem(STORAGE_CACHE) || "null");
      if (Array.isArray(rows)) state.rows = rows;
      const brows = JSON.parse(localStorage.getItem(STORAGE_BLANK) || "null");
      if (Array.isArray(brows)) state.blankRows = brows;
      const rec = JSON.parse(localStorage.getItem(STORAGE_RECENT) || "null");
      if (Array.isArray(rec)) state.recent = rec;
      const td = JSON.parse(localStorage.getItem(STORAGE_TODAY_SEARCH) || "null");
      const todayKey = todayYmdKst();
      if (td && td.date === todayKey && Array.isArray(td.items)) {
        state.todaySearchDate = todayKey;
        state.todaySearch = td.items;
      } else {
        state.todaySearchDate = todayKey;
        state.todaySearch = [];
        try {
          localStorage.setItem(STORAGE_TODAY_SEARCH, JSON.stringify({ date: todayKey, items: [] }));
        } catch (_) {}
      }
      const ws = JSON.parse(localStorage.getItem(STORAGE_WORK) || "null");
      if (ws && typeof ws === "object") state.workStatus = ws;
      const wm = JSON.parse(localStorage.getItem(STORAGE_WORK_META) || "null");
      if (wm && typeof wm === "object") state.workMeta = wm;
      const pd = JSON.parse(localStorage.getItem(STORAGE_PAST_DONE) || "null");
      if (pd && typeof pd === "object") state.pastDone = pd;
      const pm = JSON.parse(localStorage.getItem(STORAGE_PIVOT_MISSING) || "null");
      if (pm && typeof pm === "object") state.pivotMissing = pm;
    } catch (_) {}
    if (el.scriptUrlInput) el.scriptUrlInput.value = state.cfg.apps_script_url || DEFAULT_APPS_SCRIPT_URL;
    el.sheet1Input.value = state.cfg.sheet1_url || DEFAULT_SHEET1_URL;
    el.sheet2Input.value = state.cfg.sheet2_url || DEFAULT_SHEET2_URL;
  }

  function ensureTodaySearchFresh() {
    const todayKey = todayYmdKst();
    if (!todayKey) return false;
    if (state.todaySearchDate !== todayKey) {
      state.todaySearchDate = todayKey;
      state.todaySearch = [];
      try {
        localStorage.setItem(STORAGE_TODAY_SEARCH, JSON.stringify({ date: todayKey, items: [] }));
      } catch (_) {}
      return true;
    }
    return false;
  }

  function saveTodaySearchStorage() {
    try {
      localStorage.setItem(
        STORAGE_TODAY_SEARCH,
        JSON.stringify({ date: state.todaySearchDate || todayYmdKst(), items: state.todaySearch })
      );
    } catch (_) {}
  }

  function saveRecent(rowsMatched) {
    if (!rowsMatched || rowsMatched.length === 0) return;
    ensureTodaySearchFresh();
    const today = todayMD();
    // Save top matched rows (up to 5 per search/scan), dedup by cntr
    const picks = rowsMatched.slice(0, 5);
    const seen = new Set(picks.map((r) => r[0]));
    const stamped = picks.map((r) => [...r, nowStamp(), r[2] === today]);
    const next = stamped.concat(
      state.recent.filter((it) => !seen.has(it[0]))
    ).slice(0, 20);
    state.recent = next;
    try {
      localStorage.setItem(STORAGE_RECENT, JSON.stringify(state.recent));
    } catch (_) {}

    // Accumulate ALL unique searches for today (resets at 00:00 KST)
    const todayNext = stamped.concat(
      state.todaySearch.filter((it) => !seen.has(it[0]))
    );
    state.todaySearch = todayNext;
    saveTodaySearchStorage();
  }

  function saveWork() {
    try {
      localStorage.setItem(STORAGE_WORK, JSON.stringify(state.workStatus));
      localStorage.setItem(STORAGE_WORK_META, JSON.stringify(state.workMeta));
    } catch (_) {}
  }

  function findRowByCntr(cntr) {
    for (let i = 0; i < state.rows.length; i++) {
      if (state.rows[i][0] === cntr) return state.rows[i];
    }
    return null;
  }

  function findStatusRowByCntr(cntr) {
    for (let i = 0; i < state.rows.length; i++) {
      const r = state.rows[i];
      if (Number(r[6]) === 1 && r[0] === cntr) return r;
    }
    return null;
  }

  // 2026~2027 한국 법정공휴일·대체공휴일 (YYYY-MM-DD)
  const KR_HOLIDAYS = new Set([
    // 2026
    "2026-01-01", "2026-02-16", "2026-02-17", "2026-02-18",
    "2026-03-01", "2026-03-02", "2026-05-05", "2026-05-24", "2026-05-25",
    "2026-06-06", "2026-08-15", "2026-08-17",
    "2026-09-24", "2026-09-25", "2026-09-26",
    "2026-10-03", "2026-10-05", "2026-10-09", "2026-12-25",
    // 2027
    "2027-01-01", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09",
    "2027-03-01", "2027-05-05", "2027-05-13", "2027-06-06",
    "2027-08-15", "2027-08-16",
    "2027-09-14", "2027-09-15", "2027-09-16",
    "2027-10-03", "2027-10-04", "2027-10-09", "2027-10-11", "2027-12-25",
  ]);

  function getUrgentDateSet() {
    const out = new Set();
    const ymd = todayYmdKst();
    if (!ymd) return out;
    const [y, m, d] = ymd.split("-").map(Number);
    const base = new Date(Date.UTC(y, m - 1, d));
    const pad2 = (n) => String(n).padStart(2, "0");
    const isOff = (dt) => {
      const wd = dt.getUTCDay();
      const key = `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
      return wd === 0 || wd === 6 || KR_HOLIDAYS.has(key);
    };
    const mmdd = (dt) => `${pad2(dt.getUTCMonth() + 1)}/${pad2(dt.getUTCDate())}`;
    // 내일이 평일이면 내일(오늘+내일)까지, 내일이 주말/공휴일이면 바로 이어지는 연휴 끝까지 포함
    const tomorrow = new Date(base.getTime() + 86400000);
    if (!isOff(tomorrow)) {
      out.add(mmdd(tomorrow));
      return out;
    }
    for (let i = 1; i <= 14; i++) {
      const dt = new Date(base.getTime() + i * 86400000);
      if (isOff(dt)) {
        out.add(mmdd(dt));
      } else {
        break;
      }
    }
    return out;
  }

  function applyPastDoneList(arr) {
    if (!Array.isArray(arr)) return false;
    const next = {};
    arr.forEach((c) => {
      const k = String(c || "").trim().toUpperCase();
      if (k) next[k] = true;
    });
    const prevKey = JSON.stringify(state.pastDone || {});
    const nextKey = JSON.stringify(next);
    state.pastDone = next;
    try { localStorage.setItem(STORAGE_PAST_DONE, nextKey); } catch (_) {}
    return prevKey !== nextKey;
  }

  function applyPivotMissingList(arr) {
    if (!Array.isArray(arr)) return false;
    const next = {};
    arr.forEach((c) => {
      const k = String(c || "").trim().toUpperCase();
      if (k) next[k] = true;
    });
    const prevKey = JSON.stringify(state.pivotMissing || {});
    const nextKey = JSON.stringify(next);
    state.pivotMissing = next;
    try { localStorage.setItem(STORAGE_PIVOT_MISSING, nextKey); } catch (_) {}
    return prevKey !== nextKey;
  }

  function isPastRowBySource(source) {
    const sm = String(source || "").match(/현황(\d{1,2})\.(\d{1,2})/);
    if (!sm) return false;
    const cur = getKstTodayYmdParts();
    const ymd = mmddToYmdNum(Number(sm[1]), Number(sm[2]), cur);
    return ymd > 0 && ymd < cur.ymd;
  }

  function isDone(cntr, rowSnapshot) {
    const manual = state.workStatus[cntr];
    if (manual === "done") return true;
    if (manual === "todo") return false;
    // 오늘 현황 시트(C열 색) 또는 최근 5일 현황 시트(pastDone)를 단일 기준으로 사용
    const statusRow = findStatusRowByCntr(cntr);
    if (statusRow && Number(statusRow[8]) === 1) return true;
    if (rowSnapshot && Number(rowSnapshot[6]) === 1 && Number(rowSnapshot[8]) === 1) return true;
    if (state.pastDone && state.pastDone[cntr]) return true;
    return false;
  }

  function cleanWorkType(raw) {
    const s = raw ? String(raw).trim() : "";
    if (!s || /^\d{2}\/\d{2} \d{2}:\d{2}$/.test(s)) return "";
    return s;
  }

  function is40ftRow(r) {
    const line = String((r && r[1]) || "").toUpperCase();
    return line.includes("40'") || /^\s*40\b/.test(line);
  }

  function normalizeRemainBucket(raw) {
    const s = cleanWorkType(raw).replace(/\s+/g, "").toUpperCase();
    if (!s) return "기타";
    if (s.startsWith("F1") || s.startsWith("1F")) return "1F";
    if (s.startsWith("F2") || s.startsWith("2F")) return "2F";
    if (s.startsWith("W(재)")) return "W(재)";
    if (s.startsWith("W")) return "W";
    if (s.startsWith("KK")) return "KK";
    return cleanWorkType(raw) || "기타";
  }

  const BUCKET_ORDER = ["1F", "2F", "W", "W(재)", "KK"];

  function computeRemainStatsForRows(statusRows, useManualToggle, blankRows) {
    const map20 = new Map();
    const map40 = new Map();
    const blRows = Array.isArray(blankRows) ? blankRows : [];
    const allRows = statusRows.concat(blRows);
    let totAll = 0;
    let totRemain = 0;
    for (const r of allRows) {
      const size = is40ftRow(r) ? "40'" : "20'";
      const bucket = normalizeRemainBucket(r[7]);
      const target = size === "40'" ? map40 : map20;
      const g = target.get(bucket) || { remain: 0, total: 0, remainRows: [] };
      g.total += 1;
      totAll += 1;
      const hasCntr = Boolean(r[0]);
      const done = hasCntr && useManualToggle ? isDone(r[0], r) : Number(r[8]) === 1;
      if (!done) {
        g.remain += 1;
        totRemain += 1;
        g.remainRows.push({
          row: r,
          dateTag: "",
          isBlank: !hasCntr || String(r[0]).startsWith("BLANK_") || String(r[0]).startsWith("DO_"),
        });
      }
      target.set(bucket, g);
    }
    const sortEntries = (m) => {
      const out = [];
      BUCKET_ORDER.forEach((b) => {
        const g = m.get(b);
        if (g && g.remain > 0) out.push({ label: b, remain: g.remain, total: g.total, remainRows: g.remainRows });
      });
      m.forEach((g, b) => {
        if (!BUCKET_ORDER.includes(b) && g.remain > 0) {
          out.push({ label: b, remain: g.remain, total: g.total, remainRows: g.remainRows });
        }
      });
      return out;
    };
    return {
      hasSheet1: allRows.length > 0,
      totRemain,
      totAll,
      blankCount: blRows.length,
      items20: sortEntries(map20),
      items40: sortEntries(map40),
    };
  }

  function computeRemainStats() {
    const statusRows = state.rows.filter((r) => Number(r[6]) === 1);
    return computeRemainStatsForRows(statusRows, true, state.blankRows);
  }

  function normShipDateStr(val) {
    if (val === null || val === undefined) return "";
    const s = String(val).trim();
    if (!s) return "";
    const m1 = s.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (m1) return `${m1[1].padStart(2, "0")}/${m1[2].padStart(2, "0")}`;
    const m2 = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m2) return `${m2[2].padStart(2, "0")}/${m2[3].padStart(2, "0")}`;
    const monMap = { Jan:"01", Feb:"02", Mar:"03", Apr:"04", May:"05", Jun:"06", Jul:"07", Aug:"08", Sep:"09", Oct:"10", Nov:"11", Dec:"12" };
    const m3 = s.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2})\s+\d{4}/);
    if (m3) return `${monMap[m3[1]]}/${m3[2].padStart(2, "0")}`;
    const m4 = s.match(/(\d{1,2})\/(\d{1,2})/);
    return m4 ? `${m4[1].padStart(2, "0")}/${m4[2].padStart(2, "0")}` : s;
  }

  function syncSavedListsWithDb() {
    if (!Array.isArray(state.rows) || state.rows.length === 0) return;
    const byId = {};
    for (let i = 0; i < state.rows.length; i++) {
      const r = state.rows[i];
      if (r && r[0]) byId[String(r[0]).toUpperCase()] = r;
    }
    const patch = (arr) => {
      if (!Array.isArray(arr)) return arr;
      let dirty = false;
      const next = arr.map((it) => {
        if (!it || !it[0]) return it;
        const latest = byId[String(it[0]).toUpperCase()];
        if (!latest) return it;
        if (it[2] !== latest[2] || it[3] !== latest[3] || it[4] !== latest[4] || it[7] !== latest[7]) {
          dirty = true;
          return latest.slice();
        }
        return it;
      });
      return dirty ? next : arr;
    };
    const nextRecent = patch(state.recent);
    const nextToday = patch(state.todaySearch);
    if (nextRecent !== state.recent) {
      state.recent = nextRecent;
      try { localStorage.setItem(STORAGE_RECENT, JSON.stringify(state.recent)); } catch (_) {}
    }
    if (nextToday !== state.todaySearch) {
      state.todaySearch = nextToday;
      saveTodaySearchStorage();
    }
  }

  function normalizeDbRows(list) {
    if (!Array.isArray(list)) return [];
    return list.map((r) => {
      if (!Array.isArray(r)) return r;
      const copy = r.slice();
      if (copy.length > 2) copy[2] = normShipDateStr(copy[2]);
      return copy;
    });
  }

  function renderWorkSummary() {
    if (!el.remainPill) return;
    let totRemain = null;
    if (typeof remainState !== "undefined" && remainState && Array.isArray(remainState.days)) {
      totRemain = remainState.days.reduce((sum, d) => sum + (Number(d.remain_count) || 0), 0);
    } else {
      const stats = computeRemainStats();
      if (stats.hasSheet1) totRemain = stats.totRemain;
    }
    if (totRemain === null) {
      el.remainPill.className = "remain-pill is-empty";
      el.remainPill.textContent = "집계 중";
      return;
    }
    el.remainPill.className = "remain-pill" + (totRemain === 0 ? " is-zero" : "");
    el.remainPill.textContent = `${totRemain}건`;
  }

  const STORAGE_REMAIN_DAYS = "cntr_remain_days_v1";
  const remainState = {
    days: null,
    updatedAt: "",
    loading: false,
    inFlight: false,
    error: "",
    activeIdx: -1, // -1 = 전체(4일 합계), 0..3 = D-day..D-3
    expandedKey: "", // e.g. "20'|W"
    expandedDayIdx: -1, // 전체 탭 날짜별 칩 아코디언 (-1 = 닫힘)
  };

  function getKstTodayYmdParts() {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const map = {};
    for (const p of parts) map[p.type] = p.value;
    const y = Number(map.year);
    const m = Number(map.month);
    const d = Number(map.day);
    return { y, m, d, ymd: y * 10000 + m * 100 + d };
  }

  function mmddToYmdNum(mm, dd, cur) {
    let y = cur.y;
    if (cur.m === 12 && mm <= 2) y = cur.y + 1;
    else if (cur.m <= 2 && mm >= 11) y = cur.y - 1;
    return y * 10000 + mm * 100 + dd;
  }

  // Sheets가 "12.30"을 숫자 12.3으로 잘라 미래 물량이 섞이는 현상 방지 (출처 "현황MM.dd" 기준 미래 제외)
  function filterFutureRemainDays(days) {
    if (!Array.isArray(days)) return [];
    const cur = getKstTodayYmdParts();
    const isFutureRow = (r) => {
      const src = String((r && r[4]) || "");
      const sm = src.match(/현황(\d{1,2})\.(\d{1,2})/);
      if (!sm) return false;
      return mmddToYmdNum(Number(sm[1]), Number(sm[2]), cur) > cur.ymd;
    };
    const out = [];
    for (const d of days) {
      if (!d) continue;
      const rows = (Array.isArray(d.rows) ? d.rows : []).filter((r) => !isFutureRow(r));
      const blankRows = (Array.isArray(d.blank_rows) ? d.blank_rows : []).filter((r) => !isFutureRow(r));
      const origTotal = (Array.isArray(d.rows) ? d.rows.length : 0) + (Array.isArray(d.blank_rows) ? d.blank_rows.length : 0);
      if (origTotal > 0 && rows.length === 0 && blankRows.length === 0) continue;
      out.push(Object.assign({}, d, { rows, blank_rows: blankRows }));
    }
    return out;
  }

  // 오늘 이후(미래) 현황 중 이미 완료된 선작업 건 집계
  function computeFuturePreworkGroups() {
    if (!Array.isArray(state.rows) || state.rows.length === 0) return [];
    const cur = getKstTodayYmdParts();
    const byDate = new Map();
    for (const r of state.rows) {
      if (!r || !r[0]) continue;
      if (!isDone(r[0], r)) continue;
      const src = String(r[4] || "");
      const sm = src.match(/현황(\d{1,2})\.(\d{1,2})/);
      if (!sm) continue;
      const mm = Number(sm[1]);
      const dd = Number(sm[2]);
      const ymd = mmddToYmdNum(mm, dd, cur);
      if (ymd <= cur.ymd) continue;
      const dateLabel = `${String(mm).padStart(2, "0")}/${String(dd).padStart(2, "0")}`;
      const bucket = normalizeRemainBucket(r[7]);
      const typeLabel = is40ftRow(r) ? `40' ${bucket}` : bucket;
      const entry = byDate.get(ymd) || { ymd, dateLabel, total: 0, counts: new Map() };
      entry.total += 1;
      entry.counts.set(typeLabel, (entry.counts.get(typeLabel) || 0) + 1);
      byDate.set(ymd, entry);
    }
    const sortedDates = Array.from(byDate.values()).sort((a, b) => a.ymd - b.ymd);
    const sortRank = (label) => {
      const bare = label.replace(/^40'\s+/, "");
      const i = BUCKET_ORDER.indexOf(bare);
      const is40 = label.startsWith("40' ") ? 100 : 0;
      return is40 + (i >= 0 ? i : 50);
    };
    return sortedDates.map((d) => ({
      ymd: d.ymd,
      dateLabel: d.dateLabel,
      total: d.total,
      items: Array.from(d.counts.entries())
        .sort((a, b) => sortRank(a[0]) - sortRank(b[0]) || a[0].localeCompare(b[0]))
        .map(([label, count]) => ({ label, count })),
    }));
  }

  function renderPreworkSectionHtml() {
    const groups = computeFuturePreworkGroups();
    if (groups.length === 0) return "";
    const rowsHtml = groups.map((g) => {
      const detail = g.items.map((it) => `${escapeHtml(it.label)} <strong>${it.count}개</strong>`).join(" · ");
      return `<div class="remain-prework-row">` +
        `<span class="remain-prework-date">${escapeHtml(g.dateLabel)} 선작업</span>` +
        `<span class="remain-prework-sep">·</span>` +
        `<span class="remain-prework-items">${detail}</span>` +
      `</div>`;
    }).join("");
    return `<div class="remain-prework-section">` +
      `<div class="remain-sec-title">📦 선작업 완료</div>` +
      rowsHtml +
    `</div>`;
  }

  function loadRemainDaysCache() {
    try {
      const raw = localStorage.getItem(STORAGE_REMAIN_DAYS);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.days) && parsed.days.length > 0) {
        remainState.days = filterFutureRemainDays(parsed.days);
        if (typeof parsed.updatedAt === "string") remainState.updatedAt = parsed.updatedAt;
      }
    } catch (_) {}
  }

  function saveRemainDaysCache(days, updatedAt) {
    try {
      localStorage.setItem(STORAGE_REMAIN_DAYS, JSON.stringify({ days, updatedAt: updatedAt || "", savedAt: Date.now() }));
    } catch (_) {}
  }

  async function fetchRemainDays(silent, force) {
    const scriptUrl = (state.cfg.apps_script_url || "").trim();
    if (!scriptUrl || remainState.inFlight) return;
    remainState.inFlight = true;
    if (el.refreshRemainBtn) {
      el.refreshRemainBtn.disabled = true;
      el.refreshRemainBtn.textContent = force ? "DB 갱신 중…" : "확인 중…";
    }
    if (!silent) {
      remainState.loading = true;
      remainState.error = "";
      renderRemainModalContent();
    }
    const timeoutMs = force ? 30000 : 12000;
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const sep = scriptUrl.includes("?") ? "&" : "?";
      let syncMsg = "";
      let data = null;
      let usedCombined = false;
      if (force) {
        const sRes = await fetch(`${scriptUrl}${sep}mode=sync_db&force=1&with_remain=1&_=${Date.now()}`, {
          cache: "no-store",
          signal: ctrl ? ctrl.signal : undefined,
        });
        if (!sRes.ok) throw new Error(`HTTP ${sRes.status}`);
        const sData = await sRes.json();
        if (sData && sData.ok === false) {
          throw new Error(sData.error || "서버 동기화 오류");
        }
        if (sData && sData.ok) {
          if (sData.busy) {
            syncMsg = "방금 자동 갱신 중 · 최신 DB 먼저 표시해요";
          } else if (sData.skipped) {
            syncMsg = "변경 없음 · 최신 상태예요";
          } else {
            const parts = [];
            if (sData.inserted > 0) parts.push(`+${sData.inserted}`);
            if (sData.updated > 0) parts.push(`갱신 ${sData.updated}`);
            if (sData.ship_date_updated > 0) parts.push(`선적일 ${sData.ship_date_updated}`);
            if (sData.removed_cancel > 0) parts.push(`취소삭제 ${sData.removed_cancel}`);
            syncMsg = parts.length > 0 ? `DB 갱신 완료 (${parts.join(" · ")})` : "DB 이미 최신 상태예요";
          }
          // db-v59: sync_db 응답에 days·work_status·pivot_missing이 함께 오면 추가 왕복 생략!
          if (Array.isArray(sData.days)) {
            data = sData;
            usedCombined = true;
            if (sData.work_status && typeof sData.work_status === "object") {
              state.workStatus = sData.work_status;
            }
            if (Array.isArray(sData.pivot_missing)) {
              const pm = {};
              sData.pivot_missing.forEach((id) => { if (id) pm[String(id).toUpperCase()] = true; });
              state.pivotMissing = pm;
            }
          }
        }
      }
      if (!data) {
        const forceParam = force ? "&force=1" : "";
        const res = await fetch(`${scriptUrl}${sep}mode=remain_days${forceParam}&_=${Date.now()}`, {
          cache: "no-store",
          signal: ctrl ? ctrl.signal : undefined,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        data = await res.json();
      }
      if (!data || !data.ok || !Array.isArray(data.days)) {
        throw new Error("Code.gs 업데이트 필요");
      }
      const filteredDays = filterFutureRemainDays(data.days);
      remainState.days = filteredDays;
      renderWorkSummary();
      remainState.updatedAt = String(data.updated_at || data.synced_at || "");
      remainState.error = "";
      saveRemainDaysCache(filteredDays, remainState.updatedAt);
      if (remainState.activeIdx >= remainState.days.length) remainState.activeIdx = -1;
      if (force) {
        showToast(syncMsg || "DB 최신 상태로 갱신했어요");
        if (!usedCombined && typeof refreshAll === "function") {
          setTimeout(() => { refreshAll(); }, 150);
        }
      }
    } catch (err) {
      const isTimeout = err && err.name === "AbortError";
      const reason = isTimeout
        ? `응답 지연 (${Math.round(timeoutMs / 1000)}초 초과)`
        : (err && err.message ? err.message : "조회 실패");
      if (!silent || !remainState.days) {
        remainState.error = reason;
      }
      if (force) showToast(`DB 갱신 실패 · ${reason}`);
    } finally {
      if (timer) clearTimeout(timer);
      remainState.inFlight = false;
      remainState.loading = false;
      if (el.refreshRemainBtn) {
        el.refreshRemainBtn.disabled = false;
        el.refreshRemainBtn.textContent = "🔄 DB 갱신";
      }
      renderRemainModalContent();
    }
  }

  function fmtSlashDate(dateTag) {
    return String(dateTag || "").replace(/\./g, "/");
  }

  function computeTotalRemainStats(days) {
    const map20 = new Map();
    const map40 = new Map();
    const perDay = [];
    let totAll = 0;
    let totRemain = 0;
    let totBlank = 0;
    days.forEach((d) => {
      const isTodayEntry = d.offset_label === "D-day";
      const rows = Array.isArray(d.rows) ? d.rows : [];
      const blRows = Array.isArray(d.blank_rows) ? d.blank_rows : [];
      const allRows = rows.concat(blRows);
      const st = computeRemainStatsForRows(rows, isTodayEntry, blRows);
      perDay.push({
        label: isTodayEntry ? "오늘" : d.offset_label,
        dateTag: fmtSlashDate(d.date_tag),
        remain: st.totRemain,
        total: st.totAll,
      });
      totAll += st.totAll;
      totRemain += st.totRemain;
      totBlank += blRows.length;
      for (const r of allRows) {
        const size = is40ftRow(r) ? "40'" : "20'";
        const bucket = normalizeRemainBucket(r[7]);
        const target = size === "40'" ? map40 : map20;
        const g = target.get(bucket) || { remain: 0, total: 0, remainRows: [] };
        g.total += 1;
        const hasCntr = Boolean(r[0]);
        const done = hasCntr && isTodayEntry ? isDone(r[0], r) : Number(r[8]) === 1;
        if (!done) {
          g.remain += 1;
          g.remainRows.push({
            row: r,
            dateTag: fmtSlashDate(d.date_tag),
            isBlank: !hasCntr || String(r[0]).startsWith("BLANK_") || String(r[0]).startsWith("DO_"),
          });
        }
        target.set(bucket, g);
      }
    });
    const sortEntries = (m) => {
      const out = [];
      BUCKET_ORDER.forEach((b) => {
        const g = m.get(b);
        if (g && g.remain > 0) out.push({ label: b, remain: g.remain, total: g.total, remainRows: g.remainRows });
      });
      m.forEach((g, b) => {
        if (!BUCKET_ORDER.includes(b) && g.remain > 0) {
          out.push({ label: b, remain: g.remain, total: g.total, remainRows: g.remainRows });
        }
      });
      return out;
    };
    return {
      hasSheet1: totAll > 0,
      totRemain,
      totAll,
      blankCount: totBlank,
      perDay,
      items20: sortEntries(map20),
      items40: sortEntries(map40),
    };
  }

  function getActiveRemainEntry() {
    if (Array.isArray(remainState.days) && remainState.days.length > 0) {
      if (remainState.activeIdx === -1) {
        return {
          label: `전체 (${remainState.days.length}일 합계)`,
          sheetName: remainState.days.map((d) => d.date_tag).join(" · "),
          isToday: false,
          isTotal: true,
          stats: computeTotalRemainStats(remainState.days),
        };
      }
      const entry = remainState.days[remainState.activeIdx] || remainState.days[0];
      const isTodayEntry = entry.offset_label === "D-day";
      const dSlash = fmtSlashDate(entry.date_tag);
      return {
        label: isTodayEntry ? `${dSlash} (오늘)` : `${dSlash}`,
        sheetName: entry.name || "현황",
        isToday: isTodayEntry,
        isTotal: false,
        stats: computeRemainStatsForRows(Array.isArray(entry.rows) ? entry.rows : [], isTodayEntry, Array.isArray(entry.blank_rows) ? entry.blank_rows : []),
      };
    }
    return {
      label: "D-day",
      sheetName: state.cfg.sheet1_label || "당일 현황",
      isToday: true,
      isTotal: false,
      stats: computeRemainStats(),
    };
  }

  function renderRemainModalContent() {
    if (!el.remainModalBody) return;
    const tabsHtml = (() => {
      if (Array.isArray(remainState.days) && remainState.days.length > 0) {
        const tot = computeTotalRemainStats(remainState.days);
        const totTab = `<button class="remain-tab${remainState.activeIdx === -1 ? " active" : ""}" type="button" data-remain-day="-1">` +
          `<span>전체</span>` +
          `<span class="rt-date">${remainState.days.length}일</span>` +
          `<span class="rt-cnt">${tot.totRemain}건</span>` +
        `</button>`;
        const dayTabs = remainState.days.map((d, i) => {
          const st = computeRemainStatsForRows(Array.isArray(d.rows) ? d.rows : [], d.offset_label === "D-day", Array.isArray(d.blank_rows) ? d.blank_rows : []);
          const active = i === remainState.activeIdx ? " active" : "";
          const sub = d.offset_label === "D-day" ? "오늘" : d.offset_label;
          return `<button class="remain-tab${active}" type="button" data-remain-day="${i}">` +
            `<span>${escapeHtml(fmtSlashDate(d.date_tag))}</span>` +
            `<span class="rt-date">${escapeHtml(sub)}</span>` +
            `<span class="rt-cnt">${st.totRemain}건</span>` +
          `</button>`;
        }).join("");
        return `<div class="remain-tabs">${totTab}${dayTabs}</div>`;
      }
      if (remainState.loading) {
        return `<div class="remain-tabs"><button class="remain-tab" type="button" disabled><span>전체</span><span class="rt-cnt">…</span></button><button class="remain-tab active" type="button" disabled><span>D-day</span><span class="rt-cnt">현재</span></button><button class="remain-tab" type="button" disabled><span>D-1</span><span class="rt-cnt">…</span></button><button class="remain-tab" type="button" disabled><span>D-2</span><span class="rt-cnt">…</span></button><button class="remain-tab" type="button" disabled><span>D-3</span><span class="rt-cnt">…</span></button></div>`;
      }
      return "";
    })();

    const active = getActiveRemainEntry();
    const stats = active.stats;
    if (el.remainModalSub) {
      const blTxt = stats.blankCount > 0 ? ` · 번호미정 ${stats.blankCount}건 포함` : "";
      const updTxt = remainState.updatedAt ? ` · 갱신 ${remainState.updatedAt}` : "";
      el.remainModalSub.textContent = `컨테이너_작업DB · 오늘 이하 미작업${blTxt}${updTxt}`;
    }
    const errNote = remainState.error
      ? `<div class="remain-empty" style="padding:8px 0;font-size:12px;">DB 조회 대기 (${escapeHtml(remainState.error)})</div>`
      : "";

    const renderRemainItemsHtml = (list, showDateBadge) => {
      if (!Array.isArray(list) || list.length === 0) {
        return `<div class="remain-empty" style="padding:10px 0;font-size:12px;">남은 물량이 없어요!</div>`;
      }
      return list.map((item) => {
        const r = item.row || [];
        const cntr = r[0] ? String(r[0]) : "";
        const line = String(r[1] || "").trim() || "(공란)";
        const sdate = normShipDateStr(r[2]) || "-";
        const yard = String(r[3] || "").trim() || "-";
        const src = String(r[4] || "").trim();
        const rowNo = r[5] ? `${r[5]}행` : "";
        const wt = cleanWorkType(r[7]) || item.bucket || "-";
        const cntrHtml = item.isBlank
          ? `<span class="remain-item-blank">번호미정</span>`
          : `<span class="remain-item-cntr">${escapeHtml(cntr)}</span>`;
        const dateBadge = showDateBadge && item.dateTag
          ? `<span class="remain-item-date">${escapeHtml(item.dateTag)}</span>`
          : "";
        const srcShort = src ? `${src}${rowNo ? ` (${rowNo})` : ""}` : rowNo;
        return `<div class="remain-detail-item">` +
          `<div class="remain-detail-top">${cntrHtml}<span class="wt-tag">${escapeHtml(wt)}</span><span class="remain-item-ship">${escapeHtml(sdate)}</span></div>` +
          `<div class="remain-detail-sub">${dateBadge}<span>${escapeHtml(line)} · ${escapeHtml(yard)}${srcShort ? ` · ${escapeHtml(srcShort)}` : ""}</span></div>` +
        `</div>`;
      }).join("");
    };

    const perDayHtml = (() => {
      if (!active.isTotal || !Array.isArray(stats.perDay)) return "";
      const chips = stats.perDay.map((pd, idx) => {
        const isOpen = remainState.expandedDayIdx === idx;
        return `<button class="remain-day-chip${pd.remain === 0 ? " is-zero" : ""}${isOpen ? " is-active" : ""}" type="button" data-remain-day-expand="${idx}" aria-expanded="${isOpen}">${escapeHtml(pd.dateTag)} <strong>${pd.remain}개</strong> ${isOpen ? "▾" : "▸"}</button>`;
      }).join("");
      let drawerHtml = "";
      const expIdx = remainState.expandedDayIdx;
      if (expIdx >= 0 && Array.isArray(remainState.days) && remainState.days[expIdx]) {
        const dEntry = remainState.days[expIdx];
        const isTodayEntry = dEntry.offset_label === "D-day";
        const dRows = Array.isArray(dEntry.rows) ? dEntry.rows : [];
        const dBlank = Array.isArray(dEntry.blank_rows) ? dEntry.blank_rows : [];
        const dAll = dRows.concat(dBlank);
        const undoneList = [];
        for (const r of dAll) {
          const hasCntr = Boolean(r[0]);
          const done = hasCntr && isTodayEntry ? isDone(r[0], r) : Number(r[8]) === 1;
          if (!done) {
            undoneList.push({
              row: r,
              dateTag: fmtSlashDate(dEntry.date_tag),
              bucket: normalizeRemainBucket(r[7]),
              isBlank: !hasCntr || String(r[0]).startsWith("BLANK_") || String(r[0]).startsWith("DO_"),
            });
          }
        }
        const dayTitle = `${fmtSlashDate(dEntry.date_tag)}${isTodayEntry ? " (오늘)" : ""} 미작업 ${undoneList.length}건`;
        drawerHtml = `<div class="remain-day-drawer">` +
          `<div class="remain-day-drawer-head"><span>${escapeHtml(dayTitle)}</span><button class="remain-day-drawer-close" type="button" data-remain-day-expand="${expIdx}">접기</button></div>` +
          renderRemainItemsHtml(undoneList, false) +
        `</div>`;
      }
      return `<div class="remain-day-summary">${chips}</div>${drawerHtml}`;
    })();

    let bodyHtml = "";
    if (!stats.hasSheet1) {
      bodyHtml = `<div class="remain-empty">남은 물량이 없어요! 🎉</div>`;
    } else if (stats.totRemain === 0) {
      bodyHtml =
        `<div class="remain-total-box"><span class="remain-total-label">${escapeHtml(active.label)} 남은 물량</span><span class="remain-total-val is-zero"><strong>0건</strong></span></div>` +
        perDayHtml +
        `<div class="remain-empty">모든 물량이 완료됐어요! 🎉</div>`;
    } else {
      const totalHtml = `<div class="remain-total-box"><span class="remain-total-label">${escapeHtml(active.label)} 남은 물량</span><span class="remain-total-val"><strong>${stats.totRemain}건</strong></span></div>`;
      const rowHtml = (size, it) => {
        const displayName = size === "40'" ? `40' ${it.label}` : it.label;
        const key = `${size}|${it.label}`;
        const isExpanded = remainState.expandedKey === key;
        const chev = isExpanded ? "▾" : "▸";
        const btn =
          `<button class="remain-row-btn${isExpanded ? " is-expanded" : ""}" type="button" data-remain-toggle="${escapeHtml(key)}" aria-expanded="${isExpanded}">` +
            `<span class="remain-row-name">${escapeHtml(displayName)}</span>` +
            `<span class="remain-row-count"><strong>${it.remain}개</strong> <span class="remain-row-chev">${chev}</span></span>` +
          `</button>`;
        if (!isExpanded) return btn;
        const list = Array.isArray(it.remainRows) ? it.remainRows : [];
        const itemsHtml = renderRemainItemsHtml(list, active.isTotal);
        const jumpBtn = active.isToday
          ? `<button class="remain-detail-jump" type="button" data-remain-filter="${escapeHtml(key)}">메인 목록에서 보기</button>`
          : "";
        return btn + `<div class="remain-detail-list">${itemsHtml}${jumpBtn}</div>`;
      };
      const sec20 = stats.items20.length > 0
        ? `<div class="remain-section"><div class="remain-sec-title">20' 일반</div>${stats.items20.map((it) => rowHtml("20'", it)).join("")}</div>`
        : "";
      const sec40 = stats.items40.length > 0
        ? `<div class="remain-section"><div class="remain-sec-title">40'</div>${stats.items40.map((it) => rowHtml("40'", it)).join("")}</div>`
        : "";
      bodyHtml = totalHtml + perDayHtml + sec20 + sec40;
    }
    const preworkHtml = renderPreworkSectionHtml();
    el.remainModalBody.innerHTML = tabsHtml + bodyHtml + preworkHtml + errNote;
  }

  function openRemainModal() {
    if (!el.remainModal || !el.remainModalBody) return;
    renderRemainModalContent();
    el.remainModal.classList.add("open");
    fetchRemainDays();
  }

  function closeRemainModal() {
    if (el.remainModal) el.remainModal.classList.remove("open");
  }

  function buildRemainCopyText() {
    const active = getActiveRemainEntry();
    const stats = active.stats;
    if (!stats.hasSheet1) return isWeekendKst() ? "당일 현황 시트 없음 (주말/공휴일)" : "당일 현황 시트 미확인";
    const lines = [`[${active.label} 남은 물량 ${stats.totRemain}건]`];
    if (active.isTotal && Array.isArray(stats.perDay)) {
      lines.push(stats.perDay.map((pd) => `${pd.dateTag} ${pd.remain}개`).join(" / "));
      lines.push("---");
    }
    stats.items20.forEach((it) => lines.push(`${it.label} - ${it.remain}개`));
    stats.items40.forEach((it) => lines.push(`40' ${it.label} - ${it.remain}개`));
    if (stats.totRemain === 0) lines.push("전량 완료!");
    const prework = computeFuturePreworkGroups();
    if (prework.length > 0) {
      lines.push("---");
      lines.push("[선작업 완료]");
      prework.forEach((g) => {
        const detail = g.items.map((it) => `${it.label} - ${it.count}개`).join(", ");
        lines.push(`${g.dateLabel} 선작업 · ${detail}`);
      });
    }
    return lines.join("\n");
  }

  function applyRemoteWorkStatus(remoteMap) {
    if (!remoteMap || typeof remoteMap !== "object") return false;
    const nextStatus = {};
    const nextMeta = {};
    Object.keys(remoteMap).forEach((cntr) => {
      const m = remoteMap[cntr];
      if (m === "todo") {
        nextStatus[cntr] = "todo";
      } else {
        nextStatus[cntr] = "done";
        if (Array.isArray(m)) nextMeta[cntr] = m;
      }
    });
    const prevKey = JSON.stringify(state.workStatus);
    const nextKey = JSON.stringify(nextStatus);
    state.workStatus = nextStatus;
    state.workMeta = nextMeta;
    saveWork();
    if (prevKey !== nextKey) {
      renderMeta();
      renderResults();
      return true;
    }
    return false;
  }

  let workSyncBusy = false;
  async function syncWorkStatusOnly() {
    if (workSyncBusy || state.busy) return;
    const scriptUrl = (state.cfg.apps_script_url || "").trim();
    if (!scriptUrl) return;
    workSyncBusy = true;
    try {
      const sep = scriptUrl.includes("?") ? "&" : "?";
      const res = await fetch(`${scriptUrl}${sep}mode=work&_=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok && data.work_status) {
        applyRemoteWorkStatus(data.work_status);
      }
    } catch (_) {
      // 구버전 Code.gs 또는 오프라인 시 조용히 패스
    } finally {
      workSyncBusy = false;
    }
  }

  async function pushWorkStatusRemote(cntr, done, rowSnapshot) {
    const scriptUrl = (state.cfg.apps_script_url || "").trim();
    if (!scriptUrl) return;
    try {
      const sep = scriptUrl.includes("?") ? "&" : "?";
      const q = new URLSearchParams({
        mode: "set_work",
        no: cntr,
        done: done ? "1" : "0",
        line: (rowSnapshot && rowSnapshot[1]) || "",
        ship_date: (rowSnapshot && rowSnapshot[2]) || "",
        yard: (rowSnapshot && rowSnapshot[3]) || "",
        source: (rowSnapshot && rowSnapshot[4]) || "",
        work_type: (rowSnapshot && rowSnapshot[7] && !/^\d{2}\/\d{2} \d{2}:\d{2}$/.test(rowSnapshot[7])) ? rowSnapshot[7] : "",
        _: String(Date.now()),
      });
      const res = await fetch(`${scriptUrl}${sep}${q.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok && data.no) {
        // 정상 동기화됨
      }
    } catch (_) {
      showToast("공용 동기화 대기 (네트워크 확인)");
    }
  }

  function toggleWorkStatus(cntr, rowSnapshot) {
    if (!cntr) return;
    const statusRow = findStatusRowByCntr(cntr);
    const row = statusRow || rowSnapshot || findRowByCntr(cntr);
    const nextDone = !isDone(cntr, row);
    const sheetColored = Boolean((statusRow && Number(statusRow[8]) === 1) || (state.pastDone && state.pastDone[cntr]));
    if (nextDone) {
      if (sheetColored) {
        delete state.workStatus[cntr];
      } else {
        state.workStatus[cntr] = "done";
      }
      if (row) state.workMeta[cntr] = row;
    } else {
      if (sheetColored) {
        state.workStatus[cntr] = "todo";
      } else {
        delete state.workStatus[cntr];
      }
      if (state.pastDone && state.pastDone[cntr]) {
        delete state.pastDone[cntr];
        try { localStorage.setItem(STORAGE_PAST_DONE, JSON.stringify(state.pastDone)); } catch (_) {}
      }
      delete state.workMeta[cntr];
    }
    saveWork();
    renderMeta();
    renderResults();
    showToast(nextDone ? `${cntr} 완료 처리` : `${cntr} 미작업으로 변경`);
    pushWorkStatusRemote(cntr, nextDone, row);
  }

  function clearRecent() {
    if (state.historyTab === "today") return; // 오늘 검색은 00시 자동 초기화만 허용
    state.recent = [];
    try {
      localStorage.removeItem(STORAGE_RECENT);
    } catch (_) {}
    renderResults();
  }

  function removeRecentItem(cntr) {
    if (state.historyTab === "today") return; // 오늘 검색은 개별 삭제 불가
    state.recent = state.recent.filter((it) => it[0] !== cntr);
    try {
      localStorage.setItem(STORAGE_RECENT, JSON.stringify(state.recent));
    } catch (_) {}
    renderResults();
  }

  function saveLocal() {
    try {
      localStorage.setItem(STORAGE_CFG, JSON.stringify(state.cfg));
      localStorage.setItem(STORAGE_CACHE, JSON.stringify(state.rows));
      localStorage.setItem(STORAGE_BLANK, JSON.stringify(state.blankRows));
    } catch (_) {}
  }

  function parseCSV(text) {
    const rows = [];
    let cur = [];
    let field = "";
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          cur.push(field);
          field = "";
        } else if (ch === "\n") {
          cur.push(field);
          rows.push(cur);
          cur = [];
          field = "";
        } else if (ch !== "\r") {
          field += ch;
        }
      }
    }
    if (field.length || cur.length) {
      cur.push(field);
      rows.push(cur);
    }
    return rows;
  }

  async function fetchSheet1Xlsx(sheetId) {
    if (!window.XLSX) throw new Error("엑셀 파서 로딩 중이에요. 잠시 후 다시 눌러 주세요.");
    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`현황 시트 접근 실패 (${res.status}). 공개 링크인지 확인해 주세요.`);
    const buf = await res.arrayBuffer();
    const wb = window.XLSX.read(buf, { type: "array", cellDates: true });

    let label = "현황";
    const cd = res.headers.get("Content-Disposition") || "";
    const mUtf = cd.match(/filename\*=UTF-8''([^;]+)/i);
    if (mUtf) {
      try {
        label = decodeURIComponent(mUtf[1]).replace(/\.xlsx$/i, "").trim();
      } catch (_) {}
    }

    const mDate = label.match(/(\d{1,2})[./-](\d{1,2})/);
    const tagPrefix = mDate ? `현황${Number(mDate[1])}.${String(Number(mDate[2])).padStart(2, "0")}` : "현황";

    const parsed = [];
    for (const sname of wb.SheetNames) {
      const sNorm = String(sname || "").replace(/\s+/g, "");
      if (sNorm !== "LEP(광양)" && sNorm !== "LEP(부산)") continue;
      const ws = wb.Sheets[sname];
      if (!ws || !ws["!ref"]) continue;
      const range = window.XLSX.utils.decode_range(ws["!ref"]);

      // Build merged cell value map
      const mergedVal = new Map();
      const merges = ws["!merges"] || [];
      for (const m of merges) {
        const topAddr = window.XLSX.utils.encode_cell({ r: m.s.r, c: m.s.c });
        const topCell = ws[topAddr];
        if (!topCell || topCell.v === undefined || topCell.v === null) continue;
        for (let r = m.s.r; r <= m.e.r; r++) {
          for (let c = m.s.c; c <= m.e.c; c++) {
            mergedVal.set(`${r},${c}`, topCell.v);
          }
        }
      }

      const cellVal = (r, c) => {
        const addr = window.XLSX.utils.encode_cell({ r, c });
        const cell = ws[addr];
        if (cell && cell.v !== undefined && cell.v !== null && String(cell.v).trim() !== "") return cell.v;
        const mv = mergedVal.get(`${r},${c}`);
        return mv !== undefined ? mv : "";
      };

      let hdrRow = -1;
      const colMap = {};
      const maxR = Math.min(range.e.r, 10);
      const maxC = Math.min(range.e.c, 30);
      for (let r = 0; r <= maxR; r++) {
        const rowUp = [];
        for (let c = 0; c <= maxC; c++) {
          rowUp.push(String(cellVal(r, c)).replace(/\s+/g, "").toUpperCase());
        }
        if (rowUp.some((x) => x.includes("CNTR"))) {
          hdrRow = r;
          rowUp.forEach((h, idx) => {
            if (h.includes("CNTR") && colMap.cntr === undefined) colMap.cntr = idx;
            if (h.includes("LINE") && colMap.line === undefined) colMap.line = idx;
            if (h.includes("선적일") && colMap.ship_date === undefined) colMap.ship_date = idx;
            if (h.includes("반입지") && colMap.yard === undefined) colMap.yard = idx;
            if (h.includes("작업형태") && colMap.work_type === undefined) colMap.work_type = idx;
          });
          break;
        }
      }
      if (hdrRow === -1 || colMap.cntr === undefined) continue;

      for (let r = hdrRow + 1; r <= range.e.r; r++) {
        const key = normCntr(cellVal(r, colMap.cntr));
        if (!isValidCntr(key)) continue;
        const line = colMap.line !== undefined ? String(cellVal(r, colMap.line)).trim() : "";
        const sdate = colMap.ship_date !== undefined ? normDate(cellVal(r, colMap.ship_date)) : "";
        const yard = colMap.yard !== undefined ? mapYard(cellVal(r, colMap.yard)) : "";
        const workType = colMap.work_type !== undefined ? String(cellVal(r, colMap.work_type)).trim() : "";
        parsed.push([key, line, sdate, yard, `${tagPrefix}/${sname}`, r + 1, 1, workType]);
      }
    }
    return { rows: parsed, label };
  }

  async function fetchSheet2Pivot(sheetId) {
    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent("센터 피벗(新)")}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`센터 피벗 시트 접근 실패 (${res.status}).`);
    const text = await res.text();
    const csvRows = parseCSV(text);
    const blocks = [
      ["공장/B1", 20, 21, 24, 27, 29],
      ["LEP/B2", 35, 36, 39, 42, 44],
      ["B3", 49, 50, 53, 56, 58],
    ];
    const parsed = [];
    for (const [, cDate, cLine, cCntr, cYard, cWorkType] of blocks) {
      let curDate = "";
      let curLine = "";
      for (let ri = 1; ri < csvRows.length; ri++) {
        const row = csvRows[ri];
        if (row.length <= cCntr) continue;
        const dv = (row[cDate] || "").trim();
        const lv = (row[cLine] || "").trim();
        if (dv && !["선적일", "합계", "총합계"].includes(dv)) curDate = dv;
        if (lv && !["LINE", "합계", "총합계"].includes(lv)) curLine = lv;
        const key = normCntr(row[cCntr]);
        if (!isValidCntr(key)) continue;
        const yard = mapYard(row[cYard] || "");
        const workType = (row[cWorkType] || "").trim();
        parsed.push([key, curLine, normDate(curDate), yard, "센터 피벗(新)", ri + 1, 2, workType]);
      }
    }
    return { rows: parsed };
  }

  function uniqueCount() {
    const set = new Set();
    for (let i = 0; i < state.rows.length; i++) set.add(state.rows[i][0]);
    return set.size;
  }

  function renderMeta() {
    const c = state.cfg;
    const today = todayMD();
    const seen = new Set();
    let doneCnt = 0;
    for (let i = 0; i < state.rows.length; i++) {
      const r = state.rows[i];
      if (seen.has(r[0])) continue;
      seen.add(r[0]);
      if (isDone(r[0], r)) doneCnt++;
    }
    for (const k of Object.keys(state.workStatus)) {
      if (state.workStatus[k] === "done" && !seen.has(k)) doneCnt++;
    }
    const todoCnt = state.rows.reduce((acc, r) => acc + (isDone(r[0], r) ? 0 : 1), 0);
    el.metaRow.innerHTML =
      `<span class="meta-item"><strong>${escapeHtml(c.sheet1_label || "컨테이너_작업DB")}</strong> · ${escapeHtml(c.sheet1_updated_at)}</span>` +
      `<span class="meta-item">토탈 <strong>${uniqueCount()}</strong>건 · 완료 <strong>${doneCnt}</strong> · 미작업 <strong>${todoCnt}</strong> · v66</span>`;
    const todayChip = el.filterChips.querySelector('[data-filter="today"]');
    if (todayChip) todayChip.textContent = "당일&긴급";
    const doneChip = el.filterChips.querySelector('[data-filter="done"]');
    if (doneChip) doneChip.textContent = doneCnt > 0 ? `완료 ${doneCnt}` : "완료";
    const todoChip = el.filterChips.querySelector('[data-filter="todo"]');
    if (todoChip) todoChip.textContent = todoCnt > 0 ? `미작업 ${todoCnt}` : "미작업";
    renderWorkSummary();
  }

  function parseQueries(raw) {
    return String(raw || "").trim().split(/[\s,;/]+/).map(normCntr).filter(Boolean);
  }

  function buildTableHtml(listRows, today, showDelete) {
    const colgroup = showDelete
      ? `<colgroup><col style="width:27%"><col style="width:10%"><col style="width:13%"><col style="width:11%"><col style="width:15%"><col style="width:16%"><col style="width:8%"></colgroup>`
      : `<colgroup><col style="width:29%"><col style="width:11%"><col style="width:14%"><col style="width:12%"><col style="width:17%"><col style="width:17%"></colgroup>`;
    const delHead = showDelete ? `<th></th>` : "";
    const urgentSet = getUrgentDateSet();
    const body = listRows.map((r) => {
      const [cntr, line, rawShipDate, yard, source, rowNum] = r;
      const shipDate = normShipDateStr(rawShipDate);
      const rawWt = r[7] ? String(r[7]).trim() : "";
      const workType = /^\d{2}\/\d{2} \d{2}:\d{2}$/.test(rawWt) ? "" : rawWt;
      const isToday = shipDate === today;
      const isUrgent = !isToday && urgentSet.has(shipDate);
      const done = isDone(cntr, r);
      const dateCls = isToday ? "date-tag is-today" : isUrgent ? "date-tag is-urgent" : "date-tag";
      const isPivotX = Number(r[6]) !== 1 && String(r[9] || "").toUpperCase() === "X";
      const cleanSrc = String(source || "").trim();
      const hasRowTag = rowNum && cleanSrc.includes(`(${rowNum}행)`);
      const srcShort = `${cleanSrc}${rowNum && !hasRowTag ? ` (${rowNum}행)` : ""}${isPivotX ? " · X" : ""}`;
      const srcHtml = srcShort.includes("/")
        ? srcShort.split("/").map((p) => escapeHtml(p.trim())).join("<br>")
        : escapeHtml(srcShort);
      const isPivotMissing = Boolean(state.pivotMissing && state.pivotMissing[cntr]) && isPastRowBySource(cleanSrc);
      const missBadgeHtml = isPivotMissing ? `<span class="pivot-miss-badge">풀리스트 없음</span>` : "";
      const plain = `${cntr}${isPivotMissing ? " [풀리스트 없음]" : ""} | ${line || "(공란)"} | ${isToday ? "🟡 " : isUrgent ? "🔴 " : ""}${shipDate || "-"} | ${yard || "-"} | ${workType || "-"} | ${done ? "완" : "미작업"} | ${srcShort}`;
      const delCell = showDelete
        ? `<td><button class="row-del-btn" type="button" data-del="${escapeHtml(cntr)}" aria-label="${escapeHtml(cntr)} 삭제">×</button></td>`
        : "";
      return (
        `<tr class="${done ? "is-done" : ""}">` +
          `<td class="cell-cntr" data-copy="${escapeHtml(plain)}" data-cntr="${escapeHtml(cntr)}">` +
            `<span class="cntr-code">${escapeHtml(cntr)}</span>` +
            missBadgeHtml +
            `<span class="src-sub">${srcHtml}</span>` +
          `</td>` +
          `<td><span class="line-tag">${escapeHtml(line || "-")}</span></td>` +
          `<td><span class="${dateCls}">${escapeHtml(shipDate || "-")}</span></td>` +
          `<td><span class="yard-tag">${escapeHtml(yard || "-")}</span></td>` +
          `<td><span class="wt-tag">${escapeHtml(workType || "-")}</span></td>` +
          `<td><button class="work-btn ${done ? "done" : "todo"}" type="button" data-toggle-work="${escapeHtml(cntr)}">${done ? "완" : "미작업"}</button></td>` +
          delCell +
        `</tr>`
      );
    }).join("");
    return (
      `<div class="table-wrap">` +
        `<table class="cntr-table${showDelete ? " has-del" : ""}">` +
          colgroup +
          `<thead><tr><th>CON.No</th><th>선사</th><th>선적일</th><th>반입지</th><th>작업형태</th><th>작업</th>${delHead}</tr></thead>` +
          `<tbody>${body}</tbody>` +
        `</table>` +
      `</div>`
    );
  }

  function renderResults(saveMatch) {
    const today = todayMD();
    const tokens = parseQueries(state.query);
    const f = state.filter;
    const wtF = state.workTypeFilter;
    const isIdle = tokens.length === 0 && f === "all" && !wtF;

    if (isIdle) {
      ensureTodaySearchFresh();
      syncSavedListsWithDb();
      const isTodayTab = state.historyTab === "today";
      const list = isTodayTab ? state.todaySearch : state.recent;
      el.resultCount.innerHTML = isTodayTab
        ? `<strong>오늘 검색</strong> ${list.length}건 · 00시 초기화`
        : `<strong>최근 검색</strong> ${list.length}건`;

      const tabsHtml =
        `<div class="history-toolbar">` +
          `<div class="history-tabs" role="tablist" aria-label="검색 기록 탭">` +
            `<button class="history-tab ${!isTodayTab ? "is-active" : ""}" type="button" role="tab" aria-selected="${!isTodayTab}" data-htab="recent">최근 검색<span class="ht-cnt">${state.recent.length}</span></button>` +
            `<button class="history-tab ${isTodayTab ? "is-active" : ""}" type="button" role="tab" aria-selected="${isTodayTab}" data-htab="today">오늘 검색<span class="ht-cnt">${state.todaySearch.length}</span></button>` +
          `</div>` +
          (!isTodayTab && list.length > 0
            ? `<button class="chip" type="button" id="clearRecentBtn">전체 지우기</button>`
            : isTodayTab
              ? `<span class="history-auto-badge">00시 자동 초기화</span>`
              : ``) +
        `</div>`;

      if (list.length === 0) {
        const emptyMsg = isTodayTab
          ? `오늘 검색한 컨테이너가 아직 없어요.<br>중복 없이 하루 동안 누적되고 매일 <strong>00시</strong>에 초기화돼요.`
          : `아직 최근 검색한 컨테이너가 없어요.<br>번호를 입력하거나 <strong>📷 촬영</strong> · <strong>🖼️ 앨범</strong>으로 조회해 보세요.`;
        el.resultList.innerHTML = tabsHtml + `<div class="empty">${emptyMsg}</div>`;
      } else {
        el.resultList.innerHTML = tabsHtml + buildTableHtml(list, today, !isTodayTab);
      }

      el.resultList.querySelectorAll("[data-htab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.historyTab = btn.dataset.htab === "today" ? "today" : "recent";
          renderResults();
        });
      });
      const clr = document.getElementById("clearRecentBtn");
      if (clr) clr.addEventListener("click", clearRecent);
      return;
    }

    let sourcePool = state.rows;
    // On 'done' tab, also include saved completed items even if removed from latest sheet
    if (f === "done") {
      const seen = new Set(sourcePool.map((r) => r[0]));
      const extras = [];
      for (const k of Object.keys(state.workStatus)) {
        if (state.workStatus[k] === "done" && !seen.has(k) && state.workMeta[k]) {
          extras.push(state.workMeta[k]);
        }
      }
      if (extras.length > 0) sourcePool = [...sourcePool, ...extras];
    }

    const urgentSet = getUrgentDateSet();
    const hasPivotXCol = state.rows.some((x) => Number(x[6]) !== 1 && x.length >= 10);
    const out = [];
    for (let i = 0; i < sourcePool.length; i++) {
      const r = sourcePool[i];
      const [cntr, , rawShipDate, yard] = r;
      const shipDate = normShipDateStr(rawShipDate);
      if (wtF) {
        if (Number(r[6]) !== 1) continue;
        if (wtF.includes("|")) {
          const [wantSize, wantBucket] = wtF.split("|");
          const rowSize = is40ftRow(r) ? "40'" : "20'";
          const rowBucket = normalizeRemainBucket(r[7]);
          if (rowSize !== wantSize || rowBucket !== wantBucket) continue;
        } else {
          const rwt = cleanWorkType(r[7]) || "미지정";
          if (rwt !== wtF) continue;
        }
      }
      if (f === "today") {
        const isMatchDate = shipDate === today || urgentSet.has(shipDate);
        if (!isMatchDate) continue;
        // 풀리스트(센터 피벗(新))에 없는 과거 현황 건은 이미 싣고 나간 것이므로 당일&긴급에서 제외
        if (isPastRowBySource(r[4]) && state.pivotMissing && state.pivotMissing[cntr]) continue;
        // 풀리스트(센터 피벗(新))에서 가져올 때는 컨테이너 왼쪽 셀에 X 표시된 것만 포함
        if (Number(r[6]) !== 1 && hasPivotXCol && String(r[9] || "").toUpperCase() !== "X") continue;
      }
      if (f === "done" && !isDone(cntr, r)) continue;
      if (f === "todo" && isDone(cntr, r)) continue;
      if ((f === "광양" || f === "부산" || f === "북항") && yard !== f) continue;
      if (tokens.length > 0 && !tokens.some((t) => cntr.includes(t) || String(r[10] || "").toUpperCase().includes(t))) continue;
      out.push(r);
    }

    if (saveMatch && tokens.length > 0 && out.length > 0) {
      saveRecent(out);
    }

    const limit = state.query.trim() ? 150 : 80;
    const shown = out.slice(0, limit);
    const suffix = out.length > shown.length ? ` (상위 ${shown.length}건)` : "";
    el.resultCount.innerHTML = `<strong>${out.length}</strong>건${suffix}`;

    if (out.length === 0) {
      const emptyMsg = f === "done"
        ? `아직 완료 처리된 컨테이너가 없어요.<br>검색 결과에서 <strong>미작업</strong>을 눌러 <strong>완</strong>으로 바꿔 보세요.`
        : state.rows.length === 0
          ? `아직 시트 데이터가 없어요.<br>상단 <strong>새로고침</strong>을 눌러 불러와 주세요.`
          : f === "today" && tokens.length === 0 && !wtF
            ? `당일&긴급 선적이 없습니다.`
            : `<strong>${escapeHtml(state.query || "선택 조건")}</strong>에 맞는 컨테이너가 없어요.`;
      el.resultList.innerHTML = `<div class="empty">${emptyMsg}</div>`;
      return;
    }

    el.resultList.innerHTML = buildTableHtml(shown, today, false);
  }

  async function fetchFromAppsScript(scriptUrl, forceFresh) {
    const sep = scriptUrl.includes("?") ? "&" : "?";
    const reqUrl = forceFresh ? `${scriptUrl}${sep}force=1&_=${Date.now()}` : `${scriptUrl}${sep}_=${Date.now()}`;
    const res = await fetch(reqUrl, { redirect: "follow", cache: "no-store" });
    if (!res.ok) throw new Error(`Apps Script 응답 오류 (${res.status})`);
    const data = await res.json();
    if (!data || !data.ok) {
      throw new Error((data && data.error) || "Apps Script 데이터 오류");
    }
    return data;
  }

  async function refreshAll(quarterLabel, quarterTag) {
    if (state.busy) return;
    state.busy = true;
    el.refreshBtn.disabled = true;
    el.saveAndLoadBtn.disabled = true;
    el.refreshBtn.textContent = "불러오는 중...";
    const qPrefix = quarterLabel ? `${quarterLabel} 첫 접속 자동 갱신` : "";

    const scriptUrl = (state.cfg.apps_script_url || "").trim();
    if (scriptUrl) {
      setBanner("info", qPrefix ? `${qPrefix} 중...` : "컨테이너_작업DB에서 최신 데이터를 불러오는 중...");
      try {
        const data = await fetchFromAppsScript(scriptUrl, !quarterLabel);
        state.rows = normalizeDbRows(data.rows);
        state.blankRows = normalizeDbRows(data.blank_rows);
        syncSavedListsWithDb();
        const s1 = data.sheet1 || null;
        const s2 = data.sheet2 || {};
        const ts = data.updated_at || nowStamp();
        if (s1 && s1.name) {
          state.cfg.sheet1_label = s1.name;
          if (s1.url) {
            state.cfg.sheet1_url = s1.url;
            el.sheet1Input.value = s1.url;
          }
          state.cfg.sheet1_rows = s1.count ?? 0;
        } else {
          // 주말·공휴일 등 당일 현황 시트 없음 → 풀리스트(센터 피벗(新))만 사용
          state.cfg.sheet1_label = "당일 현황 없음";
          state.cfg.sheet1_rows = 0;
        }
        state.cfg.sheet1_updated_at = ts;
        state.cfg.sheet2_rows = s2.count ?? 0;
        state.cfg.sheet2_updated_at = ts;
        if (data.work_status) {
          applyRemoteWorkStatus(data.work_status);
        }
        if (Array.isArray(data.past_done)) {
          applyPastDoneList(data.past_done);
        }
        if (Array.isArray(data.pivot_missing)) {
          applyPivotMissingList(data.pivot_missing);
        }
        saveLocal();
        renderMeta();
        renderResults();
        if (s1 && s1.name) {
          setBanner("ok", `${qPrefix || "자동 갱신"} 완료! ${state.cfg.sheet1_label} ${state.cfg.sheet1_rows}건`);
          showToast(quarterLabel ? `${quarterLabel} DB 자동 갱신 완료` : "최신 DB 반영 완료");
        } else {
          const emptyMsg = isWeekendKst() ? "당일 현황 없음(주말/공휴일)" : "DB 조회 완료";
          setBanner("ok", `${qPrefix ? qPrefix + " · " : ""}${emptyMsg} · ${state.rows.length}건`);
          showToast(quarterLabel ? `${quarterLabel} DB 갱신 완료` : "DB 갱신 완료");
        }
        state.busy = false;
        el.refreshBtn.disabled = false;
        el.saveAndLoadBtn.disabled = false;
        el.refreshBtn.textContent = "새로고침";
        return;
      } catch (err) {
        // Show error clearly and fall back to manual direct sheet URLs
        setBanner("info", `자동 연동 실패(${err.message}) → 저장된 시트 링크로 불러오는 중...`);
      }
    }

    const id1 = extractSheetId(state.cfg.sheet1_url);
    const id2 = extractSheetId(state.cfg.sheet2_url);
    if (!id2) {
      el.linksPanel.classList.add("open");
      setBanner("err", "센터 피벗(新) 시트 링크를 확인해 주세요.");
      if (quarterTag) {
        try { localStorage.removeItem(STORAGE_QUARTER); } catch (_) {}
      }
      state.busy = false;
      el.refreshBtn.disabled = false;
      el.saveAndLoadBtn.disabled = false;
      el.refreshBtn.textContent = "새로고침";
      return;
    }

    try {
      let s1Rows = [];
      let s1Label = "당일 현황 없음";
      if (id1) {
        try {
          const s1 = await fetchSheet1Xlsx(id1);
          s1Rows = s1.rows;
          s1Label = s1.label;
          setBanner("info", `1/2 ${s1Label} (${s1Rows.length}건) 완료 · 2/2 센터 피벗(新) 불러오는 중...`);
        } catch (_) {
          // 수동 백업 시 당일 현황이 없어도 풀리스트는 계속 갱신
          setBanner("info", "당일 현황 생략 · 센터 피벗(新) 불러오는 중...");
        }
      } else {
        setBanner("info", "센터 피벗(新) 불러오는 중...");
      }
      const s2 = await fetchSheet2Pivot(id2);
      const ts = nowStamp();
      state.rows = [...s1Rows, ...s2.rows];
      state.cfg.sheet1_label = s1Label;
      state.cfg.sheet1_rows = s1Rows.length;
      state.cfg.sheet1_updated_at = ts;
      state.cfg.sheet2_rows = s2.rows.length;
      state.cfg.sheet2_updated_at = ts;
      saveLocal();
      renderMeta();
      renderResults();
      const msg = s1Rows.length > 0
        ? `${qPrefix || "새로고침"} 완료! ${s1Label} ${s1Rows.length}건 · 센터 피벗(新) ${s2.rows.length}건`
        : `${qPrefix ? qPrefix + " · " : ""}당일 현황 없음 · 센터 피벗(新) ${s2.rows.length}건만 갱신 완료`;
      setBanner("ok", msg);
      showToast(quarterLabel ? `${quarterLabel} 시트 자동 갱신 완료` : "시트 새로고침 완료");
    } catch (err) {
      if (quarterTag) {
        try { localStorage.removeItem(STORAGE_QUARTER); } catch (_) {}
      }
      setBanner("err", err.message || "시트를 불러오지 못했어요.");
    } finally {
      state.busy = false;
      el.refreshBtn.disabled = false;
      el.saveAndLoadBtn.disabled = false;
      el.refreshBtn.textContent = "새로고침";
    }
  }

  function saveLinksOnly() {
    const su = el.scriptUrlInput ? el.scriptUrlInput.value.trim() : "";
    const u1 = el.sheet1Input.value.trim();
    const u2 = el.sheet2Input.value.trim();
    if (!su && (!extractSheetId(u1) || !extractSheetId(u2))) {
      setBanner("err", "Apps Script 주소 또는 구글 스프레드시트 URL을 입력해 주세요.");
      return false;
    }
    state.cfg.apps_script_url = su;
    if (u1) state.cfg.sheet1_url = u1;
    if (u2) state.cfg.sheet2_url = u2;
    saveLocal();
    return true;
  }

  // Camera + OCR (Tesseract.js) — Multi-pass preprocessing + ISO 6346 smart correction + sheet fuzzy match
  const LET_FIX = { "0": "O", "1": "I", "2": "Z", "4": "A", "5": "S", "6": "G", "8": "B" };
  const DIG_FIX = { "O": "0", "Q": "0", "D": "0", "I": "1", "L": "1", "T": "1", "Z": "2", "S": "5", "G": "6", "B": "8", "A": "4" };

  function coerceIso6346(token) {
    const t = String(token || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (t.length < 10 || t.length > 11) return "";
    let out = "";
    for (let i = 0; i < 4; i++) {
      const ch = t[i];
      out += /[A-Z]/.test(ch) ? ch : (LET_FIX[ch] || ch);
    }
    for (let i = 4; i < t.length; i++) {
      const ch = t[i];
      out += /\d/.test(ch) ? ch : (DIG_FIX[ch] || ch);
    }
    return /^[A-Z]{4}\d{6,7}$/.test(out) ? out : "";
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    const dp = new Array(n + 1);
    for (let j = 0; j <= n; j++) dp[j] = j;
    for (let i = 1; i <= m; i++) {
      let prev = dp[0];
      dp[0] = i;
      for (let j = 1; j <= n; j++) {
        const tmp = dp[j];
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
        prev = tmp;
      }
    }
    return dp[n];
  }

  function getKnownSetAndList() {
    const set = new Set();
    for (let i = 0; i < state.rows.length; i++) set.add(state.rows[i][0]);
    return { set, list: Array.from(set) };
  }

  function matchAgainstSheet(rawCands, rawCompact) {
    const { set, list } = getKnownSetAndList();
    if (list.length === 0) return { matched: rawCands, corrected: false };

    const exact = new Set();
    const fuzzy = new Set();

    // 1. Direct exact matches (including coerced ISO tokens)
    for (const c of rawCands) {
      if (set.has(c)) exact.add(c);
      if (c.length === 10) {
        for (const k of list) {
          if (k.startsWith(c)) exact.add(k);
        }
      }
    }
    if (exact.size > 0) return { matched: Array.from(exact), corrected: false };

    // 2. Sliding window substring check against compact OCR text (handles glued text)
    if (rawCompact && rawCompact.length >= 10) {
      for (const k of list) {
        if (rawCompact.includes(k)) {
          exact.add(k);
        } else if (k.length === 11 && rawCompact.includes(k.slice(4, 10))) {
          // 6-digit serial exact hit inside noisy OCR
          fuzzy.add(k);
        }
      }
      if (exact.size > 0) return { matched: Array.from(exact), corrected: false };
    }

    // 3. Fuzzy edit-distance <= 2 on ISO candidates
    for (const c of rawCands) {
      if (c.length < 7) continue;
      if (c.length === 6 || c.length === 7) {
        // digits-only partial
        for (const k of list) {
          if (k.slice(4).includes(c)) fuzzy.add(k);
        }
        continue;
      }
      let bestK = null;
      let bestD = 3;
      for (const k of list) {
        const d = levenshtein(c, k);
        if (d < bestD) {
          bestD = d;
          bestK = k;
        }
      }
      if (bestK && bestD <= 2) fuzzy.add(bestK);
    }

    if (fuzzy.size > 0) {
      return { matched: Array.from(fuzzy).slice(0, 6), corrected: true };
    }
    return { matched: rawCands, corrected: false };
  }

  let autoScanTimer = null;
  let autoScanBusy = false;
  let prevThumb = null;
  let livePassFlip = 0;
  let lastLiveAiAt = 0;
  let stableSharpSince = 0;

  function stopAutoScan() {
    if (autoScanTimer) {
      clearInterval(autoScanTimer);
      autoScanTimer = null;
    }
    autoScanBusy = false;
    prevThumb = null;
    stableSharpSince = 0;
    if (state.stream) {
      state.stream.getTracks().forEach((t) => t.stop());
      state.stream = null;
    }
    if (el.liveVideo) {
      el.liveVideo.srcObject = null;
    }
    if (el.guideFrame) {
      el.guideFrame.classList.remove("is-sharp", "is-hit");
    }
    if (el.scanDots) {
      el.scanDots.classList.remove("is-sharp", "is-hit");
    }
    el.scannerModal.classList.remove("is-live");
  }

  function closeCamera() {
    stopAutoScan();
    el.scannerModal.classList.remove("open");
    if (el.previewImage) el.previewImage.removeAttribute("src");
  }

  function measureFrameSharpnessAndMotion(video) {
    const w = 160, h = 90;
    const cv = el.workCanvas;
    if (!cv) return { sharp: 0, motion: 999 };
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    const vw = video.videoWidth || 0;
    const vh = video.videoHeight || 0;
    if (!vw || !vh) return { sharp: 0, motion: 999 };
    ctx.drawImage(video, Math.floor(vw * 0.03), Math.floor(vh * 0.08), Math.floor(vw * 0.94), Math.floor(vh * 0.84), 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    const gray = new Uint8Array(w * h);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      gray[p] = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
    }
    // Simple gradient sharpness
    let gradSum = 0;
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const dx = Math.abs(gray[row + x + 1] - gray[row + x - 1]);
        const dy = Math.abs(gray[row + w + x] - gray[row - w + x]);
        gradSum += dx + dy;
      }
    }
    const sharp = gradSum / ((w - 2) * (h - 2));
    // Frame-to-frame motion diff
    let motion = 999;
    if (prevThumb && prevThumb.length === gray.length) {
      let diff = 0;
      for (let i = 0; i < gray.length; i += 4) diff += Math.abs(gray[i] - prevThumb[i]);
      motion = diff / (gray.length / 4);
    }
    prevThumb = gray;
    return { sharp, motion };
  }

  async function runAutoScanTick() {
    if (!state.stream || autoScanBusy || !el.liveVideo || el.liveVideo.readyState < 2) return;
    const { sharp, motion } = measureFrameSharpnessAndMotion(el.liveVideo);
    const isStable = motion < 32;
    const isSharp = sharp >= 8;
    if (el.guideFrame) {
      el.guideFrame.classList.toggle("is-sharp", isStable && isSharp);
    }
    if (el.scanDots) {
      el.scanDots.classList.toggle("is-sharp", isStable && isSharp);
    }
    const SCAN_IDLE_MSG = "컨테이너 번호를 비춰 주세요";
    const setLiveMsg = (msg) => {
      if (el.scannerStatus.textContent !== msg) el.scannerStatus.textContent = msg;
    };
    if (!isStable || !isSharp) {
      stableSharpSince = 0;
      setLiveMsg(SCAN_IDLE_MSG);
      return;
    }
    if (!stableSharpSince) stableSharpSince = Date.now();

    autoScanBusy = true;
    try {
      const { set } = getKnownSetAndList();
      const nowMs = Date.now();
      const hasAi = Boolean(DEFAULT_OCR_WORKER_URL || (state.cfg.apps_script_url || "").trim());

      // 1단계: 로컬 OCR로 먼저 컨테이너 번호 형식(ISO 6346: 영문 3~4자 + 숫자 4~7자) 포착
      setLiveMsg(SCAN_IDLE_MSG);
      const worker = await ensureOcrWorker();
      if (!state.stream) return;
      const mode = livePassFlip % 2 === 0 ? "contrast" : "inv";
      livePassFlip += 1;
      const cv = buildPreprocessedCanvas(el.liveVideo, mode, "guide");
      if (!cv || !state.stream) return;
      const { data } = await worker.recognize(cv);
      if (!state.stream) return;

      const { cands, compact, snippet } = extractContainerCandidates(data.text);
      const upperCompact = String(compact || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

      // 시트에 정확히 일치하는 번호면 AI 호출 없이 즉시 완료!
      if (cands.length > 0 || upperCompact.length >= 10) {
        const { matched, corrected } = matchAgainstSheet(cands, upperCompact);
        if (matched.some((x) => set.has(x))) {
          if (el.guideFrame) el.guideFrame.classList.add("is-hit");
          if (el.scanDots) el.scanDots.classList.add("is-hit");
          try { navigator.vibrate?.(60); } catch (_) {}
          applyDetectedResult({ cands: matched, corrected, snippet, engine: "tesseract" });
          return;
        }
      }

      // 네모 안 체크 숫자(1자)는 테두리 때문에 로컬이 놓칠 수 있어 영문 3~4자 + 숫자 4~7자면 포착!
      const looksLikeCntr =
        cands.length > 0 ||
        /[A-Z]{3}[UJZ]\d{4,7}/.test(upperCompact) ||
        /[A-Z]{4}\d{4,7}/.test(upperCompact);

      // 세로로 쌓인 번호는 로컬 OCR이 놓치기 쉬우므로, 선명·안정 상태가 1.1초 이상 지속되면 AI로 바로 전송!
      const stableFallbackReady = hasAi && stableSharpSince > 0 && nowMs - stableSharpSince >= 1100;

      if (!looksLikeCntr && !stableFallbackReady) {
        setLiveMsg(SCAN_IDLE_MSG);
        return;
      }

      // 2단계: 포착 순간 그 1장을 즉시 고정(QR 스캐너 방식) — 이후 폰 내려도 백그라운드에서 AI 인식 완료!
      if (hasAi && nowMs - lastLiveAiAt >= 2500) {
        lastLiveAiAt = nowMs;
        stableSharpSince = 0;
        if (el.guideFrame) el.guideFrame.classList.add("is-hit");
        if (el.scanDots) el.scanDots.classList.add("is-hit");
        try { navigator.vibrate?.(50); } catch (_) {}

        // 움직이기 전에 현재 선명한 프레임을 캔버스에 즉시 캡처 (세로 번호 위아래가 잘리지 않게 높이 84% 확보)
        const snapCv = document.createElement("canvas");
        const vw = el.liveVideo.videoWidth || 0;
        const vh = el.liveVideo.videoHeight || 0;
        snapCv.width = Math.max(320, Math.floor(vw * 0.94));
        snapCv.height = Math.max(320, Math.floor(vh * 0.84));
        if (vw > 0 && vh > 0) {
          snapCv.getContext("2d").drawImage(
            el.liveVideo,
            Math.floor(vw * 0.03),
            Math.floor(vh * 0.08),
            Math.floor(vw * 0.94),
            Math.floor(vh * 0.84),
            0, 0, snapCv.width, snapCv.height
          );
        }

        // 화면 정지 (폰 내려도 방금 잡은 사진으로 AI가 끝까지 읽음)
        try { el.liveVideo.pause(); } catch (_) {}

        const tLive = Date.now();
        el.scannerStatus.textContent = "📸 포착 완료! 폰 내리셔도 돼요 (0.0초)";
        const liveTicker = setInterval(() => {
          if (!state.stream) { clearInterval(liveTicker); return; }
          el.scannerStatus.textContent = `📸 포착 완료! 폰 내리셔도 돼요 (${((Date.now() - tLive) / 1000).toFixed(1)}초)`;
        }, 150);

        const aiRes = await runGeminiOcr(vw > 0 ? snapCv : el.liveVideo, vw > 0 ? "full" : "guide");
        clearInterval(liveTicker);
        if (!state.stream) return;

        if (aiRes && aiRes.ok && aiRes.cands && aiRes.cands.length > 0) {
          try { navigator.vibrate?.(60); } catch (_) {}
          applyDetectedResult(aiRes);
          return;
        }

        // 실패 시 다시 실시간 스캔으로 자동 복귀
        if (el.guideFrame) el.guideFrame.classList.remove("is-hit");
        if (el.scanDots) el.scanDots.classList.remove("is-hit");
        try { await el.liveVideo.play(); } catch (_) {}
        el.scannerStatus.textContent = aiRes && !aiRes.ok
          ? `다시 비춰 주세요 (${String(aiRes.error || "retry").slice(0, 22)})`
          : "번호 확인 실패 — 다시 비춰 주세요";
        return;
      }

      el.scannerStatus.textContent = "번호 포착됨! 잠시 유지해 주세요";
    } catch (_) {
      // keep scanning gently
    } finally {
      autoScanBusy = false;
    }
  }

  async function openCameraStreamWithFallback(overrideDeviceId) {
    // 자동 스캔 시작 시 항상 후면 주 카메라 우선 (이전에 저장된 facing:user 무시)
    let savedId = "";
    try { savedId = localStorage.getItem(STORAGE_CAM_ID) || ""; } catch (_) {}
    if (!overrideDeviceId && savedId === "facing:user") {
      try { localStorage.removeItem(STORAGE_CAM_ID); } catch (_) {}
      savedId = "";
    }
    const isFrontStream = (stream) => {
      try {
        const vt = stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
        if (!vt) return false;
        const st = vt.getSettings ? vt.getSettings() : {};
        if (st.facingMode === "user") return true;
        if (/front|user|전면|selfie/i.test(String(vt.label || ""))) return true;
      } catch (_) {}
      return false;
    };
    const stopStreamQuietly = (stream) => {
      try {
        if (stream && stream.getTracks) stream.getTracks().forEach((t) => t.stop());
      } catch (_) {}
    };
    const enhanceCameraTrack = async (stream) => {
      try {
        const vt = stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
        if (!vt || !vt.applyConstraints) return stream;
        const caps = vt.getCapabilities ? (vt.getCapabilities() || {}) : {};
        const adv = [];
        if (Array.isArray(caps.focusMode) && caps.focusMode.includes("continuous")) {
          adv.push({ focusMode: "continuous" });
        }
        if (Array.isArray(caps.exposureMode) && caps.exposureMode.includes("continuous")) {
          adv.push({ exposureMode: "continuous" });
        }
        if (Array.isArray(caps.whiteBalanceMode) && caps.whiteBalanceMode.includes("continuous")) {
          adv.push({ whiteBalanceMode: "continuous" });
        }
        if (adv.length > 0) {
          await vt.applyConstraints({ advanced: adv });
        }
      } catch (_) {}
      return stream;
    };
    const preferredId = String(overrideDeviceId || (savedId.startsWith("facing:") ? "" : savedId) || "").trim();
    if (preferredId) {
      try {
        let s = null;
        try {
          s = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: preferredId }, width: { ideal: 1920 }, height: { ideal: 1080 } },
            audio: false,
          });
        } catch (_) {
          s = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: preferredId } },
            audio: false,
          });
        }
        if (overrideDeviceId || !isFrontStream(s)) return await enhanceCameraTrack(s);
        stopStreamQuietly(s);
        try { localStorage.removeItem(STORAGE_CAM_ID); } catch (_) {}
      } catch (err) {
        if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
          throw err;
        }
        if (!overrideDeviceId) {
          try { localStorage.removeItem(STORAGE_CAM_ID); } catch (_) {}
        }
      }
    }

    let lastErr = null;
    // 1) enumerateDevices()로 후면 주 카메라 라벨 탐색 (광각·접사·전면 제외)
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videos = devices.filter((d) => d.kind === "videoinput" && d.deviceId);
        let backCams = videos.filter((d) => /back|rear|environment|후면/i.test(d.label || ""));
        if (backCams.length > 1) {
          backCams.sort((a, b) => {
            const score = (lbl) => {
              const s = String(lbl || "");
              let v = 0;
              if (/camera2\s*0|main|wide|주|표준/i.test(s) && !/ultra|macro|tele|depth|0\.5|초광각|접사/i.test(s)) v += 10;
              if (/ultra|macro|tele|depth|0\.5|초광각|접사/i.test(s)) v -= 10;
              return v;
            };
            return score(b.label) - score(a.label);
          });
        }
        for (let i = 0; i < backCams.length; i++) {
          try {
            let s = null;
            try {
              s = await navigator.mediaDevices.getUserMedia({
                video: { deviceId: { exact: backCams[i].deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } },
                audio: false,
              });
            } catch (_) {
              s = await navigator.mediaDevices.getUserMedia({
                video: { deviceId: { exact: backCams[i].deviceId } },
                audio: false,
              });
            }
            try { localStorage.setItem(STORAGE_CAM_ID, "facing:environment"); } catch (_) {}
            return await enhanceCameraTrack(s);
          } catch (err) {
            lastErr = err;
            if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
              throw err;
            }
          }
        }
      }
    } catch (err) {
      lastErr = err;
      if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
        throw err;
      }
    }

    // 2) facingMode: exact -> ideal 순 시도 (전면으로 잘못 열리면 폐기)
    const attempts = [
      { video: { facingMode: { exact: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false },
      { video: { facingMode: { exact: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
      { video: { facingMode: { exact: "environment" } }, audio: false },
      { video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false },
      { video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
      { video: { facingMode: "environment" }, audio: false },
    ];
    let fallbackFrontStream = null;
    for (let i = 0; i < attempts.length; i++) {
      try {
        const s = await navigator.mediaDevices.getUserMedia(attempts[i]);
        if (!isFrontStream(s)) {
          try { localStorage.setItem(STORAGE_CAM_ID, "facing:environment"); } catch (_) {}
          return await enhanceCameraTrack(s);
        }
        if (!fallbackFrontStream) fallbackFrontStream = s;
        else stopStreamQuietly(s);
      } catch (err) {
        lastErr = err;
        if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
          if (fallbackFrontStream) stopStreamQuietly(fallbackFrontStream);
          throw err;
        }
      }
    }

    // 3) 스트림 획득 후 라벨이 풀리는 기기 대비 재탐색
    if (fallbackFrontStream) stopStreamQuietly(fallbackFrontStream);
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videos = devices.filter((d) => d.kind === "videoinput" && d.deviceId);
        const backCam = videos.find((d) => /back|rear|environment|후면/i.test(d.label || "") && !/ultra|macro|tele|depth|0\.5|초광각|접사/i.test(d.label || "")) ||
          videos.find((d) => /back|rear|environment|후면/i.test(d.label || ""));
        if (backCam && backCam.deviceId) {
          const s = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: backCam.deviceId } },
            audio: false,
          });
          try { localStorage.setItem(STORAGE_CAM_ID, "facing:environment"); } catch (_) {}
          return s;
        }
      }
    } catch (err) {
      lastErr = err;
    }

    // 4) 최후의 수단 (카메라 1개뿐인 기기 등)
    try {
      return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    } catch (err) {
      throw err || lastErr;
    }
  }

  async function startAutoScan() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast(`이 브라우저는 자동 스캔 미지원 (${window.isSecureContext ? "API 없음" : "HTTPS 아님"})`);
      return;
    }
    stopAutoScan();
    el.scannerTitle.textContent = "자동 스캔";
    el.scannerModal.classList.add("open", "is-live");
    el.scannerStatus.textContent = "카메라 여는 중...";
    try {
      const stream = await openCameraStreamWithFallback();
      state.stream = stream;
      el.liveVideo.muted = true;
      el.liveVideo.setAttribute("muted", "");
      el.liveVideo.setAttribute("playsinline", "");
      el.liveVideo.setAttribute("webkit-playsinline", "");
      el.liveVideo.srcObject = stream;
      await el.liveVideo.play();
      // Hint continuous autofocus if supported
      try {
        const track = stream.getVideoTracks()[0];
        const caps = track.getCapabilities?.();
        if (caps && Array.isArray(caps.focusMode) && caps.focusMode.includes("continuous")) {
          await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
        }
      } catch (_) {}
      el.scannerStatus.textContent = "번호를 틀에 대면 포착 후 바로 인식해요";
      lastLiveAiAt = 0;
      ensureOcrWorker().catch(() => {});
      autoScanTimer = setInterval(runAutoScanTick, 250);
    } catch (err) {
      closeCamera();
      const name = (err && err.name) ? err.name : "UnknownError";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        showToast("카메라 권한 차단됨 · 주소창 자물쇠에서 허용해 주세요");
      } else if (name === "NotReadableError" || name === "TrackStartError") {
        showToast("다른 앱이 카메라를 사용 중이에요 (📷 촬영은 가능)");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        showToast("사용 가능한 카메라를 못 찾았어요 (📷 촬영은 가능)");
      } else {
        showToast(`자동 스캔 오류(${name}) · 📷 촬영 사용 가능`);
      }
    }
  }

  async function snapNowAndOcr() {
    if (!state.stream || !el.liveVideo || el.liveVideo.readyState < 2) return;
    if (autoScanTimer) {
      clearInterval(autoScanTimer);
      autoScanTimer = null;
    }
    autoScanBusy = true;
    try {
      const res = await runMultiPassOcr(el.liveVideo, "guide");
      applyDetectedResult(res);
      if (res && res.cands && res.cands.length === 0 && state.stream) {
        autoScanTimer = setInterval(runAutoScanTick, 200);
      }
    } catch (err) {
      el.scannerStatus.textContent = err.message || "인식 실패";
    } finally {
      autoScanBusy = false;
    }
  }

  function computeOtsuThreshold(gray) {
    const hist = new Uint32Array(256);
    for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
    const total = gray.length;
    let sum = 0;
    for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sumB = 0, wB = 0, maxVar = 0, threshold = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (wB === 0) continue;
      const wF = total - wB;
      if (wF === 0) break;
      sumB += t * hist[t];
      const mB = sumB / wB;
      const mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > maxVar) {
        maxVar = between;
        threshold = t;
      }
    }
    return threshold;
  }

  function buildPreprocessedCanvas(source, mode, cropMode) {
    const cv = document.createElement("canvas");
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    const sw = source.videoWidth || source.naturalWidth || source.width;
    const sh = source.videoHeight || source.naturalHeight || source.height;
    if (!sw || !sh) return null;

    // Wide vertical crop (84% height) so vertical/stacked container numbers never get clipped
    let sx = 0, sy = 0, cw = sw, ch = sh;
    if (cropMode === "guide") {
      sx = Math.floor(sw * 0.03);
      sy = Math.floor(sh * 0.08);
      cw = Math.floor(sw * 0.94);
      ch = Math.floor(sh * 0.84);
    }

    const targetW = Math.min(1600, Math.max(720, cw));
    const scale = targetW / cw;
    cv.width = Math.max(480, Math.floor(cw * scale));
    cv.height = Math.max(240, Math.floor(ch * scale));
    ctx.drawImage(source, sx, sy, cw, ch, 0, 0, cv.width, cv.height);

    const img = ctx.getImageData(0, 0, cv.width, cv.height);
    const d = img.data;
    const gray = new Uint8Array(cv.width * cv.height);
    let minG = 255, maxG = 0;
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
      gray[p] = g;
      if (g < minG) minG = g;
      if (g > maxG) maxG = g;
    }

    if (mode === "contrast") {
      const span = Math.max(1, maxG - minG);
      for (let i = 0, p = 0; i < d.length; i += 4, p++) {
        const v = Math.round(((gray[p] - minG) / span) * 255);
        d[i] = d[i + 1] = d[i + 2] = v;
      }
    } else {
      const thr = computeOtsuThreshold(gray);
      const invert = mode === "inv";
      for (let i = 0, p = 0; i < d.length; i += 4, p++) {
        const isLight = gray[p] >= thr;
        const v = invert ? (isLight ? 0 : 255) : (isLight ? 255 : 0);
        d[i] = d[i + 1] = d[i + 2] = v;
      }
    }

    ctx.putImageData(img, 0, 0);
    return cv;
  }

  function extractContainerCandidates(rawText) {
    const cleaned = String(rawText || "")
      .toUpperCase()
      .replace(/[|]/g, "I")
      .replace(/[^A-Z0-9\s]/g, " ");
    const joined = cleaned.replace(/\s+/g, " ");
    const compact = cleaned.replace(/\s+/g, "");

    const found = new Set();
    // 1. Standard 4-char + 6~7 char tokens (allowing common OCR letter/digit swaps)
    const reLoose = /([A-Z0-9]{4})\s*([A-Z0-9]{3})\s*([A-Z0-9]{3})\s*([A-Z0-9]?)/g;
    let m;
    while ((m = reLoose.exec(joined)) !== null) {
      const fixed = coerceIso6346(`${m[1]}${m[2]}${m[3]}${m[4] || ""}`);
      if (fixed) found.add(fixed);
    }
    const reCompact = /([A-Z]{4}[A-Z0-9]{6,7})/g;
    while ((m = reCompact.exec(compact)) !== null) {
      const fixed = coerceIso6346(m[1]);
      if (fixed) found.add(fixed);
    }
    // 2. Fallback: 6~7 digit serial numbers
    const reNum = /\b(\d{6,7})\b/g;
    while ((m = reNum.exec(joined)) !== null) {
      found.add(m[1]);
    }
    return { cands: Array.from(found), compact, snippet: joined.slice(0, 60).trim() };
  }

  async function ensureOcrWorker() {
    if (!window.Tesseract) {
      throw new Error("OCR 엔진을 아직 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
    if (!state.ocrWorker) {
      state.ocrWorker = await window.Tesseract.createWorker("eng");
      await state.ocrWorker.setParameters({
        tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ",
        tessedit_pageseg_mode: "11",
      });
    }
    return state.ocrWorker;
  }

  function buildJpegBase64FromSource(source, cropMode) {
    const sw = source.videoWidth || source.naturalWidth || source.width;
    const sh = source.videoHeight || source.naturalHeight || source.height;
    if (!sw || !sh) return null;

    let sx = 0, sy = 0, cw = sw, ch = sh;
    if (cropMode === "guide") {
      sx = Math.floor(sw * 0.03);
      sy = Math.floor(sh * 0.08);
      cw = Math.floor(sw * 0.94);
      ch = Math.floor(sh * 0.84);
    }

    const maxSide = cropMode === "guide" ? 768 : 1024;
    const quality = cropMode === "guide" ? 0.78 : 0.80;
    const scale = Math.min(1, maxSide / Math.max(cw, ch));
    const cv = document.createElement("canvas");
    cv.width = Math.max(320, Math.round(cw * scale));
    cv.height = Math.max(200, Math.round(ch * scale));
    const ctx = cv.getContext("2d");
    ctx.drawImage(source, sx, sy, cw, ch, 0, 0, cv.width, cv.height);
    const dataUrl = cv.toDataURL("image/jpeg", quality);
    const comma = dataUrl.indexOf(",");
    return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  }

  async function runGeminiOcr(source, cropMode) {
    const workerUrl = DEFAULT_OCR_WORKER_URL;
    const scriptUrl = (state.cfg.apps_script_url || "").trim();
    if (!workerUrl && !scriptUrl) return { ok: false, error: "no_script_url" };
    const b64 = buildJpegBase64FromSource(source, cropMode);
    if (!b64) return { ok: false, error: "encode_failed" };

    const targets = [];
    // text/plain 사용으로 iOS Safari CORS preflight(OPTIONS) 왕복 제거
    // Worker가 설정된 경우 느린 Apps Script(12~15초 먹통) 폴백 대신 빠른 재시도(5.2초)
    if (workerUrl) {
      targets.push({ url: workerUrl, ct: "text/plain;charset=utf-8", name: "cf", timeout: 8000 });
    } else if (scriptUrl) {
      targets.push({ url: scriptUrl, ct: "text/plain;charset=utf-8", name: "gas", timeout: 10000 });
    }

    let lastErr = "network_error";
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), target.timeout) : null;
      const tStart = Date.now();
      try {
        const res = await fetch(target.url, {
          method: "POST",
          headers: { "Content-Type": target.ct },
          body: JSON.stringify({
            mode: "ocr",
            image_base64: b64,
            mime_type: "image/jpeg",
          }),
          signal: ctrl ? ctrl.signal : undefined,
        });
        const elapsedSec = ((Date.now() - tStart) / 1000).toFixed(1);
        if (!res.ok) { lastErr = `${target.name} HTTP ${res.status}`; continue; }
        const data = await res.json();
        if (!data || !data.ok) { lastErr = (data && data.error) || "gemini_error"; continue; }
        const rawCands = Array.isArray(data.containers) ? data.containers : [];
        const tag = `${elapsedSec}초·${target.name.toUpperCase()}`;
        if (rawCands.length === 0) {
          return { ok: true, cands: [], corrected: false, engine: "gemini", model: `${data.model || ""} (${tag})`, snippet: data.raw || "" };
        }
        const { matched, corrected } = matchAgainstSheet(rawCands, "");
        return { ok: true, cands: matched, corrected, engine: "gemini", model: `${data.model || ""} (${tag})`, snippet: rawCands.join(" ") };
      } catch (err) {
        lastErr = (err && err.message) || "network_error";
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return { ok: false, error: lastErr };
  }

  async function runMultiPassOcr(source, cropMode) {
    // 1) Try Gemini Flash AI OCR via Apps Script first (95%+ accuracy, key hidden in Script Properties)
    if ((state.cfg.apps_script_url || "").trim()) {
      el.scannerStatus.textContent = "✨ AI로 컨테이너 번호 읽는 중...";
      const aiRes = await runGeminiOcr(source, cropMode);
      if (aiRes && aiRes.ok && aiRes.cands && aiRes.cands.length > 0) {
        return aiRes;
      }
      if (aiRes && !aiRes.ok && aiRes.error === "gemini_key_missing") {
        el.scannerStatus.textContent = "AI 키 미등록 · 기본 인식으로 전환 중...";
      } else {
        el.scannerStatus.textContent = "기본 인식으로 재시도 중...";
      }
    }

    // 2) Fallback: on-device Tesseract.js 3-pass OCR
    el.scannerStatus.textContent = "글자 인식 중... (고대비 분석)";
    const worker = await ensureOcrWorker();
    const { set } = getKnownSetAndList();
    const passes = [
      { mode: "contrast", label: "선명도 보정" },
      { mode: "inv", label: "흰 글씨 반전" },
      { mode: "bin", label: "검은 글씨 이진화" },
    ];

    let bestResult = { cands: [], corrected: false, snippet: "", engine: "tesseract" };
    for (let i = 0; i < passes.length; i++) {
      const p = passes[i];
      el.scannerStatus.textContent = `글자 인식 중... (${i + 1}/${passes.length} ${p.label})`;
      const cv = buildPreprocessedCanvas(source, p.mode, cropMode);
      if (!cv) continue;
      const { data } = await worker.recognize(cv);
      const { cands, compact, snippet } = extractContainerCandidates(data.text);
      if (snippet && !bestResult.snippet) bestResult.snippet = snippet;
      if (cands.length === 0 && compact.length < 10) continue;

      const { matched, corrected } = matchAgainstSheet(cands, compact);
      // Immediate exit on exact match with today's sheet!
      if (matched.some((x) => set.has(x)) && !corrected) {
        return { cands: matched, corrected: false, snippet, engine: "tesseract" };
      }
      if (matched.some((x) => set.has(x))) {
        bestResult = { cands: matched, corrected, snippet, engine: "tesseract" };
      } else if (bestResult.cands.length === 0 && matched.length > 0) {
        bestResult = { cands: matched, corrected, snippet, engine: "tesseract" };
      }
    }
    return bestResult;
  }

  let liveSearchTimer = null;
  let liveSearchAbort = null;

  function rowSig(r) {
    return [r[0], r[1], r[2], r[3], r[4], r[6], r[7] || "", r[8] || 0].join("|");
  }

  function scheduleLiveSearchCheck(queryStr) {
    const scriptUrl = (state.cfg.apps_script_url || "").trim();
    if (!scriptUrl) return;
    const tokens = parseQueries(queryStr);
    if (tokens.length === 0) return;

    if (liveSearchTimer) clearTimeout(liveSearchTimer);
    if (liveSearchAbort) {
      try { liveSearchAbort.abort(); } catch (_) {}
      liveSearchAbort = null;
    }

    liveSearchTimer = setTimeout(async () => {
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      liveSearchAbort = ctrl;
      try {
        const url = `${scriptUrl}?mode=search&q=${encodeURIComponent(tokens.join(","))}&t=${Date.now()}`;
        const res = await fetch(url, { cache: "no-store", signal: ctrl ? ctrl.signal : undefined });
        if (!res.ok) return;
        const data = await res.json();
        // Gracefully ignore when old Code.gs without mode=search is deployed
        if (!data || !data.ok || data.mode !== "search" || !Array.isArray(data.rows)) return;

        let changed = 0;
        const liveByKey = new Map();
        data.rows.forEach((r) => {
          const key = `${r[0]}|${r[4]}`;
          liveByKey.set(key, r);
        });

        const existingKeys = new Set();
        const nextRows = state.rows.map((r) => {
          const key = `${r[0]}|${r[4]}`;
          existingKeys.add(key);
          if (liveByKey.has(key)) {
            const fresh = liveByKey.get(key);
            if (rowSig(r) !== rowSig(fresh)) {
              changed += 1;
              return fresh;
            }
          }
          return r;
        });
        liveByKey.forEach((fresh, key) => {
          if (!existingKeys.has(key)) {
            nextRows.push(fresh);
            changed += 1;
          }
        });

        let workChanged = false;
        if (data.work_status && typeof data.work_status === "object") {
          const prevJson = JSON.stringify(state.workStatus || {});
          const nextJson = JSON.stringify(data.work_status);
          if (prevJson !== nextJson) {
            state.workStatus = data.work_status;
            saveWork();
            workChanged = true;
          }
        }

        if (Array.isArray(data.past_done) && applyPastDoneList(data.past_done)) {
          workChanged = true;
        }
        if (Array.isArray(data.pivot_missing) && applyPivotMissingList(data.pivot_missing)) {
          workChanged = true;
        }
        if (changed > 0 || workChanged) {
          state.rows = nextRows;
          saveLocal();
          renderMeta();
          // Re-render only if user is still viewing the same query
          if (parseQueries(state.query).join(",") === tokens.join(",")) {
            renderResults(false);
            if (changed > 0) showToast(`🔄 실시간 변경 ${changed}건 반영`);
          }
        }
      } catch (_) {
        // Silent background check
      } finally {
        if (liveSearchAbort === ctrl) liveSearchAbort = null;
      }
    }, 250);
  }

  function applyDetectedResult(res) {
    const cands = res && res.cands ? res.cands : [];
    if (cands.length === 0) {
      const hint = res && res.snippet ? ` (읽힌 값: ${res.snippet})` : "";
      el.scannerStatus.textContent = `번호를 못 찾았어요. 더 가까이·수평으로 찍어 주세요.${hint}`;
      return;
    }
    closeCamera();
    state.query = cands.join(" ");
    el.searchInput.value = state.query;
    el.clearBtn.classList.add("show");
    el.ocrDetected.classList.add("show");
    const engineBadge = res.engine === "gemini"
      ? `<span style="color:#1D4ED8;font-weight:700;">✨ AI 인식</span> `
      : "";
    const badge = res.corrected
      ? `<span style="color:#92400e;font-weight:700;">시트 자동 보정됨</span> `
      : "";
    el.ocrDetected.innerHTML =
      `<span>인식됨:</span> ${engineBadge}${badge}` +
      cands.map((c) => `<strong>${escapeHtml(c)}</strong>`).join(" · ") +
      ` <span style="color:var(--quiet)">(다르면 위에서 바로 수정)</span>`;
    renderResults(true);
    scheduleLiveSearchCheck(cands.join(" "));
    showToast(`${cands.length}개 번호 인식 완료`);
  }

  // Event bindings
  el.toggleLinksBtn.addEventListener("click", () => el.linksPanel.classList.toggle("open"));
  el.refreshBtn.addEventListener("click", () => refreshAll());

  el.saveLinksBtn.addEventListener("click", () => {
    if (saveLinksOnly()) {
      setBanner("ok", "링크를 저장했어요. 새로고침을 누르면 반영돼요.");
      showToast("링크 저장 완료");
    }
  });

  el.saveAndLoadBtn.addEventListener("click", async () => {
    if (saveLinksOnly()) {
      await refreshAll();
      el.linksPanel.classList.remove("open");
    }
  });

  function triggerManualSearch() {
    state.query = el.searchInput.value;
    el.clearBtn.classList.toggle("show", state.query.length > 0);
    el.ocrDetected.classList.remove("show");
    el.searchInput.blur();
    renderResults(true);
    scheduleLiveSearchCheck(state.query);
  }

  el.searchBtn.addEventListener("click", triggerManualSearch);

  el.searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      triggerManualSearch();
    }
  });

  el.searchInput.addEventListener("input", () => {
    state.query = el.searchInput.value;
    el.clearBtn.classList.toggle("show", state.query.length > 0);
    el.ocrDetected.classList.remove("show");
    renderResults();
  });

  el.clearBtn.addEventListener("click", () => {
    state.query = "";
    el.searchInput.value = "";
    el.clearBtn.classList.remove("show");
    el.ocrDetected.classList.remove("show");
    el.searchInput.focus();
    renderResults();
  });

  // Prevent iOS/Android from auto-popping keyboard on app open or resume
  const dismissKeyboardOnOpen = () => {
    try {
      if (el.searchInput && document.activeElement === el.searchInput) {
        el.searchInput.blur();
      } else if (document.activeElement && typeof document.activeElement.blur === "function" && document.activeElement.tagName === "INPUT") {
        document.activeElement.blur();
      }
    } catch (_) {}
  };
  dismissKeyboardOnOpen();
  setTimeout(dismissKeyboardOnOpen, 50);
  window.addEventListener("pageshow", () => {
    dismissKeyboardOnOpen();
    setTimeout(dismissKeyboardOnOpen, 50);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      dismissKeyboardOnOpen();
      setTimeout(dismissKeyboardOnOpen, 50);
    }
  });

  el.filterChips.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.filter = btn.dataset.filter || "all";
    if (state.filter === "all") state.workTypeFilter = "";
    el.filterChips.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === btn));
    renderWorkSummary();
    renderResults();
  });

  if (el.openRemainModalBtn) {
    el.openRemainModalBtn.addEventListener("click", openRemainModal);
  }
  if (el.closeRemainModalBtn) {
    el.closeRemainModalBtn.addEventListener("click", closeRemainModal);
  }
  if (el.confirmRemainCloseBtn) {
    el.confirmRemainCloseBtn.addEventListener("click", closeRemainModal);
  }
  if (el.remainModal) {
    el.remainModal.addEventListener("click", (e) => {
      if (e.target === el.remainModal) closeRemainModal();
    });
  }
  if (el.remainModalBody) {
    el.remainModalBody.addEventListener("click", (e) => {
      const dayBtn = e.target.closest("[data-remain-day]");
      if (dayBtn) {
        const idx = Number(dayBtn.dataset.remainDay);
        if (!Number.isNaN(idx)) {
          remainState.activeIdx = idx;
          remainState.expandedKey = "";
          remainState.expandedDayIdx = -1;
          renderRemainModalContent();
        }
        return;
      }
      const dayExpBtn = e.target.closest("[data-remain-day-expand]");
      if (dayExpBtn) {
        const idx = Number(dayExpBtn.dataset.remainDayExpand);
        if (!Number.isNaN(idx)) {
          remainState.expandedDayIdx = remainState.expandedDayIdx === idx ? -1 : idx;
          renderRemainModalContent();
        }
        return;
      }
      const toggleBtn = e.target.closest("[data-remain-toggle]");
      if (toggleBtn) {
        const key = toggleBtn.dataset.remainToggle || "";
        remainState.expandedKey = remainState.expandedKey === key ? "" : key;
        renderRemainModalContent();
        return;
      }
      const btn = e.target.closest("[data-remain-filter]");
      if (!btn) return;
      const key = btn.dataset.remainFilter || "";
      state.workTypeFilter = key;
      state.filter = "todo";
      el.filterChips.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c.dataset.filter === "todo"));
      closeRemainModal();
      renderWorkSummary();
      renderResults();
    });
  }
  if (el.refreshRemainBtn) {
    el.refreshRemainBtn.addEventListener("click", () => {
      fetchRemainDays(false, true);
    });
  }
  if (el.copyRemainBtn) {
    el.copyRemainBtn.addEventListener("click", async () => {
      const txt = buildRemainCopyText();
      try {
        await navigator.clipboard.writeText(txt);
        showToast("남은 물량 복사했어요");
      } catch (_) {
        showToast("복사 실패");
      }
    });
  }

  el.resultList.addEventListener("click", async (e) => {
    const workBtn = e.target.closest(".work-btn");
    if (workBtn) {
      e.stopPropagation();
      const targetCntr = workBtn.dataset.toggleWork;
      if (targetCntr) {
        const snap = state.rows.find((r) => r[0] === targetCntr)
          || state.recent.find((r) => r[0] === targetCntr)
          || state.workMeta[targetCntr]
          || null;
        toggleWorkStatus(targetCntr, snap);
      }
      return;
    }
    const delBtn = e.target.closest(".row-del-btn");
    if (delBtn) {
      e.stopPropagation();
      const targetCntr = delBtn.dataset.del;
      if (targetCntr) {
        removeRecentItem(targetCntr);
        showToast("검색 기록 삭제했어요");
      }
      return;
    }
    const cell = e.target.closest(".cell-cntr");
    if (!cell) return;
    const cntr = cell.dataset.cntr;
    if (cntr) {
      const matched = state.rows.filter((r) => r[0] === cntr);
      if (matched.length > 0) saveRecent(matched);
    }
    const text = cell.dataset.copy || "";
    try {
      await navigator.clipboard.writeText(text);
      showToast("한 줄 결과 복사했어요");
    } catch (_) {
      showToast("길게 눌러 복사해 주세요");
    }
  });

  async function switchCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast("이 브라우저는 카메라 전환을 지원하지 않아요");
      return;
    }
    const sleepMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    // 현재 전면/후면·deviceId 및 장치 목록을 스트림 종료 전에 미리 확보 (갤럭시 Camera2 대응)
    let curFacing = "environment";
    let curDeviceId = "";
    let cachedVideos = [];
    try {
      const vt = state.stream && state.stream.getVideoTracks ? state.stream.getVideoTracks()[0] : null;
      const st = vt && vt.getSettings ? vt.getSettings() : {};
      if (st.deviceId) curDeviceId = String(st.deviceId);
      if (st.facingMode === "user" || st.facingMode === "environment") {
        curFacing = st.facingMode;
      } else {
        const saved = localStorage.getItem(STORAGE_CAM_ID) || "";
        if (saved === "facing:user") curFacing = "user";
      }
    } catch (_) {}
    try {
      if (navigator.mediaDevices.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        cachedVideos = devices.filter((d) => d.kind === "videoinput" && d.deviceId);
      }
    } catch (_) {}

    const nextFacing = curFacing === "environment" ? "user" : "environment";
    const label = nextFacing === "environment" ? "후면 주 카메라" : "전면 카메라";

    const tryOpenFacing = async (facing, fallbackDeviceId) => {
      const attempts = [
        // 1) 갤럭시 멀티렌즈에서 exact 충돌 회피 — ideal 우선
        { video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
        { video: { facingMode: facing }, audio: false },
        // 2) exact 재시도
        { video: { facingMode: { exact: facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
        { video: { facingMode: { exact: facing } }, audio: false },
      ];
      let lastErr = null;
      for (let i = 0; i < attempts.length; i++) {
        try {
          return await navigator.mediaDevices.getUserMedia(attempts[i]);
        } catch (err) {
          lastErr = err;
          if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
            throw err;
          }
        }
      }
      // 3) enumerateDevices() 라벨 기반 순차 시도 (후면은 주 카메라 0번·광각 제외 우선)
      let videos = cachedVideos;
      try {
        if (navigator.mediaDevices.enumerateDevices) {
          const fresh = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId);
          if (fresh.length) videos = fresh;
        }
      } catch (_) {}
      const re = facing === "user" ? /front|user|전면/i : /back|rear|environment|후면/i;
      let candidates = videos.filter((d) => re.test(d.label || ""));
      if (!candidates.length && videos.length > 1) {
        candidates = videos.filter((d) => !fallbackDeviceId || d.deviceId !== fallbackDeviceId);
      }
      if (facing === "environment" && candidates.length > 1) {
        candidates.sort((a, b) => {
          const al = String(a.label || "");
          const bl = String(b.label || "");
          const score = (s) => {
            let v = 0;
            if (/camera2\s*0|main|wide|주|표준/i.test(s) && !/ultra|macro|tele|depth|0\.5|초광각|접사/i.test(s)) v += 10;
            if (/ultra|macro|tele|depth|0\.5|초광각|접사/i.test(s)) v -= 10;
            return v;
          };
          return score(bl) - score(al);
        });
      }
      for (let i = 0; i < candidates.length; i++) {
        try {
          return await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: candidates[i].deviceId } },
            audio: false,
          });
        } catch (err) {
          lastErr = err;
          if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
            throw err;
          }
        }
      }
      if (fallbackDeviceId) {
        try {
          return await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: fallbackDeviceId } },
            audio: false,
          });
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr || new Error("no_camera");
    };

    const attachAndStart = async (stream) => {
      state.stream = stream;
      el.liveVideo.muted = true;
      el.liveVideo.setAttribute("muted", "");
      el.liveVideo.setAttribute("playsinline", "");
      el.liveVideo.setAttribute("webkit-playsinline", "");
      el.liveVideo.srcObject = stream;
      await el.liveVideo.play();
      lastLiveAiAt = 0;
      autoScanTimer = setInterval(runAutoScanTick, 250);
    };

    try {
      stopAutoScan();
      el.scannerModal.classList.add("open", "is-live");
      el.scannerStatus.textContent = "컨테이너 번호를 비춰 주세요";
      // 갤럭시 Camera2 HAL 카메라 해제 대기 (0ms 재호출 시 NotReadableError 방지)
      await sleepMs(350);

      let stream = null;
      try {
        stream = await tryOpenFacing(nextFacing, "");
      } catch (firstErr) {
        if (firstErr && (firstErr.name === "NotAllowedError" || firstErr.name === "PermissionDeniedError")) {
          throw firstErr;
        }
        // 일시적 점유/해제 지연 대비 650ms 대기 후 1회 재시도
        await sleepMs(650);
        stream = await tryOpenFacing(nextFacing, "");
      }

      // 전환 성공한 뒤에만 저장!
      try { localStorage.setItem(STORAGE_CAM_ID, `facing:${nextFacing}`); } catch (_) {}
      await attachAndStart(stream);
      showToast(`${label}로 전환했어요`);
    } catch (err) {
      const errInfo = (err && (err.name || err.message)) || "오류";
      // 실패 시 원래 카메라로 자동 복구해 검은 화면 방지
      try {
        await sleepMs(300);
        const restored = await tryOpenFacing(curFacing, curDeviceId);
        await attachAndStart(restored);
      } catch (_) {}
      showToast(`카메라 전환 실패: ${errInfo}`);
    }
  }

  if (el.autoScanBtn) el.autoScanBtn.addEventListener("click", startAutoScan);
  if (el.switchCameraBtn) el.switchCameraBtn.addEventListener("click", switchCamera);
  if (el.snapNowBtn) el.snapNowBtn.addEventListener("click", snapNowAndOcr);
  el.closeCameraBtn.addEventListener("click", closeCamera);
  if (el.closeCameraBackBtn) el.closeCameraBackBtn.addEventListener("click", closeCamera);

  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const objUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve({ img, objUrl });
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        reject(new Error("사진을 열지 못했어요."));
      };
      img.src = objUrl;
    });
  }

  async function handleImageFile(e) {
    const rawFiles = Array.from(e.target.files || []);
    if (rawFiles.length === 0) return;
    const MAX_ALBUM_FILES = 6;
    const truncated = rawFiles.length > MAX_ALBUM_FILES;
    const files = rawFiles.slice(0, MAX_ALBUM_FILES);
    e.target.value = "";
    stopAutoScan();

    if (files.length === 1) {
      if (el.scannerTitle) el.scannerTitle.textContent = "컨테이너 번호 인식";
      el.scannerModal.classList.add("open");
      el.scannerStatus.textContent = "사진 불러오는 중...";
      let objUrl = "";
      try {
        const loaded = await loadImageFromFile(files[0]);
        objUrl = loaded.objUrl;
        if (el.previewImage) el.previewImage.src = objUrl;
        const res = await runMultiPassOcr(loaded.img, "full");
        applyDetectedResult(res);
      } catch (err) {
        el.scannerStatus.textContent = err.message || "인식 실패";
      } finally {
        if (objUrl) URL.revokeObjectURL(objUrl);
      }
      return;
    }

    if (truncated) showToast("최대 6장까지만 선택돼요 (앞 6장 인식)");
    if (el.scannerTitle) el.scannerTitle.textContent = `앨범 여러 장 인식 (${files.length}장)`;
    el.scannerModal.classList.add("open");
    const perPhoto = [];
    const seen = new Set();
    const allCands = [];
    let usedGemini = false;
    let anyCorrected = false;

    for (let i = 0; i < files.length; i++) {
      let objUrl = "";
      el.scannerStatus.textContent = `사진 ${i + 1} / ${files.length}장 인식 중...`;
      try {
        const loaded = await loadImageFromFile(files[i]);
        objUrl = loaded.objUrl;
        if (el.previewImage) el.previewImage.src = objUrl;
        const res = await runMultiPassOcr(loaded.img, "full");
        const cands = res && Array.isArray(res.cands) ? res.cands : [];
        if (res && res.engine === "gemini") usedGemini = true;
        if (res && res.corrected) anyCorrected = true;
        perPhoto.push({ idx: i + 1, cands });
        cands.forEach((c) => {
          if (!seen.has(c)) {
            seen.add(c);
            allCands.push(c);
          }
        });
      } catch (_) {
        perPhoto.push({ idx: i + 1, cands: [], error: true });
      } finally {
        if (objUrl) URL.revokeObjectURL(objUrl);
      }
    }

    if (allCands.length === 0) {
      el.scannerStatus.textContent = `${files.length}장에서 컨테이너 번호를 못 찾았어요. 더 가까이·수평으로 찍은 사진으로 다시 시도해 주세요.`;
      return;
    }

    closeCamera();
    state.query = allCands.join(" ");
    el.searchInput.value = state.query;
    el.clearBtn.classList.add("show");
    el.ocrDetected.classList.add("show");
    const engineBadge = usedGemini
      ? `<span style="color:#1D4ED8;font-weight:700;">✨ AI 인식</span> `
      : "";
    const corrBadge = anyCorrected
      ? `<span style="color:#92400e;font-weight:700;">시트 자동 보정됨</span> `
      : "";
    const breakdown = perPhoto.map((p) => {
      if (p.error) return `${p.idx}번: 열기 실패`;
      if (p.cands.length === 0) return `${p.idx}번: 미인식`;
      return `${p.idx}번: <strong>${p.cands.map((c) => escapeHtml(c)).join(", ")}</strong>`;
    }).join(" · ");
    el.ocrDetected.innerHTML =
      `<span>인식됨(${files.length}장):</span> ${engineBadge}${corrBadge}${breakdown}`;
    renderResults(true);
    scheduleLiveSearchCheck(allCands.join(" "));
    showToast(`${files.length}장에서 ${allCands.length}개 번호 인식 완료`);
  }

  el.cameraFileInput.addEventListener("change", handleImageFile);
  el.albumFileInput.addEventListener("change", handleImageFile);

  // Init
  loadLocal();
  loadRemainDaysCache();
  renderMeta();
  renderResults();
  if (state.rows.length === 0) {
    const ymd = todayYmdKst();
    const q = currentQuarterInfo();
    if (ymd) { try { localStorage.setItem(STORAGE_DAY, ymd); } catch (_) {} }
    if (q) {
      try { localStorage.setItem(STORAGE_QUARTER, q.tag); } catch (_) {}
      refreshAll(q.label, q.tag);
    } else {
      refreshAll();
    }
  } else {
    const refreshed = checkQuarterAutoRefresh();
    if (!refreshed) syncWorkStatusOnly();
  }
  setTimeout(() => { fetchRemainDays(true); }, 1200);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (state.stream) closeCamera();
      return;
    }
    if (ensureTodaySearchFresh()) renderResults();
    const refreshed = checkQuarterAutoRefresh();
    if (!refreshed) syncWorkStatusOnly();
  });
  // 앱 켜져 있는 동안 30초마다 작업 완료 상태 공용 동기화 + 00시 자정 초기화 체크
  setInterval(() => {
    if (!document.hidden) {
      if (ensureTodaySearchFresh()) renderResults();
      syncWorkStatusOnly();
    }
  }, 30000);
  // Pull-to-refresh (iOS/Android app-like full refresh)
  function setupPullToRefresh() {
    const THRESHOLD = 78;
    const MAX_PULL = 116;
    const indicator = document.createElement("div");
    indicator.className = "ptr-indicator";
    indicator.setAttribute("aria-live", "polite");
    indicator.innerHTML = `<span class="ptr-icon">↓</span><span class="ptr-text">아래로 당겨서 새로고침</span>`;
    document.body.appendChild(indicator);
    const iconEl = indicator.querySelector(".ptr-icon");
    const textEl = indicator.querySelector(".ptr-text");

    let startY = 0;
    let pulling = false;
    let pulled = 0;
    let armed = false;
    let refreshing = false;

    const hasOpenModal = () => Boolean(document.querySelector(".open[role='dialog'], .modal-backdrop.open, #scannerModal.open, #remainModal.open"));
    const atTop = () => (window.scrollY || document.documentElement.scrollTop || 0) <= 2;

    const setIndicator = (px, text, stateCls) => {
      indicator.classList.remove("is-armed", "is-loading", "is-done");
      if (stateCls) indicator.classList.add(stateCls);
      if (textEl && text !== undefined) textEl.textContent = text;
      const y = Math.min(MAX_PULL, Math.max(0, px)) - 64;
      indicator.style.transform = `translate(-50%, ${y}px)`;
      indicator.style.opacity = px > 4 || stateCls === "is-loading" || stateCls === "is-done" ? "1" : "0";
      if (iconEl && stateCls === "is-loading") {
        iconEl.innerHTML = `<span class="ptr-spin"></span>`;
      } else if (iconEl && stateCls === "is-done") {
        iconEl.textContent = "✓";
      } else if (iconEl) {
        iconEl.textContent = px >= THRESHOLD ? "↑" : "↓";
      }
    };

    const resetIndicator = (delayMs = 0) => {
      setTimeout(() => {
        indicator.style.transition = "transform 180ms ease-out, opacity 180ms ease-out";
        setIndicator(0, "아래로 당겨서 새로고침", "");
        refreshing = false;
      }, delayMs);
    };

    async function runFullRefresh() {
      if (refreshing || state.busy) {
        resetIndicator(0);
        return;
      }
      refreshing = true;
      indicator.style.transition = "transform 160ms ease-out, opacity 160ms ease-out";
      setIndicator(THRESHOLD + 6, "전체 새로고침 중...", "is-loading");
      try {
        // 1) Check service worker update (latest app version)
        if ("serviceWorker" in navigator) {
          navigator.serviceWorker.getRegistration().then((reg) => {
            if (reg) reg.update().catch(() => {});
          }).catch(() => {});
        }
        // 2) Run DB refresh + remain_days refresh in parallel for speed
        const tasks = [refreshAll()];
        if (typeof fetchRemainDays === "function") {
          tasks.push(fetchRemainDays(true, true).catch(() => {}));
        }
        await Promise.all(tasks);
        setIndicator(THRESHOLD + 6, "새로고침 완료", "is-done");
        resetIndicator(550);
      } catch (_) {
        setIndicator(THRESHOLD + 6, "새로고침 실패", "");
        resetIndicator(700);
      }
    }

    document.addEventListener("touchstart", (e) => {
      if (refreshing || state.busy || hasOpenModal() || !atTop()) {
        pulling = false;
        return;
      }
      if (!e.touches || e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      pulled = 0;
      armed = false;
      pulling = true;
      indicator.style.transition = "none";
    }, { passive: true });

    document.addEventListener("touchmove", (e) => {
      if (!pulling || refreshing) return;
      if (!e.touches || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0 || !atTop()) {
        pulled = 0;
        setIndicator(0, "아래로 당겨서 새로고침", "");
        return;
      }
      // Smooth rubber-band damping
      pulled = Math.min(MAX_PULL, dy * 0.55);
      if (pulled >= THRESHOLD) {
        if (!armed) {
          armed = true;
          try { navigator.vibrate?.(15); } catch (_) {}
        }
        setIndicator(pulled, "놓으면 전체 새로고침", "is-armed");
      } else {
        armed = false;
        setIndicator(pulled, "아래로 당겨서 새로고침", "");
      }
    }, { passive: true });

    const finishPull = () => {
      if (!pulling) return;
      pulling = false;
      if (pulled >= THRESHOLD && !refreshing && !state.busy) {
        runFullRefresh();
      } else {
        indicator.style.transition = "transform 160ms ease-out, opacity 160ms ease-out";
        setIndicator(0, "아래로 당겨서 새로고침", "");
      }
      pulled = 0;
      armed = false;
    };

    document.addEventListener("touchend", finishPull, { passive: true });
    document.addEventListener("touchcancel", finishPull, { passive: true });
  }

  setupPullToRefresh();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
})();
