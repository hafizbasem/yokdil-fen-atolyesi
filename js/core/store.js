window.Yokdil = window.Yokdil || {};

/**
 * Central Reactive Store v3 — Student's Complete Study Engine
 */
window.Yokdil.Store = (function () {
  const STORAGE_KEY = "yokdil_studio_v4";

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  const state = {
    importedQuestions: [],
    cloudQuestions: [],    // Live questions pushed by Yönetici from Firestore
    cloudOverrides: {},    // Live edits / hide flags for built-in questions
    examHistory: [],       // Live Mini Deneme history from Firestore
    examStartedAt: 0,
    answers: {},           // { [qId]: { chosen, revealed, status: 'ok'|'err'|'peek', updatedAt } }
    eliminated: {},        // { [qId]: ['A','D'] }
    clueLevel: {},         // { [qId]: 0 | 1 (spotlight+clue) | 2 (+50/50 eliminate) }
    allReasonsOpen: {},    // { [qId]: true }
    translationOpen: {},   // { [qId]: true }
    collapsedHints: {},    // { [qId]: true }
    gapToggled: {},        // { [qId]: true }
    bookmarks: {},         // { [qId]: true }
    notes: {},             // { [qId]: "Öğrencinin notu..." }
    highlights: {},        // { [qId]: [wordIndex, ...] }
    mistakeBox: {},        // { [qId]: 2 | 1 } -> graduates when reaches 0
    vocabDeck: [],         // [{ en, tr, pos, savedAt }]
    dailyCounts: {},       // { "YYYY-MM-DD": count }
    catTimes: {},          // { [category]: { totalSec, count } }
    seenNoteVersion: "",
    seenWhatsNew: "",
    customSessionIds: null,// null or Array<qId> (e.g. Bugünkü Dersin / Zayıf Konu)
    customSessionTitle: "",

    // Modes & Navigation
    page: "home",          // desktop/tablet: 'home' | 'solve' | 'vocab' | 'guide' | 'summary'
    mobileTab: "home",     // mobile: 'home' | 'solve' | 'optical' | 'studio'
    mode: "focus",         // desktop: 'focus' | 'booklet'
    examMode: false,       // Mini Deneme (cevaplar gizli, bitince YÖKDİL puanı)
    examFinished: false,
    examChoices: {},       // { [qId]: 'A'..'E' }
    scratchOn: false,
    scratchPen: "rose",
    mobileSplitOpen: true, // Split-Reader on mobile for passages
    tabletFlip: false,     // Left/Right hand pane flip on landscape tablet

    // Filters
    sourceFilter: "Tümü",
    category: "Tümü",
    opticalFilter: "Tümü", // Tümü | Boş | Tekrar | İşaretli
    currentIndex: 0,

    // Preferences
    theme: "paper",        // 'paper' (Gül & Fildişi) | 'lavender' (Lavanta Sis) | 'ink' (Gece Lavanta)
    fontScale: "md",       // 'sm' | 'md' | 'lg'
    deviceOverride: "auto",// 'auto' | 'mobile' | 'tablet' | 'desktop'
    autoNext: false,
    soundOn: true,
    hapticsOn: true,
    wakeLockOn: false,
    elapsedSec: 0,
    timerRunning: false,
    pomodoroOn: false,
    pomodoroLeft: 1500,    // 25 min
    slideDir: "",
    qOpenedAt: Date.now()
  };

  let timerHandle = null;
  const listeners = new Set();

  function notify() { listeners.forEach(fn => fn(state)); }
  function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

  function load() {
    try {
      const qs = new URLSearchParams(window.location.search);
      const urlView = qs.get("view");
      if (["desktop", "tablet", "mobile", "auto"].includes(urlView)) state.deviceOverride = urlView;

      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("yokdil_fen_studio_v3");
      if (!raw) return;
      const s = JSON.parse(raw);
      const copyKeys = [
        "importedQuestions", "answers", "eliminated", "bookmarks", "notes", "highlights",
        "mistakeBox", "vocabDeck", "dailyCounts", "catTimes", "seenNoteVersion", "seenWhatsNew",
        "mode", "theme", "fontScale", "autoNext", "soundOn", "hapticsOn", "tabletFlip", "elapsedSec"
      ];
      copyKeys.forEach(k => { if (s[k] !== undefined) state[k] = s[k]; });
    } catch (e) {}
  }

  function exportFullSnapshot() {
    return {
      version: 3,
      exportedAt: new Date().toISOString(),
      importedQuestions: state.importedQuestions,
      answers: state.answers,
      eliminated: state.eliminated,
      bookmarks: state.bookmarks,
      notes: state.notes,
      highlights: state.highlights,
      mistakeBox: state.mistakeBox,
      vocabDeck: state.vocabDeck,
      dailyCounts: state.dailyCounts,
      catTimes: state.catTimes,
      seenNoteVersion: state.seenNoteVersion,
      seenWhatsNew: state.seenWhatsNew,
      mode: state.mode,
      theme: state.theme,
      fontScale: state.fontScale,
      autoNext: state.autoNext,
      soundOn: state.soundOn,
      hapticsOn: state.hapticsOn,
      tabletFlip: state.tabletFlip,
      elapsedSec: state.elapsedSec
    };
  }

  function saveLocalOnly() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(exportFullSnapshot())); } catch (e) {}
  }

  function save() {
    saveLocalOnly();
    if (window.Yokdil.Cloud && typeof window.Yokdil.Cloud.schedulePush === "function") {
      window.Yokdil.Cloud.schedulePush(false);
    }
  }

  function setCloudQuestions(list) {
    state.cloudQuestions = Array.isArray(list) ? list : [];
    notify();
  }

  function setCloudOverrides(map) {
    state.cloudOverrides = map && typeof map === "object" ? map : {};
    notify();
  }

  function setExamHistory(list) {
    state.examHistory = Array.isArray(list) ? list : [];
    notify();
  }

  function resolveDevice() {
    if (state.deviceOverride !== "auto") return state.deviceOverride;
    const w = window.innerWidth;
    if (w < 600) return "mobile";
    if (w < 1150) return "tablet";
    return "desktop";
  }

  function normalizeQuestion(q) {
    const cfgSrc = (window.Yokdil.STUDIO_CONFIG && window.Yokdil.STUDIO_CONFIG.SOURCES) || {};
    const sid = q.sourceId || q.examCode || "imported";
    const meta = cfgSrc[sid] || {};
    return {
      ...q,
      sourceId: sid,
      sourceLabel: meta.label || q.sourceLabel || q.examCode || "Yüklenen PDF",
      sourceType: meta.type || q.sourceType || "Resmi ÖSYM",
      sourceUrl: q.sourceUrl || meta.url || "https://www.osym.gov.tr/SinavGrubu/Index/12",
      sourceUrlLabel: meta.urlLabel || "osym.gov.tr"
    };
  }

  function getAllQuestions() {
    const sets = window.Yokdil.QUESTION_SETS || [];
    const overrides = state.cloudOverrides || {};
    const applyOverride = (q) => {
      const ov = overrides[q.id];
      if (!ov) return q;
      if (ov.hidden) return null;
      return {
        ...q,
        ...ov,
        options: ov.options ? { ...q.options, ...ov.options } : q.options,
        optionReasons: ov.optionReasons ? { ...(q.optionReasons || {}), ...ov.optionReasons } : q.optionReasons
      };
    };

    const hiddenSrcs = new Set((window.Yokdil.STUDIO_CONFIG && window.Yokdil.STUDIO_CONFIG.hiddenSources) || []);
    const base = [];
    sets.forEach(arr => {
      if (Array.isArray(arr)) arr.forEach(q => {
        const merged = applyOverride(normalizeQuestion(q));
        if (merged && !hiddenSrcs.has(merged.sourceId)) base.push(merged);
      });
    });
    const seen = new Set(base.map(q => q.id));
    (state.cloudQuestions || []).forEach(q => {
      const norm = normalizeQuestion(q);
      if (norm && norm.id && !norm.hidden && !hiddenSrcs.has(norm.sourceId) && !seen.has(norm.id)) {
        base.push(norm);
        seen.add(norm.id);
      }
    });
    const extra = (state.importedQuestions || []).map(normalizeQuestion).filter(q => !seen.has(q.id) && !hiddenSrcs.has(q.sourceId));
    return [...base, ...extra];
  }

  function getSources() {
    const all = getAllQuestions();
    const cfgSrc = (window.Yokdil.STUDIO_CONFIG && window.Yokdil.STUDIO_CONFIG.SOURCES) || {};
    const map = new Map();
    all.forEach(q => {
      if (!map.has(q.sourceId)) {
        const meta = cfgSrc[q.sourceId] || {};
        map.set(q.sourceId, {
          id: q.sourceId,
          label: meta.label || q.sourceLabel,
          shortLabel: meta.shortLabel || q.sourceLabel,
          type: meta.type || q.sourceType,
          url: meta.url || q.sourceUrl,
          urlLabel: meta.urlLabel || q.sourceUrlLabel,
          description: meta.description || "İçe aktarılan ÖSYM YÖKDİL soru kitapçığı.",
          count: 0, done: 0, ok: 0
        });
      }
      const e = map.get(q.sourceId);
      e.count++;
      const r = state.answers[q.id];
      if (r && r.revealed) { e.done++; if (r.status === "ok") e.ok++; }
    });
    return Array.from(map.values()).map(s => ({
      ...s,
      pctDone: s.count ? Math.round((s.done / s.count) * 100) : 0
    }));
  }

  function getCategoriesForActiveSource() {
    const all = getAllQuestions();
    const inSrc = all.filter(q => state.sourceFilter === "Tümü" || q.sourceId === state.sourceFilter);
    const names = ["Tümü", ...Array.from(new Set(inSrc.map(q => q.category)))];
    const mistakeCnt = inSrc.filter(q => (state.mistakeBox[q.id] || 0) > 0 || state.answers[q.id]?.status === "err").length;
    const bmCnt = inSrc.filter(q => state.bookmarks[q.id]).length;
    if (mistakeCnt > 0) names.push("Tekrar Kutusu");
    if (bmCnt > 0) names.push("★ İşaretliler");
    return names.map(name => ({
      name,
      count: name === "Tümü" ? inSrc.length
        : name === "Tekrar Kutusu" ? mistakeCnt
        : name === "★ İşaretliler" ? bmCnt
        : inSrc.filter(q => q.category === name).length
    }));
  }

  function getFilteredQuestions() {
    const all = getAllQuestions();
    if (Array.isArray(state.customSessionIds) && state.customSessionIds.length) {
      const byId = new Map(all.map(q => [q.id, q]));
      const sessionList = state.customSessionIds.map(id => byId.get(id)).filter(Boolean);
      if (state.currentIndex >= sessionList.length) state.currentIndex = Math.max(0, sessionList.length - 1);
      return sessionList;
    }

    const srcSet = new Set(all.map(q => q.sourceId));
    if (state.sourceFilter !== "Tümü" && !srcSet.has(state.sourceFilter)) state.sourceFilter = "Tümü";

    const list = all.filter(q => {
      if (state.sourceFilter !== "Tümü" && q.sourceId !== state.sourceFilter) return false;
      if (state.category === "Tekrar Kutusu") return (state.mistakeBox[q.id] || 0) > 0 || state.answers[q.id]?.status === "err";
      if (state.category === "★ İşaretliler") return Boolean(state.bookmarks[q.id]);
      if (state.category !== "Tümü" && q.category !== state.category) return false;
      return true;
    });
    if (state.currentIndex >= list.length) state.currentIndex = Math.max(0, list.length - 1);
    return list;
  }

  function getStats(list) {
    let ok = 0, err = 0, peek = 0;
    const byCat = {};
    list.forEach(q => {
      if (!byCat[q.category]) byCat[q.category] = { total: 0, ok: 0, done: 0 };
      byCat[q.category].total++;
      const r = state.answers[q.id];
      if (r && r.revealed) {
        byCat[q.category].done++;
        if (r.status === "ok") { ok++; byCat[q.category].ok++; }
        else if (r.status === "err") err++;
        else peek++;
      }
    });
    const total = list.length;
    const done = ok + err + peek;
    const pct = total ? Math.round((ok / total) * 100) : 0;
    const answeredPct = done ? Math.round((ok / done) * 100) : 0;
    const estYokdil = done ? Math.min(100, +(answeredPct).toFixed(1)) : 0;
    return { total, ok, err, peek, done, pct, answeredPct, estYokdil, byCat };
  }

  function getLast7Days() {
    const out = [];
    const goal = (window.Yokdil.STUDIO_CONFIG && window.Yokdil.STUDIO_CONFIG.dailyGoal) || 10;
    const daysTr = ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const cnt = state.dailyCounts[key] || 0;
      out.push({ key, label: daysTr[d.getDay()], count: cnt, hit: cnt >= goal, isToday: i === 0 });
    }
    return out;
  }

  function getTodayCount() {
    return state.dailyCounts[todayKey()] || 0;
  }

  function getWeakestCategory() {
    const all = getAllQuestions();
    const stats = getStats(all);
    let weakest = null, worstScore = 2;
    Object.entries(stats.byCat).forEach(([cat, d]) => {
      if (d.done > 0) {
        const rate = d.ok / d.done;
        if (rate < worstScore) { worstScore = rate; weakest = cat; }
      }
    });
    return weakest || "Çeviri";
  }

  function formatTime(sec) {
    return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  }

  function startTimerIfNeeded() {
    if (state.timerRunning) return;
    state.timerRunning = true;
    clearInterval(timerHandle);
    timerHandle = setInterval(() => {
      state.elapsedSec++;
      if (state.pomodoroOn && state.pomodoroLeft > 0) state.pomodoroLeft--;
      document.querySelectorAll("[data-timer-display]").forEach(el => {
        el.textContent = state.pomodoroOn ? formatTime(state.pomodoroLeft) : formatTime(state.elapsedSec);
      });
      if (state.elapsedSec % 15 === 0) save();
    }, 1000);
  }

  function toggleTimer() {
    if (state.timerRunning) {
      state.timerRunning = false;
      clearInterval(timerHandle);
      return false;
    }
    startTimerIfNeeded();
    return true;
  }

  function recordSolveTime(cat) {
    const delta = Math.min(300, Math.max(3, Math.round((Date.now() - state.qOpenedAt) / 1000)));
    if (!state.catTimes[cat]) state.catTimes[cat] = { totalSec: 0, count: 0 };
    state.catTimes[cat].totalSec += delta;
    state.catTimes[cat].count += 1;
    state.qOpenedAt = Date.now();
  }

  function bumpTodayCount() {
    const k = todayKey();
    const prev = state.dailyCounts[k] || 0;
    state.dailyCounts[k] = prev + 1;
    const goal = (window.Yokdil.STUDIO_CONFIG && window.Yokdil.STUDIO_CONFIG.dailyGoal) || 10;
    return prev < goal && state.dailyCounts[k] >= goal;
  }

  function feedback(kind) {
    window.Yokdil.Haptics.feedback(kind, { hapticsOn: state.hapticsOn, soundOn: state.soundOn });
  }

  function selectOption(qid, opt) {
    const q = getAllQuestions().find(x => x.id === qid);
    if (!q) return null;
    startTimerIfNeeded();

    // Mini Deneme (Exam Simulation) Mode: record choice without revealing!
    if (state.examMode && !state.examFinished) {
      state.examChoices[qid] = opt;
      feedback("click");
      save();
      notify();
      return "exam";
    }

    if (state.answers[qid]?.revealed) return null;
    const isOk = opt === q.answer;
    const secSpent = Math.min(300, Math.max(1, Math.round((Date.now() - state.qOpenedAt) / 1000)));
    state.answers[qid] = { chosen: opt, revealed: true, status: isOk ? "ok" : "err", updatedAt: Date.now() };
    delete state.gapToggled[qid];
    recordSolveTime(q.category);

    // Mistake Box Spaced Repetition
    if (!isOk) {
      state.mistakeBox[qid] = 2; // Must solve correctly twice to graduate!
    } else if (state.mistakeBox[qid]) {
      state.mistakeBox[qid] = Math.max(0, state.mistakeBox[qid] - 1);
      if (state.mistakeBox[qid] === 0) delete state.mistakeBox[qid];
    }

    const hitGoal = bumpTodayCount();
    feedback(hitGoal ? "goal" : (isOk ? "ok" : "err"));
    save();
    if (window.Yokdil.Cloud && typeof window.Yokdil.Cloud.logEvent === "function") {
      window.Yokdil.Cloud.logEvent({
        type: "answer",
        qid: q.id,
        qLabel: `${q.sourceLabel || q.examCode || ""} · Soru ${q.num}`,
        category: q.category,
        chosen: opt,
        correct: q.answer,
        status: isOk ? "ok" : "err",
        secSpent
      });
    }
    notify();

    if (state.autoNext && state.mode === "focus" && state.page === "solve") {
      const list = getFilteredQuestions();
      if (state.currentIndex < list.length - 1) {
        setTimeout(() => {
          if (state.page === "solve" && !state.examMode) {
            state.slideDir = "slide-next";
            state.currentIndex++;
            state.qOpenedAt = Date.now();
            notify();
          }
        }, isOk ? 1150 : 2500);
      }
    }
    return { isOk, hitGoal };
  }

  function finishExamMode() {
    const list = getFilteredQuestions();
    let okCount = 0, errCount = 0, blankCount = 0;
    list.forEach(q => {
      const chosen = state.examChoices[q.id] || null;
      const status = chosen ? (chosen === q.answer ? "ok" : "err") : "peek";
      if (status === "ok") okCount++;
      else if (status === "err") errCount++;
      else blankCount++;
      state.answers[q.id] = { chosen, revealed: true, status, updatedAt: Date.now() };
      if (status === "err") state.mistakeBox[q.id] = 2;
    });
    const total = Math.max(1, list.length);
    const score = Math.round((okCount / total) * 100);
    const durationSec = state.examStartedAt ? Math.max(5, Math.round((Date.now() - state.examStartedAt) / 1000)) : 0;
    const sources = getSources();
    const srcObj = sources.find(s => s.id === state.sourceFilter);
    const srcLabel = srcObj ? srcObj.shortLabel : (state.sourceFilter === "Tümü" ? "Karma Mini Deneme" : state.sourceFilter);

    state.examFinished = true;
    feedback("goal");
    save();
    if (window.Yokdil.Cloud) {
      if (typeof window.Yokdil.Cloud.saveExamResult === "function") {
        window.Yokdil.Cloud.saveExamResult({ sourceLabel: srcLabel, total: list.length, ok: okCount, err: errCount, blank: blankCount, score, durationSec });
      }
      if (typeof window.Yokdil.Cloud.logEvent === "function") {
        window.Yokdil.Cloud.logEvent({
          type: "exam_finish",
          detail: `Mini Deneme (${srcLabel}): ${okCount}/${list.length} doğru · Puan: ${score}`
        });
      }
    }
    notify();
  }

  function startMiniExam(sourceId) {
    state.customSessionIds = null;
    state.customSessionTitle = "";
    state.sourceFilter = sourceId || state.sourceFilter || "Tümü";
    state.category = "Tümü";
    state.examMode = true;
    state.examFinished = false;
    state.examChoices = {};
    state.examStartedAt = Date.now();
    state.currentIndex = 0;
    state.page = "solve";
    state.mobileTab = "solve";
    state.qOpenedAt = Date.now();
    startTimerIfNeeded();
    feedback("click");
    notify();
  }

  function exitExamMode() {
    state.examMode = false;
    state.examFinished = false;
    state.examChoices = {};
    notify();
  }

  function startDailyLesson() {
    const all = getAllQuestions();
    const picked = [];
    const addUnique = (arr, limit) => {
      for (const q of arr) {
        if (picked.length >= 12) break;
        if (!picked.includes(q.id)) {
          picked.push(q.id);
          if (--limit <= 0) break;
        }
      }
    };
    // 1) Up to 3 due mistakes from Tekrar Kutusu
    const mistakes = all.filter(q => (state.mistakeBox[q.id] || 0) > 0);
    addUnique(mistakes, 3);
    // 2) Up to 5 unseen official ÖSYM questions
    const unseenOfficial = all.filter(q => !state.answers[q.id]?.revealed && (q.sourceType === "Resmi ÖSYM" || q.sourceType === "Çıkmış Soru"));
    addUnique(unseenOfficial, 5);
    // 3) Up to 4 from weakest category or remaining unseen
    const weakCat = getWeakestCategory();
    addUnique(all.filter(q => q.category === weakCat && !state.answers[q.id]?.revealed), 4);
    addUnique(all.filter(q => !state.answers[q.id]?.revealed), 12);
    addUnique(all, 12);

    // Clear previous answers on mistake items inside today's lesson so Öğrenci can actually re-solve them!
    mistakes.slice(0, 3).forEach(q => { delete state.answers[q.id]; delete state.eliminated[q.id]; delete state.clueLevel[q.id]; });

    state.customSessionIds = picked;
    state.customSessionTitle = "Bugünkü Dersin";
    state.examMode = false;
    state.currentIndex = 0;
    state.page = "solve";
    state.mobileTab = "solve";
    state.qOpenedAt = Date.now();
    feedback("click");
    save();
    notify();
  }

  function startWeakestDrill() {
    const weakCat = getWeakestCategory();
    const all = getAllQuestions();
    const pool = all.filter(q => q.category === weakCat).slice(0, 5);
    pool.forEach(q => { delete state.answers[q.id]; delete state.eliminated[q.id]; delete state.clueLevel[q.id]; });
    state.customSessionIds = pool.map(q => q.id);
    state.customSessionTitle = `Odak: ${weakCat}`;
    state.examMode = false;
    state.currentIndex = 0;
    state.page = "solve";
    state.mobileTab = "solve";
    state.qOpenedAt = Date.now();
    feedback("click");
    notify();
  }

  function startCustomMission() {
    const m = window.Yokdil.STUDIO_CONFIG && window.Yokdil.STUDIO_CONFIG.customMission;
    if (!m || !m.active) return startDailyLesson();
    const all = getAllQuestions();
    const pool = all.filter(q => {
      if (m.sourceId && m.sourceId !== "Tümü" && q.sourceId !== m.sourceId) return false;
      if (m.category && m.category !== "Tümü" && q.category !== m.category) return false;
      return true;
    });
    const unseen = pool.filter(q => !state.answers[q.id]?.revealed);
    const lim = Math.max(1, Math.min(40, Number(m.count) || 8));
    const chosen = (unseen.length >= lim ? unseen : [...unseen, ...pool.filter(q => state.answers[q.id]?.revealed)]).slice(0, lim);
    if (!chosen.length) return startDailyLesson();
    state.customSessionIds = chosen.map(q => q.id);
    state.customSessionTitle = m.title || "Özel Çalışma Görevi";
    state.examMode = false;
    state.currentIndex = 0;
    state.page = "solve";
    state.mobileTab = "solve";
    state.qOpenedAt = Date.now();
    feedback("click");
    notify();
    if (window.Yokdil.Cloud && window.Yokdil.Cloud.pingPresence) window.Yokdil.Cloud.pingPresence();
  }

  // 2-Stage Progressive Hint: Level 1 = Bağlam Işığı + Clue, Level 2 = 50/50 Auto-Eliminate 2 distractors
  function advanceClue(qid) {
    if (state.answers[qid]?.revealed) return 0;
    const cur = state.clueLevel[qid] || 0;
    const q = getAllQuestions().find(x => x.id === qid);
    if (cur === 0) {
      state.clueLevel[qid] = 1;
      feedback("click");
      if (window.Yokdil.Cloud && window.Yokdil.Cloud.logEvent) {
        window.Yokdil.Cloud.logEvent({ type: "clue", qid, qLabel: q ? `${q.sourceLabel} · Soru ${q.num}` : qid, category: q?.category, detail: "Bağlam Işığı (1/2) açtı" });
      }
      notify();
      return 1;
    }
    if (cur === 1) {
      if (q) {
        const wrongs = ["A", "B", "C", "D", "E"].filter(k => k !== q.answer && q.options[k] !== undefined);
        const existing = new Set(state.eliminated[qid] || []);
        let added = 0;
        for (const w of wrongs) {
          if (!existing.has(w) && added < 2) { existing.add(w); added++; }
        }
        state.eliminated[qid] = Array.from(existing);
      }
      state.clueLevel[qid] = 2;
      feedback("strike");
      save();
      if (window.Yokdil.Cloud && window.Yokdil.Cloud.logEvent) {
        window.Yokdil.Cloud.logEvent({ type: "clue", qid, qLabel: q ? `${q.sourceLabel} · Soru ${q.num}` : qid, category: q?.category, detail: "50/50 (2/2) kullandı" });
      }
      notify();
      return 2;
    }
    state.clueLevel[qid] = 0;
    notify();
    return 0;
  }

  function revealAnswer(qid) {
    if (state.answers[qid]?.revealed) return;
    startTimerIfNeeded();
    const q = getAllQuestions().find(x => x.id === qid);
    state.answers[qid] = { chosen: null, revealed: true, status: "peek", updatedAt: Date.now() };
    delete state.gapToggled[qid];
    feedback("click");
    save();
    if (window.Yokdil.Cloud && window.Yokdil.Cloud.logEvent) {
      window.Yokdil.Cloud.logEvent({ type: "answer", qid, qLabel: q ? `${q.sourceLabel} · Soru ${q.num}` : qid, category: q?.category, correct: q?.answer, status: "peek", detail: "Cevaba bakıp geçti" });
    }
    notify();
  }

  function toggleEliminate(qid, opt) {
    if (state.answers[qid]?.revealed) return;
    const arr = state.eliminated[qid] || [];
    const idx = arr.indexOf(opt);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(opt);
    state.eliminated[qid] = arr;
    feedback("strike");
    save();
    notify();
  }

  function toggleBookmark(qid) {
    if (state.bookmarks[qid]) delete state.bookmarks[qid];
    else state.bookmarks[qid] = true;
    const on = Boolean(state.bookmarks[qid]);
    feedback("click");
    save();
    if (on && window.Yokdil.Cloud && window.Yokdil.Cloud.logEvent) {
      const q = getAllQuestions().find(x => x.id === qid);
      window.Yokdil.Cloud.logEvent({ type: "bookmark", qid, qLabel: q ? `${q.sourceLabel} · Soru ${q.num}` : qid, detail: "★ İşaretliler'e ekledi" });
    }
    notify();
    return on;
  }

  function saveNote(qid, text) {
    const clean = String(text || "").trim();
    if (!clean) delete state.notes[qid];
    else state.notes[qid] = clean;
    save();
    if (clean && window.Yokdil.Cloud && typeof window.Yokdil.Cloud.logEvent === "function") {
      window.Yokdil.Cloud.logEvent({ type: "note", qid, detail: clean.slice(0, 180) });
    }
  }

  function togglePassageHighlight(qid, wordIdx) {
    const arr = state.highlights[qid] || [];
    const i = arr.indexOf(wordIdx);
    if (i >= 0) arr.splice(i, 1);
    else arr.push(wordIdx);
    state.highlights[qid] = arr;
    feedback("strike");
    save();
    notify();
  }

  function saveVocabWord(en, tr, pos) {
    const low = en.toLowerCase();
    const exists = state.vocabDeck.some(x => x.en.toLowerCase() === low);
    if (!exists) {
      state.vocabDeck.unshift({ en, tr, pos: pos || "", savedAt: Date.now() });
      feedback("ok");
      save();
      if (window.Yokdil.Cloud && typeof window.Yokdil.Cloud.logEvent === "function") {
        window.Yokdil.Cloud.logEvent({ type: "vocab", detail: `${en} — ${tr}` });
      }
      notify();
      return true;
    }
    return false;
  }

  function removeVocabWord(en) {
    state.vocabDeck = state.vocabDeck.filter(x => x.en.toLowerCase() !== en.toLowerCase());
    feedback("click");
    save();
    notify();
  }

  function openSource(sourceId, category) {
    state.customSessionIds = null;
    state.customSessionTitle = "";
    state.examMode = false;
    state.sourceFilter = sourceId || "Tümü";
    state.category = category || "Tümü";
    state.currentIndex = 0;
    state.page = "solve";
    state.mobileTab = "solve";
    state.qOpenedAt = Date.now();
    feedback("click");
    notify();
    if (window.Yokdil.Cloud && window.Yokdil.Cloud.pingPresence) window.Yokdil.Cloud.pingPresence();
  }

  function goHome() {
    state.page = "home";
    state.mobileTab = "home";
    state.scratchOn = false;
    feedback("click");
    notify();
    if (window.Yokdil.Cloud && window.Yokdil.Cloud.pingPresence) window.Yokdil.Cloud.pingPresence();
  }

  function navigate(dir) {
    const list = getFilteredQuestions();
    if (dir === "next" && state.currentIndex < list.length - 1) {
      state.slideDir = "slide-next";
      state.currentIndex++;
      state.qOpenedAt = Date.now();
      feedback("click");
      notify();
      if (window.Yokdil.Cloud && window.Yokdil.Cloud.pingPresence) window.Yokdil.Cloud.pingPresence();
    } else if (dir === "prev" && state.currentIndex > 0) {
      state.slideDir = "slide-prev";
      state.currentIndex--;
      state.qOpenedAt = Date.now();
      feedback("click");
      notify();
      if (window.Yokdil.Cloud && window.Yokdil.Cloud.pingPresence) window.Yokdil.Cloud.pingPresence();
    }
  }

  function jumpTo(idx) {
    state.slideDir = idx > state.currentIndex ? "slide-next" : "slide-prev";
    state.currentIndex = idx;
    state.page = "solve";
    state.mobileTab = "solve";
    state.qOpenedAt = Date.now();
    feedback("click");
    notify();
    if (window.Yokdil.Cloud && window.Yokdil.Cloud.pingPresence) window.Yokdil.Cloud.pingPresence();
  }

  function retryQuestion(qid) {
    delete state.answers[qid];
    delete state.eliminated[qid];
    delete state.clueLevel[qid];
    delete state.gapToggled[qid];
    delete state.allReasonsOpen[qid];
    delete state.translationOpen[qid];
    state.qOpenedAt = Date.now();
    feedback("click");
    save();
    notify();
  }

  function retryWrongs() {
    const all = getAllQuestions();
    const wrongIds = all.filter(q => (state.mistakeBox[q.id] || 0) > 0 || state.answers[q.id]?.status === "err").map(q => q.id);
    if (!wrongIds.length) return 0;
    wrongIds.forEach(id => {
      delete state.answers[id];
      delete state.eliminated[id];
      delete state.clueLevel[id];
    });
    state.customSessionIds = wrongIds;
    state.customSessionTitle = "Tekrar Kutusu";
    state.examMode = false;
    state.currentIndex = 0;
    state.page = "solve";
    state.mobileTab = "solve";
    state.qOpenedAt = Date.now();
    save();
    notify();
    return wrongIds.length;
  }

  function resetFiltered() {
    const list = getFilteredQuestions();
    list.forEach(q => {
      delete state.answers[q.id];
      delete state.eliminated[q.id];
      delete state.clueLevel[q.id];
      delete state.gapToggled[q.id];
      delete state.allReasonsOpen[q.id];
      delete state.translationOpen[q.id];
    });
    state.examChoices = {};
    state.examFinished = false;
    state.elapsedSec = 0;
    state.timerRunning = false;
    clearInterval(timerHandle);
    state.currentIndex = 0;
    save();
    notify();
  }

  function addImportedQuestions(newQs) {
    const existing = new Set(getAllQuestions().map(q => q.id));
    let count = 0;
    newQs.forEach(q => {
      if (q && q.id && !existing.has(q.id)) {
        state.importedQuestions.push(normalizeQuestion(q));
        existing.add(q.id);
        count++;
      }
    });
    if (count > 0) { save(); notify(); }
    return count;
  }

  function clearImported() {
    state.importedQuestions = [];
    state.sourceFilter = "Tümü";
    state.category = "Tümü";
    state.currentIndex = 0;
    save();
    notify();
  }

  return {
    state, load, save, saveLocalOnly, setCloudQuestions, setCloudOverrides, setExamHistory, exportFullSnapshot, subscribe, notify, resolveDevice,
    getAllQuestions, getSources, getCategoriesForActiveSource, getFilteredQuestions,
    getStats, getLast7Days, getTodayCount, getWeakestCategory, formatTime,
    toggleTimer, feedback, selectOption, finishExamMode, startMiniExam, exitExamMode,
    startDailyLesson, startWeakestDrill, startCustomMission, advanceClue, revealAnswer, toggleEliminate,
    toggleBookmark, saveNote, togglePassageHighlight, saveVocabWord, removeVocabWord,
    openSource, goHome, navigate, jumpTo, retryQuestion, retryWrongs, resetFiltered,
    addImportedQuestions, clearImported
  };
})();
