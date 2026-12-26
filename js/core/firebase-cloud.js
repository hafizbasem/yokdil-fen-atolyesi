import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getAuth,
  signInAnonymously,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  collection,
  getDoc,
  setDoc,
  addDoc,
  deleteDoc,
  writeBatch,
  query,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const RAW_FIREBASE_CONFIG = (typeof window !== "undefined" && window.YOKDIL_FIREBASE_CONFIG) || null;
const FIREBASE_CONFIG = (
  RAW_FIREBASE_CONFIG &&
  RAW_FIREBASE_CONFIG.projectId &&
  RAW_FIREBASE_CONFIG.projectId !== "YOUR_PROJECT_ID" &&
  RAW_FIREBASE_CONFIG.apiKey &&
  RAW_FIREBASE_CONFIG.apiKey !== "YOUR_FIREBASE_API_KEY"
) ? RAW_FIREBASE_CONFIG : null;

const CLOUD_ENABLED = Boolean(FIREBASE_CONFIG);
const app = CLOUD_ENABLED ? initializeApp(FIREBASE_CONFIG) : null;
const auth = CLOUD_ENABLED ? getAuth(app) : null;

let db = null;
if (CLOUD_ENABLED) {
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
    });
  } catch (e) {
    db = getFirestore(app);
  }
}

function toMs(ts) {
  if (!ts) return 0;
  if (typeof ts === "number") return ts;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  return 0;
}

function cleanPlain(obj) {
  return JSON.parse(JSON.stringify(obj, (_, v) => (v === undefined ? null : v)));
}

function pickAllowed(src, keys) {
  const out = {};
  keys.forEach(k => {
    if (src && src[k] !== undefined && src[k] !== null) out[k] = src[k];
  });
  return out;
}

function detectDeviceLabel(store) {
  const ua = navigator.userAgent || "";
  const isAndroid = /Android/i.test(ua);
  const dev = store ? store.resolveDevice() : (window.innerWidth < 600 ? "mobile" : window.innerWidth < 1150 ? "tablet" : "desktop");
  if (dev === "mobile") return isAndroid ? "Android Telefon" : "Telefon";
  if (dev === "tablet") return isAndroid ? "Android Tablet" : "Tablet";
  return "Bilgisayar";
}

function buildPresence(store, online) {
  const s = store.state;
  const list = store.getFilteredQuestions();
  const q = list[s.currentIndex];
  const dev = store.resolveDevice();
  const activeView = dev === "mobile" ? (s.mobileTab || "home") : (s.page || "home");
  return {
    device: detectDeviceLabel(store),
    page: activeView,
    currentQid: q ? String(q.id).slice(0, 80) : "",
    currentQLabel: q ? `${q.sourceLabel || q.examCode || ""} · Soru ${q.num}`.slice(0, 100) : "",
    sourceFilter: String(s.customSessionTitle || s.sourceFilter || "Tümü").slice(0, 80),
    online: Boolean(online),
    lastSeenAt: Date.now()
  };
}

function serializeStudyState(store, online) {
  const s = store.state;
  const plain = cleanPlain({
    answers: s.answers || {},
    eliminated: s.eliminated || {},
    bookmarks: s.bookmarks || {},
    notes: s.notes || {},
    highlights: s.highlights || {},
    mistakeBox: s.mistakeBox || {},
    vocabDeck: (s.vocabDeck || []).slice(0, 500),
    dailyCounts: s.dailyCounts || {},
    catTimes: s.catTimes || {},
    seenNoteVersion: String(s.seenNoteVersion || "").slice(0, 100),
    seenWhatsNew: String(s.seenWhatsNew || "").slice(0, 100),
    theme: String(s.theme || "paper").slice(0, 40),
    fontScale: String(s.fontScale || "md").slice(0, 20),
    autoNext: Boolean(s.autoNext),
    soundOn: Boolean(s.soundOn),
    hapticsOn: Boolean(s.hapticsOn),
    tabletFlip: Boolean(s.tabletFlip),
    elapsedSec: Math.max(0, Number(s.elapsedSec) || 0),
    presence: buildPresence(store, online)
  });
  plain.updatedAt = serverTimestamp();
  return plain;
}

