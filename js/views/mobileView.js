window.Yokdil = window.Yokdil || {};

/**
 * 100% INDEPENDENT ANDROID MOBILE NATIVE APP (< 600px)
 * - 4 Wide Material 3 Bottom Tabs: Ana Sayfa · Çöz · Optik · Atölyem
 * - Floating Thumb-Zone Bar on Çöz tab (← · İpucu/50-50 · Cevap/Sonraki · →)
 * - Split-Reader (34dvh scrollable passage + simultaneous options)
 * - S-Pen/Finger Scratchpad + Dokun-Anla + Personal Note + Basem's Wax-Dot Note
 */
window.Yokdil.MobileView = (function () {
  const ICONS = {
    home: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 10v10h14V10"/></svg>`,
    solve: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    optical: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
    studio: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 8.3l5-.7L12 3z"/></svg>`
  };

  function renderHome(store, P) {
    const state = store.state;
    const cfg = window.Yokdil.AHSEN_CONFIG || {};
    const all = store.getAllQuestions();
    const allStats = store.getStats(all);
    const sources = store.getSources();
    const mistakeCount = Object.keys(state.mistakeBox || {}).length;
    const unreadNote = state.seenNoteVersion !== cfg.noteVersion;
    const showWhatsNew = cfg.whatsNewVersion && state.seenWhatsNew !== cfg.whatsNewVersion;
    const canInstall = Boolean(window.Yokdil.canInstallPWA);

    const whatsNewHtml = showWhatsNew ? `
      <div class="whatsnew-pill">
        <div><strong>Yenilik (${P.esc(cfg.whatsNewVersion)}):</strong> ${P.esc(cfg.whatsNewText)}</div>
        <button type="button" class="btn sm" data-action="dismiss-whatsnew">Tamam</button>
      </div>
    ` : "";

    const installHtml = canInstall ? `
      <div class="panel-box" style="display:flex; align-items:center; justify-content:space-between; gap:10px; border-color:var(--accent); background:var(--accent-soft);">
        <div>
          <div style="font-weight:700; font-size:0.84rem; color:var(--accent);">Uygulama Gibi Kur</div>
          <div style="font-size:0.75rem; color:var(--ink-soft);">Ana ekrana ekle, tam ekran &amp; çevrimdışı çöz.</div>
        </div>
        <button type="button" class="btn sm primary" data-action="install-pwa">Kur</button>
      </div>
    ` : "";

    return `
      <section class="mb-hero">
        ${P.botanicalFlourishHtml()}
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span class="tag exam-tag">${P.esc(cfg.ownerName || "Ahsen")} · Fen Atölyesi</span>
          <span style="font-family:var(--font-mono); font-size:0.71rem; color:var(--ink-muted);">${allStats.done}/${all.length} çözüldü</span>
        </div>
        <div>
          <h1>${P.esc(P.timeGreeting(cfg.ownerName || "Ahsen"))}</h1>
          <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:3px;">${P.esc(P.timeAtmosphere())}</div>
        </div>
        <div class="mb-note" data-action="mark-note-read" role="button" tabindex="0">
          <div style="display:flex; align-items:center; gap:6px; margin-bottom:4px;">
            ${unreadNote ? `<span class="wax-dot" title="Yeni not"></span>` : ""}
            <strong style="font-family:var(--font-mono); font-size:0.69rem; text-transform:uppercase; color:var(--rose); letter-spacing:0.05em;">${P.esc(cfg.personalNoteTitle || "Günün Notu")}</strong>
          </div>
          <div>${P.esc(cfg.personalNote || "")}</div>
        </div>
      </section>

      ${whatsNewHtml}
      ${installHtml}

      <section class="mb-daily-cta">
        <div style="min-width:0;">
          <div style="font-family:var(--font-mono); font-size:0.67rem; text-transform:uppercase; color:var(--accent); font-weight:700;">Akıllı Günlük Paket</div>
          <div style="font-family:var(--font-serif); font-size:1.42rem; line-height:1.12; margin:2px 0;">Bugünkü Dersin (12 Soru)</div>
          <div style="font-size:0.76rem; color:var(--ink-muted);">Tekrar kutusu + çözülmemiş ÖSYM + en zayıf konun</div>
        </div>
        <button type="button" class="btn primary" data-action="start-daily">Başla →</button>
      </section>

      ${P.dailyRhythmHtml(store)}

      <div style="display:flex; gap:7px; flex-wrap:wrap;">
        <button type="button" class="btn rose" style="flex:1;" data-action="start-mini-exam">⏱ Mini Deneme</button>
        ${mistakeCount > 0 ? `<button type="button" class="btn danger" style="flex:1;" data-action="retry-wrong">Tekrar (${mistakeCount})</button>` : `<button type="button" class="btn" style="flex:1;" data-open-sheet="guide">📖 Cep Rehberi</button>`}
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px;">
        <strong style="font-family:var(--font-mono); font-size:0.71rem; text-transform:uppercase; letter-spacing:0.08em; color:var(--ink-muted);">Kaynak Kütüphanesi (${sources.length})</strong>
        <button type="button" class="btn sm" data-open-sheet="pdf">Çıkmış Sorular</button>
      </div>

      ${sources.map(src => `
        <article class="mb-home-source">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <span class="tag ${src.type === "Resmi ÖSYM" ? "osym" : src.type === "Çıkmış Soru" ? "past" : ""}">${P.esc(src.type)}</span>
            <span style="font-family:var(--font-mono); font-size:0.72rem; color:var(--ink-muted);">${src.done}/${src.count} soru</span>
          </div>
          <div style="font-weight:700; font-size:0.93rem; line-height:1.32;">${P.esc(src.label)}</div>
          <div style="font-size:0.78rem; color:var(--ink-muted); line-height:1.45;">${P.esc(src.description)}</div>
          <div class="src-prog-bar"><div class="src-prog-fill" style="width:${src.pctDone}%"></div></div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:2px;">
            ${P.sourceLinkHtml(src.url, src.urlLabel)}
            <button type="button" class="btn sm primary" data-open-source="${P.esc(src.id)}">${src.done > 0 ? "Devam Et" : "Başla"} →</button>
          </div>
        </article>
      `).join("")}

      <div style="text-align:center; padding:8px 0 6px; font-size:0.73rem; color:var(--ink-muted);">${P.esc(cfg.dedication || "")}</div>
    `;
  }

  function renderSolve(store, P) {
    const state = store.state;
    const list = store.getFilteredQuestions();
    const q = list[state.currentIndex];
    if (!q) {
      return `
        <div class="mb-card" style="text-align:center; padding:32px 18px;">
          <h3 style="font-family:var(--font-serif); font-size:1.5rem; margin:0 0 8px; font-weight:400;">Bu filtrede soru kalmadı</h3>
          <p style="margin:0 0 14px; font-size:0.84rem; color:var(--ink-muted);">Başka bir kaynak seçebilir veya tüm sorulara dönebilirsin.</p>
          <div style="display:flex; gap:8px; justify-content:center;">
            <button type="button" class="btn primary" data-open-source="Tümü">Tüm Soruları Aç</button>
            <button type="button" class="btn" data-open-sheet="sources">Kaynak Seç</button>
          </div>
        </div>
      `;
    }

    const rec = state.answers[q.id];
    const inExam = state.examMode && !state.examFinished;
    const isBm = Boolean(state.bookmarks[q.id]);
    const hasPassage = Boolean(q.passage);
    const examAnsweredCount = Object.keys(state.examChoices || {}).length;

    const examBanner = inExam ? `
      <div class="panel-box" style="padding:10px 12px; display:flex; justify-content:space-between; align-items:center; gap:8px; border-color:var(--accent); background:var(--accent-soft);">
        <div style="font-size:0.78rem; font-weight:700; color:var(--accent);">⏱ Mini Deneme · ${examAnsweredCount}/${list.length}</div>
        <div style="display:flex; gap:6px;">
          <button type="button" class="btn sm primary" data-action="finish-exam">Bitir &amp; Puanla</button>
          <button type="button" class="btn sm" data-action="exit-exam">Çık</button>
        </div>
      </div>
    ` : "";

    const splitPassage = hasPassage ? `
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
          <span style="font-family:var(--font-mono); font-size:0.66rem; text-transform:uppercase; color:var(--accent); font-weight:700;">Bölünmüş Okuyucu</span>
          <button type="button" class="btn sm" data-action="toggle-mb-split">${state.mobileSplitOpen ? "Parçayı Küçült" : "Parçayı Genişlet"}</button>
        </div>
        <div class="mb-split-passage${state.mobileSplitOpen ? "" : " expanded"}">
          ${P.passageHtml(q, state)}
        </div>
      </div>
    ` : "";

    return `
      ${examBanner}
      ${P.scratchToolbarHtml(state)}

      <article class="mb-card scratch-stage ${state.slideDir}" data-swipe-card="1">
        <canvas class="scratch-canvas${state.scratchOn ? " active" : ""}" data-scratch-qid="${P.esc(q.id)}"></canvas>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span style="font-family:var(--font-serif); font-size:1.35rem; color:var(--ink);">Soru ${q.num}</span>
            <span class="tag">${P.esc(q.category)}</span>
            ${q.sourceType === "Resmi ÖSYM" ? `<span class="tag osym">ÖSYM</span>` : ""}
          </div>
          <div style="display:flex; align-items:center; gap:5px;">
            ${P.statusStampHtml(q, state)}
            <button type="button" class="btn icon-only sm ${isBm ? "rose" : ""}" data-bookmark-qid="${P.esc(q.id)}" title="İşaretle">${isBm ? "★" : "☆"}</button>
            <button type="button" class="btn icon-only sm ${state.scratchOn ? "primary" : ""}" data-action="toggle-scratch" title="Altını çiz / karala">✎</button>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; font-size:0.73rem;">
          ${P.sourceLinkHtml(q.sourceUrl, q.sourceLabel)}
          <span style="font-family:var(--font-mono); color:var(--ink-muted);">${state.currentIndex + 1} / ${list.length}</span>
        </div>

        ${q.instruction ? `<div class="instruction-strip">${P.esc(q.instruction)}</div>` : ""}
        ${splitPassage}

        <p class="q-stem">${P.stemHtml(q, state)}</p>

        ${P.clueHtml(q, state)}
        ${P.optionsHtml(q, state)}
        ${P.solutionHtml(q, state)}
        ${P.noteBoxHtml(q, state)}

        ${rec && rec.revealed && !inExam ? `
          <div style="display:flex; justify-content:flex-end;">
            <button type="button" class="btn sm" data-retry-qid="${P.esc(q.id)}">↺ Bu Soruyu Tekrar Çöz</button>
          </div>
        ` : ""}
      </article>
    `;
  }

  function renderOptical(store, P) {
    const state = store.state;
    const list = store.getFilteredQuestions();
    const filter = state.opticalFilter || "Tümü";
    const filters = ["Tümü", "Boş", "Tekrar", "★"];

    const filteredIndices = [];
    list.forEach((q, idx) => {
      const r = state.answers[q.id];
      const isMistake = (state.mistakeBox[q.id] || 0) > 0 || r?.status === "err";
      const isBm = Boolean(state.bookmarks[q.id]);
      if (filter === "Boş" && r && r.revealed) return;
      if (filter === "Tekrar" && !isMistake) return;
      if (filter === "★" && !isBm) return;
      filteredIndices.push({ q, idx, r, isBm });
    });

    return `
      <section class="panel-box" style="display:flex; flex-direction:column; gap:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <h2 style="font-family:var(--font-serif); font-size:1.55rem; margin:0; font-weight:400;">Optik Form</h2>
            <div style="font-size:0.76rem; color:var(--ink-muted);">Dokun ve doğrudan soruya atla (${list.length} soru)</div>
          </div>
          <span class="tag" data-timer-display>${store.formatTime(state.elapsedSec)}</span>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${filters.map(f => `<button type="button" class="btn sm ${filter === f ? "primary" : ""}" data-opt-filter="${f}">${f}</button>`).join("")}
        </div>
        <div class="mb-opt-grid">
          ${filteredIndices.map(({ q, idx, r, isBm }) => {
            const st = r && r.revealed ? ` st-${r.status}` : (state.examMode && state.examChoices[q.id] ? " st-peek" : "");
            const cur = idx === state.currentIndex ? " current" : "";
            return `<button type="button" class="mb-opt-btn${st}${cur}${isBm ? " st-bm" : ""}" data-jump-idx="${idx}">${q.num}</button>`;
          }).join("") || `<div style="grid-column:1/-1; text-align:center; padding:18px; color:var(--ink-muted); font-size:0.84rem;">Bu filtrede soru yok.</div>`}
        </div>
      </section>
    `;
  }

  function renderStudio(store, P) {
    const state = store.state;
    return `
      ${P.summaryPanelHtml(store, false)}

      <section class="panel-box" style="display:flex; flex-direction:column; gap:12px;">
        <div style="font-family:var(--font-serif); font-size:1.45rem;">Araçlar &amp; Aktarım</div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <button type="button" class="btn rose" data-open-sheet="sync">📲 QR Aktarım</button>
          <button type="button" class="btn" data-open-sheet="guide">📖 Cep Rehberi</button>
          <button type="button" class="btn" data-open-sheet="pdf">Çıkmış Sorular</button>
          <button type="button" class="btn" data-action="start-mini-exam">⏱ Mini Deneme</button>
        </div>
      </section>

      ${P.vocabNotebookHtml(store)}

      <section class="panel-box" style="display:flex; flex-direction:column; gap:12px;">
        <div style="font-family:var(--font-serif); font-size:1.45rem;">Görünüm &amp; Konfor</div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <span style="font-size:0.82rem; font-weight:600;">Tema &amp; Yazı</span>
          ${P.themeFontControlsHtml(state)}
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <button type="button" class="btn sm ${state.hapticsOn ? "accent" : ""}" data-action="toggle-haptics">Titreşim: ${state.hapticsOn ? "Açık" : "Kapalı"}</button>
          <button type="button" class="btn sm ${state.soundOn ? "accent" : ""}" data-action="toggle-sound">Ses: ${state.soundOn ? "Açık" : "Kapalı"}</button>
          <button type="button" class="btn sm ${state.autoNext ? "accent" : ""}" data-action="toggle-autonext">Oto Geçiş: ${state.autoNext ? "Açık" : "Kapalı"}</button>
          <button type="button" class="btn sm ${state.wakeLockOn ? "accent" : ""}" data-action="toggle-wakelock">Ekran Açık: ${state.wakeLockOn ? "Açık" : "Kapalı"}</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:8px; border-top:1px solid var(--border);">
          <span style="font-size:0.78rem; color:var(--ink-muted);">Cihaz Modu</span>
          ${P.deviceSwitcherHtml(state)}
        </div>
      </section>
    `;
  }

  function render(store) {
    const P = window.Yokdil.Parts;
    const state = store.state;
    const list = store.getFilteredQuestions();
    const stats = store.getStats(list);
    const q = list[state.currentIndex];
    const tab = state.mobileTab || "home";
    const sources = store.getSources();
    const activeSrcObj = sources.find(s => s.id === state.sourceFilter);
    const chipLabel = state.customSessionTitle || (activeSrcObj ? activeSrcObj.shortLabel : "Tüm Kaynaklar");
    const progPct = list.length ? Math.round((stats.done / list.length) * 100) : 0;

    const showThumbBar = tab === "solve" && Boolean(q);
    const rec = q ? state.answers[q.id] : null;
    const inExam = state.examMode && !state.examFinished;
    const revealed = !inExam && Boolean(rec && rec.revealed);
    const clueLvl = q ? (state.clueLevel[q.id] || 0) : 0;
    const clueLabel = clueLvl === 0 ? "✨ İpucu" : clueLvl === 1 ? "✂️ 50/50" : "İpucu ✓";

    const mainHtml =
      tab === "home" ? renderHome(store, P) :
      tab === "solve" ? renderSolve(store, P) :
      tab === "optical" ? renderOptical(store, P) :
      renderStudio(store, P);

    const thumbBarHtml = showThumbBar ? `
      <div class="mb-thumb-bar">
        <button type="button" class="btn" data-action="prev" ${state.currentIndex === 0 ? "disabled" : ""} aria-label="Önceki soru">←</button>
        <button type="button" class="btn clue-btn" data-clue-qid="${P.esc(q.id)}" ${revealed || inExam ? "disabled" : ""}>${clueLabel}</button>
        ${revealed
          ? `<button type="button" class="btn primary" data-action="next" ${state.currentIndex >= list.length - 1 ? "disabled" : ""}>Sonraki →</button>`
          : (inExam
              ? `<button type="button" class="btn primary" data-action="next" ${state.currentIndex >= list.length - 1 ? "disabled" : ""}>Sonraki →</button>`
              : `<button type="button" class="btn primary" data-reveal-qid="${P.esc(q.id)}">Cevabı Gör</button>`)}
        <button type="button" class="btn" data-action="next" ${state.currentIndex >= list.length - 1 ? "disabled" : ""} aria-label="Sonraki soru">→</button>
      </div>
    ` : "";

    return `
      <div class="mb-shell${showThumbBar ? " has-thumbbar" : ""}">
        <header class="mb-header">
          <div class="mb-header-row">
            ${tab === "home"
              ? `<div style="display:flex; align-items:center; gap:7px;"><span style="font-family:var(--font-serif); font-size:1.32rem; color:var(--accent);">Ahsen</span><span class="tag">YÖKDİL Fen</span></div>`
              : `<button type="button" class="mb-src-chip" data-open-sheet="sources"><span>${P.esc(chipLabel)}</span><span style="opacity:0.6;">▾</span></button>`}
            <div style="display:flex; align-items:center; gap:5px;">
              <button type="button" class="btn icon-only sm" data-open-sheet="search" title="Ara">🔍</button>
              <button type="button" class="btn icon-only sm" data-open-sheet="sync" title="QR Aktarım">📲</button>
              <button type="button" class="btn icon-only sm" data-action="cycle-theme" title="Tema Değiştir">${state.theme === "ink" ? "☀" : state.theme === "lavender" ? "🌙" : "✿"}</button>
            </div>
          </div>
          ${tab === "solve" ? `<div class="mb-progress"><div class="mb-progress-bar" style="width:${progPct}%"></div></div>` : ""}
        </header>

        <main class="mb-main">${mainHtml}</main>

        ${thumbBarHtml}

        <nav class="mb-tabbar" aria-label="Ana menü">
          <button type="button" class="mb-tab${tab === "home" ? " active" : ""}" data-mb-tab="home">
            <span class="mb-tab-pill">${ICONS.home}</span><span>Ana Sayfa</span>
          </button>
          <button type="button" class="mb-tab${tab === "solve" ? " active" : ""}" data-mb-tab="solve">
            <span class="mb-tab-pill">${ICONS.solve}</span><span>Çöz</span>
          </button>
          <button type="button" class="mb-tab${tab === "optical" ? " active" : ""}" data-mb-tab="optical">
            <span class="mb-tab-pill">${ICONS.optical}</span><span>Optik</span>
          </button>
          <button type="button" class="mb-tab${tab === "studio" ? " active" : ""}" data-mb-tab="studio">
            <span class="mb-tab-pill">${ICONS.studio}</span><span>Atölyem</span>
          </button>
        </nav>
      </div>
    `;
  }

  return { render };
})();
