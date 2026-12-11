window.Yokdil = window.Yokdil || {};

/* 100% INDEPENDENT TABLET 2-COLUMN SPLIT STUDIO VIEW (700px–1099px) */
window.Yokdil.TabletView = (function () {
  const P = () => window.Yokdil.Parts;

  function render(store) {
    const state = store.state;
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
          <!-- LEFT PANE: Reading Passage + Question Stem + Pre-Answer Clue + Wrong/Right Analysis -->
          <section class="tb-pane">
            <div class="tb-q-header">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span class="tb-q-num">Soru ${q.num}</span>
                <span class="tag exam-tag">${P().esc(q.sourceLabel)}</span>
                <span class="tag">${P().esc(q.category)}</span>
              </div>
              ${P().statusStampHtml(q, state)}
            </div>
            ${q.instruction ? `<div class="instruction-strip">${P().esc(q.instruction)}</div>` : ""}
            ${P().passageHtml(q, state)}
            <p class="q-stem">${P().stemHtml(q, state)}</p>
            ${P().clueHtml(q, state)}
            ${P().solutionHtml(q, state)}
          </section>

          <!-- RIGHT PANE: Sticky Tactile Stylus/Thumb Option Pad -->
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
            <div style="display:flex; align-items:baseline; gap:10px;">
              <span class="tb-brand">YÖKDİL · Fen</span>
              <span class="tag">Tablet Stüdyo</span>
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

  return { render };
})();