// ---------- Student (Öğrenci) Real-Time Sync Engine ----------
let studentReady = false;
let cloudHydrated = false;
let applyingRemote = false;
let saveTimer = null;
let heartbeatTimer = null;
let boundStore = null;
let lastLocalPushMs = 0;

function mergeCloudIntoLocal(store, remote, isInitial) {
  if (!remote) return false;
  const s = store.state;
  let changed = false;

  // Admin reset/edit override propagates directly to Student's device
  const resetTs = remote.presence && remote.presence.adminResetAt;
  if (resetTs && resetTs > (store._lastAdminReset || 0)) {
    store._lastAdminReset = resetTs;
    s.answers = remote.answers || {};
    s.eliminated = remote.eliminated || {};
    s.bookmarks = remote.bookmarks || {};
    s.notes = remote.notes || {};
    s.highlights = remote.highlights || {};
    s.mistakeBox = remote.mistakeBox || {};
    s.vocabDeck = Array.isArray(remote.vocabDeck) ? remote.vocabDeck : [];
    s.dailyCounts = remote.dailyCounts || {};
    s.catTimes = remote.catTimes || {};
    s.elapsedSec = Number(remote.elapsedSec) || 0;
    return true;
  }

  if (remote.answers && typeof remote.answers === "object") {
    Object.entries(remote.answers).forEach(([qid, rec]) => {
      const loc = s.answers[qid];
      if (!loc || (rec.updatedAt && (!loc.updatedAt || rec.updatedAt > loc.updatedAt))) {
        s.answers[qid] = rec;
        changed = true;
      }
    });
  }
  if (remote.bookmarks && typeof remote.bookmarks === "object") {
    Object.entries(remote.bookmarks).forEach(([qid, v]) => {
      if (v && !s.bookmarks[qid]) { s.bookmarks[qid] = true; changed = true; }
    });
  }
  if (remote.notes && typeof remote.notes === "object") {
    Object.entries(remote.notes).forEach(([qid, txt]) => {
      if (txt && s.notes[qid] !== txt && (isInitial || !s.notes[qid])) {
        s.notes[qid] = txt; changed = true;
      }
    });
  }
  if (remote.highlights && typeof remote.highlights === "object") {
    Object.entries(remote.highlights).forEach(([qid, arr]) => {
      if (Array.isArray(arr) && arr.length && !s.highlights[qid]) {
        s.highlights[qid] = arr; changed = true;
      }
    });
  }
  if (remote.mistakeBox && typeof remote.mistakeBox === "object") {
    Object.entries(remote.mistakeBox).forEach(([qid, need]) => {
      if (need > 0 && !s.mistakeBox[qid]) { s.mistakeBox[qid] = need; changed = true; }
    });
  }
  if (Array.isArray(remote.vocabDeck)) {
    const seen = new Set((s.vocabDeck || []).map(x => String(x.en || "").toLowerCase()));
    remote.vocabDeck.forEach(item => {
      if (item && item.en && !seen.has(item.en.toLowerCase())) {
        s.vocabDeck.push(item);
        seen.add(item.en.toLowerCase());
        changed = true;
      }
    });
  }
  if (remote.dailyCounts && typeof remote.dailyCounts === "object") {
    Object.entries(remote.dailyCounts).forEach(([day, cnt]) => {
      if ((cnt || 0) > (s.dailyCounts[day] || 0)) {
        s.dailyCounts[day] = cnt; changed = true;
      }
    });
  }
  if (remote.catTimes && typeof remote.catTimes === "object") {
    Object.entries(remote.catTimes).forEach(([cat, t]) => {
      const loc = s.catTimes[cat];
      if (t && (!loc || (t.count || 0) > (loc.count || 0))) {
        s.catTimes[cat] = t; changed = true;
      }
    });
  }
  if ((remote.elapsedSec || 0) > (s.elapsedSec || 0)) {
    s.elapsedSec = remote.elapsedSec; changed = true;
  }
  return changed;
}

async function flushStudentState(online = true) {
  if (!boundStore || !studentReady || !cloudHydrated || applyingRemote) return;
  try {
    const payload = serializeStudyState(boundStore, online);
    lastLocalPushMs = Date.now();
    // Full document write (NOT merge:true) so deleted bookmarks/notes/retries never return as zombies!
    await setDoc(doc(db, "student_study", "main"), payload);
  } catch (e) {
    // Offline writes queue automatically in Firestore persistentLocalCache
  }
}

