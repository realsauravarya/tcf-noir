const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

const LEVEL_META = {
  A1: { label: "A1", rank: "Initiate", pts: 3, accent: "#60a5fa" },
  A2: { label: "A2", rank: "Operative", pts: 9, accent: "#34d399" },
  B1: { label: "B1", rank: "Inspector", pts: 15, accent: "#fbbf24" },
  B2: { label: "B2", rank: "Detective", pts: 21, accent: "#fb923c" },
  C1: { label: "C1", rank: "Mastermind", pts: 26, accent: "#f43f5e" },
  C2: { label: "C2", rank: "Phantom", pts: 33, accent: "#c084fc" },
};

const SECTION_LABELS = {
  listening: {
    tag: "LISTENING DIVISION // COMPRÉHENSION ORALE",
    kicker: "LISTENING TEST DATABASE",
    heading: "AVAILABLE LISTENING TESTS",
    poolTitle: "All 46 Listening Tests — Level Drill",
    emptyTitle: "NO LISTENING TESTS LOADED YET",
    cliCmd: "python scripts/pdf_to_json.py pdfs/listening/<file>.pdf --section listening",
  },
  reading: {
    tag: "READING DIVISION // COMPRÉHENSION ÉCRITE",
    kicker: "READING TEST DATABASE",
    heading: "AVAILABLE READING TESTS",
    poolTitle: "All 46 Reading Tests — Level Drill",
    emptyTitle: "NO READING TESTS POPULATED YET",
    cliCmd: "python scripts/pdf_to_json.py pdfs/reading/<file>.pdf --section reading",
  },
  writing: {
    tag: "WRITING DIVISION // EXPRESSION ÉCRITE",
    kicker: "WRITING TASK DATABASE",
    heading: "AVAILABLE WRITING TASKS (TÂCHE 1–3)",
    poolTitle: "All Writing Tasks (Tâche 1–3)",
    emptyTitle: "NO WRITING TASKS POPULATED YET",
    cliCmd: "python scripts/import_writing.py <subagent_id> <1|2|3>",
  },
  speaking: {
    tag: "SPEAKING DIVISION // EXPRESSION ORALE",
    kicker: "SPEAKING TASK DATABASE",
    heading: "AVAILABLE SPEAKING TASKS (TÂCHE 1–3)",
    poolTitle: "All Speaking Tasks (Tâche 1–3)",
    emptyTitle: "NO SPEAKING TASKS POPULATED YET",
    cliCmd: "python scripts/import_speaking.py <1|2|3> <subagent_id>",
  },
};

const SPEAKING_PHRASE_GROUPS = [
  {
    title: "Tâche 1 — Intro",
    items: [
      { fr: "Je m'appelle... et je viens de...", en: "My name is... and I come from..." },
      { fr: "Dans mon travail actuel, je suis...", en: "In my current job, I am..." },
      { fr: "Pendant mon temps libre, j'aime...", en: "In my free time, I like..." },
    ],
  },
  {
    title: "Tâche 2 — Questions",
    items: [
      { fr: "Bonjour ! Je voudrais savoir si...", en: "Hello! I would like to know if..." },
      { fr: "Pourriez-vous me dire quels sont les tarifs ?", en: "Could you tell me what the prices are?" },
      { fr: "Y a-t-il des conditions particulières ?", en: "Are there any special conditions?" },
    ],
  },
  {
    title: "Tâche 3 — Opinion",
    items: [
      { fr: "À mon avis, cette question est essentielle car...", en: "In my opinion, this issue is essential because..." },
      { fr: "D'une part... D'autre part...", en: "On one hand... On the other hand..." },
      { fr: "En revanche, il faut reconnaître que...", en: "On the other hand, we must recognize that..." },
    ],
  },
  {
    title: "Conclusion",
    items: [
      { fr: "Par exemple, dans la vie quotidienne...", en: "For example, in daily life..." },
      { fr: "En conclusion, je pense que...", en: "In conclusion, I think that..." },
      { fr: "Merci beaucoup pour ces renseignements !", en: "Thank you very much for this information!" },
    ],
  },
];

const WRITING_ACCENTS = ["à", "â", "ç", "é", "è", "ê", "ë", "î", "ï", "ô", "œ", "ù", "û", "ü", "«", "»"];

const WRITING_PHRASE_GROUPS = [
  {
    title: "Openings",
    items: [
      { fr: "Salut ! Comment vas-tu ?", en: "Hi! How are you?" },
      { fr: "Madame, Monsieur,", en: "Dear Sir or Madam," },
      { fr: "Je t'écris pour te raconter...", en: "I'm writing to tell you about..." },
    ],
  },
  {
    title: "Structure",
    items: [
      { fr: "Tout d'abord,", en: "First of all," },
      { fr: "Ensuite, il faut souligner que", en: "Next, it should be noted that" },
      { fr: "En conclusion,", en: "In conclusion," },
    ],
  },
  {
    title: "Contrast & Cause",
    items: [
      { fr: "Cependant, selon le deuxième document,", en: "However, according to the second document," },
      { fr: "En revanche,", en: "On the other hand," },
      { fr: "Par conséquent,", en: "Therefore," },
    ],
  },
  {
    title: "Opinion & Closings",
    items: [
      { fr: "À mon avis,", en: "In my opinion," },
      { fr: "Veuillez agréer mes salutations distinguées.", en: "Yours faithfully," },
      { fr: "À très bientôt !", en: "See you very soon!" },
    ],
  },
];

const LIST_PAGE_SIZE = 25;
const STORAGE_ANSWERS_KEY = "tcf_noir_answers_v1";
const STORAGE_EN_CACHE_KEY = "tcf_noir_en_cache_v1";
const STORAGE_TRANSCRIPT_KEY = "tcf_noir_transcript_v1";
const STORAGE_WRITING_DRAFTS_KEY = "tcf_noir_writing_drafts_v1";
const STORAGE_WRITING_DONE_KEY = "tcf_noir_writing_done_v1";
const STORAGE_SPEAKING_NOTES_KEY = "tcf_noir_speaking_notes_v1";
const STORAGE_SPEAKING_DONE_KEY = "tcf_noir_speaking_done_v1";
const STORAGE_ANSWER_META_KEY = "tcf_noir_answer_meta_v1";
const STORAGE_RESUME_STATE_KEY = "tcf_noir_resume_v1";

function loadJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

const enCache = loadJsonStorage(STORAGE_EN_CACHE_KEY, {});
const enInflight = new Set();

const state = {
  catalog: [],
  loadedTests: new Map(), // id -> full test JSON
  activeSection: "listening",
  activeTestIdBySection: { listening: null, reading: null, writing: null, speaking: null },
  activeTestId: null,
  practiceMode: "test", // "test" | "level"
  dedupeInLevel: true,
  dedupeInTest: false,
  loadingPool: false,
  libraryOpen: false,
  librarySearch: "",
  libraryRange: "all",
  mobileCaseIndexOpen: false,
  activeLevels: new Set(LEVELS),
  writingCategory: "all",
  speakingCategory: "all",
  showEnglish: true,
  showTranscript: loadJsonStorage(STORAGE_TRANSCRIPT_KEY, true),
  viewMode: "focus", // "focus" | "list"
  listPage: 0,
  showDebrief: false,
  currentIndex: 0,
  shuffledOrder: null,
  answersByKey: loadJsonStorage(STORAGE_ANSWERS_KEY, {}),
  writingDrafts: loadJsonStorage(STORAGE_WRITING_DRAFTS_KEY, {}),
  writingDone: loadJsonStorage(STORAGE_WRITING_DONE_KEY, {}),
  writingTimerSec: 3600,
  writingTimerRunning: false,
  writingTimerHandle: null,
  speakingNotes: loadJsonStorage(STORAGE_SPEAKING_NOTES_KEY, {}),
  speakingDone: loadJsonStorage(STORAGE_SPEAKING_DONE_KEY, {}),
  speakingTimerPhase: "speak",
  speakingTimerSec: 120,
  speakingTimerRunning: false,
  speakingTimerHandle: null,
  streakByScope: {},
  speechRate: 1.0,
  speakingId: null,
  loadError: "",
  user: null,
  authModalOpen: false,
  authTab: "login",
  authError: "",
  showDashboard: false,
  showAdmin: false,
  adminData: null,
  adminSearch: "",
  siteSettings: { registrationOpen: true, maintenanceBanner: "" },
  retryWrongOnly: false,
  answerMeta: loadJsonStorage(STORAGE_ANSWER_META_KEY, {}),
  wrongKeys: new Set(),
  retryingKeys: new Set(),
  openModelAnswers: new Set(),
  restoringResume: false,
};

const els = {
  appShell: document.getElementById("app-shell"),
  landingGate: document.getElementById("landing-gate"),
  landingLoginBtn: document.getElementById("landing-login-btn"),
  landingRegisterBtn: document.getElementById("landing-register-btn"),
  landingCtaLogin: document.getElementById("landing-cta-login"),
  landingCtaRegister: document.getElementById("landing-cta-register"),
  navListeningBtn: document.getElementById("nav-listening-btn"),
  navReadingBtn: document.getElementById("nav-reading-btn"),
  navWritingBtn: document.getElementById("nav-writing-btn"),
  navSpeakingBtn: document.getElementById("nav-speaking-btn"),
  navAdminBtn: document.getElementById("nav-admin-btn"),
  navDashboardBtn: document.getElementById("nav-dashboard-btn"),
  authStatusBtn: document.getElementById("auth-status-btn"),
  authStatusLabel: document.getElementById("auth-status-label"),
  dashboardPanel: document.getElementById("dashboard-panel"),
  adminPanel: document.getElementById("admin-panel"),
  siteBannerLanding: document.getElementById("site-banner-landing"),
  siteBannerApp: document.getElementById("site-banner-app"),
  adminUserModal: document.getElementById("admin-user-modal"),
  closeAdminUserModalBtn: document.getElementById("close-admin-user-modal-btn"),
  adminUserModalTitle: document.getElementById("admin-user-modal-title"),
  adminUserForm: document.getElementById("admin-user-form"),
  adminUserIdInput: document.getElementById("admin-user-id-input"),
  adminUserNameInput: document.getElementById("admin-user-name-input"),
  adminUserEmailInput: document.getElementById("admin-user-email-input"),
  adminUserRoleInput: document.getElementById("admin-user-role-input"),
  adminUserActiveInput: document.getElementById("admin-user-active-input"),
  adminUserPwLabel: document.getElementById("admin-user-pw-label"),
  adminUserPwInput: document.getElementById("admin-user-pw-input"),
  adminUserErrorMsg: document.getElementById("admin-user-error-msg"),
  adminUserSubmitBtn: document.getElementById("admin-user-submit-btn"),
  navListeningCount: document.getElementById("nav-listening-count"),
  navReadingCount: document.getElementById("nav-reading-count"),
  navWritingCount: document.getElementById("nav-writing-count"),
  navSpeakingCount: document.getElementById("nav-speaking-count"),
  toggleWrongBtn: document.getElementById("toggle-wrong-btn"),
  toggleWrongLabel: document.getElementById("toggle-wrong-label"),
  authModal: document.getElementById("auth-modal"),
  closeAuthModalBtn: document.getElementById("close-auth-modal-btn"),
  authTabLogin: document.getElementById("auth-tab-login"),
  authTabRegister: document.getElementById("auth-tab-register"),
  authForm: document.getElementById("auth-form"),
  authNameWrap: document.getElementById("auth-name-wrap"),
  authNameInput: document.getElementById("auth-name-input"),
  authEmailInput: document.getElementById("auth-email-input"),
  authPasswordInput: document.getElementById("auth-password-input"),
  authErrorMsg: document.getElementById("auth-error-msg"),
  authSubmitBtn: document.getElementById("auth-submit-btn"),
  importJsonInput: document.getElementById("import-json-input"),
  heroSectionTag: document.getElementById("hero-section-tag"),
  heroTestTitle: document.getElementById("hero-test-title"),
  activeDossierCode: document.getElementById("active-dossier-code"),
  testPickerSelect: document.getElementById("test-picker-select"),
  libraryPanel: document.getElementById("library-panel"),
  libraryKicker: document.getElementById("library-kicker"),
  libraryHeading: document.getElementById("library-heading"),
  librarySearchInput: document.getElementById("library-search-input"),
  libraryRangePills: document.getElementById("library-range-pills"),
  libraryGrid: document.getElementById("library-grid"),
  toggleLibraryBtn: document.getElementById("toggle-library-btn"),
  toggleLibraryLabel: document.getElementById("toggle-library-label"),
  closeLibraryBtn: document.getElementById("close-library-btn"),
  modeTestBtn: document.getElementById("mode-test-btn"),
  modeLevelBtn: document.getElementById("mode-level-btn"),
  standalonePills: document.getElementById("standalone-pills"),
  filterKicker: document.getElementById("filter-kicker"),
  filterHeading: document.getElementById("filter-heading"),
  levelToggles: document.getElementById("level-toggles"),
  filteredCount: document.getElementById("filtered-count"),
  dedupeStatusPill: document.getElementById("dedupe-status-pill"),
  caseSidebar: document.getElementById("case-sidebar"),
  toggleCaseGridBtn: document.getElementById("toggle-case-grid-btn"),
  sidebarCountPill: document.getElementById("sidebar-count-pill"),
  caseGrid: document.getElementById("case-grid"),
  quizStage: document.getElementById("quiz-stage"),
  toggleEnBtn: document.getElementById("toggle-en-btn"),
  toggleEnLabel: document.getElementById("toggle-en-label"),
  toggleTranscriptBtn: document.getElementById("toggle-transcript-btn"),
  toggleTranscriptLabel: document.getElementById("toggle-transcript-label"),
  toggleDedupeBtn: document.getElementById("toggle-dedupe-btn"),
  toggleDedupeLabel: document.getElementById("toggle-dedupe-label"),
  filterDedupeBtn: document.getElementById("filter-dedupe-btn"),
  filterDedupeLabel: document.getElementById("filter-dedupe-label"),
  toggleViewBtn: document.getElementById("toggle-view-btn"),
  toggleViewLabel: document.getElementById("toggle-view-label"),
  shuffleBtn: document.getElementById("shuffle-btn"),
  randomTopicBtn: document.getElementById("random-topic-btn"),
  resetBtn: document.getElementById("reset-btn"),
  openDebriefBtn: document.getElementById("open-debrief-btn"),
  statLabel1: document.getElementById("stat-label-1"),
  statLabel2: document.getElementById("stat-label-2"),
  statLabel3: document.getElementById("stat-label-3"),
  statLabel4: document.getElementById("stat-label-4"),
  statLabel5: document.getElementById("stat-label-5"),
  quickPresets: document.querySelector(".quick-presets"),
  standaloneBar: document.querySelector(".standalone-level-bar"),
  statProgress: document.getElementById("stat-progress"),
  statAccuracy: document.getElementById("stat-accuracy"),
  statStreak: document.getElementById("stat-streak"),
  statScore: document.getElementById("stat-score"),
  statRank: document.getElementById("stat-rank"),
};

const dedupeIndexCache = new Map();

const LISTENING_BOILER_RE =
  /\b(ecoutez les 4 propositions et choisissez celle qui correspond a l image|ecoutez les 4 propositions choisissez celle qui correspond a l image|ecoutez l extrait sonore et les 4 propositions choisissez la bonne reponse|ecoutez le document sonore et la question choisissez la bonne reponse|ecouter le document sonore et la question choisissez la bonne reponse|ecoutez l extrait sonore et la question choisissez la bonne reponse|regardez l image (?:un|une|deux|trois|quatre|\d+)?|question (?:point|\d+))\b/g;

