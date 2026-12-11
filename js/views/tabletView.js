window.Yokdil = window.Yokdil || {};

/**
 * 100% INDEPENDENT ANDROID TABLET APP (600px–1149px)
 * - Fixed 76px Left Material 3 Navigation Rail
 * - Landscape (>=840px): Dual-Pane Split Studio with ⇄ Left/Right Hand Flip
 * - Portrait (600–839px): Single Centered 720px Study Column
 * - Dedicated Rail Pages: Ana Sayfa · Çöz · Kaynak · Optik · Kelime · Rehber · Özet
 */
window.Yokdil.TabletView = (function () {
  const RAIL_ITEMS = [
    { id: "home", lbl: "Ana", icon: "⌂" },
    { id: "solve", lbl: "Çöz", icon: "✎" },
    { id: "sources", lbl: "Kaynak", icon: "▤" },
    { id: "optical", lbl: "Optik", icon: "⊞" },
    { id: "vocab", lbl: "Kelime", icon: "Aa" },
    { id: "guide", lbl: "Rehber", icon: "📖" },
    { id: "summary", lbl: "Özet", icon: "◎" }
  ];

  function renderHome(store, P) {
    const state = store.state;
    const cfg = window.Yokdil.AHSEN_CONFIG || {};
    const all = store.getAllQuestions();
    const allStats = store.getStats(all);
    const sources = store.getSources();
    const unreadNote = state.seenNoteVersion !== cfg.noteVersion;
    const showWhatsNew = cfg.whatsNewVersion && state.seenWhatsNew !== cfg.whatsNewVersion;
    const mistakeCount = Object.keys(state.mistakeBox || {}).length;

    return `
      <div class="tb-home-wrap">
        <section class="tb-hero">
          ${P.botanicalFlourishHtml()}
          <div style="display:flex; flex-direction:column; gap:10px; min-width:0;">
            <span class="tag exam-tag" style="align-self:flex-start;">${P.esc(cfg.ownerName || "Ahsen")} · Tablet Çalışma Atölyesi</span>
            <h1>${P.esc(P.timeGreeting(cfg.ownerName || "Ahsen"))}</h1>
            <div style="font-size:0.86rem; color:var(--ink-soft);">${P.esc(cfg.welcomeSubtitle || "")}</div>
            <div class="panel-box" style="padding:11px 13px; border-left:3.5px solid var(--rose); cursor:pointer;" data-action="mark-note-read">
              <div style="display:flex; align-items:center; gap:6px; margin-bottom:3px;">
                ${unreadNote ? `<span class="wax-dot"></span>` : ""}
                <strong style="font-family:var(--font-mono); font-size:0.7rem; text-transform:uppercase; color:var(--rose);">${P.esc(cfg.personalNoteTitle || "Günün Notu")}</strong>
              </div>
              <div style="font-size:0.84rem; color:var(--ink-soft); line-height:1.55;">${P.esc(cfg.personalNote || "")}</div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:2px;">
              <button type="button" class="btn primary" data-action="start-daily">✨ Bugünkü Dersin (12 Soru)</button>
              <button type="button" class="btn rose" data-action="start-mini-exam">⏱ Mini Deneme</button>
              ${mistakeCount > 0 ? `<button type="button" class="btn danger" data-action="retry-wrong">Tekrar Kutusu (${mistakeCount})</button>` : ""}
            </div>
          </div>
          <div style="display:flex; flex-direction:column; align-items:center; gap:8px;">
            ${P.gaugeRingHtml(allStats.pct, false)}
            <span style="font-family:var(--font-mono); font-size:0.74rem; color:var(--ink-muted);">${allStats.done}/${all.length} çözüldü</span>
          </div>
        </section>

        ${showWhatsNew ? `
          <div class="whatsnew-pill">
            <div><strong>Yenilik (${P.esc(cfg.whatsNewVersion)}):</strong> ${P.esc(cfg.whatsNewText)}</div>
            <button type="button" class="btn sm" data-action="dismiss-whatsnew">Tamam</button>
          </div>
        ` : ""}

        ${P.dailyRhythmHtml(store)}

        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px;">
          <h2 style="font-family:var(--font-serif); font-size:1.55rem; margin:0; font-weight:400;">Kaynak Kütüphanesi</h2>
          <button type="button" class="btn sm" data-open-sheet="pdf">Resmi Çıkmış Sorular</button>
        </div>

        <div class="tb-source-grid">
          ${sources.map(src => `
            <article class="tb-source-card">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <span class="tag ${src.type === "Resmi ÖSYM" ? "osym" : src.type === "Çıkmış Soru" ? "past" : ""}">${P.esc(src.type)}</span>
                <span style="font-family:var(--font-mono); font-size:0.73rem; color:var(--ink-muted);">${src.done}/${src.count}</span>
              </div>
              <div style="font-weight:700; font-size:0.95rem;">${P.esc(src.label)}</div>
              <div style="font-size:0.8rem; color:var(--ink-muted); line-height:1.48; flex:1;">${P.esc(src.description)}</div>
              <div class="src-prog-bar"><div class="src-prog-fill" style="width:${src.pctDone}%"></div></div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:4px;">
                ${P.sourceLinkHtml(src.url, src.urlLabel)}
                <button type="button" class="btn sm primary" data-open-source="${P.esc(src.id)}">${src.done > 0 ? "Devam Et" : "Başla"} →</button>
              </div>
            </article>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderSolve(store, P) {
    const state = store.state;
    const list = store.getFilteredQuestions();
    const q = list[state.currentIndex];
    if (!q) {
      return `<div class="tb-home-wrap"><div class="panel-box" style="text-align:center; padding:36px;">
        <h3 style="font-family:var(--font-serif); font-size:1.6rem; margin:0 0 8px; font-weight:400;">Bu seçimde soru yok</h3>
        <button type="button" class="btn primary" data-open-source="Tümü">Tüm Soruları Aç</button>
      </div></div>`;
    }

    const rec = state.answers[q.id];
    const inExam = state.examMode && !state.examFinished;
    const revealed = !inExam && Boolean(rec && rec.revealed);
    const isBm = Boolean(state.bookmarks[q.id]);
    const clueLvl = state.clueLevel[q.id] || 0;
    const clueLabel = clueLvl === 0 ? "✨ Bağlam İpucu" : clueLvl === 1 ? "✂️ 50/50 Ele" : "İpucu Açık";

    return `
      <div class="tb-split${state.tabletFlip ? " flipped" : ""}" data-swipe-card="1">
        <section class="tb-pane tb-pane-read scratch-stage">
          <canvas class="scratch-canvas${state.scratchOn ? " active" : ""}" data-scratch-qid="${P.esc(q.id)}"></canvas>
          ${P.scratchToolbarHtml(state)}
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
              <span style="font-family:var(--font-serif); font-size:1.55rem;">Soru ${q.num}</span>
              <span class="tag">${P.esc(q.category)}</span>
              ${q.sourceType === "Resmi ÖSYM" ? `<span class="tag osym">Resmi ÖSYM</span>` : ""}
            </div>
            <div style="display:flex; gap:6px; align-items:center;">
              ${P.statusStampHtml(q, state)}
              <button type="button" class="btn icon-only sm ${isBm ? "rose" : ""}" data-bookmark-qid="${P.esc(q.id)}" title="İşaretle">${isBm ? "★" : "☆"}</button>
              <button type="button" class="btn icon-only sm ${state.scratchOn ? "primary" : ""}" data-action="toggle-scratch" title="S-Pen / Altını Çiz">✎</button>
              <button type="button" class="btn icon-only sm" data-action="toggle-tablet-flip" title="Sol / Sağ paneli yer değiştir">⇄</button>
            </div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            ${P.sourceLinkHtml(q.sourceUrl, q.sourceLabel)}
            <span style="font-family:var(--font-mono); font-size:0.74rem; color:var(--ink-muted);">${state.currentIndex + 1} / ${list.length}</span>
          </div>

          ${q.instruction ? `<div class="instruction-strip">${P.esc(q.instruction)}</div>` : ""}
          ${P.passageHtml(q, state)}
          <p class="q-stem">${P.stemHtml(q, state)}</p>
          ${P.clueHtml(q, state)}
          ${P.solutionHtml(q, state)}
          ${P.noteBoxHtml(q, state)}
        </section>

        <aside class="tb-pane tb-pane-pad">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-family:var(--font-mono); font-size:0.7rem; text-transform:uppercase; letter-spacing:0.08em; color:var(--ink-muted);">Cevap Paneli</span>
            ${inExam ? `<button type="button" class="btn sm primary" data-action="finish-exam">Denemeyi Bitir</button>` : `<span style="font-size:0.74rem; color:var(--ink-muted);">Sola kaydır → Şık ele</span>`}
          </div>
          ${P.optionsHtml(q, state)}
          <div class="tb-action-grid">
            <button type="button" class="btn clue-btn" data-clue-qid="${P.esc(q.id)}" ${revealed || inExam ? "disabled" : ""}>${clueLabel}</button>
            ${revealed
              ? `<button type="button" class="btn" data-retry-qid="${P.esc(q.id)}">↺ Tekrar Çöz</button>`
              : `<button type="button" class="btn rose" data-reveal-qid="${P.esc(q.id)}" ${inExam ? "disabled" : ""}>Cevabı Göster</button>`}
            <button type="button" class="btn" data-action="prev" ${state.currentIndex === 0 ? "disabled" : ""}>← Önceki</button>
            <button type="button" class="btn primary" data-action="next" ${state.currentIndex >= list.length - 1 ? "disabled" : ""}>Sonraki →</button>
          </div>
        </aside>
      </div>

      <div class="tb-dock">
        <span style="font-family:var(--font-mono); font-size:0.72rem; color:var(--ink-muted); white-space:nowrap;">Optik:</span>
        <div class="tb-dock-strip">
          ${list.map((item, idx) => {
            const r = state.answers[item.id];
            const st = r && r.revealed ? ` st-${r.status}` : (inExam && state.examChoices[item.id] ? " st-peek" : "");
            return `<button type="button" class="tb-bubble${st}${idx === state.currentIndex ? " current" : ""}" data-jump-idx="${idx}">${item.num}</button>`;
          }).join("")}
        </div>
      </div>
    `;
  }

  function renderSourcesPage(store, P) {
    const sources = store.getSources();
    const cats = store.getCategoriesForActiveSource();
    const state = store.state;
    return `
      <div class="tb-home-wrap">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <h2 style="font-family:var(--font-serif); font-size:1.75rem; margin:0; font-weight:400;">Kaynak &amp; Konu Seçimi</h2>
          <button type="button" class="btn sm primary" data-open-source="Tümü">Tüm Sorular</button>
        </div>
        <div class="panel-box" style="display:flex; gap:7px; flex-wrap:wrap;">
          ${cats.map(c => `<button type="button" class="btn sm ${state.category === c.name ? "primary" : ""}" data-set-cat="${P.esc(c.name)}">${P.esc(c.name)} (${c.count})</button>`).join("")}
        </div>
        <div class="tb-source-grid">
          ${sources.map(src => `
            <article class="tb-source-card" style="${state.sourceFilter === src.id ? "border-color:var(--accent);" : ""}">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="tag ${src.type === "Resmi ÖSYM" ? "osym" : ""}">${P.esc(src.type)}</span>
                <span style="font-family:var(--font-mono); font-size:0.74rem;">${src.done}/${src.count}</span>
              </div>
              <strong>${P.esc(src.label)}</strong>
              <div style="font-size:0.8rem; color:var(--ink-muted);">${P.esc(src.description)}</div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:auto;">
                ${P.sourceLinkHtml(src.url, src.urlLabel)}
                <button type="button" class="btn sm primary" data-open-source="${P.esc(src.id)}">Seç &amp; Çöz →</button>
              </div>
            </article>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderOpticalPage(store, P) {
    const list = store.getFilteredQuestions();
    const state = store.state;
    return `
      <div class="tb-home-wrap">
        <section class="panel-box" style="display:flex; flex-direction:column; gap:14px;">
          <h2 style="font-family:var(--font-serif); font-size:1.7rem; margin:0; font-weight:400;">Optik Form Matrisi (${list.length} Soru)</h2>
          <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(56px, 1fr)); gap:9px;">
            ${list.map((q, idx) => {
              const r = state.answers[q.id];
              const st = r && r.revealed ? ` st-${r.status}` : "";
              const cur = idx === state.currentIndex ? " current" : "";
              return `<button type="button" class="tb-bubble${st}${cur}" style="height:44px; font-size:0.84rem;" data-jump-idx="${idx}">${q.num}${state.bookmarks[q.id] ? "★" : ""}</button>`;
            }).join("")}
          </div>
        </section>
      </div>
    `;
  }

  function render(store) {
    const P = window.Yokdil.Parts;
    const state = store.state;
    const page = state.page || "home";
    const sources = store.getSources();
    const activeSrcObj = sources.find(s => s.id === state.sourceFilter);
    const activeLabel = state.customSessionTitle || (activeSrcObj ? activeSrcObj.label : "Tüm Kaynaklar");

    let bodyHtml = "";
    if (page === "home") bodyHtml = renderHome(store, P);
    else if (page === "solve") bodyHtml = renderSolve(store, P);
    else if (page === "sources") bodyHtml = renderSourcesPage(store, P);
    else if (page === "optical") bodyHtml = renderOpticalPage(store, P);
    else if (page === "vocab") bodyHtml = `<div class="tb-home-wrap">${P.vocabNotebookHtml(store)}</div>`;
    else if (page === "guide") bodyHtml = `<div class="tb-home-wrap">${P.grammarGuideHtml(state.activeGuideTopic)}</div>`;
    else bodyHtml = `<div class="tb-home-wrap">${P.summaryPanelHtml(store, true)}</div>`;

    return `
      <div class="tb-shell">
        <aside class="tb-rail" aria-label="Tablet gezinme çubuğu">
          <button type="button" class="tb-rail-logo" data-tb-page="home" title="Ana Sayfa">A</button>
          ${RAIL_ITEMS.map(it => `
            <button type="button" class="tb-rail-btn${page === it.id ? " active" : ""}" data-tb-page="${it.id}">
              <span class="tb-rail-pill">${it.icon}</span>
              <span>${it.lbl}</span>
            </button>
          `).join("")}
          <div class="tb-rail-foot">
            <button type="button" class="btn icon-only sm" data-open-sheet="sync" title="Telefon ↔ Tablet QR Aktarım">📲</button>
            <button type="button" class="btn icon-only sm" data-open-sheet="pdf" title="Resmi Çıkmış Sorular">▤</button>
          </div>
        </aside>

        <div class="tb-content">
          <header class="tb-topbar">
            <div style="display:flex; align-items:center; gap:9px; min-width:0;">
              <strong style="font-size:0.88rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${P.esc(page === "home" ? "Ahsen · YÖKDİL Fen Bilimleri" : activeLabel)}</strong>
              <span class="tag" data-timer-display>${store.formatTime(state.elapsedSec)}</span>
            </div>
            <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
              <button type="button" class="btn sm" data-open-sheet="search">🔍 Ara</button>
              ${P.themeFontControlsHtml(state)}
              ${P.deviceSwitcherHtml(state)}
            </div>
          </header>
          ${bodyHtml}
        </div>
      </div>
    `;
  }

  return { render };
})();