let presenceTimer = null;
function pingPresence() {
  if (!boundStore || !studentReady || !cloudHydrated || applyingRemote) return;
  clearTimeout(presenceTimer);
  presenceTimer = setTimeout(() => flushStudentState(true), 420);
}

function schedulePush(immediate = false) {
  if (!boundStore || !studentReady || !cloudHydrated || applyingRemote) return;
  clearTimeout(saveTimer);
  if (immediate) { flushStudentState(true); return; }
  saveTimer = setTimeout(() => flushStudentState(true), 250);
}

async function logEvent(ev) {
  if (!studentReady || !auth.currentUser) return;
  try {
    const safe = {
      type: String(ev.type || "answer"),
      qid: ev.qid ? String(ev.qid).slice(0, 100) : null,
      qLabel: ev.qLabel ? String(ev.qLabel).slice(0, 140) : null,
      category: ev.category ? String(ev.category).slice(0, 80) : null,
      chosen: ev.chosen ? String(ev.chosen).slice(0, 10) : null,
      correct: ev.correct !== undefined && ev.correct !== null ? String(ev.correct).slice(0, 10) : null,
      status: ev.status ? String(ev.status).slice(0, 30) : null,
      detail: ev.detail ? String(ev.detail).slice(0, 300) : null,
      device: detectDeviceLabel(boundStore).slice(0, 38),
      secSpent: typeof ev.secSpent === "number" ? Math.max(0, Math.min(86400, Math.round(ev.secSpent))) : null,
      createdAt: serverTimestamp()
    };
    await addDoc(collection(db, "student_events"), safe);
  } catch (e) {}
}

async function saveExamResult(res) {
  if (!studentReady || !auth.currentUser) return;
  try {
    await addDoc(collection(db, "student_exams"), {
      sourceLabel: String(res.sourceLabel || "Mini Deneme").slice(0, 180),
      total: Math.max(1, Math.min(200, Number(res.total) || 1)),
      ok: Math.max(0, Math.min(200, Number(res.ok) || 0)),
      err: Math.max(0, Math.min(200, Number(res.err) || 0)),
      blank: Math.max(0, Math.min(200, Number(res.blank) || 0)),
      score: Math.max(0, Math.min(100, Number(res.score) || 0)),
      durationSec: Math.max(0, Math.min(86400, Number(res.durationSec) || 0)),
      device: detectDeviceLabel(boundStore).slice(0, 38),
      createdAt: serverTimestamp()
    });
  } catch (e) {}
}

async function saveDrawing(qid, strokes) {
  if (!studentReady || !auth.currentUser || !qid) return;
  const safeId = String(qid).replace(/[^\w-]/g, "_").slice(0, 110);
  try {
    if (!strokes || !strokes.length) {
      await deleteDoc(doc(db, "student_drawings", safeId));
      return;
    }
    const trimmed = strokes.slice(-40);
    const json = JSON.stringify(trimmed);
    if (json.length > 115000) return;
    await setDoc(doc(db, "student_drawings", safeId), {
      qid: String(qid).slice(0, 110),
      strokesJson: json,
      strokeCount: trimmed.length,
      updatedAt: serverTimestamp()
    });
  } catch (e) {}
}