function normalizeForDedupe(str) {
  return String(str || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function cleanListeningText(str) {
  return normalizeForDedupe(str).replace(LISTENING_BOILER_RE, " ").replace(/\s+/g, " ").trim();
}

function tokenSet(str) {
  const out = new Set();
  if (!str) return out;
  for (const w of str.split(" ")) {
    if (w.length >= 2) out.add(w);
  }
  return out;
}

function jaccardSim(a, b) {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const w of small) {
    if (large.has(w)) shared += 1;
  }
  return shared / (a.size + b.size - shared);
}

function isDedupeEnabled() {
  return state.practiceMode === "level" ? state.dedupeInLevel : state.dedupeInTest;
}

function buildSectionDedupeIndex(section = state.activeSection) {
  const entries = getSectionEntries(section);
  const loadedIds = entries.filter((e) => state.loadedTests.has(e.id)).map((e) => e.id);
  const sig = `${section}:${loadedIds.length}:${loadedIds.join(",")}`;
  const cached = dedupeIndexCache.get(section);
  if (cached && cached.sig === sig) return cached;

  const items = [];
  for (const entry of entries) {
    const test = state.loadedTests.get(entry.id);
    if (!test || !Array.isArray(test.questions)) continue;
    for (const q of test.questions) {
      const optsList = (q.options || []).map((o) => normalizeForDedupe(o.fr));
      const optsJoined = optsList.join(" ");
      const isAbcd = [...optsList].sort().join("|") === "a|b|c|d";
      const body =
        section === "writing"
          ? normalizeForDedupe(
              q.task === 3 ? `${q.title || ""} ${q.doc1 || ""} ${q.doc2 || ""}` : q.prompt || ""
            )
          : section === "speaking"
            ? normalizeForDedupe(q.prompt || "")
            : section === "reading"
              ? normalizeForDedupe(q.passage)
              : cleanListeningText(`${q.transcript || ""} ${q.spokenQuestion || ""}`);
      const prompt =
        section === "writing"
          ? normalizeForDedupe(q.title || q.prompt || "")
          : section === "speaking"
            ? body
            : section === "reading"
              ? normalizeForDedupe(q.prompt)
              : cleanListeningText(q.prompt || "");
      const full =
        section === "writing" || section === "speaking"
          ? body
          : section === "reading"
            ? `${body} ${prompt} ${optsJoined}`.trim()
            : `${body} ${isAbcd ? "" : optsJoined}`.trim();

      items.push({
        occ: { uid: `${test.id}::${q.id}`, testId: test.id, title: test.title, code: test.code, num: q.num },
        body,
        prompt,
        isAbcd,
        tokFull: tokenSet(full),
        tokBody: tokenSet(body),
        tokOpts: isAbcd ? new Set() : tokenSet(optsJoined),
        tokPq: isAbcd ? tokenSet(prompt) : tokenSet(`${prompt} ${optsJoined}`),
      });
    }
  }

  const n = items.length;
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;

  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return;
    if (ra < rb) parent[rb] = ra;
    else parent[ra] = rb;
  };

  const inv = new Map();
  for (let i = 0; i < n; i++) {
    for (const w of items[i].tokFull) {
      let arr = inv.get(w);
      if (!arr) {
        arr = [];
        inv.set(w, arr);
      }
      arr.push(i);
    }
  }

  for (let i = 0; i < n; i++) {
    const it = items[i];
    const cand = new Map();
    for (const w of it.tokFull) {
      const list = inv.get(w);
      if (!list) continue;
      for (let k = 0; k < list.length; k++) {
        const j = list[k];
        if (j > i) cand.set(j, (cand.get(j) || 0) + 1);
      }
    }

    for (const [j, sh] of cand.entries()) {
      if (sh < 4 || find(i) === find(j)) continue;
      const jt = items[j];
      const sFull = jaccardSim(it.tokFull, jt.tokFull);
      const sBody = jaccardSim(it.tokBody, jt.tokBody);
      const sOpts = jaccardSim(it.tokOpts, jt.tokOpts);
      const sPq = jaccardSim(it.tokPq, jt.tokPq);

      const isDup =
        section === "writing"
          ? sFull >= 0.72 || sBody >= 0.72
          : section === "reading"
            ? (sBody >= 0.55 && sPq >= 0.45) ||
              (sFull >= 0.72 && sPq >= 0.35) ||
              (it.prompt && it.prompt === jt.prompt && it.tokOpts.size >= 4 && sOpts >= 0.85)
            : sFull >= 0.65 ||
              (sBody >= 0.65 && (sPq >= 0.35 || it.isAbcd)) ||
              (sOpts >= 0.78 &&
                it.tokOpts.size >= 6 &&
                (sBody >= 0.15 || it.tokBody.size === 0 || jt.tokBody.size === 0));

      if (isDup) union(i, j);
    }
  }

  const clusterMembers = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    let arr = clusterMembers.get(r);
    if (!arr) {
      arr = [];
      clusterMembers.set(r, arr);
    }
    arr.push(items[i].occ);
  }

  const byUid = new Map();
  for (const occs of clusterMembers.values()) {
    const rootUid = occs[0].uid;
    for (const occ of occs) {
      byUid.set(occ.uid, { rootUid, occs });
    }
  }

  const index = { sig, byUid };
  dedupeIndexCache.set(section, index);
  return index;
}

function getSectionEntries(section = state.activeSection) {
  return state.catalog.filter((t) => t.section === section);
}

function getActiveTest() {
  return state.loadedTests.get(state.activeTestId) || null;
}

function currentScopeKey() {
  return state.practiceMode === "level"
    ? `pool::${state.activeSection}`
    : state.activeTestId || `empty::${state.activeSection}`;
}

function questionUid(q) {
  const srcId = q._sourceTestId || state.activeTestId || "custom";
  return `${srcId}::${q.id}`;
}

function answerKey(q) {
  return questionUid(q);
}

function getSourceBundle() {
  const raw = [];
  if (state.practiceMode === "level") {
    const entries = getSectionEntries(state.activeSection);
    for (const entry of entries) {
      const test = state.loadedTests.get(entry.id);
      if (!test || !Array.isArray(test.questions)) continue;
      for (const q of test.questions) {
        raw.push({
          ...q,
          _sourceTestId: test.id,
          _sourceTitle: test.title,
          _sourceCode: test.code,
        });
      }
    }
  } else {
    const test = getActiveTest();
    if (test) {
      for (const q of test.questions) {
        raw.push({
          ...q,
          _sourceTestId: test.id,
          _sourceTitle: test.title,
          _sourceCode: test.code,
        });
      }
    }
  }

  const dedupeActive = isDedupeEnabled();
  const dedupeIndex = buildSectionDedupeIndex(state.activeSection);
  const kept = [];
  let removedCount = 0;

  for (const q of raw) {
    const uid = questionUid(q);
    const info = dedupeIndex.byUid.get(uid);
    const occurrences = info ? info.occs : [];
    const firstUid = info ? info.rootUid : uid;
    const isDuplicate = occurrences.length > 1 && uid !== firstUid;
    const otherRefs = occurrences.filter((o) => o.uid !== uid);

    if (dedupeActive && isDuplicate) {
      removedCount += 1;
      continue;
    }

    kept.push({
      ...q,
      _dupRefs: otherRefs,
      _isRepeat: isDuplicate,
    });
  }

  return { questions: kept, removedCount, rawCount: raw.length };
}

function getSourceQuestions() {
  return getSourceBundle().questions;
}

