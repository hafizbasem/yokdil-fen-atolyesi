(function () {
  const root = document.getElementById("adminRoot");
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function toast(msg) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2800);
  }

  function relTime(ms) {
    if (!ms) return "Henüz yok";
    const diff = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (diff < 20) return "Az önce";
    if (diff < 60) return `${diff} sn önce`;
    if (diff < 3600) return `${Math.floor(diff / 60)} dk önce`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} sa önce`;
    return new Date(ms).toLocaleString("tr-TR");
  }

  function clockTime(ms) {
    if (!ms) return "--:--";
    return new Date(ms).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  const state = {
    authReady: false,
    authorized: false,
    user: null,
    authError: "",
    tab: "live",
    // Live Firestore streams
    study: null,
    events: [],
    liveConfig: null,
    customGlossary: {},
    customQuestions: [],
    overrides: {},
    exams: [],
    snapshots: [],
    drawings: {},
    // UI state
    f: { src: "", cat: "", flag: "", text: "", limit: 60 },
    openQ: new Set(),
    editingQ: null,
    pdfPreview: []
  };

  let unsubAll = null;

  function cfgNow() {
    const base = (window.Yokdil && window.Yokdil.STUDIO_CONFIG) || {};
    return { ...base, ...(state.liveConfig || {}) };
  }

  function allQuestions() {
    const Y = window.Yokdil || {};
    const SRC = { ...((Y.STUDIO_CONFIG && Y.STUDIO_CONFIG.SOURCES) || {}), ...((state.liveConfig && state.liveConfig.customSources) || {}) };
    const norm = (q, isCustom) => {
      const ov = !isCustom ? (state.overrides[q.id] || null) : null;
      const merged = ov ? {
        ...q,
        ...ov,
        options: ov.options ? { ...q.options, ...ov.options } : q.options,
        optionReasons: ov.optionReasons ? { ...(q.optionReasons || {}), ...ov.optionReasons } : q.optionReasons
      } : q;
      const meta = SRC[merged.sourceId] || {};
      return {
        ...merged,
        _isCustom: Boolean(isCustom),
        _hasOverride: Boolean(ov),
        _hidden: Boolean(merged.hidden),
        _srcLabel: meta.label || merged.sourceLabel || merged.sourceId || "Canlı Kaynak",
        _srcType: meta.type || merged.sourceType || "Canlı Eklendi",
        _srcUrl: merged.sourceUrl || meta.url || ""
      };
    };

    const out = [];
    const seen = new Set();
    (Y.QUESTION_SETS || []).forEach(arr => {
      if (Array.isArray(arr)) arr.forEach(q => {
        if (q && q.id && !seen.has(q.id)) { out.push(norm(q, false)); seen.add(q.id); }
      });
    });
    (state.customQuestions || []).forEach(q => {
      if (q && q.id && !seen.has(q.id)) { out.push(norm(q, true)); seen.add(q.id); }
    });
    return out;
  }

  function validate(qs) {
    const issues = [];
    const seen = new Set();
    const G = { ...((window.Yokdil && window.Yokdil.GLOSSARY) || {}), ...(state.customGlossary || {}) };
    qs.forEach(q => {
      const tag = `${q._srcLabel} · S${q.num || "?"} (${q.id})`;
      if (seen.has(q.id)) issues.push({ lvl: "err", msg: `Tekrar eden ID: ${q.id}` });
      seen.add(q.id);
      const keys = Object.keys(q.options || {});
      if (keys.length !== 5) issues.push({ lvl: "err", msg: `${tag}: ${keys.length} şık var (5 olmalı)` });
      if (!q.options || q.options[q.answer] === undefined) issues.push({ lvl: "err", msg: `${tag}: doğru cevap (${q.answer}) şıklar arasında yok` });
      if (!q.stem || q.stem.trim().length < 4) issues.push({ lvl: "err", msg: `${tag}: soru kökü çok kısa` });
      if (!q.optionReasons) issues.push({ lvl: "warn", msg: `${tag}: şık açıklaması yok` });
      if (!q.turkishTranslation && q.category !== "Cloze Test" && q.category !== "Okuma Parçası") issues.push({ lvl: "warn", msg: `${tag}: Türkçe çeviri yok` });
    });
    Object.entries(G).forEach(([en, v]) => { if (!Array.isArray(v) || !v[0]) issues.push({ lvl: "err", msg: `Sözlük: "${en}" anlamı eksik` }); });
    return issues;
  }

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function computeMetrics(qs) {
    const st = state.study || {};
    const answers = st.answers || {};
    const recs = Object.entries(answers).filter(([, r]) => r && r.revealed);
    const ok = recs.filter(([, r]) => r.status === "ok").length;
    const err = recs.filter(([, r]) => r.status === "err").length;
    const peek = recs.length - ok - err;
    const acc = recs.length ? Math.round((ok / recs.length) * 100) : 0;
    const daily = st.dailyCounts || {};
    const todayCnt = daily[todayKey()] || 0;
    const mistakes = Object.keys(st.mistakeBox || {}).filter(k => (st.mistakeBox[k] || 0) > 0);
    const notes = Object.entries(st.notes || {}).filter(([, v]) => Boolean(v));
    const bms = Object.keys(st.bookmarks || {}).filter(k => st.bookmarks[k]);
    const vocab = Array.isArray(st.vocabDeck) ? st.vocabDeck : [];
    const pres = st.presence || {};
    const lastMs = pres.lastSeenAt || (window.Yokdil.Cloud ? window.Yokdil.Cloud.toMs(st.updatedAt) : 0);
    const isOnline = Boolean(pres.online && lastMs && (Date.now() - lastMs) < 120000);

    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if ((daily[k] || 0) > 0) streak++;
      else if (i > 0) break;
    }

    // Weakest category insight
    const byCat = {};
    qs.forEach(q => {
      const r = answers[q.id];
      if (!r || !r.revealed) return;
      const c = (byCat[q.category] = byCat[q.category] || { done: 0, ok: 0 });
      c.done++;
      if (r.status === "ok") c.ok++;
    });
    let weakestCat = null, worstRate = 2;
    Object.entries(byCat).forEach(([cat, d]) => {
      if (d.done >= 1) {
        const rate = d.ok / d.done;
        if (rate < worstRate) { worstRate = rate; weakestCat = { cat, pct: Math.round(rate * 100), done: d.done }; }
      }
    });

    const clueUses = state.events.filter(e => e.type === "clue").length;

    return {
      totalQ: qs.filter(q => !q._hidden).length,
      recs, ok, err, peek, acc, todayCnt, mistakes, notes, bms, vocab,
      daily, catTimes: st.catTimes || {}, elapsedSec: st.elapsedSec || 0,
      pres, lastMs, isOnline, streak, weakestCat, clueUses
    };
  }

  // ---------- Views ----------
  function renderAuthGate() {
    root.innerHTML = `
      <div class="ad-gate">
        <div class="box">
          <div class="ad-brand" style="padding:0;">Canlı Yönetim Paneli<small>YÖKDİL Fen Atölyesi · Yönetici</small></div>
          <div class="ad-sub">
            Gerçek zamanlı Cloud Firestore bağlantısı. Giriş sunucu tarafında yalnızca <strong>admin (Firebase custom claim)</strong> hesabına izin verir.
          </div>
          <button class="btn primary" style="padding:12px 16px; font-size:0.9rem;" data-act="google-signin">Google ile Yönetici Girişi</button>
          <button class="btn sm" data-act="google-signin-redirect">Aynı Sekmede Giriş Yap (Mobil / Popup Engelli)</button>
          ${state.authError ? `<div class="ad-issue err">${esc(state.authError)}</div>` : ""}
          <div style="font-size:0.75rem; color:var(--ink-muted); border-top:1px solid var(--border); padding-top:10px;">
            Öğrencinin uygulamasında bu sayfaya hiçbir bağlantı yoktur.
          </div>
        </div>
      </div>
    `;
  }

  function renderEventItem(ev) {
    const ms = window.Yokdil.Cloud ? window.Yokdil.Cloud.toMs(ev.createdAt) : 0;
    const t = clockTime(ms);
    let cls = "info", icon = "•", text = ev.detail || ev.type;
    if (ev.type === "answer") {
      if (ev.status === "peek") {
        cls = "info"; icon = "👁";
        text = `<strong>${esc(ev.qLabel || ev.qid)}</strong> — Cevaba baktı (${esc(ev.correct || "")})`;
      } else {
        cls = ev.status === "ok" ? "ok" : "err";
        icon = ev.status === "ok" ? "✅" : "❌";
        text = `<strong>${esc(ev.qLabel || ev.qid)}</strong> (${esc(ev.category || "")}) — ${ev.status === "ok" ? `Doğru (${esc(ev.chosen)})` : `Yanlış (${esc(ev.chosen)} → Doğrusu ${esc(ev.correct)})`}${ev.secSpent ? ` · ${ev.secSpent} sn` : ""}`;
      }
    } else if (ev.type === "clue") {
      icon = "✨"; text = `<strong>${esc(ev.qLabel || ev.qid)}</strong> — ${esc(ev.detail || "İpucu kullandı")}`;
    } else if (ev.type === "bookmark") {
      icon = "★"; text = `<strong>${esc(ev.qLabel || ev.qid)}</strong> — İşaretliler'e ekledi`;
    } else if (ev.type === "vocab") {
      icon = "📖"; text = `Kelime defterine ekledi: <strong>${esc(ev.detail)}</strong>`;
    } else if (ev.type === "note") {
      icon = "✎"; text = `Not yazdı (${esc(ev.qid || "")}): <em>"${esc(ev.detail)}"</em>`;
    } else if (ev.type === "exam_finish") {
      cls = "ok"; icon = "🏁"; text = `<strong>${esc(ev.detail)}</strong>`;
    } else if (ev.type === "session_start") {
      icon = "👋"; text = esc(ev.detail || "Uygulamayı açtı");
    }
    return `
      <div class="ad-ev ${cls}">
        <span>${icon}</span>
        <div style="flex:1; min-width:0;">
          <div>${text}</div>
          <div style="font-size:0.71rem; color:var(--ink-muted); margin-top:2px;">${esc(ev.device || "")} · ${relTime(ms)}</div>
        </div>
        <span class="ad-ev-time">${t}</span>
      </div>
    `;
  }

  function viewLive(qs, m, cfg) {
    const goal = cfg.dailyGoal || 10;
    const pageMap = { home: "Ana Sayfa", solve: "Soru Çözüyor", optical: "Optik Form", studio: "Atölyem", vocab: "Kelime Defteri", guide: "Cep Rehberi", summary: "Karne" };
    const presText = m.isOnline
      ? `<strong>Öğrenci şu an aktif</strong> · ${esc(m.pres.device || "Cihaz")} · ${esc(pageMap[m.pres.page] || m.pres.page || "Çalışıyor")}${m.pres.currentQLabel && m.pres.page === "solve" ? ` · <span class="tag exam-tag">${esc(m.pres.currentQLabel)}</span>` : ""}`
      : `<strong>Öğrenci şu an çevrimdışı</strong> · Son görülme: ${esc(relTime(m.lastMs))}${m.pres.device ? ` (${esc(m.pres.device)})` : ""}`;

    const activeMission = cfg.customMission && cfg.customMission.active ? cfg.customMission : null;

    return `
      <div class="ad-top">
        <div>
          <h1>Canlı Kontrol Merkezi</h1>
          <div class="ad-sub">Öğrencinin telefon ve tabletinden gelen tüm veriler anlık akar · Sayfa yenilemeye gerek yok.</div>
        </div>
        <span class="ad-live-pill"><span class="ad-dot"></span> Firestore Canlı</span>
      </div>

      <section class="ad-presence${m.isOnline ? " online" : ""}">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; font-size:0.88rem;">
          <span class="ad-live-pill${m.isOnline ? "" : " off"}"><span class="ad-dot"></span> ${m.isOnline ? "ÇEVRİMİÇİ" : "SON GÖRÜLME"}</span>
          <div>${presText}</div>
        </div>
        <a class="btn sm" href="index.html" target="_blank">Öğrenci Ekranını Aç ↗</a>
      </section>

      <div class="ad-cards">
        <div class="ad-card accent"><div class="n">${m.todayCnt}/${goal}</div><div class="l">Bugünkü hedef</div></div>
        <div class="ad-card"><div class="n">${m.recs.length}/${m.totalQ}</div><div class="l">Çözülen soru</div></div>
        <div class="ad-card good"><div class="n">%${m.acc}</div><div class="l">Doğruluk (${m.ok} D · ${m.err} Y)</div></div>
        <div class="ad-card ${m.mistakes.length ? "warn" : "good"}"><div class="n">${m.mistakes.length}</div><div class="l">Tekrar kutusu</div></div>
        <div class="ad-card"><div class="n">${m.streak}</div><div class="l">Günlük seri</div></div>
        <div class="ad-card"><div class="n">${m.vocab.length}</div><div class="l">Kelime defteri</div></div>
        <div class="ad-card"><div class="n">${m.clueUses}</div><div class="l">İpucu kullanımı</div></div>
        <div class="ad-card"><div class="n">${Math.round(m.elapsedSec / 60)} dk</div><div class="l">Toplam çalışma</div></div>
      </div>

      ${m.weakestCat ? `
        <div class="ad-issue" style="justify-content:space-between; align-items:center; flex-wrap:wrap; border-color:var(--rose-border); background:var(--rose-soft);">
          <div>
            <strong>🎯 Akıllı Koç Özeti:</strong> Şu an en çok destek gereken konu <strong>${esc(m.weakestCat.cat)}</strong> (%${m.weakestCat.pct} doğruluk, ${m.weakestCat.done} soru) · Tahmini YÖKDİL puanı: <strong>${m.acc}</strong> / ${cfg.targetScore || 75} hedef.
          </div>
          <button type="button" class="btn sm primary" data-assign-weak="${esc(m.weakestCat.cat)}">⚡ Bu Konudan Özel Görev Ata</button>
        </div>
      ` : ""}

      <div class="ad-grid2">
        <section class="panel-box">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <h2 style="margin:0;">Canlı Hareket Akışı</h2>
            <span style="font-family:var(--font-mono); font-size:0.7rem; color:var(--ink-muted);">Son ${state.events.length} olay</span>
          </div>
          <div class="ad-feed">
            ${state.events.length ? state.events.map(renderEventItem).join("") : `<div class="ad-sub" style="padding:18px 0;">Henüz canlı hareket kaydı yok. Öğrenci uygulamayı açıp bir şıkka dokunduğu saniye burada belirecek.</div>`}
          </div>
        </section>

        <div style="display:flex; flex-direction:column; gap:14px;">
          <section class="panel-box" style="display:flex; flex-direction:column; gap:9px;">
            <h2 style="margin:0;">Öğrenciye Anlık Not Gönder</h2>
            <div>
              <label class="ad-lbl" for="qNoteTitle">Başlık</label>
              <input id="qNoteTitle" class="ad-input full" value="${esc(cfg.personalNoteTitle || "Günün Çalışma Notu")}" />
            </div>
            <div>
              <label class="ad-lbl" for="qNoteBody">Mesajın</label>
              <textarea id="qNoteBody" class="ad-input" rows="3">${esc(cfg.personalNote || "")}</textarea>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn primary sm" data-act="quick-send-note">⚡ Anında Gönder</button>
              <button type="button" class="btn sm" data-tab="config">Görev &amp; Kaynaklar →</button>
            </div>
          </section>

          <section class="panel-box" style="display:flex; flex-direction:column; gap:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <h2 style="margin:0;">Aktif Özel Görev</h2>
              ${activeMission ? `<span class="ad-flag good">Öğrenci ekranında GÖRÜNÜYOR</span>` : `<span class="ad-flag">YOK</span>`}
            </div>
            ${activeMission ? `
              <div style="font-size:0.84rem;"><strong>${esc(activeMission.title)}</strong> — ${esc(activeMission.message || "")} (${activeMission.count || 8} soru)</div>
              <button type="button" class="btn sm danger" data-act="clear-mission">Görevi Kaldır</button>
            ` : `<div class="ad-sub">Şu an aktif özel görev yok. <strong>Not, Görev &amp; Kaynaklar</strong> sekmesinden tek tıkla atayabilirsin.</div>`}
          </section>
        </div>
      </div>
    `;
  }

  function viewProgress(qs, m, cfg) {
    const byId = new Map(qs.map(q => [q.id, q]));
    const goal = cfg.dailyGoal || 10;
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      days.push({ k, n: m.daily[k] || 0, lbl: `${d.getDate()}/${d.getMonth() + 1}` });
    }
    const maxN = Math.max(goal, ...days.map(d => d.n));

    const catAgg = {};
    const srcAgg = new Map();
    qs.filter(q => !q._hidden).forEach(q => {
      const c = (catAgg[q.category] = catAgg[q.category] || { total: 0, done: 0, ok: 0 });
      c.total++;
      if (!srcAgg.has(q.sourceId)) srcAgg.set(q.sourceId, { label: q._srcLabel, total: 0, done: 0, ok: 0 });
      const s = srcAgg.get(q.sourceId);
      s.total++;
      const r = (state.study && state.study.answers && state.study.answers[q.id]) || null;
      if (r && r.revealed) {
        c.done++; s.done++;
        if (r.status === "ok") { c.ok++; s.ok++; }
      }
    });

    const wrongs = m.recs.filter(([, r]) => r.status === "err");
    const qLine = (id) => {
      const q = byId.get(id);
      return q ? `<strong>${esc(q._srcLabel)} · S${q.num}</strong> — ${esc((q.stem || "").slice(0, 75))}` : esc(id);
    };

    return `
      <div class="ad-top">
        <div>
          <h1>Öğrencinin Gerçek İlerlemesi</h1>
          <div class="ad-sub">Cloud Firestore üzerinden otomatik okunuyor · Son güncelleme: ${esc(relTime(m.lastMs))} · ${Object.keys(state.drawings || {}).length} soruda S-Pen çizimi senkronlu</div>
        </div>
        <div style="display:flex; gap:7px; flex-wrap:wrap;">
          <button type="button" class="btn sm primary" data-act="create-snapshot">📸 Bulut Yedeği Al</button>
          <button type="button" class="btn sm" data-act="export-study-json">⬇ JSON İndir</button>
          <label class="btn sm" style="cursor:pointer;">⬆ JSON Geri Yükle<input type="file" id="restoreStudyInput" accept=".json" style="display:none;" /></label>
          ${m.mistakes.length ? `<button type="button" class="btn sm rose" data-act="clear-mistakes">Tekrar Kutusunu Temizle</button>` : ""}
          <button type="button" class="btn sm danger" data-act="reset-all-progress">İlerlemeyi Sıfırla</button>
        </div>
      </div>

      <div class="ad-grid2">
        <section class="panel-box">
          <h2>Mini Deneme Geçmişi &amp; Puan Gelişimi (${state.exams.length})</h2>
          ${state.exams.length ? `
            <table class="ad-table">
              <tr><th>Tarih</th><th>Kaynak</th><th>Doğru</th><th>Puan</th><th></th></tr>
              ${state.exams.slice(0, 12).map(ex => `
                <tr>
                  <td style="white-space:nowrap; font-size:0.74rem; color:var(--ink-muted);">${ex.createdAtMs ? new Date(ex.createdAtMs).toLocaleDateString("tr-TR") : "Yeni"}</td>
                  <td>${esc(ex.sourceLabel)}<div style="font-size:0.7rem; color:var(--ink-muted);">${esc(ex.device || "")}${ex.durationSec ? ` · ${Math.round(ex.durationSec / 60)} dk` : ""}</div></td>
                  <td>${ex.ok}/${ex.total}</td>
                  <td><span class="ad-flag ${ex.score >= (cfg.targetScore || 75) ? "good" : "live"}">${ex.score}</span></td>
                  <td><button type="button" class="btn sm" data-del-exam="${esc(ex._id)}" title="Kaydı sil">✕</button></td>
                </tr>
              `).join("")}
            </table>
          ` : `<div class="ad-sub">Öğrenci henüz Mini Deneme tamamlamadı. Tamamladığı her denemenin puanı burada grafik ve tablo olarak birikecek.</div>`}
        </section>

        <section class="panel-box">
          <h2>Bulut Yedek Noktaları (${state.snapshots.length})</h2>
          <div class="ad-sub" style="margin-bottom:8px;">İstediğin an <strong>📸 Bulut Yedeği Al</strong> ile güvenli kayıt oluştur; tek tıkla o güne geri dönebilirsin.</div>
          ${state.snapshots.length ? `
            <table class="ad-table">
              <tr><th>Yedek</th><th>Özet</th><th>İşlem</th></tr>
              ${state.snapshots.slice(0, 10).map(sn => `
                <tr>
                  <td><strong>${esc(sn.label)}</strong><div style="font-size:0.7rem; color:var(--ink-muted);">${sn.createdAtMs ? new Date(sn.createdAtMs).toLocaleString("tr-TR") : ""}</div></td>
                  <td style="font-size:0.76rem;">${sn.answeredCount || 0} soru · ${sn.correctCount || 0} doğru · ${sn.vocabCount || 0} kelime</td>
                  <td style="white-space:nowrap;">
                    <button type="button" class="btn sm primary" data-restore-snap="${esc(sn._id)}">↺ Geri Yükle</button>
                    <button type="button" class="btn sm" data-del-snap="${esc(sn._id)}">✕</button>
                  </td>
                </tr>
              `).join("")}
            </table>
          ` : `<div class="ad-sub">Henüz bulut yedeği alınmadı.</div>`}
        </section>
      </div>

      <div class="ad-grid2">
        <section class="panel-box">
          <h2>Son 14 Günlük Çalışma (Hedef ${goal}/gün)</h2>
          <div class="ad-bars7">
            ${days.map(d => `<div><span>${d.n || ""}</span><i class="${d.n >= goal ? "hit" : ""}" style="height:${Math.max(3, Math.round((d.n / maxN) * 82))}px"></i><span>${d.lbl}</span></div>`).join("")}
          </div>
        </section>

        <section class="panel-box">
          <h2>Kaynak Bazlı İlerleme</h2>
          <table class="ad-table">
            <tr><th>Kaynak</th><th>Çözülen</th><th>Doğru</th></tr>
            ${[...srcAgg.values()].map(s => `
              <tr>
                <td>${esc(s.label)}</td>
                <td style="width:36%">${s.done}/${s.total}<div class="ad-bar rose"><i style="width:${s.total ? Math.round((s.done / s.total) * 100) : 0}%"></i></div></td>
                <td>${s.ok}</td>
              </tr>
            `).join("")}
          </table>
        </section>
      </div>

      <div class="ad-grid2">
        <section class="panel-box">
          <h2>Konu Bazlı Doğruluk &amp; Hız</h2>
          <table class="ad-table">
            <tr><th>Konu</th><th>Doğruluk</th><th>Ort. Süre</th></tr>
            ${Object.entries(catAgg).map(([c, a]) => {
              const t = m.catTimes[c];
              const avg = t && t.count ? `${Math.round(t.totalSec / t.count)} sn` : "—";
              const pct = a.done ? Math.round((a.ok / a.done) * 100) : null;
              return `<tr>
                <td>${esc(c)}<div style="font-size:0.7rem; color:var(--ink-muted);">${a.done}/${a.total} çözüldü</div></td>
                <td style="width:40%">${pct === null ? "—" : `<div class="ad-bar"><i style="width:${pct}%; ${pct < 55 ? "background:var(--err)" : ""}"></i></div>%${pct}`}</td>
                <td>${avg}</td>
              </tr>`;
            }).join("")}
          </table>
        </section>

        <section class="panel-box">
          <h2>Yanlış Yaptığı Sorular (${wrongs.length})</h2>
          <div style="max-height:360px; overflow-y:auto;">
            <table class="ad-table">
              <tr><th>Soru</th><th>Seçim</th><th>İşlem</th></tr>
              ${wrongs.map(([id, r]) => `
                <tr>
                  <td>${qLine(id)}</td>
                  <td style="white-space:nowrap;"><span class="ad-flag bad">${esc(r.chosen || "-")}</span> → <span class="ad-flag good">${esc((byId.get(id) || {}).answer || "?")}</span></td>
                  <td><button type="button" class="btn sm" data-reset-q="${esc(id)}" title="Bu soruyu Öğrenci ekranında yeniden çözülebilir yap">↺ Aç</button></td>
                </tr>
              `).join("") || `<tr><td colspan="3" style="color:var(--ink-muted);">Yanlış yapılan soru yok!</td></tr>`}
            </table>
          </div>
        </section>
      </div>

      <div class="ad-grid2">
        <section class="panel-box">
          <h2>Öğrencinin Notları (${m.notes.length})</h2>
          ${m.notes.map(([id, txt]) => `<div class="ad-issue" style="margin-bottom:6px;"><div><div style="font-size:0.72rem; color:var(--ink-muted);">${qLine(id)}</div><div>${esc(txt)}</div></div></div>`).join("") || `<div class="ad-sub">Henüz not yazmadı.</div>`}
        </section>

        <section class="panel-box" style="display:flex; flex-direction:column; gap:10px;">
          <h2 style="margin:0;">Kelime Defteri (${m.vocab.length})</h2>
          <div style="display:flex; flex-wrap:wrap; gap:5px;">
            ${m.vocab.map(w => `<span class="kv-pill"><b>${esc(w.en)}</b> · ${esc(w.tr)}</span>`).join("") || `<span class="ad-sub">Henüz kelime kaydetmedi.</span>`}
          </div>
          <div style="border-top:1px solid var(--border); padding-top:10px;">
            <label class="ad-lbl">Öğrencinin Defterine Canlı Kelime Ekle</label>
            <div style="display:grid; grid-template-columns:1fr 1fr auto; gap:6px;">
              <input id="pushVocEn" class="ad-input" placeholder="İngilizce (ör. catalyst)" />
              <input id="pushVocTr" class="ad-input" placeholder="Türkçe (ör. katalizör)" />
              <button type="button" class="btn sm primary" data-act="push-vocab-Öğrenci">+ Ekle</button>
            </div>
          </div>
          <h2 style="margin:6px 0 0;">★ İşaretlediği Sorular (${m.bms.length})</h2>
          ${m.bms.map(id => `<div style="font-size:0.81rem; padding:4px 0; border-bottom:1px solid var(--border);">${qLine(id)}</div>`).join("") || `<div class="ad-sub">İşaretli soru yok.</div>`}
        </section>
      </div>
    `;
  }

  function viewConfig(qs, cfg) {
    const hiddenSet = new Set(cfg.hiddenSources || []);
    const srcMap = new Map();
    const cfgSrcs = { ...((window.Yokdil && window.Yokdil.STUDIO_CONFIG && window.Yokdil.STUDIO_CONFIG.SOURCES) || {}), ...(cfg.customSources || {}) };
    Object.values(cfgSrcs).forEach(s => srcMap.set(s.id, { id: s.id, label: s.label, type: s.type, count: 0 }));
    qs.forEach(q => {
      if (!srcMap.has(q.sourceId)) srcMap.set(q.sourceId, { id: q.sourceId, label: q._srcLabel, type: q._srcType, count: 0 });
      srcMap.get(q.sourceId).count++;
    });
    const sources = [...srcMap.values()];
    const cats = ["Tümü", ...new Set(qs.map(q => q.category))];
    const curM = cfg.customMission || {};
    const customGlossEntries = Object.entries(state.customGlossary || {});

    return `
      <div class="ad-top">
        <div>
          <h1>Canlı Not, Görev, Kaynak &amp; Sözlük Yönetimi</h1>
          <div class="ad-sub">Her kayıt doğrudan Cloud Firestore'a gider; Öğrencinin cihazı anında güncellenir.</div>
        </div>
      </div>

      <div class="ad-grid2">
        <section class="panel-box ad-form">
          <h2 style="margin:0;">Günün Notu &amp; Hedefler</h2>
          <div><label class="ad-lbl">Günün Notu Başlığı</label><input id="cfNoteTitle" class="ad-input full" value="${esc(cfg.personalNoteTitle || "")}" /></div>
          <div><label class="ad-lbl">Günün Notu Metni</label><textarea id="cfNote" class="ad-input" rows="3">${esc(cfg.personalNote || "")}</textarea></div>
          <div><label class="ad-lbl">Karşılama Cümlesi</label><input id="cfWelcome" class="ad-input full" value="${esc(cfg.welcomeSubtitle || "")}" /></div>
          <div class="ad-row2">
            <div><label class="ad-lbl">Günlük Soru Hedefi</label><input id="cfGoal" type="number" min="1" max="200" class="ad-input full" value="${cfg.dailyGoal || 10}" /></div>
            <div><label class="ad-lbl">Hedef YÖKDİL Puanı</label><input id="cfTarget" type="number" min="10" max="100" class="ad-input full" value="${cfg.targetScore || 75}" /></div>
          </div>
          <div class="ad-row2">
            <div><label class="ad-lbl">Yenilik Kodu</label><input id="cfNewsV" class="ad-input full" value="${esc(cfg.whatsNewVersion || "")}" /></div>
            <div><label class="ad-lbl">Yenilik Metni</label><input id="cfNews" class="ad-input full" value="${esc(cfg.whatsNewText || "")}" /></div>
          </div>
          <button type="button" class="btn primary" data-act="save-live-config">⚡ Canlı Kaydet &amp; Yayınla</button>
        </section>

        <section class="panel-box ad-form" style="align-content:start;">
          <h2 style="margin:0;">Öğrenciye Özel Canlı Görev Ata</h2>
          <div class="ad-sub">Ana sayfasında özel bir görev kartı olarak anında belirir ve tek tıkla seçtiğin soruları açar.</div>
          <div><label class="ad-lbl">Görev Başlığı</label><input id="msTitle" class="ad-input full" value="${esc(curM.title || "Akşam Mini Çalışması")}" placeholder="Ör: 2026-YÖKDİL/1 Tekrarı" /></div>
          <div><label class="ad-lbl">Kısa Motivasyon Mesajı</label><input id="msMsg" class="ad-input full" value="${esc(curM.message || "Sakin sakin çöz, sonunda birlikte bakalım.")}" /></div>
          <div class="ad-row2">
            <div>
              <label class="ad-lbl">Kaynak</label>
              <select id="msSrc" class="ad-input full">
                <option value="Tümü">Tüm Kaynaklar</option>
                ${sources.map(s => `<option value="${esc(s.id)}" ${curM.sourceId === s.id ? "selected" : ""}>${esc(s.label)}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="ad-lbl">Konu</label>
              <select id="msCat" class="ad-input full">
                ${cats.map(c => `<option value="${esc(c)}" ${curM.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div><label class="ad-lbl">Soru Sayısı</label><input id="msCount" type="number" min="1" max="30" class="ad-input full" value="${curM.count || 8}" /></div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn primary" data-act="send-mission">⚡ Görevi Canlı Gönder</button>
            ${curM.active ? `<button type="button" class="btn danger" data-act="clear-mission">Aktif Görevi Kaldır</button>` : ""}
          </div>
        </section>
      </div>

      <div class="ad-grid2">
        <section class="panel-box">
          <h2>Kaynak Görünürlük &amp; Canlı Yeni Kaynak Ekle</h2>
          <div class="ad-sub" style="margin-bottom:8px;">İstediğin kaynağı Öğrenci'den gizleyebilir veya yeni ÖSYM sınav kaynağı tanımlayabilirsin.</div>
          <table class="ad-table">
            <tr><th>Kaynak</th><th>Soru</th><th>Durum</th></tr>
            ${sources.map(s => {
              const isHid = hiddenSet.has(s.id);
              return `<tr class="${isHid ? "is-hidden" : ""}">
                <td><strong>${esc(s.label)}</strong><div style="font-size:0.71rem; color:var(--ink-muted);">${esc(s.type)}</div></td>
                <td>${s.count}</td>
                <td><button type="button" class="btn sm ${isHid ? "" : "primary"}" data-toggle-src="${esc(s.id)}">${isHid ? "🙈 Gizli — Aç" : "👁 Aktif — Gizle"}</button></td>
              </tr>`;
            }).join("")}
          </table>
          <div style="border-top:1px solid var(--border); margin-top:12px; padding-top:10px; display:grid; gap:6px;">
            <label class="ad-lbl">Yeni Canlı Kaynak Kartı Tanımla</label>
            <div class="ad-row2">
              <input id="csId" class="ad-input" placeholder="ID (ör. osym-2025-2)" />
              <input id="csLabel" class="ad-input" placeholder="Kaynak Adı (ör. 2025-YÖKDİL/2 Fen)" />
            </div>
            <div class="ad-row2">
              <input id="csUrl" class="ad-input" placeholder="Resmi link (https://www.osym.gov.tr/...)" />
              <input id="csDesc" class="ad-input" placeholder="Kısa açıklama" />
            </div>
            <button type="button" class="btn sm primary" data-act="add-custom-source">+ Canlı Kaynak Kartı Ekle</button>
          </div>
          <div style="border-top:1px solid var(--border); margin-top:12px; padding-top:10px; display:grid; gap:6px;">
            <label class="ad-lbl">Canlı Duyuru / Mola Bandı (${cfg.maintenanceMode ? "AÇIK" : "KAPALI"})</label>
            <input id="maintMsg" class="ad-input full" value="${esc(cfg.maintenanceMessage || "Yeni ÖSYM soruları yükleniyor, birkaç dakika içinde hazır olacak ✨")}" />
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn sm ${cfg.maintenanceMode ? "danger" : "rose"}" data-act="toggle-maint">${cfg.maintenanceMode ? "Duyuru Bandını Kapat" : "Duyuru Bandını Aç"}</button>
            </div>
          </div>
        </section>

        <section class="panel-box ad-form" style="align-content:start;">
          <h2 style="margin:0;">Canlı Dokun-Anla Sözlük (+${customGlossEntries.length} özel terim)</h2>
          <div class="ad-sub">Buraya eklediğin Fen terimleri Öğrencinin soru metinlerinde anında altı noktalı tıklanabilir olur.</div>
          <div style="display:grid; grid-template-columns:1fr 1fr 90px auto; gap:6px;">
            <input id="glEn" class="ad-input" placeholder="İngilizce (en)" />
            <input id="glTr" class="ad-input" placeholder="Türkçe anlamı" />
            <input id="glPos" class="ad-input" placeholder="tür (fiil/isim)" value="isim" />
            <button type="button" class="btn sm primary" data-act="add-glossary">+ Ekle</button>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:5px; max-height:220px; overflow-y:auto;">
            ${customGlossEntries.map(([en, v]) => `
              <span class="kv-pill"><b>${esc(en)}</b> (${esc(v[1] || "")}): ${esc(v[0] || "")} <button type="button" style="border:none; background:none; cursor:pointer; color:var(--err); font-weight:700;" data-del-gloss="${esc(en)}">✕</button></span>
            `).join("") || `<span class="ad-sub">376 yerleşik Fen kelimesine ek henüz özel kelime eklenmedi.</span>`}
          </div>
        </section>
      </div>
    `;
  }

  function viewQuestions(qs) {
    const f = state.f;
    const cats = [...new Set(qs.map(q => q.category))];
    const srcs = [...new Map(qs.map(q => [q.sourceId, q._srcLabel])).entries()];
    const txt = f.text.toLowerCase();
    const answers = (state.study && state.study.answers) || {};

    const list = qs.filter(q => {
      if (f.src && q.sourceId !== f.src) return false;
      if (f.cat && q.category !== f.cat) return false;
      if (f.flag === "wrong" && answers[q.id]?.status !== "err") return false;
      if (f.flag === "custom" && !q._isCustom) return false;
      if (f.flag === "hidden" && !q._hidden) return false;
      if (f.flag === "edited" && !q._hasOverride && !q._isCustom) return false;
      if (txt && !`${q.stem} ${q.passage || ""} ${Object.values(q.options || {}).join(" ")} ${q.id}`.toLowerCase().includes(txt)) return false;
      return true;
    });
    const shown = list.slice(0, f.limit);

    return `
      <div class="ad-top">
        <div>
          <h1>Sorular — Tam Canlı Düzenleme</h1>
          <div class="ad-sub">${list.length} / ${qs.length} soru · Satıra tıkla, şıklar ve neden-yanlış açıklamaları dahil her alanı anında düzenle.</div>
        </div>
        <button type="button" class="btn primary sm" data-tab="add">+ Canlı Soru / PDF Ekle</button>
      </div>

      <div class="ad-filters">
        <select data-f="src"><option value="">Tüm kaynaklar</option>${srcs.map(([id, l]) => `<option value="${esc(id)}" ${f.src === id ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
        <select data-f="cat"><option value="">Tüm konular</option>${cats.map(c => `<option ${f.cat === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
        <select data-f="flag">
          <option value="">Tüm durumlar</option>
          <option value="wrong" ${f.flag === "wrong" ? "selected" : ""}>Öğrenci yanlış yaptı</option>
          <option value="custom" ${f.flag === "custom" ? "selected" : ""}>Canlı eklenenler</option>
          <option value="edited" ${f.flag === "edited" ? "selected" : ""}>Düzenlenenler</option>
          <option value="hidden" ${f.flag === "hidden" ? "selected" : ""}>Gizlenenler</option>
        </select>
        <input class="ad-input" data-f="text" value="${esc(f.text)}" placeholder="Ara: kelime, soru, ID..." />
      </div>

      <div class="panel-box" style="padding:6px 10px; overflow-x:auto;">
        <table class="ad-table">
          <tr><th>#</th><th>Kaynak</th><th>Konu</th><th>Soru</th><th>Cevap</th><th>YÖKDİL</th></tr>
          ${shown.map(q => {
            const r = answers[q.id];
            const st = r && r.revealed
              ? (r.status === "ok" ? `<span class="ad-flag good">doğru</span>` : r.status === "err" ? `<span class="ad-flag bad">yanlış (${esc(r.chosen || "-")})</span>` : `<span class="ad-flag">baktı</span>`)
              : `<span style="color:var(--ink-muted)">—</span>`;
            const tags = `${q._isCustom ? `<span class="ad-flag live">CANLI</span>` : ""}${q._hasOverride ? `<span class="ad-flag">DÜZENLENDİ</span>` : ""}${q._hidden ? `<span class="ad-flag bad">GİZLİ</span>` : ""}${state.drawings[q.id] ? `<span class="ad-flag good">✎ ÇİZİM</span>` : ""}`;
            const open = state.openQ.has(q.id);
            return `
              <tr class="clickable${q._hidden ? " is-hidden" : ""}" data-open-q="${esc(q.id)}">
                <td>${q.num || "—"}</td>
                <td>${esc(q._srcLabel)} ${tags}</td>
                <td>${esc(q.category)}</td>
                <td>${esc((q.stem || "").slice(0, 88))}</td>
                <td><strong>${esc(q.answer)}</strong></td>
                <td>${st}</td>
              </tr>
              ${open ? `<tr><td colspan="6">${renderQuestionDetail(q)}</td></tr>` : ""}
            `;
          }).join("")}
        </table>
        ${list.length > shown.length ? `<div style="text-align:center; padding:10px;"><button type="button" class="btn sm" data-more-q="1">Daha fazla göster (${list.length - shown.length})</button></div>` : ""}
      </div>
    `;
  }

  function renderQuestionDetail(q) {
    const isEd = state.editingQ === q.id;
    const cats = ["Kelime & Dilbilgisi", "Cloze Test", "Cümle Tamamlama", "Çeviri", "Paragraf Tamamlama", "Anlam Bozan", "Okuma Parçası"];
    if (isEd) {
      const opts = q.options || {};
      const rs = q.optionReasons || {};
      return `
        <div class="ad-detail">
          <strong>Tam Canlı Soru Düzenleyici (${esc(q.id)})</strong>
          <div class="ad-row2">
            <div><label class="ad-lbl">Konu</label><select id="edCat" class="ad-input full">${cats.map(c => `<option ${q.category === c ? "selected" : ""}>${c}</option>`).join("")}</select></div>
            <div><label class="ad-lbl">Doğru Şık</label><select id="edAns" class="ad-input full">${["A", "B", "C", "D", "E"].map(x => `<option ${q.answer === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
          </div>
          <div><label class="ad-lbl">Okuma / Cloze Parçası (isteğe bağlı)</label><textarea id="edPassage" class="ad-input" rows="2">${esc(q.passage || "")}</textarea></div>
          <div><label class="ad-lbl">Soru Kökü</label><textarea id="edStem" class="ad-input" rows="3">${esc(q.stem || "")}</textarea></div>
          <div>
            <label class="ad-lbl">Şıklar (A–E) ve Neden Yanlış / Doğru Açıklamaları</label>
            <div style="display:grid; gap:6px;">
              ${["A", "B", "C", "D", "E"].map(k => `
                <div class="ad-row2">
                  <input id="edOpt${k}" class="ad-input" value="${esc(opts[k] || "")}" placeholder="${k} şıkkı" />
                  <input id="edRea${k}" class="ad-input" value="${esc(rs[k] || "")}" placeholder="${k} şıkkı açıklaması (neden doğru/yanlış)" />
                </div>
              `).join("")}
            </div>
          </div>
          <div><label class="ad-lbl">İpucu (Clue)</label><input id="edClue" class="ad-input full" value="${esc(q.clue || "")}" /></div>
          <div><label class="ad-lbl">Çözüm Özeti (Hint)</label><textarea id="edHint" class="ad-input" rows="2">${esc(q.hint || "")}</textarea></div>
          <div><label class="ad-lbl">Tam Türkçe Çeviri</label><textarea id="edTr" class="ad-input" rows="2">${esc(q.turkishTranslation || "")}</textarea></div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn primary sm" data-save-edit="${esc(q.id)}" data-is-custom="${q._isCustom ? "1" : "0"}">⚡ Canlı Kaydet</button>
            <button type="button" class="btn sm" data-cancel-edit="1">Vazgeç</button>
          </div>
        </div>
      `;
    }

    return `
      <div class="ad-detail">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <span class="tag">${esc(q.id)}</span>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn sm primary" data-start-edit="${esc(q.id)}">✎ Tam Canlı Düzenle</button>
            <button type="button" class="btn sm" data-toggle-hide="${esc(q.id)}" data-is-custom="${q._isCustom ? "1" : "0"}" data-cur-hidden="${q._hidden ? "1" : "0"}">${q._hidden ? "👁 Göster" : "🙈 Gizle"}</button>
            ${q._hasOverride ? `<button type="button" class="btn sm" data-clear-override="${esc(q.id)}">↺ Orijinale Dön</button>` : ""}
            ${q._isCustom ? `<button type="button" class="btn sm danger" data-del-custom="${esc(q.id)}">🗑 Kalıcı Sil</button>` : ""}
          </div>
        </div>
        ${q.passage ? `<div style="padding:8px 10px; background:var(--surface); border-radius:8px; border:1px solid var(--border);">${esc(q.passage)}</div>` : ""}
        <div style="font-weight:600;">${esc(q.stem)}</div>
        <div>
          ${["A", "B", "C", "D", "E"].map(k => q.options && q.options[k] !== undefined ? `<div class="opt ${k === q.answer ? "ans" : ""}">${k}) ${esc(q.options[k])}${k === q.answer ? " ✓" : ""}${q.optionReasons && q.optionReasons[k] ? `<div style="font-weight:400; font-size:0.78rem; color:var(--ink-soft);">↳ ${esc(q.optionReasons[k])}</div>` : ""}</div>` : "").join("")}
        </div>
        ${q.clue ? `<div><strong>İpucu:</strong> ${esc(q.clue)}</div>` : ""}
        ${q.turkishTranslation ? `<div><strong>Çeviri:</strong> ${esc(q.turkishTranslation)}</div>` : ""}
      </div>
    `;
  }

  function viewAdd(qs) {
    const SRC = (window.Yokdil && window.Yokdil.STUDIO_CONFIG && window.Yokdil.STUDIO_CONFIG.SOURCES) || {};
    const srcOpts = Object.values(SRC).map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join("");
    const cats = ["Kelime & Dilbilgisi", "Cloze Test", "Cümle Tamamlama", "Çeviri", "Paragraf Tamamlama", "Anlam Bozan", "Okuma Parçası"];

    return `
      <div class="ad-top">
        <div>
          <h1>Canlı Soru &amp; ÖSYM PDF Ekle</h1>
          <div class="ad-sub">Eklediğin her soru veya ÖSYM PDF'i anında Cloud Firestore'a yazılır ve Öğrencinin telefonunda hemen görünür.</div>
        </div>
      </div>

      <div class="ad-grid2">
        <section class="panel-box ad-form">
          <h2 style="margin:0;">Tek Soru Ekle (Anında Canlı)</h2>
          <div class="ad-row2">
            <div><label class="ad-lbl">Kaynak</label><select id="nqSrc" class="ad-input full">${srcOpts}</select></div>
            <div><label class="ad-lbl">Konu</label><select id="nqCat" class="ad-input full">${cats.map(c => `<option>${c}</option>`).join("")}</select></div>
          </div>
          <div><label class="ad-lbl">Okuma / Cloze Parçası (isteğe bağlı)</label><textarea id="nqPassage" class="ad-input" rows="2" placeholder="Sadece parça soruları için..."></textarea></div>
          <div><label class="ad-lbl">Soru Kökü (boşluk için ---- yaz)</label><textarea id="nqStem" class="ad-input" rows="3" placeholder="The experiment revealed that ---- ..."></textarea></div>
          <div class="ad-row2">
            <input id="nqA" class="ad-input" placeholder="A şıkkı" />
            <input id="nqB" class="ad-input" placeholder="B şıkkı" />
            <input id="nqC" class="ad-input" placeholder="C şıkkı" />
            <input id="nqD" class="ad-input" placeholder="D şıkkı" />
            <input id="nqE" class="ad-input" placeholder="E şıkkı" />
            <select id="nqAns" class="ad-input">${["A", "B", "C", "D", "E"].map(x => `<option value="${x}">Doğru: ${x}</option>`).join("")}</select>
          </div>
          <input id="nqClue" class="ad-input full" placeholder="Bağlam İpucu (isteğe bağlı)" />
          <input id="nqHint" class="ad-input full" placeholder="Çözüm açıklaması (isteğe bağlı)" />
          <input id="nqTr" class="ad-input full" placeholder="Tam Türkçe çeviri (isteğe bağlı)" />
          <button type="button" class="btn primary" data-act="push-single-q">⚡ Canlı Veritabanına Ekle</button>
        </section>

        <section class="panel-box ad-form" style="align-content:start;">
          <h2 style="margin:0;">ÖSYM PDF / JSON Toplu Canlı Yükle</h2>
          <div class="ad-sub">İndirdiğin herhangi bir 80 soruluk veya %10 ÖSYM YÖKDİL Fen PDF'sini seç; sorular ayrıştırılır ve tek tıkla canlı yayına geçer.</div>
          <label class="dropzone" style="display:block;">
            <div style="font-weight:700; margin-bottom:4px;">📄 ÖSYM PDF veya JSON Dosyası Seç</div>
            <div style="font-size:0.78rem; color:var(--ink-muted);">Çoklu dosya desteklenir · Tekrar kontrolü otomatik</div>
            <input type="file" id="livePdfInput" accept=".pdf,.json" multiple style="display:none;" />
          </label>
          <div id="livePdfStatus" class="ad-sub"></div>
          ${state.pdfPreview.length ? `
            <div class="ad-issue" style="border-color:var(--ok-border); background:var(--ok-bg); justify-content:space-between; align-items:center;">
              <div><strong>${state.pdfPreview.length} yeni soru</strong> canlı yayına hazır!</div>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn primary sm" data-act="push-pdf-batch">⚡ Canlı Yayınla</button>
                <button type="button" class="btn sm" data-act="clear-pdf-preview">İptal</button>
              </div>
            </div>
            <div style="max-height:240px; overflow-y:auto;">
              <table class="ad-table">
                ${state.pdfPreview.slice(0, 20).map(q => `<tr><td>S${q.num}</td><td>${esc(q.category)}</td><td>${esc((q.stem || "").slice(0, 65))}</td><td><strong>${esc(q.answer)}</strong></td></tr>`).join("")}
              </table>
            </div>
          ` : ""}
        </section>
      </div>
    `;
  }

  function viewSystem(qs) {
    const issues = validate(qs);
    const errs = issues.filter(i => i.lvl === "err");
    const warns = issues.filter(i => i.lvl === "warn");

    return `
      <div class="ad-top">
        <div><h1>Kalite Kontrol &amp; Sistem</h1><div class="ad-sub">Firebase Projesi: <strong>yokdil-fen-fen</strong> (europe-west3 · Firestore Standard)</div></div>
      </div>

      <div class="ad-cards">
        <div class="ad-card ${errs.length ? "warn" : "good"}"><div class="n">${errs.length}</div><div class="l">Kritik hata</div></div>
        <div class="ad-card"><div class="n">${warns.length}</div><div class="l">Eksik açıklama / uyarı</div></div>
        <div class="ad-card"><div class="n">${qs.length}</div><div class="l">Toplam soru</div></div>
        <div class="ad-card"><div class="n">${state.events.length}</div><div class="l">Kayıtlı canlı olay</div></div>
      </div>

      <div class="ad-grid2">
        <section class="panel-box">
          <h2>Öğrencinin Ekranlarını Önizle</h2>
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
            <a class="btn" href="index.html?view=mobile" target="_blank">📱 Telefon</a>
            <a class="btn" href="index.html?view=tablet" target="_blank">📲 Tablet</a>
            <a class="btn" href="index.html?view=desktop" target="_blank">🖥 Masaüstü</a>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <a class="btn sm" href="https://console.firebase.google.com/project/yokdil-fen-fen/firestore" target="_blank" rel="noopener">Firebase Firestore ↗</a>
            <a class="btn sm" href="https://github.com/hafizbasem/yokdil-fen-atolyesi" target="_blank" rel="noopener">GitHub Repo ↗</a>
            <button type="button" class="btn sm danger" data-act="clear-events">Olay Geçmişini Temizle</button>
          </div>
        </section>

        <section class="panel-box">
          <h2>Veri Sağlığı</h2>
          ${errs.length
            ? `<div style="display:grid; gap:6px;">${errs.map(i => `<div class="ad-issue err">⛔ ${esc(i.msg)}</div>`).join("")}</div>`
            : `<div class="ad-issue" style="border-color:var(--ok-border); background:var(--ok-bg);">✅ Hiç kritik hata yok! Tüm sorularda 5 şık ve geçerli doğru cevap mevcut.</div>`}
          ${warns.length ? `<div style="margin-top:10px; max-height:220px; overflow-y:auto; display:grid; gap:5px;">${warns.slice(0, 60).map(i => `<div class="ad-issue warn">⚠ ${esc(i.msg)}</div>`).join("")}</div>` : ""}
        </section>
      </div>
    `;
  }

  function render() {
    if (!state.authReady) return;
    if (!state.authorized) { renderAuthGate(); return; }

    const qs = allQuestions();
    const cfg = cfgNow();
    const m = computeMetrics(qs);
    const errs = validate(qs).filter(i => i.lvl === "err").length;

    const tabs = [
      ["live", "Canlı İzleme", m.isOnline ? `<span class="ad-badge ok">AKTİF</span>` : ""],
      ["progress", "Öğrencinin İlerlemesi", `<span class="ad-badge accent">${m.recs.length}</span>`],
      ["config", "Not, Görev & Kaynak", ""],
      ["questions", "Sorular (Canlı)", `<span class="ad-badge accent">${qs.length}</span>`],
      ["add", "+ Canlı Soru / PDF", ""],
      ["system", "Kalite & Sistem", `<span class="ad-badge ${errs ? "" : "ok"}">${errs || "✓"}</span>`]
    ];

    let body = "";
    if (state.tab === "live") body = viewLive(qs, m, cfg);
    else if (state.tab === "progress") body = viewProgress(qs, m, cfg);
    else if (state.tab === "config") body = viewConfig(qs, cfg);
    else if (state.tab === "questions") body = viewQuestions(qs);
    else if (state.tab === "add") body = viewAdd(qs);
    else body = viewSystem(qs);

    root.innerHTML = `
      <div class="ad-shell">
        <aside class="ad-side">
          <div class="ad-brand">Canlı Yönetim<small>Öğrenci · YÖKDİL Fen</small></div>
          ${tabs.map(([id, lbl, badge]) => `
            <button type="button" class="ad-nav${state.tab === id ? " active" : ""}" data-tab="${id}">
              <span>${lbl}</span>${badge}
            </button>
          `).join("")}
          <div class="ad-side-foot">
            <div><span class="ad-live-pill" style="font-size:0.62rem;"><span class="ad-dot"></span> ${esc(state.user?.email || "Admin")}</span></div>
            <button type="button" class="btn sm" data-act="signout">Çıkış Yap</button>
          </div>
        </aside>
        <main class="ad-main">${body}</main>
      </div>
    `;
  }

  // ---------- Event Delegation ----------
  document.addEventListener("click", async (e) => {
    const t = e.target;
    const Cloud = window.Yokdil && window.Yokdil.Cloud;
    const Admin = Cloud && Cloud.Admin;

    const tabBtn = t.closest("[data-tab]");
    if (tabBtn) {
      e.preventDefault();
      state.tab = tabBtn.getAttribute("data-tab");
      state.editingQ = null;
      render();
      window.scrollTo(0, 0);
      return;
    }

    const openRow = t.closest("[data-open-q]");
    if (openRow) {
      const id = openRow.getAttribute("data-open-q");
      if (state.openQ.has(id)) state.openQ.delete(id);
      else state.openQ.add(id);
      render();
      return;
    }
    if (t.closest("[data-more-q]")) { state.f.limit += 60; render(); return; }

    // 1-click weakest category mission assignment
    const weakBtn = t.closest("[data-assign-weak]");
    if (weakBtn && Admin) {
      const cat = weakBtn.getAttribute("data-assign-weak");
      try {
        await Admin.saveCustomMission({
          id: "m-" + Date.now(),
          active: true,
          title: `Odak Görevi: ${cat}`,
          message: `Bu konuda biraz pratik yapalım, 6 soru seçtim ✨`,
          sourceId: "Tümü",
          category: cat,
          count: 6,
          sentAt: Date.now()
        });
        toast(`"${cat}" görevi Öğrenciye anında gönderildi ⚡`);
      } catch (err) { toast("Gönderilemedi: " + err.message); }
      return;
    }

    // Source live hide/show toggle
    const toggleSrc = t.closest("[data-toggle-src]");
    if (toggleSrc && Admin) {
      const sid = toggleSrc.getAttribute("data-toggle-src");
      const cur = new Set((cfgNow().hiddenSources || []));
      if (cur.has(sid)) cur.delete(sid);
      else cur.add(sid);
      try {
        await Admin.saveHiddenSources([...cur]);
        toast(cur.has(sid) ? "Kaynak Öğrenci'den canlı gizlendi" : "Kaynak Öğrenci ekranında aktif edildi");
      } catch (err) { toast("Hata: " + err.message); }
      return;
    }

    // Delete live glossary word
    const delGl = t.closest("[data-del-gloss]");
    if (delGl && Admin) {
      const word = delGl.getAttribute("data-del-gloss");
      const next = { ...(state.customGlossary || {}) };
      delete next[word];
      try {
        await Admin.saveCustomGlossary(next);
        toast(`"${word}" sözlükten kaldırıldı`);
      } catch (err) { toast("Hata: " + err.message); }
      return;
    }

    const delEx = t.closest("[data-del-exam]");
    if (delEx && Admin) {
      if (!confirm("Bu deneme kaydı silinsin mi?")) return;
      try { await Admin.deleteExamResult(delEx.getAttribute("data-del-exam")); toast("Deneme kaydı silindi"); }
      catch (err) { toast("Hata: " + err.message); }
      return;
    }

    const restSn = t.closest("[data-restore-snap]");
    if (restSn && Admin) {
      if (!confirm("Öğrencinin canlı ilerlemesi bu yedek noktasına geri yüklensin mi?")) return;
      try { await Admin.restoreCloudSnapshot(restSn.getAttribute("data-restore-snap")); toast("Bulut yedeği başarıyla geri yüklendi ⚡"); }
      catch (err) { toast("Hata: " + err.message); }
      return;
    }

    const delSn = t.closest("[data-del-snap]");
    if (delSn && Admin) {
      if (!confirm("Bu yedek noktası silinsin mi?")) return;
      try { await Admin.deleteCloudSnapshot(delSn.getAttribute("data-del-snap")); toast("Yedek silindi"); }
      catch (err) { toast("Hata: " + err.message); }
      return;
    }

    // Question Live Actions
    const startEd = t.closest("[data-start-edit]");
    if (startEd) { state.editingQ = startEd.getAttribute("data-start-edit"); render(); return; }
    if (t.closest("[data-cancel-edit]")) { state.editingQ = null; render(); return; }

    const saveEd = t.closest("[data-save-edit]");
    if (saveEd && Admin) {
      const qid = saveEd.getAttribute("data-save-edit");
      const isCustom = saveEd.getAttribute("data-is-custom") === "1";
      const opts = {};
      const reasons = {};
      let hasReason = false;
      ["A", "B", "C", "D", "E"].forEach(k => {
        const ov = (document.getElementById("edOpt" + k)?.value || "").trim();
        const rv = (document.getElementById("edRea" + k)?.value || "").trim();
        if (ov) opts[k] = ov;
        if (rv) { reasons[k] = rv; hasReason = true; }
      });
      const patch = {
        category: document.getElementById("edCat")?.value || "Kelime & Dilbilgisi",
        stem: (document.getElementById("edStem")?.value || "").trim(),
        answer: document.getElementById("edAns")?.value || "A",
        clue: (document.getElementById("edClue")?.value || "").trim(),
        hint: (document.getElementById("edHint")?.value || "").trim(),
        turkishTranslation: (document.getElementById("edTr")?.value || "").trim(),
        options: opts
      };
      const pas = (document.getElementById("edPassage")?.value || "").trim();
      if (pas) patch.passage = pas;
      if (hasReason) patch.optionReasons = reasons;

      try {
        if (isCustom) {
          const orig = state.customQuestions.find(x => x.id === qid) || {};
          await Admin.saveCustomQuestion({ ...orig, ...patch, id: qid }, true);
        } else {
          await Admin.saveQuestionOverride(qid, patch);
        }
        state.editingQ = null;
        toast("Soru tüm alanlarıyla canlı güncellendi ⚡");
        render();
      } catch (err) { toast("Kaydedilemedi: " + err.message); }
      return;
    }

    const hideBtn = t.closest("[data-toggle-hide]");
    if (hideBtn && Admin) {
      const qid = hideBtn.getAttribute("data-toggle-hide");
      const isCustom = hideBtn.getAttribute("data-is-custom") === "1";
      const nextHidden = hideBtn.getAttribute("data-cur-hidden") !== "1";
      try {
        if (isCustom) {
          const orig = state.customQuestions.find(x => x.id === qid) || {};
          await Admin.saveCustomQuestion({ ...orig, id: qid, hidden: nextHidden }, true);
        } else {
          await Admin.saveQuestionOverride(qid, { hidden: nextHidden });
        }
        toast(nextHidden ? "Soru Öğrenci'den canlı gizlendi" : "Soru tekrar görünür yapıldı");
      } catch (err) { toast("Hata: " + err.message); }
      return;
    }

    const clrOv = t.closest("[data-clear-override]");
    if (clrOv && Admin) {
      try {
        await Admin.clearQuestionOverride(clrOv.getAttribute("data-clear-override"));
        toast("Soru orijinal haline döndü");
      } catch (err) { toast("Hata: " + err.message); }
      return;
    }

    const delC = t.closest("[data-del-custom]");
    if (delC && Admin) {
      if (!confirm("Bu canlı soru kalıcı olarak silinsin mi?")) return;
      try {
        await Admin.deleteCustomQuestion(delC.getAttribute("data-del-custom"));
        toast("Soru canlı veritabanından silindi");
      } catch (err) { toast("Hata: " + err.message); }
      return;
    }

    const resetQ = t.closest("[data-reset-q]");
    if (resetQ && Admin) {
      const qid = resetQ.getAttribute("data-reset-q");
      try {
        await Admin.updateStudyState(s => {
          if (s.answers) delete s.answers[qid];
          if (s.eliminated) delete s.eliminated[qid];
          return s;
        });
        toast("Soru Öğrencinin cihazında yeniden çözülebilir hale getirildi!");
      } catch (err) { toast("Hata: " + err.message); }
      return;
    }

    const actBtn = t.closest("[data-act]");
    if (!actBtn || !Admin) return;
    const act = actBtn.getAttribute("data-act");
    const val = (id) => (document.getElementById(id) || {}).value || "";

    if (act === "google-signin") {
      state.authError = "";
      try { await Admin.signInGoogle(false); }
      catch (err) { state.authError = err.message; render(); }
    } else if (act === "google-signin-redirect") {
      state.authError = "";
      try { await Admin.signInGoogle(true); }
      catch (err) { state.authError = err.message; render(); }
    } else if (act === "signout") {
      await Admin.signOut();
    } else if (act === "quick-send-note") {
      const cfg = cfgNow();
      try {
        await Admin.saveConfig({
          ...cfg,
          personalNoteTitle: val("qNoteTitle").trim() || "Günün Çalışma Notu",
          personalNote: val("qNoteBody").trim(),
          noteVersion: "live-" + Date.now()
        });
        toast("Not Öğrencinin ekranına anında gönderildi ✨");
      } catch (err) { toast("Gönderilemedi: " + err.message); }
    } else if (act === "save-live-config") {
      const prev = cfgNow();
      const noteChanged = val("cfNote").trim() !== (prev.personalNote || "").trim() || val("cfNoteTitle").trim() !== (prev.personalNoteTitle || "").trim();
      try {
        await Admin.saveConfig({
          personalNoteTitle: val("cfNoteTitle").trim(),
          personalNote: val("cfNote").trim(),
          noteVersion: noteChanged ? ("live-" + Date.now()) : (prev.noteVersion || "live-1"),
          welcomeSubtitle: val("cfWelcome").trim(),
          whatsNewVersion: val("cfNewsV").trim(),
          whatsNewText: val("cfNews").trim(),
          dailyGoal: Number(val("cfGoal")) || 10,
          targetScore: Number(val("cfTarget")) || 75
        });
        toast("Tüm ayarlar anında canlı yayınlandı ⚡");
      } catch (err) { toast("Hata: " + err.message); }
    } else if (act === "send-mission") {
      try {
        await Admin.saveCustomMission({
          id: "m-" + Date.now(),
          active: true,
          title: val("msTitle").trim() || "Özel Çalışma Görevi",
          message: val("msMsg").trim(),
          sourceId: val("msSrc") || "Tümü",
          category: val("msCat") || "Tümü",
          count: Math.max(1, Math.min(30, Number(val("msCount")) || 8)),
          sentAt: Date.now()
        });
        toast("Özel görev Öğrencinin ekranına anında gönderildi ⚡");
      } catch (err) { toast("Gönderilemedi: " + err.message); }
    } else if (act === "clear-mission") {
      try {
        await Admin.saveCustomMission(null);
        toast("Aktif görev kaldırıldı");
      } catch (err) { toast("Hata: " + err.message); }
    } else if (act === "add-glossary") {
      const en = val("glEn").trim().toLowerCase();
      const tr = val("glTr").trim();
      const pos = val("glPos").trim() || "isim";
      if (!en || !tr) return toast("İngilizce kelime ve Türkçe anlamı gerekli");
      try {
        await Admin.saveCustomGlossary({ ...(state.customGlossary || {}), [en]: [tr, pos] });
        toast(`"${en}" canlı sözlüğe eklendi ⚡`);
      } catch (err) { toast("Hata: " + err.message); }
    } else if (act === "push-vocab-Öğrenci") {
      const en = val("pushVocEn").trim();
      const tr = val("pushVocTr").trim();
      if (!en || !tr) return toast("İngilizce ve Türkçe alanlarını doldur");
      try {
        await Admin.pushVocabToStudent(en, tr, "terim");
        toast(`"${en}" Öğrencinin Kelime Defterine eklendi ⚡`);
      } catch (err) { toast("Hata: " + err.message); }
    } else if (act === "push-single-q") {
      const opts = { A: val("nqA").trim(), B: val("nqB").trim(), C: val("nqC").trim(), D: val("nqD").trim(), E: val("nqE").trim() };
      const stem = val("nqStem").trim();
      if (!stem || Object.values(opts).some(x => !x)) return toast("Soru kökü ve A–E tüm şıklar gerekli");
      const q = {
        id: "live-" + Date.now(),
        sourceId: val("nqSrc"),
        num: allQuestions().length + 1,
        category: val("nqCat"),
        stem,
        options: opts,
        answer: val("nqAns") || "A",
        clue: val("nqClue").trim() || undefined,
        hint: val("nqHint").trim() || `Doğru cevap ${val("nqAns") || "A"}.`,
        turkishTranslation: val("nqTr").trim() || undefined,
        passage: val("nqPassage").trim() || undefined
      };
      try {
        await Admin.saveCustomQuestion(q, false);
        toast("Yeni soru canlı veritabanına eklendi ⚡");
        state.tab = "questions";
        render();
      } catch (err) { toast("Eklenemedi: " + err.message); }
    } else if (act === "push-pdf-batch") {
      if (!state.pdfPreview.length) return;
      try {
        const n = await Admin.batchSaveCustomQuestions(state.pdfPreview);
        state.pdfPreview = [];
        toast(`${n} yeni ÖSYM sorusu canlı veritabanına yüklendi ⚡`);
        state.tab = "questions";
        render();
      } catch (err) { toast("Yükleme hatası: " + err.message); }
    } else if (act === "clear-pdf-preview") {
      state.pdfPreview = [];
      render();
    } else if (act === "clear-mistakes") {
      if (!confirm("Öğrencinin Tekrar Kutusu temizlensin mi?")) return;
      try {
        await Admin.updateStudyState(s => { s.mistakeBox = {}; return s; });
        toast("Tekrar kutusu temizlendi");
      } catch (err) { toast("Hata: " + err.message); }
    } else if (act === "reset-all-progress") {
      if (!confirm("DİKKAT: Öğrencinin TÜM cevapları, notları ve kelime defteri sıfırlansın mı?")) return;
      try {
        await Admin.updateStudyState(() => ({
          answers: {}, eliminated: {}, bookmarks: {}, notes: {}, highlights: {},
          mistakeBox: {}, vocabDeck: [], dailyCounts: {}, catTimes: {},
          seenNoteVersion: "", seenWhatsNew: "", theme: "paper", fontScale: "md",
          autoNext: false, soundOn: true, hapticsOn: true, tabletFlip: false,
          elapsedSec: 0, presence: {}
        }));
        toast("Tüm ilerleme sıfırlandı");
      } catch (err) { toast("Hata: " + err.message); }
    } else if (act === "export-study-json") {
      const blob = new Blob([JSON.stringify(state.study || {}, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `Öğrenci-canli-yedek-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      toast("Canlı yedek indirildi");
    } else if (act === "create-snapshot") {
      try {
        const lbl = prompt("Yedek etiketi (isteğe bağlı):", `Yedek · ${new Date().toLocaleDateString("tr-TR")}`);
        if (lbl === null) return;
        await Admin.createCloudSnapshot(lbl.trim() || "Anlık Yedek");
        toast("Bulut yedek noktası oluşturuldu 📸");
      } catch (err) { toast("Hata: " + err.message); }
    } else if (act === "add-custom-source") {
      const id = val("csId").trim().replace(/[^\w-]/g, "-");
      const label = val("csLabel").trim();
      if (!id || !label) return toast("Kaynak ID ve adı gerekli");
      const cur = { ...((state.liveConfig && state.liveConfig.customSources) || {}) };
      cur[id] = {
        id, label, shortLabel: label.slice(0, 22), type: "Resmi ÖSYM",
        url: val("csUrl").trim() || "https://www.osym.gov.tr/SinavGrubu/Index/12",
        urlLabel: "osym.gov.tr · Resmi Kaynak",
        description: val("csDesc").trim() || "Canlı eklenen YÖKDİL Fen soru seti."
      };
      try {
        await Admin.saveCustomSources(cur);
        toast(`"${label}" kaynak kartı canlı eklendi ⚡`);
      } catch (err) { toast("Hata: " + err.message); }
    } else if (act === "toggle-maint") {
      const curOn = Boolean(cfgNow().maintenanceMode);
      try {
        await Admin.setMaintenanceMode(!curOn, val("maintMsg").trim());
        toast(!curOn ? "Duyuru bandı Öğrenci ekranında açıldı" : "Duyuru bandı kapatıldı");
      } catch (err) { toast("Hata: " + err.message); }
    } else if (act === "clear-events") {
      if (!confirm("Tüm canlı olay akışı temizlensin mi?")) return;
      try {
        const n = await Admin.clearActivityEvents();
        toast(`${n} olay kaydı temizlendi`);
      } catch (err) { toast("Hata: " + err.message); }
    }
  });

  // Filters, Live PDF Upload, & JSON Cloud Restore
  document.addEventListener("input", (e) => {
    const f = e.target.getAttribute && e.target.getAttribute("data-f");
    if (!f) return;
    state.f[f] = e.target.value;
    state.f.limit = 60;
    const pos = e.target.selectionStart;
    render();
    if (f === "text") {
      const el = document.querySelector('[data-f="text"]');
      if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (x) {} }
    }
  });

  document.addEventListener("change", async (e) => {
    const Admin = window.Yokdil && window.Yokdil.Cloud && window.Yokdil.Cloud.Admin;
    if (e.target && e.target.id === "livePdfInput") {
      const stEl = document.getElementById("livePdfStatus");
      if (stEl) stEl.textContent = "PDF ayrıştırılıyor...";
      try {
        const parsed = await window.Yokdil.PdfImporter.parseFiles(e.target.files, (m) => { if (stEl) stEl.textContent = m; });
        const existingIds = new Set(allQuestions().map(q => q.id));
        state.pdfPreview = parsed.filter(q => q && q.id && !existingIds.has(q.id));
        toast(`${state.pdfPreview.length} yeni soru bulundu`);
        render();
      } catch (err) {
        if (stEl) stEl.textContent = "Hata: " + err.message;
      }
      e.target.value = "";
    } else if (e.target && e.target.id === "restoreStudyInput" && Admin) {
      try {
        const file = e.target.files[0];
        if (!file) return;
        const parsed = JSON.parse(await file.text());
        if (!parsed || typeof parsed !== "object") throw new Error("Geçersiz JSON");
        if (!confirm("Seçilen JSON yedeği Cloud Firestore'a geri yüklensin ve Öğrencinin cihazına uygulansın mı?")) return;
        await Admin.restoreStudyJson(parsed);
        toast("JSON yedeği buluta başarıyla geri yüklendi ⚡");
      } catch (err) {
        toast("Geri yükleme hatası: " + err.message);
      }
      e.target.value = "";
    }
  });

  setInterval(() => {
    if (state.authorized && state.tab === "live" && !document.activeElement?.matches("input,textarea")) {
      render();
    }
  }, 20000);

  // ---------- Boot Firebase Auth & Live Subscriptions ----------
  function bootAdmin() {
    const Cloud = window.Yokdil && window.Yokdil.Cloud;
    if (!Cloud || !Cloud.Admin) return;

    Cloud.Admin.onAuth(({ authorized, wrongEmail, user }) => {
      state.authReady = true;
      state.authorized = authorized;
      state.user = user || null;
      if (wrongEmail) state.authError = `Yetkisiz hesap (${wrongEmail}). Yalnızca ${Cloud.Admin.ADMIN_EMAIL} girebilir.`;

      if (unsubAll) { unsubAll(); unsubAll = null; }

      if (authorized) {
        unsubAll = Cloud.Admin.subscribeAll({
          onStudy: (d) => { state.study = d; render(); },
          onEvents: (arr) => { state.events = arr; render(); },
          onConfig: (c) => { state.liveConfig = c; if (!document.activeElement?.matches("input,textarea")) render(); },
          onGlossary: (g) => { state.customGlossary = g || {}; if (!document.activeElement?.matches("input,textarea")) render(); },
          onCustomQuestions: (arr) => { state.customQuestions = arr; render(); },
          onOverrides: (map) => { state.overrides = map; render(); },
          onExams: (arr) => { state.exams = arr; render(); },
          onSnapshots: (arr) => { state.snapshots = arr; render(); },
          onDrawings: (map) => { state.drawings = map || {}; render(); },
          onError: (name, err) => { console.warn("Firestore stream error:", name, err); }
        });
      }
      render();
    });
  }

  if (window.Yokdil && window.Yokdil.Cloud) bootAdmin();
  else window.addEventListener("yokdil:cloud-ready", bootAdmin, { once: true });
})();