async function startStudentSync(store, callbacks = {}) {
  if (!CLOUD_ENABLED || !auth || !db) { return; }
  boundStore = store;

  // 1) Public real-time listeners (config, custom glossary, custom questions, overrides)
  let firstConfig = true;
  onSnapshot(doc(db, "app_meta", "config"), (snap) => {
    if (!snap.exists()) { firstConfig = false; return; }
    const data = snap.data();
    const cfg = window.Yokdil.STUDIO_CONFIG || {};
    const prevNote = cfg.personalNote;
    const prevMissionId = cfg.customMission && cfg.customMission.id;
    const fields = ["personalNoteTitle", "personalNote", "noteVersion", "welcomeSubtitle", "whatsNewVersion", "whatsNewText", "dailyGoal", "targetScore", "hiddenSources", "customMission", "maintenanceMode", "maintenanceMessage"];
    fields.forEach(k => { if (data[k] !== undefined) cfg[k] = data[k]; });
    if (data.customSources && typeof data.customSources === "object") {
      cfg.SOURCES = cfg.SOURCES || {};
      Object.entries(data.customSources).forEach(([sid, sMeta]) => {
        if (sMeta && sMeta.label) cfg.SOURCES[sid] = { id: sid, ...sMeta };
      });
    }
    store.notify();
    if (!firstConfig && data.customMission && data.customMission.active && data.customMission.id && data.customMission.id !== prevMissionId && callbacks.onLiveMission) {
      callbacks.onLiveMission(data.customMission.title || "Yeni bir çalışma görevi eklendi ✨");
    } else if (!firstConfig && data.personalNote && data.personalNote !== prevNote && callbacks.onLiveNote) {
      callbacks.onLiveNote(data.personalNoteTitle || "Yeni Çalışma Notu");
    }
    firstConfig = false;
  }, () => {});

  onSnapshot(doc(db, "app_meta", "glossary"), (snap) => {
    if (!snap.exists()) return;
    const data = snap.data();
    if (data && data.customGlossary && typeof data.customGlossary === "object") {
      window.Yokdil.GLOSSARY = window.Yokdil.GLOSSARY || {};
      Object.entries(data.customGlossary).forEach(([word, val]) => {
        if (word && Array.isArray(val) && val[0]) window.Yokdil.GLOSSARY[word.toLowerCase()] = val;
      });
      store.notify();
    }
  }, () => {});

  onSnapshot(collection(db, "custom_questions"), (snap) => {
    const list = [];
    snap.forEach(d => {
      const q = d.data();
      if (q && !q.hidden && q.stem && q.options && q.answer) list.push({ ...q, id: q.id || d.id });
    });
    if (typeof store.setCloudQuestions === "function") store.setCloudQuestions(list);
  }, () => {});

  onSnapshot(collection(db, "question_overrides"), (snap) => {
    const map = {};
    snap.forEach(d => {
      const data = d.data();
      map[data.id || d.id] = data;
    });
    if (typeof store.setCloudOverrides === "function") store.setCloudOverrides(map);
  }, () => {});

  // 2) Silent anonymous sign-in for Student's two-way study sync (zero UI, zero login)
  try {
    if (!auth.currentUser) await signInAnonymously(auth);
    studentReady = true;
  } catch (e) {
    return;
  }

  // 3) Real-time two-way progress sync (Android phone <-> Android tablet <-> Admin's live admin)
  let firstStudySnap = true;
  onSnapshot(doc(db, "student_study", "main"), (snap) => {
    const remote = snap.exists() ? snap.data() : null;
    if (firstStudySnap) {
      firstStudySnap = false;
      cloudHydrated = true;
      if (remote) {
        applyingRemote = true;
        const changed = mergeCloudIntoLocal(store, remote, true);
        if (changed) {
          if (store.saveLocalOnly) store.saveLocalOnly();
          store.notify();
        }
        applyingRemote = false;
      }
      flushStudentState(true);
      logEvent({ type: "session_start", detail: `Atölyeyi açtı (${detectDeviceLabel(store)})` });
      return;
    }

    if (snap.metadata && snap.metadata.hasPendingWrites) return;
    if (!remote) return;
    if (Date.now() - lastLocalPushMs < 1100 && !(remote.presence && remote.presence.adminResetAt > (store._lastAdminReset || 0))) return;
    applyingRemote = true;
    const changed = mergeCloudIntoLocal(store, remote, false);
    if (changed) {
      if (store.saveLocalOnly) store.saveLocalOnly();
      store.notify();
    }
    applyingRemote = false;
  }, () => {
    cloudHydrated = true;
  });

  // 4) Sync Mini Deneme History & Cross-Device S-Pen Drawings
  onSnapshot(query(collection(db, "student_exams"), orderBy("createdAt", "desc"), limit(40)), (snap) => {
    const exams = [];
    snap.forEach(d => exams.push({ id: d.id, ...d.data(), createdAtMs: toMs(d.data().createdAt) }));
    if (typeof store.setExamHistory === "function") store.setExamHistory(exams);
  }, () => {});

  onSnapshot(collection(db, "student_drawings"), (snap) => {
    const map = {};
    snap.forEach(d => {
      const data = d.data();
      if (data && data.qid && data.strokesJson) map[data.qid] = data.strokesJson;
    });
    if (window.Yokdil.Scratchpad && typeof window.Yokdil.Scratchpad.hydrateCloudDrawings === "function") {
      window.Yokdil.Scratchpad.hydrateCloudDrawings(map);
    }
  }, () => {});

  // 5) Presence heartbeat every 45s + clean offline mark on hide
  clearInterval(heartbeatTimer);
  heartbeatTimer = setInterval(() => {
    if (document.visibilityState === "visible") flushStudentState(true);
  }, 45000);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushStudentState(false);
    else flushStudentState(true);
  });
  window.addEventListener("pagehide", () => flushStudentState(false));
}