function countFrenchWords(text) {
  const clean = String(text || "").trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

function formatWritingTimer(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function toggleWritingTimer(action = "toggle") {
  if (action === "reset") {
    if (state.writingTimerHandle) clearInterval(state.writingTimerHandle);
    state.writingTimerHandle = null;
    state.writingTimerRunning = false;
    state.writingTimerSec = 3600;
    render();
    return;
  }
  if (state.writingTimerRunning) {
    clearInterval(state.writingTimerHandle);
    state.writingTimerHandle = null;
    state.writingTimerRunning = false;
    render();
    return;
  }
  state.writingTimerRunning = true;
  state.writingTimerHandle = setInterval(() => {
    if (state.writingTimerSec > 0) {
      state.writingTimerSec -= 1;
      const timerValueEl = document.getElementById("stat-score");
      if (state.activeSection === "writing" && timerValueEl) {
        timerValueEl.textContent = formatWritingTimer(state.writingTimerSec);
      }
      document.querySelectorAll("[data-writing-timer-display]").forEach((el) => {
        el.textContent = formatWritingTimer(state.writingTimerSec);
      });
    } else {
      clearInterval(state.writingTimerHandle);
      state.writingTimerHandle = null;
      state.writingTimerRunning = false;
      render();
    }
  }, 1000);
  render();
}

function getSpeakingDefaultSeconds(taskNum, phase = "speak") {
  const t = Number(taskNum) || 1;
  if (t === 2) return phase === "prep" ? 120 : 210;
  if (t === 3) return 270;
  return 120;
}

function resetSpeakingTimer(taskNum, phase = "speak") {
  if (state.speakingTimerHandle) {
    clearInterval(state.speakingTimerHandle);
    state.speakingTimerHandle = null;
  }
  state.speakingTimerRunning = false;
  state.speakingTimerPhase = Number(taskNum) === 2 ? phase : "speak";
  state.speakingTimerSec = getSpeakingDefaultSeconds(taskNum, state.speakingTimerPhase);
}

function toggleSpeakingTimer(mode, taskNum, phase) {
  if (mode === "reset") {
    resetSpeakingTimer(taskNum, phase || state.speakingTimerPhase);
    render();
    return;
  }
  if (state.speakingTimerRunning) {
    clearInterval(state.speakingTimerHandle);
    state.speakingTimerHandle = null;
    state.speakingTimerRunning = false;
    render();
    return;
  }
  state.speakingTimerRunning = true;
  state.speakingTimerHandle = setInterval(() => {
    if (state.speakingTimerSec > 0) {
      state.speakingTimerSec -= 1;
      const timerValueEl = document.getElementById("stat-score");
      if (state.activeSection === "speaking" && timerValueEl) {
        timerValueEl.textContent = formatWritingTimer(state.speakingTimerSec);
      }
      document.querySelectorAll("[data-speaking-timer-display]").forEach((el) => {
        el.textContent = formatWritingTimer(state.speakingTimerSec);
      });
    } else {
      clearInterval(state.speakingTimerHandle);
      state.speakingTimerHandle = null;
      state.speakingTimerRunning = false;
      render();
    }
  }, 1000);
  render();
}

function getFilteredQuestions() {
  const src = getSourceQuestions();
  let list =
    state.activeSection === "writing"
      ? src.filter((q) => state.writingCategory === "all" || q.category === state.writingCategory)
      : state.activeSection === "speaking"
        ? src.filter((q) => state.speakingCategory === "all" || q.category === state.speakingCategory)
        : src.filter((q) => state.activeLevels.has(q.level));
  if (
    state.retryWrongOnly &&
    (state.activeSection === "listening" || state.activeSection === "reading")
  ) {
    list = list.filter((q) => {
      const uid = questionUid(q);
      return state.wrongKeys.has(uid) || state.retryingKeys.has(uid);
    });
  }
  if (state.shuffledOrder) {
    const orderMap = new Map(state.shuffledOrder.map((uid, idx) => [uid, idx]));
    list = [...list].sort(
      (a, b) => (orderMap.get(questionUid(a)) ?? 999999) - (orderMap.get(questionUid(b)) ?? 999999)
    );
  }
  return list;
}

function computeStats(questions) {
  let answered = 0;
  let correct = 0;
  let earnedPts = 0;
  let maxPts = 0;

  const byLevel = Object.fromEntries(
    LEVELS.map((lvl) => [lvl, { total: 0, answered: 0, correct: 0, earnedPts: 0, maxPts: 0 }])
  );

  for (const q of questions) {
    const pts = Number(q.points) || LEVEL_META[q.level]?.pts || 0;
    maxPts += pts;
    byLevel[q.level].total += 1;
    byLevel[q.level].maxPts += pts;
    const chosen = state.answersByKey[answerKey(q)];
    if (chosen) {
      answered += 1;
      byLevel[q.level].answered += 1;
      if (chosen === q.correct) {
        correct += 1;
        earnedPts += pts;
        byLevel[q.level].correct += 1;
        byLevel[q.level].earnedPts += pts;
      }
    }
  }

  const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : null;

  let rank = "UNRANKED";
  if (answered > 0) {
    if (state.practiceMode === "level") {
      if (accuracy >= 85) rank = "C2 // ELITE";
      else if (accuracy >= 70) rank = "B2 // OPERATIVE";
      else if (accuracy >= 50) rank = "B1 // AGENT";
      else rank = "A1 // INITIATE";
    } else if (earnedPts >= 600) rank = "C2 // NCLC 10+";
    else if (earnedPts >= 500) rank = "C1 // NCLC 8-9";
    else if (earnedPts >= 400) rank = "B2 // NCLC 7";
    else if (earnedPts >= 300) rank = "B1 // NCLC 5-6";
    else if (earnedPts >= 200) rank = "A2 // NCLC 4";
    else rank = "A1 // INITIATE";
  }

  return { answered, correct, total: questions.length, earnedPts, maxPts, accuracy, rank, byLevel };
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function resolveEnText(frText, explicitEn) {
  if (explicitEn && explicitEn.trim()) return { text: explicitEn, pending: false };
  const fr = (frText || "").trim();
  if (!fr) return { text: "", pending: false };
  if (enCache[fr]) return { text: enCache[fr], pending: false };
  return { text: "", pending: state.showEnglish && enInflight.has(fr) };
}

async function fetchEnglishTranslation(text) {
  const clean = (text || "").trim();
  if (!clean) return "";
  if (enCache[clean]) return enCache[clean];
  return "";
}

function collectMissingStringsForQuestions(questions) {
  const needed = [];
  for (const q of questions) {
    for (const [frK, enK] of [
      ["prompt", "promptEn"],
      ["passage", "passageEn"],
      ["transcript", "transcriptEn"],
      ["spokenQuestion", "spokenQuestionEn"],
    ]) {
      const fr = (q[frK] || "").trim();
      const en = (q[enK] || "").trim();
      if (fr && !en && !enCache[fr] && !enInflight.has(fr)) {
        needed.push(fr);
      }
    }
    for (const opt of q.options || []) {
      const fr = (opt.fr || "").trim();
      const en = (opt.en || "").trim();
      if (fr && !en && !enCache[fr] && !enInflight.has(fr)) {
        needed.push(fr);
      }
    }
  }
  return [...new Set(needed)];
}

async function ensureTranslationsForVisible(questions) {
  if (!state.showEnglish || questions.length === 0) return;
  const missing = collectMissingStringsForQuestions(questions);
  if (missing.length === 0) return;

  for (const text of missing) enInflight.add(text);
  let changed = false;

  try {
    const batchSize = 4;
    for (let i = 0; i < missing.length; i += batchSize) {
      const slice = missing.slice(i, i + batchSize);
      const settled = await Promise.allSettled(slice.map((t) => fetchEnglishTranslation(t)));
      if (settled.some((r) => r.status === "fulfilled" && r.value)) {
        changed = true;
      }
    }
  } finally {
    for (const text of missing) enInflight.delete(text);
  }

  if (changed) {
    saveJsonStorage(STORAGE_EN_CACHE_KEY, enCache);
  }
  renderStage();
}

function stopSpeech() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  state.speakingId = null;
}

function speakQuestionAudio(q) {
  if (!("speechSynthesis" in window)) return;
  const uid = questionUid(q);
  if (state.speakingId === uid) {
    stopSpeech();
    renderStage();
    return;
  }

  stopSpeech();
  const parts = [];
  if (q.passage) parts.push(q.passage);
  if (q.transcript) parts.push(q.transcript);
  if (q.spokenQuestion) parts.push(q.spokenQuestion);
  if (parts.length === 0) {
    parts.push(q.prompt);
    parts.push(...q.options.map((o) => `${o.key}. ${o.fr}`));
  }

  const utterance = new SpeechSynthesisUtterance(parts.join(" ... "));
  const voices = window.speechSynthesis.getVoices();
  const frVoice = voices.find((v) => v.lang.toLowerCase().startsWith("fr"));
  if (frVoice) utterance.voice = frVoice;
  utterance.lang = "fr-FR";
  utterance.rate = state.speechRate;
  utterance.onend = () => {
    state.speakingId = null;
    renderStage();
  };
  utterance.onerror = () => {
    state.speakingId = null;
    renderStage();
  };

  state.speakingId = uid;
  window.speechSynthesis.speak(utterance);
  renderStage();
}

function rebuildWrongKeysFromMeta() {
  const wrong = new Set();
  for (const [uid, meta] of Object.entries(state.answerMeta || {})) {
    if (meta && meta.isCorrect === false) wrong.add(uid);
  }
  state.wrongKeys = wrong;
}

rebuildWrongKeysFromMeta();

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function buildLocalSyncPayload() {
  const answers = {};
  for (const [uid, chosen] of Object.entries(state.answersByKey || {})) {
    const meta = state.answerMeta[uid] || {};
    const [testIdPart, qIdPart] = uid.split("::");
    const loadedTest = state.loadedTests.get(testIdPart);
    const loadedQ = loadedTest?.questions?.find((item) => item.id === qIdPart);
    answers[uid] = {
      chosen,
      correct: meta.correct || loadedQ?.correct || "",
      section: meta.section || loadedTest?.section || (uid.includes("_reading_") ? "reading" : "listening"),
      testId: meta.testId || testIdPart || "",
      level: meta.level || loadedQ?.level || "",
      points: meta.points || Number(loadedQ?.points) || 0,
    };
  }
  return {
    answers,
    writingDrafts: state.writingDrafts || {},
    writingDone: state.writingDone || {},
    speakingNotes: state.speakingNotes || {},
    speakingDone: state.speakingDone || {},
  };
}

function hydrateProgress(progress) {
  if (!progress) return;
  state.answersByKey = progress.answersByKey || {};
  state.answerMeta = progress.answerMeta || {};
  state.wrongKeys = new Set(progress.wrongKeys || []);
  state.retryingKeys = new Set();
  state.writingDrafts = progress.writingDrafts || {};
  state.writingDone = progress.writingDone || {};
  state.speakingNotes = progress.speakingNotes || {};
  state.speakingDone = progress.speakingDone || {};
  saveJsonStorage(STORAGE_ANSWERS_KEY, state.answersByKey);
  saveJsonStorage(STORAGE_ANSWER_META_KEY, state.answerMeta);
  saveJsonStorage(STORAGE_WRITING_DRAFTS_KEY, state.writingDrafts);
  saveJsonStorage(STORAGE_WRITING_DONE_KEY, state.writingDone);
  saveJsonStorage(STORAGE_SPEAKING_NOTES_KEY, state.speakingNotes);
  saveJsonStorage(STORAGE_SPEAKING_DONE_KEY, state.speakingDone);
}

function buildResumeSnapshot() {
  return {
    activeSection: state.activeSection,
    activeTestId: state.activeTestId,
    activeTestIdBySection: state.activeTestIdBySection,
    practiceMode: state.practiceMode,
    currentIndex: state.currentIndex,
    activeLevels: [...state.activeLevels],
    writingCategory: state.writingCategory,
    speakingCategory: state.speakingCategory,
    viewMode: state.viewMode,
    listPage: state.listPage,
    showEnglish: state.showEnglish,
    showTranscript: state.showTranscript,
    dedupeInLevel: state.dedupeInLevel,
    dedupeInTest: state.dedupeInTest,
    retryWrongOnly: state.retryWrongOnly,
  };
}

let resumeSaveTimer = null;
function scheduleResumeSave() {
  if (state.restoringResume || state.catalog.length === 0) return;
  const snap = buildResumeSnapshot();
  saveJsonStorage(STORAGE_RESUME_STATE_KEY, snap);
  if (!state.user) return;
  clearTimeout(resumeSaveTimer);
  resumeSaveTimer = setTimeout(() => {
    apiFetch("/api/progress/state", {
      method: "POST",
      body: JSON.stringify({ state: snap }),
    }).catch(() => {});
  }, 250);
}

function flushResumeBeacon() {
  if (state.restoringResume || state.catalog.length === 0) return;
  const snap = buildResumeSnapshot();
  saveJsonStorage(STORAGE_RESUME_STATE_KEY, snap);
  if (state.user && navigator.sendBeacon) {
    const blob = new Blob([JSON.stringify({ state: snap })], { type: "application/json" });
    navigator.sendBeacon("/api/progress/state", blob);
  }
}

const taskSyncTimers = new Map();
function syncTaskProgress(section, uid, taskNum, draftText, practised, immediate = false) {
  if (!state.user) return;
  const send = () => {
    apiFetch("/api/progress/task", {
      method: "POST",
      body: JSON.stringify({
        topicUid: uid,
        section,
        task: Number(taskNum) || 1,
        draftText: draftText || "",
        practised: Boolean(practised),
        wordCount: countFrenchWords(draftText || ""),
      }),
    }).catch(() => {});
  };
  if (immediate) {
    clearTimeout(taskSyncTimers.get(uid));
    send();
    return;
  }
  clearTimeout(taskSyncTimers.get(uid));
  taskSyncTimers.set(uid, setTimeout(send, 450));
}

async function restoreResumeState(snap) {
  if (!snap || typeof snap !== "object") return false;
  state.restoringResume = true;
  try {
    const validSec = ["listening", "reading", "writing", "speaking"].includes(snap.activeSection)
      ? snap.activeSection
      : "listening";
    state.activeSection = validSec;
    if (snap.activeTestIdBySection && typeof snap.activeTestIdBySection === "object") {
      state.activeTestIdBySection = { ...state.activeTestIdBySection, ...snap.activeTestIdBySection };
    }
    state.practiceMode = snap.practiceMode === "level" ? "level" : "test";
    if (Array.isArray(snap.activeLevels) && snap.activeLevels.length > 0) {
      state.activeLevels = new Set(snap.activeLevels.filter((l) => LEVELS.includes(l)));
    }
    state.writingCategory = snap.writingCategory || "all";
    state.speakingCategory = snap.speakingCategory || "all";
    state.viewMode = snap.viewMode === "list" ? "list" : "focus";
    if (typeof snap.showEnglish === "boolean") state.showEnglish = snap.showEnglish;
    if (typeof snap.showTranscript === "boolean") state.showTranscript = snap.showTranscript;
    if (typeof snap.dedupeInLevel === "boolean") state.dedupeInLevel = snap.dedupeInLevel;
    if (typeof snap.dedupeInTest === "boolean") state.dedupeInTest = snap.dedupeInTest;
    state.retryWrongOnly = Boolean(snap.retryWrongOnly);

    if (state.practiceMode === "level") {
      await ensureAllTestsForSection(validSec);
    } else {
      const targetId = snap.activeTestId || state.activeTestIdBySection[validSec];
      const entry =
        state.catalog.find((t) => t.id === targetId && t.section === validSec) ||
        getSectionEntries(validSec)[0];
      if (entry) {
        await fetchTestEntry(entry);
        state.activeTestId = entry.id;
        state.activeTestIdBySection[validSec] = entry.id;
      }
    }

    const filtered = getFilteredQuestions();
    const maxIdx = Math.max(0, filtered.length - 1);
    state.currentIndex = Math.min(Math.max(0, Number(snap.currentIndex) || 0), maxIdx);
    state.listPage = Math.max(0, Number(snap.listPage) || 0);
    if (validSec === "speaking") {
      const activeQ = filtered[state.currentIndex] || filtered[0];
      const tNum = Number(activeQ?.task) || 1;
      resetSpeakingTimer(tNum, tNum === 2 ? "prep" : "speak");
    }
    return true;
  } catch {
    return false;
  } finally {
    state.restoringResume = false;
  }
}

function selectOption(q, chosenKey) {
  const key = answerKey(q);
  const canRetryWrong =
    state.retryWrongOnly && state.wrongKeys.has(key) && !state.retryingKeys.has(key);
  if (state.answersByKey[key] && !canRetryWrong) return;

  const isCorrect = chosenKey === q.correct;
  const sec = q.section || state.activeSection;
  const testId = q._sourceId || state.activeTestId || key.split("::")[0] || "";
  const pts = Number(q.points) || LEVEL_META[q.level]?.pts || 0;

  state.answersByKey[key] = chosenKey;
  state.answerMeta[key] = {
    section: sec,
    testId,
    level: q.level || "",
    points: pts,
    chosen: chosenKey,
    correct: q.correct,
    isCorrect,
  };
  if (isCorrect) {
    state.wrongKeys.delete(key);
  } else {
    state.wrongKeys.add(key);
  }
  if (canRetryWrong) {
    state.retryingKeys.add(key);
  }

  saveJsonStorage(STORAGE_ANSWERS_KEY, state.answersByKey);
  saveJsonStorage(STORAGE_ANSWER_META_KEY, state.answerMeta);

  if (state.user) {
    apiFetch("/api/progress/answer", {
      method: "POST",
      body: JSON.stringify({
        questionUid: key,
        section: sec,
        testId,
        level: q.level || "",
        points: pts,
        chosen: chosenKey,
        correct: q.correct,
      }),
    }).catch(() => {});
  }

  const scope = currentScopeKey();
  if (isCorrect) {
    state.streakByScope[scope] = (state.streakByScope[scope] || 0) + 1;
  } else {
    state.streakByScope[scope] = 0;
  }
  const prevX = window.scrollX;
  const prevY = window.scrollY;
  render();
  window.scrollTo(prevX, prevY);
}

async function fetchTestEntry(entry) {
  if (state.loadedTests.has(entry.id)) return state.loadedTests.get(entry.id);
  const res = await fetch(`./${entry.file}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load ${entry.file} (${res.status})`);
  const data = await res.json();
  state.loadedTests.set(entry.id, data);
  return data;
}

async function loadTestById(testId) {
  const entry = state.catalog.find((t) => t.id === testId);
  if (!entry) return;

  stopSpeech();
  const wasLevelMode = state.practiceMode === "level";
  await fetchTestEntry(entry);

  state.activeSection = entry.section || state.activeSection;
  state.activeTestId = testId;
  state.activeTestIdBySection[state.activeSection] = testId;
  state.practiceMode = "test";
  if (wasLevelMode) {
    state.activeLevels = new Set(LEVELS);
  }
  state.libraryOpen = false;
  state.currentIndex = 0;
  state.listPage = 0;
  state.shuffledOrder = null;
  state.showDebrief = false;
  state.loadError = "";
  if (state.activeSection === "speaking") {
    const loaded = state.loadedTests.get(testId);
    const tNum = Number(loaded?.task) || 1;
    resetSpeakingTimer(tNum, tNum === 2 ? "prep" : "speak");
  }
  render();
}

async function ensureAllTestsForSection(section = state.activeSection) {
  const entries = getSectionEntries(section);
  const missing = entries.filter((e) => !state.loadedTests.has(e.id));
  if (missing.length === 0) return;

  state.loadingPool = true;
  renderStage();
  try {
    const batchSize = 8;
    for (let i = 0; i < missing.length; i += batchSize) {
      await Promise.all(missing.slice(i, i + batchSize).map((e) => fetchTestEntry(e)));
    }
  } finally {
    state.loadingPool = false;
  }
}

async function enterStandaloneLevelMode(levelsArray = null) {
  stopSpeech();
  state.practiceMode = "level";
  if (Array.isArray(levelsArray) && levelsArray.length > 0) {
    state.activeLevels = new Set(levelsArray);
  }
  state.currentIndex = 0;
  state.listPage = 0;
  state.shuffledOrder = null;
  state.showDebrief = false;
  state.loadError = "";
  if (state.activeSection === "speaking") {
    resetSpeakingTimer(1, "speak");
  }
  render();
  await ensureAllTestsForSection(state.activeSection);
  render();
}

async function switchSection(section) {
  if (section === state.activeSection) return;
  stopSpeech();
  state.activeSection = section;
  state.librarySearch = "";
  state.libraryRange = "all";
  state.writingCategory = "all";
  state.speakingCategory = "all";
  if (section === "speaking") {
    resetSpeakingTimer(1, "speak");
  }
  state.currentIndex = 0;
  state.listPage = 0;
  state.shuffledOrder = null;
  state.showDebrief = false;
  state.loadError = "";

  if (state.practiceMode === "level") {
    render();
    await ensureAllTestsForSection(section);
    render();
    return;
  }

  const entries = getSectionEntries(section);
  const preferredId = state.activeTestIdBySection[section];
  const target =
    entries.find((e) => e.id === preferredId) ||
    entries.find((e) => e.id.endsWith("_test1")) ||
    entries[0];
  if (target) {
    await loadTestById(target.id);
  } else {
    state.activeTestId = null;
    render();
  }
}

function renderSiteBanners() {
  const msg = (state.siteSettings?.maintenanceBanner || "").trim();
  for (const el of [els.siteBannerLanding, els.siteBannerApp]) {
    if (!el) continue;
    el.textContent = msg;
    el.classList.toggle("hidden", !msg);
  }
}

function syncAuthGateView() {
  const authed = Boolean(state.user);
  if (els.landingGate) els.landingGate.classList.toggle("hidden", authed);
  if (els.appShell) els.appShell.classList.toggle("hidden", !authed);
  if (els.navAdminBtn) {
    els.navAdminBtn.classList.toggle("hidden", state.user?.role !== "superadmin");
  }
  renderSiteBanners();
}

async function loadAuthenticatedApp(progressOverride = null) {
  syncAuthGateView();
  const catRes = await fetch("./db/catalog.json", { cache: "no-store" });
  if (!catRes.ok) throw new Error(`Failed to fetch db/catalog.json (${catRes.status})`);
  const manifest = await catRes.json();
  state.catalog = Array.isArray(manifest.tests) ? manifest.tests : [];

  let resumeSnap = loadJsonStorage(STORAGE_RESUME_STATE_KEY, null);
  const prog = progressOverride || (await apiFetch("/api/progress").catch(() => null));
  if (prog) {
    hydrateProgress(prog);
    if (prog.resumeState) resumeSnap = prog.resumeState;
  }

  const restored = await restoreResumeState(resumeSnap);
  if (restored) {
    render();
    return;
  }

  const defaultEntry =
    state.catalog.find((t) => t.id === "freetcf_listening_test1") ||
    state.catalog.find((t) => t.id === "freetcf_listening_free1") ||
    state.catalog.find((t) => t.section === "listening") ||
    state.catalog[0];

  if (defaultEntry) {
    await loadTestById(defaultEntry.id);
  } else {
    render();
  }
}

async function initCatalog() {
  try {
    const meRes = await fetch("/api/auth/me", { credentials: "same-origin" }).catch(() => null);
    if (meRes && meRes.ok) {
      const meData = await meRes.json().catch(() => ({}));
      if (meData.siteSettings) state.siteSettings = meData.siteSettings;
      if (meData.user) {
        state.user = meData.user;
        await loadAuthenticatedApp();
        return;
      }
    }
    state.user = null;
    syncAuthGateView();
  } catch (err) {
    state.loadError = err.message || "Unable to load test database.";
    syncAuthGateView();
    if (state.user) render();
  }
}

function renderNavbarAndHero() {
  const listeningCount = getSectionEntries("listening").length;
  const readingCount = getSectionEntries("reading").length;
  const writingCount = getSectionEntries("writing").length;
  const speakingCount = getSectionEntries("speaking").length;

  els.navListeningCount.textContent = String(listeningCount);
  els.navReadingCount.textContent = String(readingCount);
  els.navWritingCount.textContent = String(writingCount);
  els.navSpeakingCount.textContent = String(speakingCount);
  els.navListeningBtn.classList.toggle("active", state.activeSection === "listening");
  els.navReadingBtn.classList.toggle("active", state.activeSection === "reading");
  els.navWritingBtn.classList.toggle("active", state.activeSection === "writing");
  els.navSpeakingBtn.classList.toggle("active", state.activeSection === "speaking");
  els.navListeningBtn.setAttribute("aria-selected", String(state.activeSection === "listening"));
  els.navReadingBtn.setAttribute("aria-selected", String(state.activeSection === "reading"));
  els.navWritingBtn.setAttribute("aria-selected", String(state.activeSection === "writing"));
  els.navSpeakingBtn.setAttribute("aria-selected", String(state.activeSection === "speaking"));

  const secInfo = SECTION_LABELS[state.activeSection] || SECTION_LABELS.listening;
  const sectionEntries = getSectionEntries(state.activeSection);

  if (state.practiceMode === "level") {
    if (state.activeSection === "writing") {
      els.heroSectionTag.textContent = `${secInfo.tag} · ALL TASKS (1–3)`;
      els.heroTestTitle.textContent = secInfo.poolTitle;
      els.activeDossierCode.textContent = "POOL-WRITING-T1-T3";
    } else if (state.activeSection === "speaking") {
      els.heroSectionTag.textContent = `${secInfo.tag} · ALL TASKS (1–3)`;
      els.heroTestTitle.textContent = secInfo.poolTitle;
      els.activeDossierCode.textContent = "POOL-SPEAKING-T1-T3";
    } else {
      const activeLvls = LEVELS.filter((l) => state.activeLevels.has(l));
      const lvlLabel = activeLvls.length === 1 ? `${activeLvls[0]} Only` : activeLvls.join(" + ") || "None";
      els.heroSectionTag.textContent = `${secInfo.tag} · STANDALONE LEVEL DRILL`;
      els.heroTestTitle.textContent = `${secInfo.poolTitle} (${lvlLabel})`;
      els.activeDossierCode.textContent = `POOL-${state.activeSection.toUpperCase()}-${lvlLabel.replaceAll(" ", "")}`;
    }
  } else {
    const activeTest = getActiveTest();
    els.heroSectionTag.textContent = activeTest
      ? `${(SECTION_LABELS[activeTest.section] || secInfo).tag}`
      : secInfo.tag;
    els.heroTestTitle.textContent = activeTest ? activeTest.title : "SELECT OR IMPORT A TEST";
    els.activeDossierCode.textContent = activeTest ? activeTest.code : "NO-ACTIVE-DB";
  }

  // Compact <select> dropdown for active section
  els.testPickerSelect.innerHTML =
    sectionEntries.length === 0
      ? '<option value="">No tests loaded</option>'
      : sectionEntries
          .map((entry) => {
            const sel = state.practiceMode === "test" && entry.id === state.activeTestId ? "selected" : "";
            return `<option value="${escapeHtml(entry.id)}" ${sel}>${escapeHtml(entry.title)} (${escapeHtml(entry.code)})</option>`;
          })
          .join("");
  els.testPickerSelect.disabled = sectionEntries.length === 0;

  els.toggleLibraryBtn.setAttribute("aria-pressed", String(state.libraryOpen));
  els.toggleLibraryLabel.textContent = state.libraryOpen
    ? "Hide Tests List"
    : `Browse All (${sectionEntries.length})`;
  els.libraryPanel.classList.toggle("collapsed", !state.libraryOpen);
}

function matchesLibraryRange(entry) {
  const range = state.libraryRange;
  if (range === "all") return true;
  if (range === "free") return entry.id.includes("_free");
  const m = entry.id.match(/_test(\d+)$/);
  if (!m) return false;
  const num = Number(m[1]);
  if (range === "1-15") return num >= 1 && num <= 15;
  if (range === "16-30") return num >= 16 && num <= 30;
  if (range === "31-44") return num >= 31 && num <= 44;
  return true;
}

function renderLibrary() {
  const secInfo = SECTION_LABELS[state.activeSection] || SECTION_LABELS.listening;
  els.libraryKicker.textContent = secInfo.kicker;
  els.libraryHeading.textContent = secInfo.heading;

  els.libraryRangePills.querySelectorAll("[data-range]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.range === state.libraryRange);
  });

  if (!state.libraryOpen) return;

  const qText = state.librarySearch.trim().toLowerCase();
  const entries = getSectionEntries(state.activeSection).filter((entry) => {
    if (!matchesLibraryRange(entry)) return false;
    if (!qText) return true;
    return (
      entry.title.toLowerCase().includes(qText) ||
      entry.code.toLowerCase().includes(qText) ||
      entry.id.toLowerCase().includes(qText)
    );
  });

  if (entries.length === 0) {
    els.libraryGrid.innerHTML = `
      <div class="empty-library-card">
        <h3>${qText ? "NO MATCHING TESTS" : secInfo.emptyTitle}</h3>
        <p>${qText ? "Try clearing the search query or switching range filters." : "Import a converted JSON file from the top bar."}</p>
      </div>
    `;
    return;
  }

  els.libraryGrid.innerHTML = entries
    .map((entry) => {
      const isActive = state.practiceMode === "test" && entry.id === state.activeTestId;
      const metaText =
        entry.section === "writing"
          ? `${entry.questionCount} Topics &middot; Expression Écrite`
          : `${entry.questionCount} Q &middot; A1–C2 &middot; EN+FR`;
      const footBadge = entry.section === "writing" ? escapeHtml(entry.id) : "699 pts max";
      return `
        <div class="test-card ${isActive ? "is-active" : ""}">
          <div>
            <div class="test-card-top">
              <span class="test-code">${escapeHtml(entry.code)}</span>
              <span class="test-status">${isActive ? "ACTIVE" : "READY"}</span>
            </div>
            <h3 class="test-title">${escapeHtml(entry.title)}</h3>
            <div class="test-meta">${metaText}</div>
          </div>
          <div class="test-card-foot">
            <span class="pts-badge">${footBadge}</span>
            <button type="button" class="launch-btn" data-load-test="${escapeHtml(entry.id)}">
              ${isActive ? "Active Test" : "Load Test →"}
            </button>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderModeAndLevelToggles(sourceQuestions) {
  const isLevelMode = state.practiceMode === "level";
  const isWriting = state.activeSection === "writing";
  const isSpeaking = state.activeSection === "speaking";
  const isTaskBank = isWriting || isSpeaking;
  els.modeTestBtn.textContent = isTaskBank ? "Single Task" : "Single Test";
  els.modeLevelBtn.textContent = isTaskBank
    ? "All Tasks (1–3)"
    : "Standalone by Level (All 46 Tests)";
  els.modeTestBtn.classList.toggle("active", !isLevelMode);
  els.modeLevelBtn.classList.toggle("active", isLevelMode);
  els.modeTestBtn.setAttribute("aria-selected", String(!isLevelMode));
  els.modeLevelBtn.setAttribute("aria-selected", String(isLevelMode));

  els.standaloneBar.classList.toggle("hidden", isTaskBank);
  els.quickPresets.querySelectorAll(".preset-btn").forEach((b) => b.classList.toggle("hidden", isTaskBank));

  if (isTaskBank) {
    const labelPrefix = isSpeaking ? "SPEAKING" : "WRITING";
    const activeCat = isSpeaking ? state.speakingCategory : state.writingCategory;
    const catAttr = isSpeaking ? "data-speaking-cat" : "data-writing-cat";
    els.filterKicker.textContent = isLevelMode
      ? `${labelPrefix} BANK // ALL TASKS (TÂCHE 1–3)`
      : `${labelPrefix} CATEGORY FILTER`;
    els.filterHeading.textContent = "FILTER TOPICS BY CATEGORY";
    els.levelToggles.className = "writing-cat-grid";

    const catCounts = new Map();
    for (const q of sourceQuestions) {
      const cat = q.category || "Uncategorized";
      catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
    }
    const cats = [...catCounts.entries()].sort((a, b) => b[1] - a[1]);
    els.levelToggles.innerHTML = [
      `<button type="button" class="writing-cat-chip ${activeCat === "all" ? "active" : ""}" ${catAttr}="all">All (${sourceQuestions.length})</button>`,
      ...cats.map(
        ([cat, cnt]) =>
          `<button type="button" class="writing-cat-chip ${activeCat === cat ? "active" : ""}" ${catAttr}="${escapeHtml(cat)}">${escapeHtml(cat)} (${cnt})</button>`
      ),
    ].join("");
    return;
  }

  els.levelToggles.className = "level-toggles";
  const singleLevel = state.activeLevels.size === 1 ? [...state.activeLevels][0] : null;
  els.standalonePills.querySelectorAll("[data-standalone-level]").forEach((btn) => {
    btn.classList.toggle("active", isLevelMode && singleLevel === btn.dataset.standaloneLevel);
  });

  els.filterKicker.textContent = isLevelMode
    ? `STANDALONE ALL-TEST POOL // ${state.activeSection.toUpperCase()}`
    : "CLEARANCE FILTER";
  els.filterHeading.textContent = isLevelMode
    ? "FILTER POOLED LEVELS ACROSS ALL 46 TESTS (A1 – C2)"
    : "TOGGLE LEVELS (A1 – C2)";

  const counts = Object.fromEntries(LEVELS.map((l) => [l, 0]));
  for (const q of sourceQuestions) {
    if (counts[q.level] !== undefined) counts[q.level] += 1;
  }

  els.levelToggles.innerHTML = LEVELS.map((lvl) => {
    const meta = LEVEL_META[lvl];
    const active = state.activeLevels.has(lvl);
    return `
      <button
        type="button"
        class="level-chip ${active ? "active" : ""}"
        data-level="${lvl}"
        style="--lvl-accent: ${meta.accent};"
        aria-pressed="${active}"
      >
        <div class="level-chip-top">
          <span class="level-code">${lvl}</span>
          <span class="level-status">${active ? "ON" : "OFF"}</span>
        </div>
        <div class="level-meta-row">
          <span>${meta.rank}</span>
          <span>${counts[lvl]} Q · ${meta.pts}p</span>
        </div>
      </button>
    `;
  }).join("");
}

function renderTelemetry(filtered) {
  if (state.activeSection === "writing") {
    els.statLabel1.textContent = "PRACTISED";
    els.statLabel2.textContent = "CURRENT WORDS";
    els.statLabel3.textContent = "DRAFTS SAVED";
    els.statLabel4.textContent = "EXAM TIMER";
    els.statLabel5.textContent = "ACTIVE TASK";

    let doneCount = 0;
    let draftCount = 0;
    for (const q of filtered) {
      const uid = questionUid(q);
      if (state.writingDone[uid]) doneCount += 1;
      if ((state.writingDrafts[uid] || "").trim()) draftCount += 1;
    }
    const activeQ = filtered[state.currentIndex] || filtered[0];
    const activeWords = activeQ ? countFrenchWords(state.writingDrafts[questionUid(activeQ)] || "") : 0;
    const rangeTxt = activeQ ? `${activeQ.wordMin}–${activeQ.wordMax}` : "—";

    els.filteredCount.textContent = `${filtered.length} topics`;
    els.statProgress.textContent = `${doneCount} / ${filtered.length}`;
    els.statAccuracy.textContent = activeQ ? `${activeWords} / ${rangeTxt}` : "—";
    els.statStreak.textContent = String(draftCount);
    els.statScore.textContent = formatWritingTimer(state.writingTimerSec);
    els.statRank.textContent = activeQ ? `TÂCHE ${activeQ.task}` : "WRITING";
    return;
  }

  if (state.activeSection === "speaking") {
    els.statLabel1.textContent = "PRACTISED";
    els.statLabel2.textContent = "TARGET TIME";
    els.statLabel3.textContent = "NOTES SAVED";
    els.statLabel4.textContent = "ORAL TIMER";
    els.statLabel5.textContent = "ACTIVE TASK";

    let doneCount = 0;
    let notesCount = 0;
    for (const q of filtered) {
      const uid = questionUid(q);
      if (state.speakingDone[uid]) doneCount += 1;
      if ((state.speakingNotes[uid] || "").trim()) notesCount += 1;
    }
    const activeQ = filtered[state.currentIndex] || filtered[0];
    const targetTxt = activeQ
      ? Number(activeQ.prepSeconds) > 0
        ? "2:00 + 3:30"
        : formatWritingTimer(Number(activeQ.speakSeconds) || 120)
      : "—";

    els.filteredCount.textContent = `${filtered.length} topics`;
    els.statProgress.textContent = `${doneCount} / ${filtered.length}`;
    els.statAccuracy.textContent = targetTxt;
    els.statStreak.textContent = String(notesCount);
    els.statScore.textContent = formatWritingTimer(state.speakingTimerSec);
    els.statRank.textContent = activeQ ? `TÂCHE ${activeQ.task}` : "SPEAKING";
    return;
  }

  els.statLabel1.textContent = "PROGRESS";
  els.statLabel2.textContent = "ACCURACY";
  els.statLabel3.textContent = "STREAK";
  els.statLabel4.textContent = "TCF SCORE";
  els.statLabel5.textContent = "CLEARANCE RANK";

  if (state.activeSection === "speaking") {
    let practised = 0;
    let notesSaved = 0;
    let totalWords = 0;
    const byTache = {
      1: { total: 0, practised: 0, notes: 0 },
      2: { total: 0, practised: 0, notes: 0 },
      3: { total: 0, practised: 0, notes: 0 },
    };
    for (const q of filtered) {
      const uid = questionUid(q);
      const tache = Number(q.task) || 1;
      const bucket = byTache[tache] || (byTache[tache] = { total: 0, practised: 0, notes: 0 });
      bucket.total += 1;
      if (state.speakingDone[uid]) {
        practised += 1;
        bucket.practised += 1;
      }
      const note = state.speakingNotes[uid] || "";
      if (note.trim()) {
        notesSaved += 1;
        bucket.notes += 1;
        totalWords += countFrenchWords(note);
      }
    }
    const pct = filtered.length ? Math.round((practised / filtered.length) * 100) : 0;
    const breakdownHtml = [1, 2, 3]
      .map((t) => {
        const row = byTache[t];
        if (!row || row.total === 0) return "";
        const rowPct = Math.round((row.practised / row.total) * 100);
        return `
          <div class="breakdown-row">
            <span>T&acirc;che ${t}</span>
            <div class="bar-track"><div class="bar-fill" style="width: ${rowPct}%;"></div></div>
            <span>${row.practised}/${row.total} practised &middot; ${row.notes} notes (${rowPct}%)</span>
          </div>
        `;
      })
      .join("");

    return `
      <section class="debrief-panel">
        <span class="mission-tag">SPEAKING DEBRIEF</span>
        <h2 class="debrief-title">SPEAKING SUMMARY &mdash; ${pct}% PRACTISED</h2>
        <p class="hero-subtitle">
          Practised ${practised} of ${filtered.length} topics in ${escapeHtml(scopeTitle)}.
        </p>

        <div class="debrief-grid">
          <div class="stat-tile">
            <span class="stat-label">PRACTISED</span>
            <span class="stat-value stat-green">${practised} / ${filtered.length}</span>
          </div>
          <div class="stat-tile">
            <span class="stat-label">NOTES SAVED</span>
            <span class="stat-value stat-amber">${notesSaved}</span>
          </div>
          <div class="stat-tile">
            <span class="stat-label">WORDS OUTLINED</span>
            <span class="stat-value">${totalWords}</span>
          </div>
        </div>

        <div class="breakdown-list">${breakdownHtml}</div>

        <div class="nav-buttons">
          <button type="button" class="nav-btn nav-btn-primary" id="back-to-quiz-btn">&larr; Back to Topics</button>
          <button type="button" class="nav-btn" id="debrief-reset-btn">Reset Active Notes</button>
        </div>
      </section>
    `;
  }

  const stats = computeStats(filtered);
  els.filteredCount.textContent = `${filtered.length} Q · ${stats.maxPts} pts`;
  els.statProgress.textContent = `${stats.answered} / ${stats.total}`;
  els.statAccuracy.textContent = stats.accuracy !== null ? `${stats.accuracy}%` : "—";
  els.statStreak.textContent = String(state.streakByScope[currentScopeKey()] || 0);
  els.statScore.textContent = `${stats.earnedPts} / ${stats.maxPts}`;
  els.statRank.textContent = stats.rank;
}

function renderCaseGrid(filtered) {
  els.sidebarCountPill.textContent = String(filtered.length);
  els.caseSidebar.classList.toggle("mobile-collapsed", !state.mobileCaseIndexOpen);
  els.toggleCaseGridBtn.setAttribute("aria-expanded", String(state.mobileCaseIndexOpen));

  if (filtered.length === 0) {
    els.caseGrid.innerHTML = "";
    return;
  }
  els.caseGrid.innerHTML = filtered
    .map((q, idx) => {
      const uid = questionUid(q);
      const chosen = state.answersByKey[answerKey(q)];
      let cls = "case-pill";
      if (!state.showDebrief && state.viewMode === "focus" && idx === state.currentIndex) {
        cls += " active";
      }
      if (state.activeSection === "writing") {
        if (state.writingDone[uid]) cls += " correct";
        const tip = `Tâche ${q.task} · ${q.category || ""} · ${q.paperId || ""}`;
        return `<button type="button" class="${cls}" data-goto-idx="${idx}" title="${escapeHtml(tip)}">${idx + 1}</button>`;
      }
      if (state.activeSection === "speaking") {
        if (state.speakingDone[uid]) cls += " correct";
        const tip = `Tâche ${q.task} · ${q.category || ""} · ${q.paperId || ""}`;
        return `<button type="button" class="${cls}" data-goto-idx="${idx}" title="${escapeHtml(tip)}">${idx + 1}</button>`;
      }
      if (chosen) {
        cls += chosen === q.correct ? " correct" : " wrong";
      }
      const label = state.practiceMode === "level" ? idx + 1 : q.num;
      const tip = `${q.level} · ${q._sourceTitle || ""} · Q${q.num}`;
      return `<button type="button" class="${cls}" data-goto-idx="${idx}" title="${escapeHtml(tip)}">${label}</button>`;
    })
    .join("");
}

function renderEnSubHtml(frText, explicitEn, extraClass = "en-sub") {
  const res = resolveEnText(frText, explicitEn);
  if (res.text) {
    return `<p class="${extraClass}">${escapeHtml(res.text)}</p>`;
  }
  if (res.pending) {
    return `<p class="${extraClass} en-loading">Translating…</p>`;
  }
  return "";
}

function renderWritingCard(q, idx, total) {
  const uid = questionUid(q);
  const draft = state.writingDrafts[uid] || "";
  const words = countFrenchWords(draft);
  const wmin = Number(q.wordMin) || 60;
  const wmax = Number(q.wordMax) || 120;
  const isDone = Boolean(state.writingDone[uid]);
  const isSpeaking = state.speakingId === uid;
  const meterCls =
    words > wmax ? "word-meter over-range" : words >= wmin ? "word-meter in-range" : "word-meter";

  const accentsHtml = WRITING_ACCENTS.map(
    (ch) => `<button type="button" class="accent-key" data-accent="${escapeHtml(ch)}" data-target-uid="${escapeHtml(uid)}">${escapeHtml(ch)}</button>`
  ).join("");

  const phraseHtml = WRITING_PHRASE_GROUPS.map(
    (grp) => `
      <div>
        <div class="phrase-group-title">${escapeHtml(grp.title)}</div>
        ${grp.items
          .map(
            (p) =>
              `<button type="button" class="phrase-chip" data-phrase="${escapeHtml(p.fr)}" data-target-uid="${escapeHtml(uid)}">${escapeHtml(p.fr)}<small>${escapeHtml(p.en)}</small></button>`
          )
          .join("")}
      </div>
    `
  ).join("");

  const dupBadgeHtml =
    q._dupRefs && q._dupRefs.length > 0
      ? (() => {
          const first = q._dupRefs[0];
          const more = q._dupRefs.length > 1 ? ` +${q._dupRefs.length - 1}` : "";
          return `<span class="dup-badge">ALSO IN: T${first.code.slice(-1)} #${first.num}${more}</span>`;
        })()
      : "";

  const bodyHtml =
    q.task === 3
      ? `
      <div class="prompt-block">
        <p class="fr-prompt">${escapeHtml(q.title || "Synthèse de deux documents")}</p>
        ${renderEnSubHtml(q.title, q.titleEn)}
        <p class="en-sub" style="margin-top:6px;font-style:normal;color:#94a3b8;">Comparez les deux documents, résumez-les et donnez votre point de vue (${wmin}–${wmax} mots).</p>
      </div>
      <div class="writing-doc-grid">
        ${
          q.doc1
            ? `
          <div class="intel-box">
            <span class="intel-label">DOCUMENT 1</span>
            <p class="intel-fr">${escapeHtml(q.doc1)}</p>
            ${renderEnSubHtml(q.doc1, q.doc1En)}
          </div>
        `
            : ""
        }
        ${
          q.doc2
            ? `
          <div class="intel-box">
            <span class="intel-label">DOCUMENT 2</span>
            <p class="intel-fr">${escapeHtml(q.doc2)}</p>
            ${renderEnSubHtml(q.doc2, q.doc2En)}
          </div>
        `
            : ""
        }
      </div>
    `
      : `
      <div class="prompt-block">
        <p class="fr-prompt" style="white-space:pre-line;">${escapeHtml(q.prompt)}</p>
        ${renderEnSubHtml(q.prompt, q.promptEn)}
      </div>
    `;

  return `
    <article id="card-${escapeHtml(uid)}" class="dossier-card ${state.showEnglish ? "" : "hidden-en"}" style="--card-accent: #f59e0b;">
      <div class="card-topbar">
        <div class="card-badges">
          <span class="q-badge">TOPIC ${idx + 1}/${total}</span>
          <span class="lvl-badge">TÂCHE ${q.task} &middot; ${wmin}–${wmax} WORDS</span>
          ${q.category ? `<span class="pts-badge">${escapeHtml(q.category)}</span>` : ""}
          ${q.seenCount ? `<span class="pts-badge">Seen ${q.seenCount}&times;</span>` : ""}
          ${dupBadgeHtml}
        </div>

        <div class="audio-toolbar">
          <button type="button" class="hud-btn" data-writing-timer="toggle" title="Start or pause 60-minute TCF Writing timer">
            <span data-writing-timer-display>${formatWritingTimer(state.writingTimerSec)}</span>
            <span>${state.writingTimerRunning ? "Pause" : "Start"}</span>
          </button>
          <button type="button" class="hud-btn" data-toggle-writing-done="${escapeHtml(uid)}" aria-pressed="${isDone}">
            <span>${isDone ? "&#10003; Practised" : "Mark Practised"}</span>
          </button>
          <button type="button" class="speak-btn ${isSpeaking ? "speaking" : ""}" data-speak-id="${escapeHtml(uid)}">
            ${isSpeaking ? "&#9632; Stop" : "&#9654; Read (FR)"}
          </button>
        </div>
      </div>

      ${bodyHtml}

      <div class="writing-editor-box">
        <div class="writing-editor-top">
          <span class="intel-label" style="margin:0;">YOUR RESPONSE (FR)</span>
          <span class="${meterCls}" id="word-meter-${escapeHtml(uid)}">${words} / ${wmin}–${wmax} words</span>
        </div>
        <div class="accent-bar" aria-label="French accent keyboard">${accentsHtml}</div>
        <textarea
          class="writing-textarea"
          data-writing-input="${escapeHtml(uid)}"
          data-wmin="${wmin}"
          data-wmax="${wmax}"
          placeholder="Écrivez votre réponse en français ici..."
        >${escapeHtml(draft)}</textarea>
        <div class="writing-editor-foot">
          <div class="writing-actions-row">
            <button type="button" class="preset-btn" data-clear-draft="${escapeHtml(uid)}">Clear Draft</button>
            <button type="button" class="preset-btn" data-writing-timer="reset">Reset 60:00 Timer</button>
          </div>
          <span class="pts-badge">${escapeHtml(q.paperId || q.id)} &middot; Auto-saved locally</span>
        </div>

        <details class="phrase-bank">
          <summary>FRENCH PHRASE BANK (CLICK TO INSERT)</summary>
          <div class="phrase-groups">${phraseHtml}</div>
        </details>
      </div>

      <div class="card-footer">
        <span class="feedback-banner ${words >= wmin && words <= wmax ? "ok" : "neutral"}">
          ${words >= wmin && words <= wmax ? `&#10003; Word count in range (${words}/${wmin}–${wmax})` : `Target length: ${wmin}–${wmax} words`}
        </span>
        ${
          state.viewMode === "focus"
            ? `
          <div class="nav-buttons">
            <button type="button" class="nav-btn" data-nav="prev" ${idx === 0 ? "disabled" : ""}>&larr; Prev</button>
            <button type="button" class="nav-btn" data-random-topic>Random</button>
            ${
              idx < total - 1
                ? `<button type="button" class="nav-btn nav-btn-primary" data-nav="next">Next Topic &rarr;</button>`
                : `<button type="button" class="nav-btn nav-btn-primary" data-nav="debrief">Finish &amp; Summary &rarr;</button>`
            }
          </div>
        `
            : ""
        }
      </div>
    </article>
  `;
}

function renderSpeakingCard(q, idx, total) {
  const uid = questionUid(q);
  const taskNum = Number(q.task) || 1;
  const prepSec = Number(q.prepSeconds) || 0;
  const speakSec = Number(q.speakSeconds) || 120;
  const notes = state.speakingNotes[uid] || "";
  const noteWords = countFrenchWords(notes);
  const isDone = Boolean(state.speakingDone[uid]);
  const isSpeaking = state.speakingId === uid;
  const durationBadge = prepSec > 0 ? "2 MIN PREP + 3 MIN 30" : taskNum === 3 ? "ABOUT 4 MIN 30" : "ABOUT 2 MIN";

  const accentsHtml = WRITING_ACCENTS.map(
    (ch) => `<button type="button" class="accent-key" data-accent="${escapeHtml(ch)}" data-target-uid="${escapeHtml(uid)}">${escapeHtml(ch)}</button>`
  ).join("");

  const phraseHtml = SPEAKING_PHRASE_GROUPS.map(
    (grp) => `
      <div>
        <div class="phrase-group-title">${escapeHtml(grp.title)}</div>
        ${grp.items
          .map(
            (p) =>
              `<button type="button" class="phrase-chip" data-phrase="${escapeHtml(p.fr)}" data-target-uid="${escapeHtml(uid)}">${escapeHtml(p.fr)}<small>${escapeHtml(p.en)}</small></button>`
          )
          .join("")}
      </div>
    `
  ).join("");

  const dupBadgeHtml =
    q._dupRefs && q._dupRefs.length > 0
      ? (() => {
          const first = q._dupRefs[0];
          const more = q._dupRefs.length > 1 ? ` +${q._dupRefs.length - 1}` : "";
          return `<span class="dup-badge">ALSO IN: T&acirc;che ${first.num}${more}</span>`;
        })()
      : "";

  const metaPills = [];
  if (q.group) metaPills.push(`<span class="speaking-meta-pill">${escapeHtml(q.group)}</span>`);
  if (q.frequent) metaPills.push(`<span class="speaking-meta-pill frequent">&#9733; Frequent</span>`);
  if (q.seenCount > 0) {
    metaPills.push(
      `<span class="speaking-meta-pill">Seen ${q.seenCount}&times;${q.latestExam ? ` &middot; ${escapeHtml(q.latestExam)}` : ""}</span>`
    );
  }
  for (const t of q.tags || []) {
    if (t.toLowerCase() !== "frequent") {
      metaPills.push(`<span class="speaking-meta-pill">${escapeHtml(t)}</span>`);
    }
  }

  const phaseBtnsHtml =
    prepSec > 0
      ? `
        <button type="button" class="speaking-phase-btn ${state.speakingTimerPhase === "prep" ? "active" : ""}" data-speaking-phase="prep" data-speaking-task="${taskNum}">Prep 02:00</button>
        <button type="button" class="speaking-phase-btn ${state.speakingTimerPhase === "speak" ? "active" : ""}" data-speaking-phase="speak" data-speaking-task="${taskNum}">Speak 03:30</button>
      `
      : `<span class="speaking-phase-btn active">Speak ${formatWritingTimer(speakSec)}</span>`;

  const cardEnClass = state.showEnglish ? "" : "hidden-en";

  return `
    <article id="card-${escapeHtml(uid)}" class="dossier-card ${cardEnClass}" style="--card-accent: var(--amber);">
      <div class="card-topbar">
        <div class="card-badges">
          <span class="q-badge">TOPIC ${idx + 1}/${total}</span>
          <span class="lvl-badge">T&Acirc;CHE ${taskNum} &middot; ${durationBadge}</span>
          ${q.category ? `<span class="pts-badge">${escapeHtml(q.category)}</span>` : ""}
          ${dupBadgeHtml}
        </div>
        <div class="audio-controls">
          <button type="button" class="speak-btn ${isSpeaking ? "is-speaking" : ""}" data-speak-id="${escapeHtml(uid)}">
            ${isSpeaking ? "&#9632; Stop" : "&#9654; Read Prompt (FR)"}
          </button>
          <select class="speed-select" data-speed-select aria-label="Speech speed">
            <option value="0.85" ${state.speechRate === 0.85 ? "selected" : ""}>0.85x</option>
            <option value="1" ${state.speechRate === 1 ? "selected" : ""}>1.0x</option>
            <option value="1.15" ${state.speechRate === 1.15 ? "selected" : ""}>1.15x</option>
          </select>
          <button type="button" class="preset-btn ${isDone ? "active" : ""}" data-toggle-speaking-done="${escapeHtml(uid)}">
            ${isDone ? "&#10003; Practised" : "Mark Practised"}
          </button>
        </div>
      </div>

      ${metaPills.length ? `<div class="speaking-meta-pills">${metaPills.join("")}</div>` : ""}

      <div class="prompt-box">
        <p class="fr-prompt">${escapeHtml(q.prompt)}</p>
        ${renderEnSubHtml(q.prompt, q.promptEn)}
      </div>

      ${
        q.modelAnswer
          ? `
        <details class="phrase-bank model-answer-box" data-model-details="${escapeHtml(uid)}"${state.openModelAnswers.has(uid) ? " open" : ""}>
          <summary>B2 MODEL ANSWER (SIMPLE FRENCH &middot; CLICK TO REVEAL)</summary>
          <div class="model-answer-body">
            <div class="model-answer-head">
              <span class="pts-badge">CEFR B2 &middot; ~${countFrenchWords(q.modelAnswer)} words</span>
              <button type="button" class="speak-btn ${state.speakingId === `${uid}::model` ? "is-speaking" : ""}" data-speak-model="${escapeHtml(uid)}">
                ${state.speakingId === `${uid}::model` ? "&#9632; Stop Audio" : "&#9654; Listen Model Answer (FR)"}
              </button>
            </div>
            <p class="model-answer-text">${escapeHtml(q.modelAnswer)}</p>
            ${renderEnSubHtml(q.modelAnswer, q.modelAnswerEn)}
          </div>
        </details>
      `
          : ""
      }

      <div class="speaking-timer-bar">
        <div class="speaking-phase-row">
          ${phaseBtnsHtml}
          <span class="speaking-clock" data-speaking-timer-display>${formatWritingTimer(state.speakingTimerSec)}</span>
        </div>
        <div class="writing-actions-row">
          <button type="button" class="preset-btn" data-speaking-timer="toggle" data-speaking-task="${taskNum}">
            ${state.speakingTimerRunning ? "Pause Timer" : "Start Timer"}
          </button>
          <button type="button" class="preset-btn" data-speaking-timer="reset" data-speaking-task="${taskNum}">
            Reset
          </button>
        </div>
      </div>

      <div class="writing-editor-box">
        <div class="writing-editor-top">
          <span class="intel-label" style="margin:0;">SPEAKING OUTLINE / NOTES (FR)</span>
          <span class="word-meter" id="speaking-meter-${escapeHtml(uid)}">${noteWords} words</span>
        </div>
        <div class="accent-bar" aria-label="French accent keyboard">${accentsHtml}</div>
        <textarea
          class="writing-textarea"
          data-speaking-input="${escapeHtml(uid)}"
          placeholder="Préparez vos idées, questions ou plan en français ici..."
        >${escapeHtml(notes)}</textarea>
        <div class="writing-editor-foot">
          <div class="writing-actions-row">
            <button type="button" class="preset-btn" data-clear-speaking-notes="${escapeHtml(uid)}">Clear Notes</button>
          </div>
          <span class="pts-badge">${escapeHtml(q.paperId || q.id)} &middot; Auto-saved locally</span>
        </div>

        <details class="phrase-bank">
          <summary>SPEAKING PHRASE BANK (CLICK TO INSERT)</summary>
          <div class="phrase-groups">${phraseHtml}</div>
        </details>
      </div>

      <div class="card-footer">
        <span class="feedback-banner ${isDone ? "ok" : "neutral"}">
          ${isDone ? "&#10003; Topic marked as practised" : `Target duration: ${durationBadge}`}
        </span>
        ${
          state.viewMode === "focus"
            ? `
          <div class="nav-buttons">
            <button type="button" class="nav-btn" data-nav="prev" ${idx === 0 ? "disabled" : ""}>&larr; Prev</button>
            <button type="button" class="nav-btn" data-random-topic>Random</button>
            ${
              idx < total - 1
                ? `<button type="button" class="nav-btn nav-btn-primary" data-nav="next">Next Topic &rarr;</button>`
                : `<button type="button" class="nav-btn nav-btn-primary" data-nav="debrief">Finish &amp; Summary &rarr;</button>`
            }
          </div>
        `
            : ""
        }
      </div>
    </article>
  `;
}

function renderQuestionCard(q, idx, total) {
  if (state.activeSection === "speaking" || String(q.id || "").startsWith("EO-")) {
    return renderSpeakingCard(q, idx, total);
  }
  if (state.activeSection === "writing" || q.task) {
    return renderWritingCard(q, idx, total);
  }
  const meta = LEVEL_META[q.level] || LEVEL_META.B1;
  const uid = questionUid(q);
  const chosen = state.answersByKey[answerKey(q)];
  const isWrongRetry =
    state.retryWrongOnly && state.wrongKeys.has(uid) && !state.retryingKeys.has(uid);
  const isAnswered = Boolean(chosen) && !isWrongRetry;
  const isSpeaking = state.speakingId === uid;

  const optionsHtml = q.options
    .map((opt) => {
      let cls = "option-btn";
      let verdict = "";
      if (isAnswered) {
        if (opt.key === q.correct) {
          cls += " is-correct";
          verdict = '<span class="opt-verdict">&#10003; CORRECT</span>';
        } else if (opt.key === chosen) {
          cls += " is-wrong";
          verdict = '<span class="opt-verdict">&#10005; WRONG</span>';
        }
      }
      const enOpt = resolveEnText(opt.fr, opt.en);
      return `
        <button
          type="button"
          class="${cls}"
          data-qid="${escapeHtml(uid)}"
          data-opt="${opt.key}"
          ${isAnswered ? "disabled" : ""}
        >
          <span class="option-left">
            <span class="opt-key">${opt.key}</span>
            <span class="opt-texts">
              <span class="opt-fr">${escapeHtml(opt.fr)}</span>
              ${
                enOpt.text
                  ? `<span class="opt-en">${escapeHtml(enOpt.text)}</span>`
                  : enOpt.pending
                    ? `<span class="opt-en en-loading">Translating…</span>`
                    : ""
              }
            </span>
          </span>
          ${verdict}
        </button>
      `;
    })
    .join("");

  let feedbackHtml = isWrongRetry
    ? `<span class="feedback-banner bad">&#10007; PREVIOUSLY MISSED (CHOSE ${escapeHtml(chosen || "?")}) &mdash; Select the correct option (A–D) to clear it.</span>`
    : '<span class="feedback-banner neutral">Select an option (or press A–D) to verify intel.</span>';
  if (isAnswered) {
    if (chosen === q.correct) {
      feedbackHtml = `<span class="feedback-banner ok">&#10003; VERIFIED &mdash; +${q.points} PTS (${q.level})</span>`;
    } else {
      feedbackHtml = `<span class="feedback-banner bad">&#10005; COMPROMISED &mdash; You chose ${chosen}; correct answer is ${q.correct}.</span>`;
    }
  }

  const caseBadge =
    state.practiceMode === "level" ? `DRILL ${idx + 1}/${total}` : `CASE #${q.num}`;
  const sourceBadge =
    state.practiceMode === "level"
      ? `${escapeHtml(q._sourceTitle || q._sourceCode || "")} · Q${q.num} · ${q.points} PTS`
      : `${escapeHtml(q.id)} · ${q.points} PTS`;

  const dupBadgeHtml =
    q._dupRefs && q._dupRefs.length > 0
      ? (() => {
          const first = q._dupRefs[0];
          const shortTitle = first.title.replace(/^FreeTCF\s*—\s*/i, "");
          const more = q._dupRefs.length > 1 ? ` +${q._dupRefs.length - 1}` : "";
          const fullTitle = q._dupRefs.map((r) => `${r.title} Q${r.num}`).join(", ");
          return `<span class="dup-badge" title="Also appears in: ${escapeHtml(fullTitle)}">ALSO IN: ${escapeHtml(shortTitle)} Q${first.num}${more}</span>`;
        })()
      : "";

  const cardEnClass = state.showEnglish
    ? ""
    : isAnswered
      ? "hidden-en reveal-options-en"
      : "hidden-en";

  const transcriptClass = state.showTranscript ? "" : " hidden-transcript";

  return `
    <article id="card-${escapeHtml(uid)}" class="dossier-card ${cardEnClass}${transcriptClass}" style="--card-accent: ${meta.accent};">
      <div class="card-topbar">
        <div class="card-badges">
          <span class="q-badge">${caseBadge}</span>
          <span class="lvl-badge">${q.level} &middot; ${meta.rank.toUpperCase()}</span>
          <span class="pts-badge">${sourceBadge}</span>
          ${isWrongRetry ? `<span class="retry-badge">RETRYING WRONG (PREV: ${escapeHtml(chosen || "?")})</span>` : ""}
          ${dupBadgeHtml}
        </div>

        <div class="audio-toolbar">
          <select class="speed-select" data-speed-select aria-label="Speech speed">
            <option value="0.85" ${state.speechRate === 0.85 ? "selected" : ""}>0.85&times;</option>
            <option value="1" ${state.speechRate === 1 ? "selected" : ""}>1.0&times;</option>
            <option value="1.15" ${state.speechRate === 1.15 ? "selected" : ""}>1.15&times;</option>
          </select>
          <button type="button" class="speak-btn ${isSpeaking ? "speaking" : ""}" data-speak-id="${escapeHtml(uid)}">
            ${isSpeaking ? "&#9632; Stop" : "&#9654; Listen (FR)"}
          </button>
        </div>
      </div>

      <div class="prompt-block">
        <p class="fr-prompt">${escapeHtml(q.prompt)}</p>
        ${renderEnSubHtml(q.prompt, q.promptEn)}
      </div>

      ${
        q.audioUrl
          ? `
        <div class="native-audio-wrap">
          <audio class="native-audio" controls preload="none" src="${escapeHtml(q.audioUrl)}"></audio>
        </div>
      `
          : ""
      }

      ${
        q.imageUrl || q.scene
          ? `
        <div class="intel-box scene-box">
          <span class="intel-label">VISUAL SURVEILLANCE CONTEXT</span>
          ${q.imageUrl ? `<img class="case-image" src="${escapeHtml(q.imageUrl)}" alt="Case ${q.num} scene" loading="lazy" />` : ""}
          ${q.scene ? `<p class="intel-fr">${escapeHtml(q.scene)}</p>` : ""}
        </div>
      `
          : ""
      }

      ${
        q.passage
          ? `
        <div class="intel-box">
          <span class="intel-label">READING PASSAGE (FR / EN)</span>
          <p class="intel-fr">${escapeHtml(q.passage)}</p>
          ${renderEnSubHtml(q.passage, q.passageEn)}
        </div>
      `
          : ""
      }

      ${
        q.transcript
          ? `
        <div class="intel-box transcript-box">
          <span class="intel-label">AUDIO TRANSCRIPT (FR / EN)</span>
          <p class="intel-fr">${escapeHtml(q.transcript)}</p>
          ${renderEnSubHtml(q.transcript, q.transcriptEn)}
        </div>
      `
          : ""
      }

      ${
        q.spokenQuestion
          ? `
        <div class="intel-box spoken-q-box transcript-box">
          <span class="intel-label">SPOKEN INTERROGATION QUESTION</span>
          <p class="intel-fr">${escapeHtml(q.spokenQuestion)}</p>
          ${renderEnSubHtml(q.spokenQuestion, q.spokenQuestionEn)}
        </div>
      `
          : ""
      }

      <div class="options-stack">
        ${optionsHtml}
      </div>

      <div class="card-footer">
        ${feedbackHtml}
        ${
          state.viewMode === "focus"
            ? `
          <div class="nav-buttons">
            <button type="button" class="nav-btn" data-nav="prev" ${idx === 0 ? "disabled" : ""}>&larr; Prev</button>
            ${
              idx < total - 1
                ? `<button type="button" class="nav-btn nav-btn-primary" data-nav="next">Next Case &rarr;</button>`
                : `<button type="button" class="nav-btn nav-btn-primary" data-nav="debrief">Finish &amp; Debrief &rarr;</button>`
            }
          </div>
        `
            : ""
        }
      </div>
    </article>
  `;
}

function renderDebrief(filtered) {
  const scopeTitle =
    state.practiceMode === "level"
      ? SECTION_LABELS[state.activeSection].poolTitle
      : getActiveTest()?.title || "Test";

  if (state.activeSection === "writing") {
    let practised = 0;
    let drafts = 0;
    let totalWords = 0;
    const byTache = { 1: { total: 0, practised: 0, drafts: 0 }, 2: { total: 0, practised: 0, drafts: 0 }, 3: { total: 0, practised: 0, drafts: 0 } };
    for (const q of filtered) {
      const uid = questionUid(q);
      const tache = Number(q.tache) || 1;
      const bucket = byTache[tache] || (byTache[tache] = { total: 0, practised: 0, drafts: 0 });
      bucket.total += 1;
      if (state.writingDone[uid]) {
        practised += 1;
        bucket.practised += 1;
      }
      const draft = state.writingDrafts[uid] || "";
      if (draft.trim()) {
        drafts += 1;
        bucket.drafts += 1;
        totalWords += countFrenchWords(draft);
      }
    }
    const pct = filtered.length ? Math.round((practised / filtered.length) * 100) : 0;
    const breakdownHtml = [1, 2, 3]
      .map((t) => {
        const row = byTache[t];
        if (!row || row.total === 0) return "";
        const rowPct = Math.round((row.practised / row.total) * 100);
        return `
          <div class="breakdown-row">
            <span>T&acirc;che ${t}</span>
            <div class="bar-track"><div class="bar-fill" style="width: ${rowPct}%;"></div></div>
            <span>${row.practised}/${row.total} practised &middot; ${row.drafts} drafts (${rowPct}%)</span>
          </div>
        `;
      })
      .join("");

    return `
      <section class="debrief-panel">
        <span class="mission-tag">WRITING DEBRIEF</span>
        <h2 class="debrief-title">WRITING SUMMARY &mdash; ${pct}% PRACTISED</h2>
        <p class="hero-subtitle">
          Practised ${practised} of ${filtered.length} topics in ${escapeHtml(scopeTitle)}.
        </p>

        <div class="debrief-grid">
          <div class="stat-tile">
            <span class="stat-label">PRACTISED</span>
            <span class="stat-value stat-green">${practised} / ${filtered.length}</span>
          </div>
          <div class="stat-tile">
            <span class="stat-label">DRAFTS SAVED</span>
            <span class="stat-value stat-amber">${drafts}</span>
          </div>
          <div class="stat-tile">
            <span class="stat-label">WORDS WRITTEN</span>
            <span class="stat-value">${totalWords}</span>
          </div>
        </div>

        <div class="breakdown-list">${breakdownHtml}</div>

        <div class="nav-buttons">
          <button type="button" class="nav-btn nav-btn-primary" id="back-to-quiz-btn">&larr; Back to Topics</button>
          <button type="button" class="nav-btn" id="debrief-reset-btn">Reset Active Drafts</button>
        </div>
      </section>
    `;
  }

  if (state.activeSection === "speaking") {
    let practised = 0;
    let notesSaved = 0;
    let totalWords = 0;
    const byTache = {
      1: { total: 0, practised: 0, notes: 0 },
      2: { total: 0, practised: 0, notes: 0 },
      3: { total: 0, practised: 0, notes: 0 },
    };
    for (const q of filtered) {
      const uid = questionUid(q);
      const tache = Number(q.task) || 1;
      const bucket = byTache[tache] || (byTache[tache] = { total: 0, practised: 0, notes: 0 });
      bucket.total += 1;
      if (state.speakingDone[uid]) {
        practised += 1;
        bucket.practised += 1;
      }
      const note = state.speakingNotes[uid] || "";
      if (note.trim()) {
        notesSaved += 1;
        bucket.notes += 1;
        totalWords += countFrenchWords(note);
      }
    }
    const pct = filtered.length ? Math.round((practised / filtered.length) * 100) : 0;
    const breakdownHtml = [1, 2, 3]
      .map((t) => {
        const row = byTache[t];
        if (!row || row.total === 0) return "";
        const rowPct = Math.round((row.practised / row.total) * 100);
        return `
          <div class="breakdown-row">
            <span>T&acirc;che ${t}</span>
            <div class="bar-track"><div class="bar-fill" style="width: ${rowPct}%;"></div></div>
            <span>${row.practised}/${row.total} practised &middot; ${row.notes} notes (${rowPct}%)</span>
          </div>
        `;
      })
      .join("");

    return `
      <section class="debrief-panel">
        <span class="mission-tag">SPEAKING DEBRIEF</span>
        <h2 class="debrief-title">SPEAKING SUMMARY &mdash; ${pct}% PRACTISED</h2>
        <p class="hero-subtitle">
          Practised ${practised} of ${filtered.length} topics in ${escapeHtml(scopeTitle)}.
        </p>

        <div class="debrief-grid">
          <div class="stat-tile">
            <span class="stat-label">PRACTISED</span>
            <span class="stat-value stat-green">${practised} / ${filtered.length}</span>
          </div>
          <div class="stat-tile">
            <span class="stat-label">NOTES SAVED</span>
            <span class="stat-value stat-amber">${notesSaved}</span>
          </div>
          <div class="stat-tile">
            <span class="stat-label">WORDS OUTLINED</span>
            <span class="stat-value">${totalWords}</span>
          </div>
        </div>

        <div class="breakdown-list">${breakdownHtml}</div>

        <div class="nav-buttons">
          <button type="button" class="nav-btn nav-btn-primary" id="back-to-quiz-btn">&larr; Back to Topics</button>
          <button type="button" class="nav-btn" id="debrief-reset-btn">Reset Active Notes</button>
        </div>
      </section>
    `;
  }

  const stats = computeStats(filtered);

  const breakdownHtml = LEVELS.map((lvl) => {
    const row = stats.byLevel[lvl];
    if (row.total === 0) return "";
    const pct = Math.round((row.correct / row.total) * 100);
    return `
      <div class="breakdown-row">
        <span>${lvl}</span>
        <div class="bar-track"><div class="bar-fill" style="width: ${pct}%;"></div></div>
        <span>${row.correct}/${row.total} (${row.earnedPts}/${row.maxPts} pts · ${pct}%)</span>
      </div>
    `;
  }).join("");

  return `
    <section class="debrief-panel">
      <span class="mission-tag">OPERATION DEBRIEF</span>
      <h2 class="debrief-title">MISSION SUMMARY &mdash; ${stats.rank}</h2>
      <p class="hero-subtitle">
        Completed ${stats.answered} of ${stats.total} active cases in ${escapeHtml(scopeTitle)}.
      </p>

      <div class="debrief-grid">
        <div class="stat-tile">
          <span class="stat-label">TCF POINTS SCORE</span>
          <span class="stat-value stat-amber">${stats.earnedPts} / ${stats.maxPts}</span>
        </div>
        <div class="stat-tile">
          <span class="stat-label">CORRECT INTEL</span>
          <span class="stat-value stat-green">${stats.correct} / ${stats.total}</span>
        </div>
        <div class="stat-tile">
          <span class="stat-label">ACCURACY</span>
          <span class="stat-value">${stats.accuracy ?? 0}%</span>
        </div>
      </div>

      <div class="breakdown-list">${breakdownHtml}</div>

      <div class="nav-buttons">
        <button type="button" class="nav-btn nav-btn-primary" id="back-to-quiz-btn">&larr; Back to Cases</button>
        <button type="button" class="nav-btn" id="debrief-reset-btn">Reset Active Answers</button>
      </div>
    </section>
  `;
}

function renderListPager(page, totalPages, start, end, total) {
  return `
    <div class="list-pager">
      <span class="list-pager-info">Showing ${start + 1}–${end} of ${total} questions (Page ${page + 1} / ${totalPages})</span>
      <div class="nav-buttons">
        <button type="button" class="nav-btn" data-list-page="${page - 1}" ${page <= 0 ? "disabled" : ""}>&larr; Prev Page</button>
        <button type="button" class="nav-btn nav-btn-primary" data-list-page="${page + 1}" ${page >= totalPages - 1 ? "disabled" : ""}>Next Page &rarr;</button>
      </div>
    </div>
  `;
}

function renderStage() {
  if (state.loadError) {
    els.quizStage.innerHTML = `
      <section class="empty-panel">
        <h2 class="debrief-title">DATABASE LOAD ERROR</h2>
        <p class="hero-subtitle">${escapeHtml(state.loadError)}</p>
      </section>
    `;
    return;
  }

  if (state.loadingPool) {
    els.quizStage.innerHTML = `
      <section class="empty-panel">
        <h2 class="debrief-title">LOADING ALL 46 ${state.activeSection.toUpperCase()} TESTS...</h2>
        <p class="hero-subtitle">Pooling A1–C2 questions for standalone level drill.</p>
      </section>
    `;
    return;
  }

  if (state.practiceMode === "test" && !getActiveTest()) {
    els.quizStage.innerHTML = `
      <section class="empty-panel">
        <h2 class="debrief-title">SELECT A TEST FROM THE ARCHIVE</h2>
        <p class="hero-subtitle">Pick a test from the selector above or switch to Standalone Level Drill.</p>
      </section>
    `;
    return;
  }

  const filtered = getFilteredQuestions();

  if (filtered.length === 0) {
    els.quizStage.innerHTML = `
      <section class="empty-panel">
        <h2 class="debrief-title">NO CLEARANCE LEVELS SELECTED</h2>
        <p class="hero-subtitle">Toggle at least one CEFR level (A1–C2) above to load cases.</p>
        <button type="button" class="nav-btn nav-btn-primary" id="enable-all-levels-btn">Enable All Levels (A1–C2)</button>
      </section>
    `;
    return;
  }

  if (state.currentIndex >= filtered.length) {
    state.currentIndex = Math.max(0, filtered.length - 1);
  }

  if (state.showDebrief) {
    els.quizStage.innerHTML = renderDebrief(filtered);
    return;
  }

  if (state.viewMode === "list") {
    const totalPages = Math.max(1, Math.ceil(filtered.length / LIST_PAGE_SIZE));
    if (state.listPage >= totalPages) state.listPage = totalPages - 1;
    const start = state.listPage * LIST_PAGE_SIZE;
    const end = Math.min(filtered.length, start + LIST_PAGE_SIZE);
    const slice = filtered.slice(start, end);
    const pagerHtml = totalPages > 1 ? renderListPager(state.listPage, totalPages, start, end, filtered.length) : "";
    els.quizStage.innerHTML =
      pagerHtml +
      slice.map((q, offset) => renderQuestionCard(q, start + offset, filtered.length)).join("") +
      pagerHtml;
    ensureTranslationsForVisible(slice.slice(0, 6));
  } else {
    const q = filtered[state.currentIndex];
    els.quizStage.innerHTML = renderQuestionCard(q, state.currentIndex, filtered.length);
    ensureTranslationsForVisible(filtered.slice(state.currentIndex, state.currentIndex + 3));
  }
}

function computeDashboardStats() {
  const totalsBySec = { listening: 0, reading: 0, writing: 0, speaking: 0 };
  for (const t of state.catalog) {
    if (totalsBySec[t.section] !== undefined) {
      totalsBySec[t.section] += Number(t.questionCount) || 0;
    }
  }

  const lrStats = {
    listening: { answered: 0, correct: 0, wrong: 0, earnedPts: 0, maxAnsweredPts: 0 },
    reading: { answered: 0, correct: 0, wrong: 0, earnedPts: 0, maxAnsweredPts: 0 },
  };
  for (const [uid, chosen] of Object.entries(state.answersByKey || {})) {
    const meta = state.answerMeta[uid] || {};
    const sec = meta.section || (uid.includes("_reading_") ? "reading" : "listening");
    const bucket = lrStats[sec];
    if (!bucket || !chosen) continue;
    bucket.answered += 1;
    const pts = Number(meta.points) || LEVEL_META[meta.level]?.pts || 0;
    bucket.maxAnsweredPts += pts;
    if (meta.isCorrect) {
      bucket.correct += 1;
      bucket.earnedPts += pts;
    } else if (meta.isCorrect === false) {
      bucket.wrong += 1;
    }
  }

  const writing = {
    total: totalsBySec.writing,
    practised: Object.keys(state.writingDone || {}).filter((k) => state.writingDone[k]).length,
    drafts: Object.values(state.writingDrafts || {}).filter((v) => String(v || "").trim()).length,
    words: Object.values(state.writingDrafts || {}).reduce((acc, v) => acc + countFrenchWords(v || ""), 0),
  };

  const speaking = {
    total: totalsBySec.speaking,
    practised: Object.keys(state.speakingDone || {}).filter((k) => state.speakingDone[k]).length,
    notes: Object.values(state.speakingNotes || {}).filter((v) => String(v || "").trim()).length,
    words: Object.values(state.speakingNotes || {}).reduce((acc, v) => acc + countFrenchWords(v || ""), 0),
  };

  return { totalsBySec, lrStats, writing, speaking };
}

function renderDashboard() {
  els.navDashboardBtn.setAttribute("aria-pressed", String(state.showDashboard));
  els.navDashboardBtn.classList.toggle("active", state.showDashboard);
  els.authStatusLabel.textContent = state.user ? state.user.displayName || state.user.email : "Sign In";
  els.dashboardPanel.classList.toggle("hidden", !state.showDashboard);
  if (!state.showDashboard) return;

  const { totalsBySec, lrStats, writing, speaking } = computeDashboardStats();
  const lrCard = (sec, title) => {
    const st = lrStats[sec];
    const total = totalsBySec[sec] || 0;
    const pct = total ? Math.round((st.answered / total) * 100) : 0;
    const acc = st.answered ? Math.round((st.correct / st.answered) * 100) : 0;
    return `
      <div class="dash-card">
        <div class="dash-card-top">
          <h3 class="dash-card-title">${title}</h3>
          <span class="pts-badge">${pct}% DONE</span>
        </div>
        <div class="dash-kpi-row">
          <div class="dash-kpi"><span class="dash-kpi-label">ANSWERED</span><span class="dash-kpi-val">${st.answered} / ${total}</span></div>
          <div class="dash-kpi"><span class="dash-kpi-label">ACCURACY</span><span class="dash-kpi-val">${st.answered ? `${acc}%` : "—"}</span></div>
          <div class="dash-kpi"><span class="dash-kpi-label">WRONG QUEUE</span><span class="dash-kpi-val" style="color:#fda4af;">${st.wrong}</span></div>
        </div>
        <div class="dash-bar-wrap">
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%;"></div></div>
          <span>${st.correct} correct</span>
        </div>
        <div class="dash-actions">
          <button type="button" class="nav-btn nav-btn-primary" data-dash-resume="${sec}">Open ${title} &rarr;</button>
          <button type="button" class="nav-btn" data-dash-retry-wrong="${sec}" ${st.wrong === 0 ? "disabled" : ""}>
            Retry Wrong (${st.wrong})
          </button>
        </div>
      </div>
    `;
  };

  const taskCard = (sec, title, info, metricLabel) => {
    const pct = info.total ? Math.round((info.practised / info.total) * 100) : 0;
    const saved = sec === "writing" ? info.drafts : info.notes;
    return `
      <div class="dash-card">
        <div class="dash-card-top">
          <h3 class="dash-card-title">${title}</h3>
          <span class="pts-badge">${pct}% PRACTISED</span>
        </div>
        <div class="dash-kpi-row">
          <div class="dash-kpi"><span class="dash-kpi-label">PRACTISED</span><span class="dash-kpi-val">${info.practised} / ${info.total}</span></div>
          <div class="dash-kpi"><span class="dash-kpi-label">${metricLabel}</span><span class="dash-kpi-val">${saved}</span></div>
          <div class="dash-kpi"><span class="dash-kpi-label">WORDS</span><span class="dash-kpi-val">${info.words}</span></div>
        </div>
        <div class="dash-bar-wrap">
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%;"></div></div>
          <span>${info.practised} topics</span>
        </div>
        <div class="dash-actions">
          <button type="button" class="nav-btn nav-btn-primary" data-dash-resume="${sec}">Open ${title} &rarr;</button>
        </div>
      </div>
    `;
  };

  els.dashboardPanel.innerHTML = `
    <div class="dash-header">
      <div>
        <span class="filter-kicker">OPERATION TELEMETRY // ALL 4 MODULES</span>
        <h2 class="dash-title">TCF PROGRESS DASHBOARD</h2>
      </div>
      <div class="dash-user-bar">
        ${
          state.user
            ? `<span class="dash-user-pill">Signed in as <strong>${escapeHtml(state.user.email)}</strong></span>
               <button type="button" class="hud-btn hud-btn-danger" id="dash-logout-btn">Log Out</button>`
            : `<span class="dash-user-pill">Guest Mode (local only)</span>
               <button type="button" class="nav-btn nav-btn-primary" id="dash-signin-btn">Sign In / Register to Sync</button>`
        }
        <button type="button" class="hud-btn" id="close-dashboard-btn">Close &times;</button>
      </div>
    </div>
    <div class="dash-grid">
      ${lrCard("listening", "LISTENING")}
      ${lrCard("reading", "READING")}
      ${taskCard("writing", "WRITING", writing, "DRAFTS")}
      ${taskCard("speaking", "SPEAKING", speaking, "NOTES")}
    </div>
  `;
}

function renderAdminPanel() {
  const isSuper = state.user?.role === "superadmin";
  if (els.navAdminBtn) {
    els.navAdminBtn.classList.toggle("hidden", !isSuper);
    els.navAdminBtn.setAttribute("aria-pressed", String(state.showAdmin));
    els.navAdminBtn.classList.toggle("active", state.showAdmin);
  }
  if (!els.adminPanel) return;
  els.adminPanel.classList.toggle("hidden", !isSuper || !state.showAdmin);
  if (!isSuper || !state.showAdmin) return;

  const data = state.adminData;
  if (!data) {
    els.adminPanel.innerHTML = `<div class="dash-header"><h2 class="dash-title">LOADING SUPERADMIN...</h2></div>`;
    return;
  }

  const st = data.stats || {};
  const settings = data.siteSettings || state.siteSettings;
  const q = state.adminSearch.trim().toLowerCase();
  const users = (data.users || []).filter(
    (u) => !q || u.email.toLowerCase().includes(q) || (u.displayName || "").toLowerCase().includes(q)
  );

  const rowsHtml = users
    .map(
      (u) => `
      <tr>
        <td>
          <strong>${escapeHtml(u.displayName || "—")}</strong>
          <div style="font-size:0.76rem;color:var(--text-muted);">${escapeHtml(u.email)}</div>
        </td>
        <td>
          <span class="admin-role-badge ${u.role === "superadmin" ? "superadmin" : ""}">${escapeHtml(u.role.toUpperCase())}</span>
          ${!u.isActive ? `<span class="admin-role-badge disabled">DISABLED</span>` : ""}
        </td>
        <td style="font-family:var(--font-mono);font-size:0.76rem;">
          ${u.answeredCount} Q (${u.correctCount}&#10003; / ${u.wrongCount}&#10007;) &middot; ${u.writingCount} W &middot; ${u.speakingCount} S
        </td>
        <td style="font-family:var(--font-mono);font-size:0.74rem;color:var(--text-muted);">
          ${escapeHtml((u.createdAt || "").slice(0, 10))}
        </td>
        <td>
          <div class="admin-row-actions">
            <button type="button" class="preset-btn" data-admin-edit-user="${u.id}">Edit / Password</button>
            <button type="button" class="preset-btn" data-admin-reset-user="${u.id}">Reset Progress</button>
            <button type="button" class="preset-btn" style="border-color:rgba(244,63,94,0.5);color:#fda4af;" data-admin-delete-user="${u.id}" ${u.email === "superadmin@superadmin.com" || u.id === state.user?.id ? "disabled" : ""}>Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join("");

  els.adminPanel.innerHTML = `
    <div class="dash-header">
      <div>
        <span class="filter-kicker">SYSTEM CONTROL // SUPERADMIN</span>
        <h2 class="dash-title">SUPERADMIN WEBSITE &amp; USER MANAGER</h2>
      </div>
      <div class="dash-user-bar">
        <button type="button" class="nav-btn nav-btn-primary" id="admin-add-user-btn">+ Add User</button>
        <button type="button" class="hud-btn" id="admin-refresh-btn">&#8635; Refresh</button>
        <button type="button" class="hud-btn" id="close-admin-btn">Close &times;</button>
      </div>
    </div>

    <div class="admin-kpi-grid">
      <div class="dash-kpi"><span class="dash-kpi-label">TOTAL USERS</span><span class="dash-kpi-val">${st.totalUsers || 0}</span></div>
      <div class="dash-kpi"><span class="dash-kpi-label">ACTIVE USERS</span><span class="dash-kpi-val">${st.activeUsers || 0}</span></div>
      <div class="dash-kpi"><span class="dash-kpi-label">QUIZ ANSWERS</span><span class="dash-kpi-val">${st.totalAnswers || 0}</span></div>
      <div class="dash-kpi"><span class="dash-kpi-label">WRITING / SPEAKING</span><span class="dash-kpi-val">${st.totalTasks || 0}</span></div>
    </div>

    <div class="admin-settings-box">
      <form id="admin-settings-form" class="admin-settings-row">
        <label class="auth-field">
          <span>Site Announcement / Maintenance Banner</span>
          <input type="text" id="admin-banner-input" class="library-search" value="${escapeHtml(settings.maintenanceBanner || "")}" placeholder="Leave blank for no banner..." />
        </label>
        <button type="button" class="hud-btn" id="admin-reg-toggle-btn" aria-pressed="${settings.registrationOpen}">
          Public Registration: ${settings.registrationOpen ? "OPEN" : "CLOSED"}
        </button>
        <button type="submit" class="nav-btn nav-btn-primary">Save Site Settings</button>
      </form>
    </div>

    <div class="admin-users-toolbar">
      <input type="search" id="admin-user-search" class="library-search" value="${escapeHtml(state.adminSearch)}" placeholder="Search users by name or email..." />
      <span class="pts-badge">${users.length} user${users.length === 1 ? "" : "s"} shown</span>
    </div>

    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr>
            <th>USER</th>
            <th>ROLE / STATUS</th>
            <th>PRACTICE DATA</th>
            <th>JOINED</th>
            <th>ACTIONS</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);">No matching users.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

async function loadAdminOverview() {
  if (state.user?.role !== "superadmin") return;
  const data = await apiFetch("/api/admin/overview");
  state.adminData = data;
  if (data.siteSettings) {
    state.siteSettings = data.siteSettings;
    renderSiteBanners();
  }
  renderAdminPanel();
}

function render() {
  const bundle = getSourceBundle();
  const sourceQuestions = bundle.questions;
  const filtered = getFilteredQuestions();
  renderNavbarAndHero();
  renderDashboard();
  renderAdminPanel();
  renderLibrary();
  renderModeAndLevelToggles(sourceQuestions);
  renderTelemetry(filtered);
  renderCaseGrid(filtered);
  renderStage();

  const dedupeOn = isDedupeEnabled();
  const shortLabel = dedupeOn
    ? bundle.removedCount > 0
      ? `Dedupe: ON (−${bundle.removedCount})`
      : "Dedupe: ON"
    : "Dedupe: OFF";
  const longLabel = dedupeOn
    ? bundle.removedCount > 0
      ? `Deduplicate: ON (−${bundle.removedCount})`
      : "Deduplicate: ON"
    : "Deduplicate: OFF";

  els.toggleDedupeBtn.setAttribute("aria-pressed", String(dedupeOn));
  els.toggleDedupeLabel.textContent = shortLabel;
  els.filterDedupeBtn.setAttribute("aria-pressed", String(dedupeOn));
  els.filterDedupeLabel.textContent = longLabel;

  if (dedupeOn && bundle.removedCount > 0) {
    els.dedupeStatusPill.textContent = `${bundle.removedCount} duplicate${bundle.removedCount === 1 ? "" : "s"} removed`;
    els.dedupeStatusPill.classList.remove("hidden");
  } else {
    els.dedupeStatusPill.classList.add("hidden");
  }

  els.toggleEnBtn.setAttribute("aria-pressed", String(state.showEnglish));
  els.toggleEnLabel.textContent = `Translations: ${state.showEnglish ? "ON" : "OFF"}`;
  els.toggleTranscriptBtn.classList.toggle("hidden", state.activeSection !== "listening");
  els.toggleTranscriptBtn.setAttribute("aria-pressed", String(state.showTranscript));
  els.toggleTranscriptLabel.textContent = `Transcript: ${state.showTranscript ? "ON" : "OFF"}`;
  const isLR = state.activeSection === "listening" || state.activeSection === "reading";
  const isWS = state.activeSection === "writing" || state.activeSection === "speaking";
  els.toggleWrongBtn.classList.toggle("hidden", !isLR);
  els.randomTopicBtn?.classList.toggle("hidden", !isWS);
  els.toggleWrongBtn.setAttribute("aria-pressed", String(state.retryWrongOnly));
  els.toggleWrongLabel.textContent = `Wrong Only: ${state.retryWrongOnly ? "ON" : "OFF"}`;
  els.toggleViewBtn.setAttribute("aria-pressed", String(state.viewMode === "list"));
  els.toggleViewLabel.textContent = `View: ${state.viewMode === "list" ? "Full List" : "Focus"}`;
  scheduleResumeSave();
}

// Event Listeners
[els.navListeningBtn, els.navReadingBtn, els.navWritingBtn, els.navSpeakingBtn].forEach((btn) => {
  btn.addEventListener("click", () => {
    switchSection(btn.dataset.navSection).catch((err) => {
      state.loadError = err.message;
      render();
    });
  });
});

els.testPickerSelect.addEventListener("change", (e) => {
  const id = e.target.value;
  if (!id) return;
  loadTestById(id).catch((err) => {
    state.loadError = err.message;
    render();
  });
});

els.toggleLibraryBtn.addEventListener("click", () => {
  state.libraryOpen = !state.libraryOpen;
  render();
});

els.closeLibraryBtn.addEventListener("click", () => {
  state.libraryOpen = false;
  render();
});

els.librarySearchInput.addEventListener("input", (e) => {
  state.librarySearch = e.target.value;
  renderLibrary();
});

els.libraryRangePills.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-range]");
  if (!btn) return;
  state.libraryRange = btn.dataset.range;
  renderLibrary();
});

