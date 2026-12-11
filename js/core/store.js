window.Yokdil = window.Yokdil || {};

window.Yokdil.Store = (function () {
  const STORAGE_KEY = "yokdil_fen_studio_v3";

  const state = {
    importedQuestions: [],
    answers: {},         // { [qId]: { chosen, revealed, status: 'ok'|'err'|'peek' } }
    eliminated: {},      // { [qId]: ['A','D'] }
    cluesOpen: {},       // { [qId]: true }
    allReasonsOpen: {},  // { [qId]: true }
    collapsedHints: {},  // { [qId]: true }
    gapToggled: {},      // { [qId]: true }
    mobilePassageOpen: {},
    page: "home",        // desktop/tablet: 'home' | 'solve'
    mode: "focus",       // desktop/tablet solve: 'focus' | 'booklet'
    mobileTab: "home",   // mobile: 'home' | 'solve' | 'sources' | 'optical' | 'summary'
    viewSummary: false,
    category: "Tümü",
    sourceFilter: "Tümü",
    currentIndex: 0,
    autoNext: false,
    soundOn: true,
    theme: "paper",
    deviceOverride: "auto", // 'auto' | 'desktop' | 'tablet' | 'mobile'
    elapsedSec: 0,
    timerRunning: false,
    slideDir: ""
  };

  let timerHandle = null;
  let audioCtx = null;
  const listeners = new Set();

  function notify() {
    listeners.forEach(fn => fn(state));
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function load() {
    try {
      const urlView = new URLSearchParams(window.location.search).get("view");
      if (["desktop", "tablet", "mobile", "auto"].includes(urlView)) {
        state.deviceOverride = urlView;
      }
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("yokdil_fen_studio_v2");
      if (!raw) return;
      const s = JSON.parse(raw);
      if (Array.isArray(s.importedQuestions)) state.importedQuestions = s.importedQuestions;
      if (s.answers) state.answers = s.answers;
      if (s.eliminated) state.eliminated = s.eliminated;
      if (s.mode === "focus" || s.mode === "booklet") state.mode = s.mode;
      if (typeof s.autoNext === "boolean") state.autoNext = s.autoNext;
      if (typeof s.soundOn === "boolean") state.soundOn = s.soundOn;
      if (s.theme === "ink" || s.theme === "paper") state.theme = s.theme;
      if (typeof s.elapsedSec === "number") state.elapsedSec = s.elapsedSec;
    } catch (e) {}
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        importedQuestions: state.importedQuestions,
        answers: state.answers,
        eliminated: state.eliminated,
        mode: state.mode,
        autoNext: state.autoNext,
        soundOn: state.soundOn,
        theme: state.theme,
        elapsedSec: state.elapsedSec
      }));
    } catch (e) {}
  }

  function resolveDevice() {
    if (state.deviceOverride !== "auto") return state.deviceOverride;
    const w = window.innerWidth;
    if (w < 700) return "mobile";
    if (w < 1100) return "tablet";
    return "desktop";
  }

  function normalizeQuestion(q) {
    const cfgSrc = (window.Yokdil.AHSEN_CONFIG && window.Yokdil.AHSEN_CONFIG.SOURCES) || {};
    const sid = q.sourceId || q.examCode || "imported";
    const meta = cfgSrc[sid] || {};
    return {
      ...q,
      sourceId: sid,
      sourceLabel: q.sourceLabel || meta.label || q.examCode || "Yüklenen PDF",
      sourceType: q.sourceType || meta.type || "Resmi ÖSYM",
      sourceUrl: q.sourceUrl || meta.url || "https://www.osym.gov.tr/SinavGrubu/Index/12",
      sourceUrlLabel: meta.urlLabel || (q.sourceUrl ? q.sourceUrl.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] : "osym.gov.tr")
    };
  }

  function getAllQuestions() {
    const base = (window.Yokdil.BUILTIN_QUESTIONS || []).map(normalizeQuestion);
    const seen = new Set(base.map(q => q.id));
    const extra = state.importedQuestions.map(normalizeQuestion).filter(q => !seen.has(q.id));
    return [...base, ...extra];
  }

  function getSources() {
    const all = getAllQuestions();
    const cfgSrc = (window.Yokdil.AHSEN_CONFIG && window.Yokdil.AHSEN_CONFIG.SOURCES) || {};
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
          urlLabel: meta.urlLabel || q.sourceUrlLabel || "Kaynak",
          description: meta.description || "İçe aktarılan ÖSYM YÖKDİL soru kitapçığı.",
          count: 0,
          done: 0,
          ok: 0
        });
      }
      const entry = map.get(q.sourceId);
      entry.count++;
      const r = state.answers[q.id];
      if (r && r.revealed) {
        entry.done++;
        if (r.status === "ok") entry.ok++;
      }
    });
    return Array.from(map.values()).map(s => ({
      ...s,
      pctDone: s.count ? Math.round((s.done / s.count) * 100) : 0
    }));
  }

  function openSource(sourceId, category) {
    state.sourceFilter = sourceId || "Tümü";
    state.category = category || "Tümü";
    state.currentIndex = 0;
    state.viewSummary = false;
    state.page = "solve";
    state.mobileTab = "solve";
    playTone("click");
    notify();
  }

  function goHome() {
    state.page = "home";
    state.mobileTab = "home";
    state.viewSummary = false;
    playTone("click");
    notify();
  }

  function getCategoriesForActiveSource() {
    const all = getAllQuestions();
    const inSource = all.filter(q => state.sourceFilter === "Tümü" || q.sourceId === state.sourceFilter);
    const cats = ["Tümü", ...Array.from(new Set(inSource.map(q => q.category)))];
    const wrongCount = inSource.filter(q => state.answers[q.id]?.status === "err").length;
    if (wrongCount > 0) cats.push("Sadece Yanlışlar");
    return cats.map(name => ({
      name,
      count: name === "Tümü" ? inSource.length : name === "Sadece Yanlışlar" ? wrongCount : inSource.filter(q => q.category === name).length
    }));
  }

  function getFilteredQuestions() {
    const all = getAllQuestions();
    const sources = new Set(all.map(q => q.sourceId));
    if (state.sourceFilter !== "Tümü" && !sources.has(state.sourceFilter)) state.sourceFilter = "Tümü";

    const list = all.filter(q => {
      if (state.sourceFilter !== "Tümü" && q.sourceId !== state.sourceFilter) return false;
      if (state.category === "Sadece Yanlışlar") return state.answers[q.id]?.status === "err";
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
      if (!byCat[q.category]) byCat[q.category] = { total: 0, ok: 0 };
      byCat[q.category].total++;
      const r = state.answers[q.id];
      if (r && r.revealed) {
        if (r.status === "ok") { ok++; byCat[q.category].ok++; }
        else if (r.status === "err") err++;
        else peek++;
      }
    });
    const total = list.length;
    const done = ok + err + peek;
    const pct = total ? Math.round((ok / total) * 100) : 0;
    return { total, ok, err, peek, done, pct, byCat };
  }

  function playTone(type) {
    if (!state.soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (type === "ok") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(740, now + 0.09);
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        osc.start(now); osc.stop(now + 0.17);
      } else if (type === "err") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.11);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.start(now); osc.stop(now + 0.15);
      } else {
        osc.type = "sine";
        osc.frequency.setValueAtTime(340, now);
        gain.gain.setValueAtTime(0.022, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
        osc.start(now); osc.stop(now + 0.06);
      }
    } catch (e) {}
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
      document.querySelectorAll("[data-timer-display]").forEach(el => {
        el.textContent = formatTime(state.elapsedSec);
      });
      if (state.elapsedSec % 10 === 0) save();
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

  function selectOption(qid, opt) {
    const q = getAllQuestions().find(x => x.id === qid);
    if (!q || state.answers[qid]?.revealed) return null;
    startTimerIfNeeded();
    const isOk = opt === q.answer;
    state.answers[qid] = { chosen: opt, revealed: true, status: isOk ? "ok" : "err" };
    delete state.gapToggled[qid];
    playTone(isOk ? "ok" : "err");
    save();
    notify();

    if (state.autoNext && state.mode === "focus" && !state.viewSummary) {
      const list = getFilteredQuestions();
      if (state.currentIndex < list.length - 1) {
        setTimeout(() => {
          if (!state.viewSummary && state.mode === "focus") {
            state.slideDir = "slide-next";
            state.currentIndex++;
            notify();
          }
        }, isOk ? 1150 : 2400);
      }
    }
    return isOk;
  }

  function revealAnswer(qid) {
    if (state.answers[qid]?.revealed) return;
    startTimerIfNeeded();
    state.answers[qid] = { chosen: null, revealed: true, status: "peek" };
    delete state.gapToggled[qid];
    playTone("click");
    save();
    notify();
  }

  function toggleEliminate(qid, opt) {
    if (state.answers[qid]?.revealed) return;
    const arr = state.eliminated[qid] || [];
    const idx = arr.indexOf(opt);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(opt);
    state.eliminated[qid] = arr;
    playTone("click");
    save();
    notify();
  }

  function toggleClue(qid) {
    if (state.answers[qid]?.revealed) return;
    state.cluesOpen[qid] = !state.cluesOpen[qid];
    playTone("click");
    notify();
  }

  function toggleAllReasons(qid) {
    state.allReasonsOpen[qid] = !state.allReasonsOpen[qid];
    playTone("click");
    notify();
  }

  function toggleHintBox(qid) {
    state.collapsedHints[qid] = !state.collapsedHints[qid];
    notify();
  }

  function toggleGap(qid) {
    state.gapToggled[qid] = !state.gapToggled[qid];
    playTone("click");
    notify();
  }

  function retryQuestion(qid) {
    delete state.answers[qid];
    delete state.eliminated[qid];
    delete state.gapToggled[qid];
    delete state.cluesOpen[qid];
    delete state.allReasonsOpen[qid];
    playTone("click");
    save();
    notify();
  }

  function resetFiltered() {
    const list = getFilteredQuestions();
    list.forEach(q => {
      delete state.answers[q.id];
      delete state.eliminated[q.id];
      delete state.gapToggled[q.id];
      delete state.cluesOpen[q.id];
      delete state.allReasonsOpen[q.id];
    });
    state.elapsedSec = 0;
    state.timerRunning = false;
    clearInterval(timerHandle);
    state.viewSummary = false;
    state.currentIndex = 0;
    save();
    notify();
  }

  function retryWrongs() {
    const list = getFilteredQuestions();
    const wrongIds = list.filter(q => state.answers[q.id]?.status === "err").map(q => q.id);
    wrongIds.forEach(id => {
      delete state.answers[id];
      delete state.eliminated[id];
      delete state.cluesOpen[id];
      delete state.allReasonsOpen[id];
    });
    state.category = "Tümü";
    state.viewSummary = false;
    state.page = "solve";
    state.mobileTab = "solve";
    const nextList = getFilteredQuestions();
    const fi = nextList.findIndex(q => wrongIds.includes(q.id));
    state.currentIndex = fi >= 0 ? fi : 0;
    save();
    notify();
    return wrongIds.length;
  }

  function navigate(dir) {
    const list = getFilteredQuestions();
    if (dir === "next" && state.currentIndex < list.length - 1) {
      state.slideDir = "slide-next";
      state.currentIndex++;
      playTone("click");
      notify();
    } else if (dir === "prev" && state.currentIndex > 0) {
      state.slideDir = "slide-prev";
      state.currentIndex--;
      playTone("click");
      notify();
    }
  }

  function jumpTo(idx) {
    state.viewSummary = false;
    state.slideDir = idx > state.currentIndex ? "slide-next" : "slide-prev";
    state.currentIndex = idx;
    state.mobileTab = "solve";
    playTone("click");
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
    state, load, save, subscribe, notify, resolveDevice,
    getAllQuestions, getSources, getCategoriesForActiveSource, getFilteredQuestions, getStats,
    playTone, formatTime, toggleTimer, selectOption, revealAnswer, toggleEliminate,
    toggleClue, toggleAllReasons, toggleHintBox, toggleGap, retryQuestion, resetFiltered,
    retryWrongs, navigate, jumpTo, addImportedQuestions, clearImported, openSource, goHome
  };
})();