// ---------- Admin (Yönetici) Real-Time Control API ----------
const CUSTOM_Q_FIELDS = [
  "id", "sourceId", "sourceLabel", "sourceType", "sourceUrl", "sourceUrlLabel",
  "exam", "examCode", "num", "clozeBlank", "category", "instruction", "passage",
  "stem", "options", "answer", "clue", "hint", "optionReasons", "highlightClues",
  "turkishTranslation", "grammarTopic", "hidden"
];

const OVERRIDE_FIELDS = [
  "id", "hidden", "stem", "passage", "instruction", "category", "options",
  "answer", "clue", "hint", "optionReasons", "highlightClues",
  "turkishTranslation", "grammarTopic", "sourceLabel", "sourceUrl"
];

const Admin = {
  CLOUD_ENABLED,
  toMs,

  onAuth(cb) {
    if (!CLOUD_ENABLED || !auth) {
      cb({ authorized: false, cloudDisabled: true, user: null });
      return () => {};
    }
    getRedirectResult(auth).catch(() => {});
    return onAuthStateChanged(auth, async (user) => {
      if (user && !user.isAnonymous) {
        try {
          const token = await user.getIdTokenResult();
          if (token && token.claims && token.claims.admin === true) {
            cb({ authorized: true, user });
            return;
          }
        } catch (e) {}
        cb({ authorized: false, wrongEmail: user.email, user });
      } else {
        cb({ authorized: false, user: null });
      }
    });
  },

  async signInGoogle(preferRedirect = false) {
    if (!CLOUD_ENABLED || !auth) {
      throw new Error("Bulut senkronizasyonu yapılandırılmamış. js/core/firebase-config.example.js dosyasını inceleyin.");
    }
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    if (preferRedirect) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    try {
      const res = await signInWithPopup(auth, provider);
      const token = await res.user.getIdTokenResult(true);
      if (!(token && token.claims && token.claims.admin === true)) {
        await signOut(auth);
        throw new Error("Yetkisiz hesap. Bu panel için Firebase Auth 'admin: true' yetkisi gerekir.");
      }
      return res.user;
    } catch (err) {
      if (err && (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-this-environment")) {
        await signInWithRedirect(auth, provider);
        return null;
      }
      throw err;
    }
  },

  async signOut() {
    if (auth) await signOut(auth);
  },

  subscribeAll(handlers) {
    const unsubs = [];

    unsubs.push(onSnapshot(doc(db, "student_study", "main"), (snap) => {
      handlers.onStudy && handlers.onStudy(snap.exists() ? snap.data() : null);
    }, (err) => handlers.onError && handlers.onError("study", err)));

    const evQ = query(collection(db, "student_events"), orderBy("createdAt", "desc"), limit(80));
    unsubs.push(onSnapshot(evQ, (snap) => {
      const items = [];
      snap.forEach(d => items.push({ _id: d.id, ...d.data() }));
      handlers.onEvents && handlers.onEvents(items);
    }, (err) => handlers.onError && handlers.onError("events", err)));

    unsubs.push(onSnapshot(doc(db, "app_meta", "config"), (snap) => {
      handlers.onConfig && handlers.onConfig(snap.exists() ? snap.data() : null);
    }, (err) => handlers.onError && handlers.onError("config", err)));

    unsubs.push(onSnapshot(doc(db, "app_meta", "glossary"), (snap) => {
      handlers.onGlossary && handlers.onGlossary(snap.exists() ? (snap.data().customGlossary || {}) : {});
    }, (err) => handlers.onError && handlers.onError("glossary", err)));

    unsubs.push(onSnapshot(collection(db, "custom_questions"), (snap) => {
      const items = [];
      snap.forEach(d => items.push({ ...d.data(), id: d.data().id || d.id, _docId: d.id }));
      handlers.onCustomQuestions && handlers.onCustomQuestions(items);
    }, (err) => handlers.onError && handlers.onError("custom_questions", err)));

    unsubs.push(onSnapshot(collection(db, "question_overrides"), (snap) => {
      const map = {};
      snap.forEach(d => {
        const data = d.data();
        map[data.id || d.id] = { ...data, _docId: d.id };
      });
      handlers.onOverrides && handlers.onOverrides(map);
    }, (err) => handlers.onError && handlers.onError("overrides", err)));

    unsubs.push(onSnapshot(query(collection(db, "student_exams"), orderBy("createdAt", "desc"), limit(50)), (snap) => {
      const items = [];
      snap.forEach(d => items.push({ _id: d.id, ...d.data(), createdAtMs: toMs(d.data().createdAt) }));
      handlers.onExams && handlers.onExams(items);
    }, (err) => handlers.onError && handlers.onError("exams", err)));

    unsubs.push(onSnapshot(query(collection(db, "student_snapshots"), orderBy("createdAt", "desc"), limit(25)), (snap) => {
      const items = [];
      snap.forEach(d => items.push({ _id: d.id, ...d.data(), createdAtMs: toMs(d.data().createdAt) }));
      handlers.onSnapshots && handlers.onSnapshots(items);
    }, (err) => handlers.onError && handlers.onError("snapshots", err)));

    unsubs.push(onSnapshot(collection(db, "student_drawings"), (snap) => {
      const map = {};
      snap.forEach(d => { const data = d.data(); if (data && data.qid) map[data.qid] = data.strokeCount || 1; });
      handlers.onDrawings && handlers.onDrawings(map);
    }, (err) => handlers.onError && handlers.onError("drawings", err)));

    return () => unsubs.forEach(u => { try { u(); } catch (e) {} });
  },

  async saveConfig(cfg) {
    const payload = {
      personalNoteTitle: String(cfg.personalNoteTitle || "").slice(0, 180),
      personalNote: String(cfg.personalNote || "").slice(0, 3800),
      noteVersion: String(cfg.noteVersion || ("live-" + Date.now())).slice(0, 100),
      welcomeSubtitle: String(cfg.welcomeSubtitle || "").slice(0, 480),
      whatsNewVersion: String(cfg.whatsNewVersion || "").slice(0, 100),
      whatsNewText: String(cfg.whatsNewText || "").slice(0, 1800),
      dailyGoal: Math.max(1, Math.min(200, Number(cfg.dailyGoal) || 10)),
      targetScore: Math.max(0, Math.min(100, Number(cfg.targetScore) || 75)),
      updatedBy: "Admin",
      updatedAt: serverTimestamp()
    };
    if (Array.isArray(cfg.hiddenSources)) payload.hiddenSources = cfg.hiddenSources.slice(0, 50);
    if (cfg.customMission !== undefined) payload.customMission = cfg.customMission ? cleanPlain(cfg.customMission) : null;
    await setDoc(doc(db, "app_meta", "config"), payload, { merge: true });
    return payload;
  },

  async saveHiddenSources(hiddenList) {
    await setDoc(doc(db, "app_meta", "config"), {
      hiddenSources: Array.isArray(hiddenList) ? hiddenList.slice(0, 50) : [],
      updatedBy: "Admin",
      updatedAt: serverTimestamp()
    }, { merge: true });
  },

  async saveCustomMission(mission) {
    await setDoc(doc(db, "app_meta", "config"), {
      customMission: mission ? cleanPlain(mission) : null,
      updatedBy: "Admin",
      updatedAt: serverTimestamp()
    }, { merge: true });
  },

  async saveCustomGlossary(glossaryMap) {
    await setDoc(doc(db, "app_meta", "glossary"), {
      customGlossary: cleanPlain(glossaryMap || {}),
      updatedBy: "Admin",
      updatedAt: serverTimestamp()
    });
  },

  async saveCustomSources(sourcesMap) {
    await setDoc(doc(db, "app_meta", "config"), {
      customSources: cleanPlain(sourcesMap || {}),
      updatedBy: "Admin",
      updatedAt: serverTimestamp()
    }, { merge: true });
  },

  async setMaintenanceMode(on, message) {
    await setDoc(doc(db, "app_meta", "config"), {
      maintenanceMode: Boolean(on),
      maintenanceMessage: String(message || "").slice(0, 480),
      updatedBy: "Admin",
      updatedAt: serverTimestamp()
    }, { merge: true });
  },

  async deleteExamResult(docId) {
    await deleteDoc(doc(db, "student_exams", docId));
  },

  async createCloudSnapshot(label) {
    const snap = await getDoc(doc(db, "student_study", "main"));
    const data = snap.exists() ? snap.data() : {};
    const ans = data.answers || {};
    const recs = Object.values(ans).filter(r => r && r.revealed);
    const ok = recs.filter(r => r.status === "ok").length;
    const payload = {
      label: String(label || ("Yedek " + new Date().toLocaleDateString("tr-TR"))).slice(0, 120),
      answeredCount: recs.length,
      correctCount: ok,
      vocabCount: Array.isArray(data.vocabDeck) ? data.vocabDeck.length : 0,
      snapshotJson: JSON.stringify(cleanPlain(pickAllowed(data, [
        "answers", "eliminated", "bookmarks", "notes", "highlights", "mistakeBox",
        "vocabDeck", "dailyCounts", "catTimes", "seenNoteVersion", "seenWhatsNew",
        "theme", "fontScale", "autoNext", "soundOn", "hapticsOn", "tabletFlip", "elapsedSec"
      ]))),
      createdAt: serverTimestamp()
    };
    await addDoc(collection(db, "student_snapshots"), payload);
  },

  async restoreCloudSnapshot(snapId) {
    const snap = await getDoc(doc(db, "student_snapshots", snapId));
    if (!snap.exists()) throw new Error("Yedek noktası bulunamadı");
    const raw = JSON.parse(snap.data().snapshotJson || "{}");
    await this.restoreStudyJson(raw);
  },

  async deleteCloudSnapshot(snapId) {
    await deleteDoc(doc(db, "student_snapshots", snapId));
  },

  async pushVocabToStudent(en, tr, pos) {
    await this.updateStudyState(s => {
      s.vocabDeck = Array.isArray(s.vocabDeck) ? s.vocabDeck : [];
      const low = String(en || "").trim().toLowerCase();
      if (low && !s.vocabDeck.some(x => String(x.en || "").toLowerCase() === low)) {
        s.vocabDeck.unshift({ en: String(en).trim(), tr: String(tr).trim(), pos: String(pos || "terim").trim(), savedAt: Date.now() });
      }
      return s;
    });
  },

  async restoreStudyJson(rawSnapshot) {
    await this.updateStudyState(() => ({
      answers: rawSnapshot.answers || {},
      eliminated: rawSnapshot.eliminated || {},
      bookmarks: rawSnapshot.bookmarks || {},
      notes: rawSnapshot.notes || {},
      highlights: rawSnapshot.highlights || {},
      mistakeBox: rawSnapshot.mistakeBox || {},
      vocabDeck: Array.isArray(rawSnapshot.vocabDeck) ? rawSnapshot.vocabDeck.slice(0, 500) : [],
      dailyCounts: rawSnapshot.dailyCounts || {},
      catTimes: rawSnapshot.catTimes || {},
      seenNoteVersion: String(rawSnapshot.seenNoteVersion || "").slice(0, 100),
      seenWhatsNew: String(rawSnapshot.seenWhatsNew || "").slice(0, 100),
      theme: String(rawSnapshot.theme || "paper").slice(0, 40),
      fontScale: String(rawSnapshot.fontScale || "md").slice(0, 20),
      autoNext: Boolean(rawSnapshot.autoNext),
      soundOn: rawSnapshot.soundOn !== false,
      hapticsOn: rawSnapshot.hapticsOn !== false,
      tabletFlip: Boolean(rawSnapshot.tabletFlip),
      elapsedSec: Math.max(0, Number(rawSnapshot.elapsedSec) || 0),
      presence: rawSnapshot.presence || {}
    }));
  },

  async saveCustomQuestion(q, isUpdate = false) {
    const id = String(q.id || ("live-" + Date.now())).replace(/[^\w-]/g, "_");
    const ref = doc(db, "custom_questions", id);
    const cleaned = cleanPlain(pickAllowed({ ...q, id, hidden: Boolean(q.hidden) }, CUSTOM_Q_FIELDS));
    cleaned.updatedBy = "Admin";
    cleaned.updatedAt = serverTimestamp();
    if (!isUpdate) {
      const exists = (await getDoc(ref)).exists();
      if (!exists) {
        cleaned.createdBy = "Admin";
        cleaned.createdAt = serverTimestamp();
      }
    }
    await setDoc(ref, cleaned, { merge: true });
    return cleaned;
  },

  async batchSaveCustomQuestions(list) {
    let added = 0;
    for (let i = 0; i < list.length; i += 350) {
      const batch = writeBatch(db);
      const chunk = list.slice(i, i + 350);
      chunk.forEach(q => {
        const id = String(q.id || ("pdf-" + Date.now() + "-" + added)).replace(/[^\w-]/g, "_");
        const cleaned = cleanPlain(pickAllowed({ ...q, id, hidden: false }, CUSTOM_Q_FIELDS));
        cleaned.createdBy = "Admin";
        cleaned.updatedBy = "Admin";
        cleaned.createdAt = serverTimestamp();
        cleaned.updatedAt = serverTimestamp();
        batch.set(doc(db, "custom_questions", id), cleaned);
        added++;
      });
      await batch.commit();
    }
    return added;
  },

  async deleteCustomQuestion(qid) {
    await deleteDoc(doc(db, "custom_questions", String(qid).replace(/[^\w-]/g, "_")));
  },

  async saveQuestionOverride(qid, patch) {
    const safeId = String(qid).replace(/[^\w-]/g, "_");
    const cleaned = cleanPlain(pickAllowed({ ...patch, id: qid }, OVERRIDE_FIELDS));
    cleaned.updatedBy = "Admin";
    cleaned.updatedAt = serverTimestamp();
    await setDoc(doc(db, "question_overrides", safeId), cleaned, { merge: true });
  },

  async clearQuestionOverride(qid) {
    const safeId = String(qid).replace(/[^\w-]/g, "_");
    await deleteDoc(doc(db, "question_overrides", safeId));
  },

  async updateStudyState(mutator) {
    const ref = doc(db, "student_study", "main");
    const snap = await getDoc(ref);
    const cur = snap.exists() ? snap.data() : {
      answers: {}, eliminated: {}, bookmarks: {}, notes: {}, highlights: {},
      mistakeBox: {}, vocabDeck: [], dailyCounts: {}, catTimes: {},
      seenNoteVersion: "", seenWhatsNew: "", theme: "paper", fontScale: "md",
      autoNext: false, soundOn: true, hapticsOn: true, tabletFlip: false,
      elapsedSec: 0, presence: {}
    };
    const copy = cleanPlain(pickAllowed(cur, [
      "answers", "eliminated", "bookmarks", "notes", "highlights", "mistakeBox",
      "vocabDeck", "dailyCounts", "catTimes", "seenNoteVersion", "seenWhatsNew",
      "theme", "fontScale", "autoNext", "soundOn", "hapticsOn", "tabletFlip",
      "elapsedSec", "presence"
    ]));
    const next = mutator(copy);
    next.presence = { ...(next.presence || {}), adminResetAt: Date.now() };
    next.updatedAt = serverTimestamp();
    await setDoc(ref, next);
  },

  async clearActivityEvents() {
    const snap = await getDocs(collection(db, "student_events"));
    const docs = [];
    snap.forEach(d => docs.push(d.ref));
    for (let i = 0; i < docs.length; i += 350) {
      const batch = writeBatch(db);
      docs.slice(i, i + 350).forEach(r => batch.delete(r));
      await batch.commit();
    }
    return docs.length;
  }
};

window.Yokdil = window.Yokdil || {};
window.Yokdil.Cloud = {
  FIREBASE_CONFIG,
  startStudentSync,
  schedulePush,
  flushStudentState,
  pingPresence,
  logEvent,
  saveExamResult,
  saveDrawing,
  Admin,
  toMs,
  isReady: () => studentReady
};
window.dispatchEvent(new CustomEvent("yokdil:cloud-ready"));