els.libraryGrid.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-load-test]");
  if (!btn) return;
  loadTestById(btn.dataset.loadTest).catch((err) => {
    state.loadError = err.message;
    render();
  });
});

els.modeTestBtn.addEventListener("click", () => {
  if (state.practiceMode === "test") return;
  const preferredId = state.activeTestIdBySection[state.activeSection] || getSectionEntries(state.activeSection)[0]?.id;
  if (preferredId) {
    loadTestById(preferredId).catch((err) => {
      state.loadError = err.message;
      render();
    });
  } else {
    state.practiceMode = "test";
    state.activeLevels = new Set(LEVELS);
    render();
  }
});

els.modeLevelBtn.addEventListener("click", () => {
  enterStandaloneLevelMode().catch((err) => {
    state.loadError = err.message;
    render();
  });
});

els.standalonePills.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-standalone-level]");
  if (!btn) return;
  enterStandaloneLevelMode([btn.dataset.standaloneLevel]).catch((err) => {
    state.loadError = err.message;
    render();
  });
});

els.toggleCaseGridBtn.addEventListener("click", () => {
  state.mobileCaseIndexOpen = !state.mobileCaseIndexOpen;
  renderCaseGrid(getFilteredQuestions());
});

els.importJsonInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!Array.isArray(data.questions)) {
      throw new Error("Invalid test JSON: missing 'questions' array.");
    }
    const id = data.id || file.name.replace(/\.json$/i, "");
    const section = data.section === "reading" ? "reading" : "listening";
    const normalized = {
      id,
      section,
      title: data.title || id,
      code: data.code || id.toUpperCase(),
      sourcePdf: data.sourcePdf || file.name,
      questionCount: data.questions.length,
      levels: data.levels || LEVELS.filter((l) => data.questions.some((q) => q.level === l)),
      questions: data.questions,
    };
    state.loadedTests.set(id, normalized);
    if (!state.catalog.some((t) => t.id === id)) {
      state.catalog.push({
        id,
        section,
        title: normalized.title,
        code: normalized.code,
        sourcePdf: normalized.sourcePdf,
        questionCount: normalized.questionCount,
        levels: normalized.levels,
        hasTranslations: true,
        file: "",
      });
    }
    state.activeSection = section;
    state.activeTestId = id;
    state.activeTestIdBySection[section] = id;
    state.practiceMode = "test";
    state.libraryOpen = false;
    state.currentIndex = 0;
    state.listPage = 0;
    state.shuffledOrder = null;
    state.showDebrief = false;
    state.loadError = "";
    render();
  } catch (err) {
    state.loadError = err.message || "Failed to import JSON test.";
    render();
  } finally {
    els.importJsonInput.value = "";
  }
});

