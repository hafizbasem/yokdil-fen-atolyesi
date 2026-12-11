window.Yokdil = window.Yokdil || {};

/* 100% INDEPENDENT TABLET VIEW (700px–1099px):
   - Home Page: Balanced 2-Column Studio Dashboard for Ahsen
   - Solve Page: 2-Column Split Studio (Left Reading/Analysis + Right Sticky Option Pad + Bottom Optical Dock) */
window.Yokdil.TabletView = (function () {
  const P = () => window.Yokdil.Parts;
  const Cfg = () => window.Yokdil.AHSEN_CONFIG || {};

  function badgeCls(t) {
    return t === "Resmi ÖSYM" ? " osym" : (t === "Çıkmış Soru" ? " past" : "");
  }

  function renderHome(store) {
    const state = store.state;
    const cfg = Cfg();
    const all = store.getAllQuestions();
    const stats = store.getStats(all);
    const sources = store.getSources();

    const cards = sources.map(s => `
      <article class="tb-source-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span class="tag${badgeCls(s.type)}">${P().esc(s.type)}</span>
          <span style="font-family:var(--font-mono); font-size:0.73rem; color:var(--ink-muted); font-weight:700;">${s.done}/${s.count}</span>
        </div>
        <div style="font-weight:700; font-size:0.93rem;">${P().esc(s.label)}</div>
        <div style="font-size:0.79rem; color:var(--ink-muted); line-height:1.45;">${P().esc(s.description)}</div>
        <div class="src-prog-bar"><div class="src-prog-fill" style="width:${s.pctDone}%"></div></div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:4px;">
          ${P().sourceLinkHtml(s.url, s.urlLabel)}
          <button class="btn sm primary" data-open-source="${P().esc(s.id)}">Çöz →</button>
        </div>
      </article>
    `).join("");

    return `
      <div class="tb-shell" style="padding-bottom:24px;">
        <header class="tb-topbar">
          <div class="tb-top-row">
            <div style="display:flex; align-items:baseline; gap:10px;">
              <span class="tb-brand">${P().esc(cfg.brandTitle || "Ahsen · YÖKDİL Fen")}</span>
              <span class="tag exam-tag">Tablet Stüdyo</span>
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
              <button class="btn sm accent" data-action="open-archive">+ PDF</button>
              <button class="btn sm" data-action="toggle-theme">${state.theme === "ink" ? "Açık" : "Gece"}</button>
              ${P().deviceSwitcherHtml(state)}
            </div>
          </div>
        </header>

        <div class="tb-home-wrap">
          <section class="tb-hero">
            ${P().botanicalFlourishHtml()}
            <div style="display:flex; flex-direction:column; gap:8px;">
              <span style="font-family:var(--font-mono); font-size:0.7rem; text-transform:uppercase; letter-spacing:0.09em; color:var(--rose); font-weight:700;">${P().esc(cfg.ownerName || "Ahsen")} İçin Hazırlandı</span>
              <h1>${P().esc(cfg.welcomeTitle || "Hoş geldin Ahsen")}</h1>
              <p style="margin:0; font-size:0.9rem; color:var(--ink-soft); line-height:1.55;">${P().esc(cfg.personalNote || "")}</p>
              <div style="display:flex; gap:8px; flex-wrap:wrap; padding-top:6px;">
                <button class="btn primary" data-action="start-study">${stats.done > 0 ? "Kaldığın Yerden Devam Et →" : "Çalışmaya Başla →"}</button>
                <button class="btn rose" data-open-source="osym-2026-1">2026-YÖKDİL/1 PDF</button>
                ${stats.err > 0 ? `<button class="btn danger" data-action="retry-wrong">Yanlışlar (${stats.err})</button>` : ""}
              </div>
            </div>
            <div style="display:flex; flex-direction:column; align-items:center; gap:6px;">
              ${P().gaugeRingHtml(stats.pct, false)}
              <span style="font-family:var(--font-mono); font-size:0.73rem; color:var(--ink-muted);">${stats.done} / ${stats.total} çözüldü</span>
            </div>
          </section>

          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-family:var(--font-mono); font-size:0.72rem; text-transform:uppercase; letter-spacing:0.08em; color:var(--ink-muted);">Kaynaklar & Resmi Bağlantılar (${sources.length})</span>
            <button class="btn sm" data-open-source="Tümü">Tüm Sorular (${all.length}) →</button>
          </div>

          <div class="tb-source-grid">${cards}</div>

          <div class="tb-quick-strip">
            <button class="btn rose" data-open-source="osym-2019-2021">2019–2021 ÖSYM (17)</button>
            <button class="btn" data-open-source="fen-bank-reading">Cloze & Okuma (10)</button>
            <button class="btn accent" data-action="open-archive">+ Yeni ÖSYM PDF Ekle</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderSolve(store) {
    const state = store.state;
    const cfg = Cfg();
    const all = store.getAllQuestions();
    const sources = store.getSources();
    const cats = store.getCategoriesForActiveSource();
    const list = store.getFilteredQuestions();
    const stats = store.getStats(list);
    const q = list[state.currentIndex];

    const sourceOptions = [
      `<option value="Tümü"${state.sourceFilter === "Tümü" ? " selected" : ""}>Tüm Kaynaklar (${all.length})</option>`,
      ...sources.map(s => `<option value="${P().esc(s.id)}"${state.sourceFilter === s.id ? " selected" : ""}>${P().esc(s.label)} (${s.count})</option>`)
    ].join("");

    const catChips = cats.map(c =>
      `<button class="tb-chip${state.category === c.name ? " active" : ""}" data-cat="${P().esc(c.name)}">${P().esc(c.name)} (${c.count})</button>`
    ).join("");

    let mainHtml = "";
    if (!list.length) {
      mainHtml = `<div class="tb-summary-wrap"><div class="tb-pane" style="text-align:center; padding:36px;">
        <h3 style="font-family:var(--font-serif); margin:0 0 8px;">Bu filtrede soru bulunamadı</h3>
        <button class="btn primary" data-action="clear-filters">Tüm Soruları Göster</button>
      </div></div>`;
    } else if (state.viewSummary) {
      mainHtml = `<div class="tb-summary-wrap">${P().summaryPanelHtml(stats, state, true)}</div>`;
    } else {
      const rec = state.answers[q.id];
      const revealed = Boolean(rec && rec.revealed);
      const clueShown = Boolean(state.cluesOpen[q.id]) && !revealed;

      mainHtml = `
        <div class="tb-split">
          <section class="tb-pane">
            <div class="tb-q-header">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span class="tb-q-num">Soru ${q.num}</span>
                <span class="tag exam-tag">${P().esc(q.exam || q.sourceLabel)}</span>
                <span class="tag">${P().esc(q.category)}</span>
                ${P().sourceLinkHtml(q.sourceUrl, q.sourceUrlLabel)}
              </div>
              ${P().statusStampHtml(q, state)}
            </div>
            ${q.instruction ? `<div class="instruction-strip">${P().esc(q.instruction)}</div>` : ""}
            ${P().passageHtml(q, state)}
            <p class="q-stem">${P().stemHtml(q, state)}</p>
            ${P().clueHtml(q, state)}
            ${P().solutionHtml(q, state)}
          </section>

          <aside class="tb-pane tb-pane-right">
            <div class="tb-pad-title">
              <span>Şıkkı Dokunarak Seç</span>
              <span>${state.currentIndex + 1} / ${list.length}</span>
            </div>
            ${P().optionsHtml(q, state)}
            <div class="tb-action-grid">
              ${!revealed
                ? `<button class="btn clue-btn" data-clue-qid="${q.id}">${clueShown ? "İpucunu Gizle" : "İpucu Al"}</button>
                   <button class="btn" data-reveal-qid="${q.id}">Cevabı Göster</button>`
                : `<button class="btn" data-retry-qid="${q.id}" style="grid-column:1 / -1;">Bu Soruyu Tekrar Çöz</button>`}
              <button class="btn" data-nav="prev" ${state.currentIndex === 0 ? "disabled" : ""}>← Önceki</button>
              ${state.currentIndex < list.length - 1
                ? `<button class="btn primary" data-nav="next">Sonraki →</button>`
                : `<button class="btn primary" data-action="open-summary">Özeti Gör →</button>`}
            </div>
          </aside>
        </div>
      `;
    }

    const dockBubbles = list.map((item, i) => {
      const r = state.answers[item.id];
      let cls = "tb-bubble";
      if (!state.viewSummary && i === state.currentIndex) cls += " current";
      if (r && r.revealed) cls += ` st-${r.status}`;
      return `<button class="${cls}" data-jump="${i}">${item.num}</button>`;
    }).join("");

    return `
      <div class="tb-shell">
        <header class="tb-topbar">
          <div class="tb-top-row">
            <div style="display:flex; align-items:center; gap:8px;">
              <button class="btn sm rose" data-action="go-home">← Ana Sayfa</button>
              <span class="tb-brand">${P().esc(cfg.brandTitle || "Ahsen · YÖKDİL Fen")}</span>
            </div>
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <button class="btn sm" data-action="toggle-timer">⏱ <span data-timer-display style="font-family:var(--font-mono)">${store.formatTime(state.elapsedSec)}</span></button>
              <button class="btn sm accent" data-action="open-archive">+ PDF</button>
              <button class="btn sm" data-action="toggle-theme">${state.theme === "ink" ? "Açık" : "Gece"}</button>
              ${P().deviceSwitcherHtml(state)}
            </div>
          </div>
          <div class="tb-filters">
            <select class="tb-select" data-action="select-source" aria-label="Kaynak seç">${sourceOptions}</select>
            ${catChips}
          </div>
        </header>

        ${mainHtml}

        <footer class="tb-dock" aria-label="Alt optik şerit">
          <div class="tb-dock-strip">${dockBubbles}</div>
          <span style="font-family:var(--font-mono); font-size:0.74rem; color:var(--ok); font-weight:700;">✓${stats.ok}</span>
          <span style="font-family:var(--font-mono); font-size:0.74rem; color:var(--err); font-weight:700;">✕${stats.err}</span>
          <button class="btn sm${state.viewSummary ? " primary" : ""}" data-action="toggle-summary">Özet</button>
        </footer>
      </div>
    `;
  }

  function render(store) {
    return store.state.page === "home" ? renderHome(store) : renderSolve(store);
  }

  return { render };
})();