els.levelToggles.addEventListener("click", (e) => {
  const spCatBtn = e.target.closest("[data-speaking-cat]");
  if (spCatBtn) {
    state.speakingCategory = spCatBtn.dataset.speakingCat;
    state.currentIndex = 0;
    state.listPage = 0;
    state.showDebrief = false;
    render();
    return;
  }
  const catBtn = e.target.closest("[data-writing-cat]");
  if (catBtn) {
    state.writingCategory = catBtn.dataset.writingCat;
    state.currentIndex = 0;
    state.listPage = 0;
    state.showDebrief = false;
    render();
    return;
  }
  const btn = e.target.closest("[data-level]");
  if (!btn) return;
  const lvl = btn.dataset.level;
  if (state.activeLevels.has(lvl)) {
    state.activeLevels.delete(lvl);
  } else {
    state.activeLevels.add(lvl);
  }
  state.currentIndex = 0;
  state.listPage = 0;
  state.showDebrief = false;
  render();
});

document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const preset = btn.dataset.preset;
    const map = {
      all: LEVELS,
      basic: ["A1", "A2"],
      mid: ["B1", "B2"],
      elite: ["C1", "C2"],
    };
    state.activeLevels = new Set(map[preset] || LEVELS);
    state.currentIndex = 0;
    state.listPage = 0;
    state.showDebrief = false;
    render();
  });
});

els.toggleEnBtn.addEventListener("click", () => {
  state.showEnglish = !state.showEnglish;
  render();
});

els.toggleTranscriptBtn.addEventListener("click", () => {
  state.showTranscript = !state.showTranscript;
  saveJsonStorage(STORAGE_TRANSCRIPT_KEY, state.showTranscript);
  render();
});

async function handleToggleDedupe() {
  if (state.practiceMode === "level") {
    state.dedupeInLevel = !state.dedupeInLevel;
  } else {
    state.dedupeInTest = !state.dedupeInTest;
    if (state.dedupeInTest) {
      await ensureAllTestsForSection(state.activeSection).catch((err) => {
        state.loadError = err.message;
      });
    }
  }
  state.currentIndex = 0;
  state.listPage = 0;
  state.showDebrief = false;
  render();
}

els.toggleDedupeBtn.addEventListener("click", handleToggleDedupe);
els.filterDedupeBtn.addEventListener("click", handleToggleDedupe);

els.toggleViewBtn.addEventListener("click", () => {
  state.viewMode = state.viewMode === "focus" ? "list" : "focus";
  state.listPage = Math.floor(state.currentIndex / LIST_PAGE_SIZE);
  state.showDebrief = false;
  render();
});

function pickRandomTopic() {
  const filtered = getFilteredQuestions();
  if (filtered.length === 0) return;
  stopSpeech();
  let nextIdx = Math.floor(Math.random() * filtered.length);
  if (filtered.length > 1 && nextIdx === state.currentIndex) {
    nextIdx = (nextIdx + 1 + Math.floor(Math.random() * (filtered.length - 1))) % filtered.length;
  }
  state.currentIndex = nextIdx;
  state.listPage = Math.floor(nextIdx / LIST_PAGE_SIZE);
  state.showDebrief = false;
  if (state.activeSection === "speaking") {
    const picked = filtered[nextIdx];
    const tNum = Number(picked?.task) || 1;
    resetSpeakingTimer(tNum, tNum === 2 ? "prep" : "speak");
  }
  render();
  if (state.viewMode === "list") {
    const target = filtered[nextIdx];
    if (target) {
      document.getElementById(`card-${questionUid(target)}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
}

els.randomTopicBtn?.addEventListener("click", pickRandomTopic);

els.shuffleBtn.addEventListener("click", () => {
  const src = getSourceQuestions();
  if (src.length === 0) return;
  const uids = src.map((q) => questionUid(q));
  for (let i = uids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [uids[i], uids[j]] = [uids[j], uids[i]];
  }
  state.shuffledOrder = uids;
  state.currentIndex = 0;
  state.listPage = 0;
  state.showDebrief = false;
  render();
});

function resetActiveAnswers() {
  stopSpeech();
  const questions = getSourceQuestions();
  const uids = questions.map((q) => questionUid(q));
  if (state.activeSection === "writing") {
    for (const uid of uids) {
      delete state.writingDrafts[uid];
      delete state.writingDone[uid];
    }
    saveJsonStorage(STORAGE_WRITING_DRAFTS_KEY, state.writingDrafts);
    saveJsonStorage(STORAGE_WRITING_DONE_KEY, state.writingDone);
  } else if (state.activeSection === "speaking") {
    for (const uid of uids) {
      delete state.speakingNotes[uid];
      delete state.speakingDone[uid];
    }
    saveJsonStorage(STORAGE_SPEAKING_NOTES_KEY, state.speakingNotes);
    saveJsonStorage(STORAGE_SPEAKING_DONE_KEY, state.speakingDone);
  } else {
    for (const q of questions) {
      const k = answerKey(q);
      delete state.answersByKey[k];
      delete state.answerMeta[k];
      state.wrongKeys.delete(k);
      state.retryingKeys.delete(k);
    }
    saveJsonStorage(STORAGE_ANSWERS_KEY, state.answersByKey);
    saveJsonStorage(STORAGE_ANSWER_META_KEY, state.answerMeta);
    state.streakByScope[currentScopeKey()] = 0;
  }
  if (state.user) {
    apiFetch("/api/progress/reset", {
      method: "POST",
      body: JSON.stringify({ section: state.activeSection, questionUids: uids }),
    }).catch(() => {});
  }
  state.currentIndex = 0;
  state.listPage = 0;
  state.showDebrief = false;
  render();
}

els.resetBtn.addEventListener("click", resetActiveAnswers);

els.openDebriefBtn.addEventListener("click", () => {
  state.showDebrief = !state.showDebrief;
  render();
});

els.caseGrid.addEventListener("click", (e) => {
  const pill = e.target.closest("[data-goto-idx]");
  if (!pill) return;
  stopSpeech();
  const idx = Number(pill.dataset.gotoIdx);
  state.currentIndex = idx;
  state.listPage = Math.floor(idx / LIST_PAGE_SIZE);
  state.showDebrief = false;
  render();
  if (state.viewMode === "list") {
    const filtered = getFilteredQuestions();
    const target = filtered[idx];
    if (target) {
      document.getElementById(`card-${questionUid(target)}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
});

els.quizStage.addEventListener("click", (e) => {
  const accentBtn = e.target.closest("[data-accent], [data-phrase]");
  if (accentBtn) {
    const uid = accentBtn.dataset.targetUid;
    const textToInsert = accentBtn.dataset.accent || accentBtn.dataset.phrase || "";
    const ta = els.quizStage.querySelector(
      `[data-writing-input="${CSS.escape(uid)}"], [data-speaking-input="${CSS.escape(uid)}"]`
    );
    if (ta && textToInsert) {
      const start = ta.selectionStart ?? ta.value.length;
      const end = ta.selectionEnd ?? ta.value.length;
      const needsSpace =
        accentBtn.hasAttribute("data-phrase") && start > 0 && !/\s$/.test(ta.value.slice(0, start));
      const ins = (needsSpace ? " " : "") + textToInsert;
      ta.value = ta.value.slice(0, start) + ins + ta.value.slice(end);
      ta.focus();
      ta.selectionStart = ta.selectionEnd = start + ins.length;
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    }
    return;
  }

  const doneBtn = e.target.closest("[data-toggle-writing-done]");
  if (doneBtn) {
    const uid = doneBtn.dataset.toggleWritingDone;
    if (state.writingDone[uid]) delete state.writingDone[uid];
    else state.writingDone[uid] = true;
    saveJsonStorage(STORAGE_WRITING_DONE_KEY, state.writingDone);
    const taskMatch = uid.match(/task(\d+)/);
    syncTaskProgress("writing", uid, taskMatch ? Number(taskMatch[1]) : 1, state.writingDrafts[uid] || "", Boolean(state.writingDone[uid]), true);
    render();
    return;
  }

  const clearBtn = e.target.closest("[data-clear-draft]");
  if (clearBtn) {
    const uid = clearBtn.dataset.clearDraft;
    delete state.writingDrafts[uid];
    saveJsonStorage(STORAGE_WRITING_DRAFTS_KEY, state.writingDrafts);
    const taskMatch = uid.match(/task(\d+)/);
    syncTaskProgress("writing", uid, taskMatch ? Number(taskMatch[1]) : 1, "", Boolean(state.writingDone[uid]), true);
    render();
    return;
  }

  const timerBtn = e.target.closest("[data-writing-timer]");
  if (timerBtn) {
    toggleWritingTimer(timerBtn.dataset.writingTimer);
    return;
  }

  const spDoneBtn = e.target.closest("[data-toggle-speaking-done]");
  if (spDoneBtn) {
    const uid = spDoneBtn.dataset.toggleSpeakingDone;
    if (state.speakingDone[uid]) delete state.speakingDone[uid];
    else state.speakingDone[uid] = true;
    saveJsonStorage(STORAGE_SPEAKING_DONE_KEY, state.speakingDone);
    const taskMatch = uid.match(/task(\d+)/);
    syncTaskProgress("speaking", uid, taskMatch ? Number(taskMatch[1]) : 1, state.speakingNotes[uid] || "", Boolean(state.speakingDone[uid]), true);
    render();
    return;
  }

  const spClearBtn = e.target.closest("[data-clear-speaking-notes]");
  if (spClearBtn) {
    const uid = spClearBtn.dataset.clearSpeakingNotes;
    delete state.speakingNotes[uid];
    saveJsonStorage(STORAGE_SPEAKING_NOTES_KEY, state.speakingNotes);
    const taskMatch = uid.match(/task(\d+)/);
    syncTaskProgress("speaking", uid, taskMatch ? Number(taskMatch[1]) : 1, "", Boolean(state.speakingDone[uid]), true);
    render();
    return;
  }

  const spPhaseBtn = e.target.closest("[data-speaking-phase]");
  if (spPhaseBtn) {
    const taskNum = Number(spPhaseBtn.dataset.speakingTask) || 2;
    resetSpeakingTimer(taskNum, spPhaseBtn.dataset.speakingPhase);
    render();
    return;
  }

  const spTimerBtn = e.target.closest("[data-speaking-timer]");
  if (spTimerBtn) {
    const taskNum = Number(spTimerBtn.dataset.speakingTask) || 1;
    toggleSpeakingTimer(spTimerBtn.dataset.speakingTimer, taskNum);
    return;
  }

  const optBtn = e.target.closest("[data-opt]");
  if (optBtn) {
    const filtered = getFilteredQuestions();
    const q = filtered.find((item) => questionUid(item) === optBtn.dataset.qid);
    if (q) selectOption(q, optBtn.dataset.opt);
    return;
  }

  const speakBtn = e.target.closest("[data-speak-id]");
  if (speakBtn) {
    const filtered = getFilteredQuestions();
    const q = filtered.find((item) => questionUid(item) === speakBtn.dataset.speakId);
    if (q) speakQuestionAudio(q);
    return;
  }

  const modelSummary = e.target.closest(".model-answer-box > summary");
  if (modelSummary) {
    const det = modelSummary.parentElement;
    const uid = det?.dataset?.modelDetails;
    if (uid) {
      if (det.open) state.openModelAnswers.delete(uid);
      else state.openModelAnswers.add(uid);
    }
    return;
  }

  const speakModelBtn = e.target.closest("[data-speak-model]");
  if (speakModelBtn) {
    const filtered = getFilteredQuestions();
    const q = filtered.find((item) => questionUid(item) === speakModelBtn.dataset.speakModel);
    if (q?.modelAnswer) {
      const modelUid = `${questionUid(q)}::model`;
      if (state.speakingId === modelUid) {
        stopSpeech();
        renderStage();
      } else if ("speechSynthesis" in window) {
        stopSpeech();
        const u = new SpeechSynthesisUtterance(q.modelAnswer);
        const voices = window.speechSynthesis.getVoices();
        const frVoice = voices.find((v) => v.lang.toLowerCase().startsWith("fr"));
        if (frVoice) u.voice = frVoice;
        u.lang = "fr-FR";
        u.rate = state.speechRate;
        u.onend = () => {
          state.speakingId = null;
          renderStage();
        };
        u.onerror = () => {
          state.speakingId = null;
          renderStage();
        };
        state.speakingId = modelUid;
        window.speechSynthesis.speak(u);
        renderStage();
      }
    }
    return;
  }

  const pageBtn = e.target.closest("[data-list-page]");
  if (pageBtn) {
    stopSpeech();
    state.listPage = Math.max(0, Number(pageBtn.dataset.listPage) || 0);
    renderStage();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const randomBtn = e.target.closest("[data-random-topic]");
  if (randomBtn) {
    pickRandomTopic();
    return;
  }

  const navBtn = e.target.closest("[data-nav]");
  if (navBtn) {
    stopSpeech();
    const action = navBtn.dataset.nav;
    if (action === "prev" && state.currentIndex > 0) {
      state.currentIndex -= 1;
    } else if (action === "next") {
      state.currentIndex += 1;
    } else if (action === "debrief") {
      state.showDebrief = true;
    }
    render();
    return;
  }

  if (e.target.id === "enable-all-levels-btn") {
    state.activeLevels = new Set(LEVELS);
    render();
    return;
  }

  if (e.target.id === "back-to-quiz-btn") {
    state.showDebrief = false;
    render();
    return;
  }

  if (e.target.id === "debrief-reset-btn") {
    resetActiveAnswers();
  }
});

els.quizStage.addEventListener("input", (e) => {
  const spTa = e.target.closest("[data-speaking-input]");
  if (spTa) {
    const uid = spTa.dataset.speakingInput;
    state.speakingNotes[uid] = spTa.value;
    saveJsonStorage(STORAGE_SPEAKING_NOTES_KEY, state.speakingNotes);
    const taskMatch = uid.match(/task(\d+)/);
    syncTaskProgress("speaking", uid, taskMatch ? Number(taskMatch[1]) : 1, spTa.value, Boolean(state.speakingDone[uid]), false);
    const words = countFrenchWords(spTa.value);
    const meter = document.getElementById(`speaking-meter-${uid}`);
    if (meter) {
      meter.textContent = `${words} words`;
    }
    if (state.activeSection === "speaking") {
      let notesCount = 0;
      for (const q of getFilteredQuestions()) {
        if ((state.speakingNotes[questionUid(q)] || "").trim()) notesCount += 1;
      }
      els.statStreak.textContent = String(notesCount);
    }
    return;
  }
  const ta = e.target.closest("[data-writing-input]");
  if (!ta) return;
  const uid = ta.dataset.writingInput;
  state.writingDrafts[uid] = ta.value;
  saveJsonStorage(STORAGE_WRITING_DRAFTS_KEY, state.writingDrafts);
  const taskMatch = uid.match(/task(\d+)/);
  syncTaskProgress("writing", uid, taskMatch ? Number(taskMatch[1]) : 1, ta.value, Boolean(state.writingDone[uid]), false);

  const words = countFrenchWords(ta.value);
  const wmin = Number(ta.dataset.wmin) || 60;
  const wmax = Number(ta.dataset.wmax) || 120;
  const meter = document.getElementById(`word-meter-${uid}`);
  if (meter) {
    meter.textContent = `${words} / ${wmin}–${wmax} words`;
    meter.className =
      words > wmax ? "word-meter over-range" : words >= wmin ? "word-meter in-range" : "word-meter";
  }
  if (state.activeSection === "writing") {
    els.statAccuracy.textContent = `${words} / ${wmin}–${wmax}`;
    let draftCount = 0;
    for (const q of getFilteredQuestions()) {
      if ((state.writingDrafts[questionUid(q)] || "").trim()) draftCount += 1;
    }
    els.statStreak.textContent = String(draftCount);
  }
});

els.quizStage.addEventListener("change", (e) => {
  if (e.target.matches("[data-speed-select]")) {
    state.speechRate = Number(e.target.value) || 1.0;
  }
});

window.addEventListener("keydown", (e) => {
  if (state.viewMode !== "focus" || state.showDebrief) return;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;

  const filtered = getFilteredQuestions();
  const q = filtered[state.currentIndex];
  if (!q) return;

  const upper = e.key.toUpperCase();
  const numMap = { "1": "A", "2": "B", "3": "C", "4": "D" };
  const chosenKey = ["A", "B", "C", "D"].includes(upper) ? upper : numMap[e.key];
  if (chosenKey) {
    selectOption(q, chosenKey);
    return;
  }

  if (e.key === "ArrowRight" && state.currentIndex < filtered.length - 1) {
    stopSpeech();
    state.currentIndex += 1;
    render();
  } else if (e.key === "ArrowLeft" && state.currentIndex > 0) {
    stopSpeech();
    state.currentIndex -= 1;
    render();
  }
});

function openAuthModal(tab = "login") {
  state.authModalOpen = true;
  state.authTab = tab;
  state.authError = "";
  els.authModal.classList.remove("hidden");
  els.authTabLogin.classList.toggle("active", tab === "login");
  els.authTabRegister.classList.toggle("active", tab === "register");
  els.authNameWrap.classList.toggle("hidden", tab !== "register");
  els.authSubmitBtn.textContent = tab === "register" ? "Create Account & Sync \u2192" : "Sign In \u2192";
  els.authErrorMsg.classList.add("hidden");
  els.authErrorMsg.textContent = "";
  els.authEmailInput.focus();
}

function closeAuthModal() {
  state.authModalOpen = false;
  els.authModal.classList.add("hidden");
}

els.navDashboardBtn.addEventListener("click", () => {
  state.showDashboard = !state.showDashboard;
  render();
});

els.authStatusBtn.addEventListener("click", () => {
  if (state.user) {
    state.showDashboard = true;
    render();
  } else {
    openAuthModal("login");
  }
});

els.toggleWrongBtn.addEventListener("click", () => {
  state.retryWrongOnly = !state.retryWrongOnly;
  state.retryingKeys = new Set();
  state.currentIndex = 0;
  state.listPage = 0;
  state.showDebrief = false;
  render();
});

els.closeAuthModalBtn.addEventListener("click", closeAuthModal);
els.authModal.addEventListener("click", (e) => {
  if (e.target === els.authModal) closeAuthModal();
});
els.authTabLogin.addEventListener("click", () => openAuthModal("login"));
els.authTabRegister.addEventListener("click", () => openAuthModal("register"));
els.landingLoginBtn?.addEventListener("click", () => openAuthModal("login"));
els.landingCtaLogin?.addEventListener("click", () => openAuthModal("login"));
els.landingRegisterBtn?.addEventListener("click", () => openAuthModal("register"));
els.landingCtaRegister?.addEventListener("click", () => openAuthModal("register"));

els.authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = els.authEmailInput.value.trim();
  const password = els.authPasswordInput.value;
  const displayName = els.authNameInput.value.trim();
  els.authErrorMsg.classList.add("hidden");
  els.authSubmitBtn.disabled = true;
  try {
    const endpoint = state.authTab === "register" ? "/api/auth/register" : "/api/auth/login";
    const body =
      state.authTab === "register"
        ? { email, password, displayName, localSync: buildLocalSyncPayload() }
        : { email, password };
    const data = await apiFetch(endpoint, { method: "POST", body: JSON.stringify(body) });
    state.user = data.user;
    if (data.siteSettings) state.siteSettings = data.siteSettings;
    closeAuthModal();
    els.authPasswordInput.value = "";
    await loadAuthenticatedApp(data.progress || null);
  } catch (err) {
    els.authErrorMsg.textContent = err.message || "Authentication failed.";
    els.authErrorMsg.classList.remove("hidden");
  } finally {
    els.authSubmitBtn.disabled = false;
  }
});

els.dashboardPanel.addEventListener("click", async (e) => {
  if (e.target.id === "close-dashboard-btn") {
    state.showDashboard = false;
    render();
    return;
  }
  if (e.target.id === "dash-signin-btn") {
    openAuthModal("login");
    return;
  }
  if (e.target.id === "dash-logout-btn") {
    clearTimeout(resumeSaveTimer);
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    stopSpeech();
    state.user = null;
    state.showDashboard = false;
    state.showAdmin = false;
    state.adminData = null;
    state.catalog = [];
    state.loadedTests.clear();
    state.activeTestId = null;
    syncAuthGateView();
    return;
  }
  const resumeBtn = e.target.closest("[data-dash-resume]");
  if (resumeBtn) {
    const sec = resumeBtn.dataset.dashResume;
    state.showDashboard = false;
    state.retryWrongOnly = false;
    await switchSection(sec);
    render();
    return;
  }
  const retryBtn = e.target.closest("[data-dash-retry-wrong]");
  if (retryBtn) {
    const sec = retryBtn.dataset.dashRetryWrong;
    state.showDashboard = false;
    state.activeSection = sec;
    state.practiceMode = "level";
    state.retryWrongOnly = true;
    state.retryingKeys = new Set();
    state.currentIndex = 0;
    state.listPage = 0;
    state.showDebrief = false;
    render();
    await ensureAllTestsForSection(sec);
    render();
  }
});

window.addEventListener("beforeunload", flushResumeBeacon);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") flushResumeBeacon();
});

function openAdminUserModal(userObj = null) {
  if (!els.adminUserModal) return;
  const isEdit = Boolean(userObj);
  els.adminUserModalTitle.textContent = isEdit ? "EDIT USER & PASSWORD" : "CREATE NEW USER";
  els.adminUserIdInput.value = isEdit ? String(userObj.id) : "";
  els.adminUserNameInput.value = isEdit ? userObj.displayName || "" : "";
  els.adminUserEmailInput.value = isEdit ? userObj.email || "" : "";
  els.adminUserRoleInput.value = isEdit ? userObj.role || "user" : "user";
  els.adminUserActiveInput.value = isEdit ? (userObj.isActive ? "1" : "0") : "1";
  els.adminUserPwInput.value = "";
  els.adminUserPwInput.required = !isEdit;
  els.adminUserPwLabel.textContent = isEdit
    ? "New Password (leave blank to keep current)"
    : "Password (at least 6 characters)";
  els.adminUserSubmitBtn.textContent = isEdit ? "Save User \u2192" : "Create User \u2192";
  els.adminUserErrorMsg.classList.add("hidden");
  els.adminUserModal.classList.remove("hidden");
  els.adminUserNameInput.focus();
}

function closeAdminUserModal() {
  els.adminUserModal?.classList.add("hidden");
}

els.navAdminBtn?.addEventListener("click", () => {
  if (state.user?.role !== "superadmin") return;
  state.showAdmin = !state.showAdmin;
  if (state.showAdmin) {
    state.showDashboard = false;
    loadAdminOverview().catch((err) => {
      state.loadError = err.message;
      render();
    });
  }
  render();
});

els.closeAdminUserModalBtn?.addEventListener("click", closeAdminUserModal);
els.adminUserModal?.addEventListener("click", (e) => {
  if (e.target === els.adminUserModal) closeAdminUserModal();
});

els.adminUserForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const userId = Number(els.adminUserIdInput.value || 0);
  const isEdit = userId > 0;
  els.adminUserErrorMsg.classList.add("hidden");
  els.adminUserSubmitBtn.disabled = true;
  try {
    const payload = {
      userId,
      displayName: els.adminUserNameInput.value.trim(),
      email: els.adminUserEmailInput.value.trim(),
      role: els.adminUserRoleInput.value,
      isActive: els.adminUserActiveInput.value === "1",
    };
    const pw = els.adminUserPwInput.value;
    if (isEdit) {
      if (pw) payload.newPassword = pw;
    } else {
      payload.password = pw;
    }
    const data = await apiFetch(isEdit ? "/api/admin/users/update" : "/api/admin/users/create", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    state.adminData = data;
    closeAdminUserModal();
    renderAdminPanel();
  } catch (err) {
    els.adminUserErrorMsg.textContent = err.message || "Failed to save user.";
    els.adminUserErrorMsg.classList.remove("hidden");
  } finally {
    els.adminUserSubmitBtn.disabled = false;
  }
});

els.adminPanel?.addEventListener("input", (e) => {
  if (e.target.id === "admin-user-search") {
    state.adminSearch = e.target.value;
    renderAdminPanel();
    const el = document.getElementById("admin-user-search");
    if (el) {
      el.focus();
      el.selectionStart = el.selectionEnd = el.value.length;
    }
  }
});

els.adminPanel?.addEventListener("submit", async (e) => {
  if (e.target.id !== "admin-settings-form") return;
  e.preventDefault();
  const banner = document.getElementById("admin-banner-input")?.value || "";
  const regOpen = state.adminData?.siteSettings?.registrationOpen ?? state.siteSettings.registrationOpen;
  const data = await apiFetch("/api/admin/settings", {
    method: "POST",
    body: JSON.stringify({ registrationOpen: regOpen, maintenanceBanner: banner }),
  });
  state.adminData = data;
  if (data.siteSettings) {
    state.siteSettings = data.siteSettings;
    renderSiteBanners();
  }
  renderAdminPanel();
});

els.adminPanel?.addEventListener("click", async (e) => {
  if (e.target.id === "close-admin-btn") {
    state.showAdmin = false;
    render();
    return;
  }
  if (e.target.id === "admin-refresh-btn") {
    await loadAdminOverview();
    return;
  }
  if (e.target.id === "admin-add-user-btn") {
    openAdminUserModal(null);
    return;
  }
  if (e.target.id === "admin-reg-toggle-btn") {
    const curOpen = state.adminData?.siteSettings?.registrationOpen ?? state.siteSettings.registrationOpen;
    const banner = document.getElementById("admin-banner-input")?.value || "";
    const data = await apiFetch("/api/admin/settings", {
      method: "POST",
      body: JSON.stringify({ registrationOpen: !curOpen, maintenanceBanner: banner }),
    });
    state.adminData = data;
    if (data.siteSettings) {
      state.siteSettings = data.siteSettings;
      renderSiteBanners();
    }
    renderAdminPanel();
    return;
  }
  const editBtn = e.target.closest("[data-admin-edit-user]");
  if (editBtn) {
    const uid = Number(editBtn.dataset.adminEditUser);
    const target = (state.adminData?.users || []).find((u) => u.id === uid);
    if (target) openAdminUserModal(target);
    return;
  }
  const resetBtn = e.target.closest("[data-admin-reset-user]");
  if (resetBtn) {
    const uid = Number(resetBtn.dataset.adminResetUser);
    const data = await apiFetch("/api/admin/users/reset-progress", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    state.adminData = data;
    renderAdminPanel();
    return;
  }
  const delBtn = e.target.closest("[data-admin-delete-user]");
  if (delBtn) {
    const uid = Number(delBtn.dataset.adminDeleteUser);
    const data = await apiFetch("/api/admin/users/delete", {
      method: "POST",
      body: JSON.stringify({ userId: uid }),
    });
    state.adminData = data;
    renderAdminPanel();
  }
});

initCatalog();
