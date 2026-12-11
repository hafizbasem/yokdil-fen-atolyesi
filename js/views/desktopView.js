window.Yokdil = window.Yokdil || {};

/* 100% INDEPENDENT DESKTOP 3-PANE EDITORIAL WORKBENCH VIEW */
window.Yokdil.DesktopView = (function () {
  const P = () => window.Yokdil.Parts;

  function renderCard(q, idx, total, state, isBooklet) {
    const rec = state.answers[q.id];
    const revealed = Boolean(rec && rec.revealed);
    const clueShown = Boolean(state.cluesOpen[q.id]) && !revealed;
    const slideCls = !isBooklet && state.slideDir ? ` ${state.slideDir}` : "";

    const innerContent = q.passage ? `
      <div class="dt-split-passage">
        ${P().passageHtml(q, state)}
        <div style="display:flex; flex-direction:column; gap:16px;">
          <p class="q-stem">${P().stemHtml(q, state)}</p>
          ${P().clueHtml(q, state)}
          ${P().optionsHtml(q, state)}
          ${P().solutionHtml(q, state)}
        </div>
      </div>
    ` : `
      <p class="q-stem">${P().stemHtml(q, state)}</p>
      ${P().clueHtml(q, state)}
      ${P().optionsHtml(q, state)}
      ${P().solutionHtml(q, state)}
    `;

    return `
      <article class="dt-card${slideCls}" data-sheet-qid="${q.id}">
        <div class="dt-card-head">
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span class="dt-qnum">Soru ${q.num}<small>/ 80</small></span>
            <span class="tag exam-tag">${P().esc(q.sourceLabel)}</span>
            <span class="tag">${P().esc(q.category)}</span>
          </div>
          <div style="display:flex; align-items:center; gap:10px;">
            ${P().statusStampHtml(q, state)}
            <span style="font-family:var(--font-mono); font-size:0.74rem; color:var(--ink-muted)">${idx + 1} / ${total}</span>
          </div>
        </div>
        <div class="dt-card-body">
          ${q.instruction ? `<div class="instruction-strip">${P().esc(q.instruction)}</div>` : ""}
          ${innerContent}
        </div>
        <div class="dt-card-foot">
          <div style="display:flex; gap:8px; align-items:center;">
            ${!revealed
              ? `<button class="btn clue-btn" data-clue-qid="${q.id}">${clueShown ? "İpucunu Gizle" : "İpucu Al (H)"}</button>
                 <button class="btn" data-reveal-qid="${q.id}">Cevabı Göster</button>`
              : `<button class="btn" data-retry-qid="${q.id}">Tekrar Çöz</button>`}
          </div>
          ${!isBooklet ? `
            <div style="display:flex; gap:8px; align-items:center;">
              <label style="display:inline-flex; align-items:center; gap:6px; font-size:0.77rem; color:var(--ink-muted); cursor:pointer;">
                <input type="checkbox" data-action="toggle-autonext" ${state.autoNext ? "checked" : ""} /> Oto-Geç
              </label>
              <button class="btn" data-nav="prev" ${idx === 0 ? "disabled" : ""}>← Önceki</button>
              ${idx < total - 1
                ? `<button class="btn primary" data-nav="next">Sonraki →</button>`
                : `<button class="btn primary" data-action="open-summary">Özeti Gör →</button>`}
            </div>
          ` : ""}
        </div>
      </article>
    `;
  }

  function render(store) {
    const state = store.state;
    const all = store.getAllQuestions();
    const sources = store.getSources();
    const cats = store.getCategoriesForActiveSource();
    const list = store.getFilteredQuestions();
    const stats = store.getStats(list);

    const badgeCls = (t) => t === "Resmi ÖSYM" ? " osym" : (t === "Çıkmış Soru" ? " past" : "");

    const leftSources = `
      <button class="dt-source-btn${state.sourceFilter === "Tümü" ? " active" : ""}" data-source-id="Tümü">
        <div class="dt-source-row"><span class="tag">Tümü</span><span class="dt-source-cnt">${all.length} soru</span></div>
        <div class="dt-source-name">Tüm Kaynaklar</div>
      </button>
      ${sources.map(s => `
        <button class="dt-source-btn${state.sourceFilter === s.id ? " active" : ""}" data-source-id="${P().esc(s.id)}">
          <div class="dt-source-row"><span class="tag${badgeCls(s.type)}">${P().esc(s.type)}</span><span class="dt-source-cnt">${s.count} soru</span></div>
          <div class="dt-source-name">${P().esc(s.label)}</div>
        </button>
      `).join("")}
    `;

    const leftCats = cats.map(c => {
      const isErr = c.name === "Sadece Yanlışlar";
      return `
        <button class="dt-cat-btn${state.category === c.name ? " active" : ""}${isErr ? " err" : ""}" data-cat="${P().esc(c.name)}">
          <span>${P().esc(c.name)}</span>
          <span style="font-family:var(--font-mono); font-size:0.72rem; opacity:0.78;">${c.count}</span>
        </button>
      `;
    }).join("");

    let centerBody = "";
    if (!list.length) {
      centerBody = `<div class="dt-card" style="padding:40px; text-align:center;">
        <h3 style="font-family:var(--font-serif); font-size:1.6rem; margin:0 0 8px;">Bu filtrede soru yok</h3>
        <button class="btn primary" data-action="clear-filters">Tüm Soruları Göster</button>
      </div>`;
    } else if (state.viewSummary) {
      centerBody = P().summaryPanelHtml(stats, state, true);
    } else if (state.mode === "booklet") {
      centerBody = `<div class="dt-booklet-list">${list.map((q, i) => renderCard(q, i, list.length, state, true)).join("")}</div>`;
    } else {
      centerBody = renderCard(list[state.currentIndex], state.currentIndex, list.length, state, false);
    }

    const opticalCells = list.map((q, i) => {
      const r = state.answers[q.id];
      let cls = "dt-opt-cell";
      if (!state.viewSummary && state.mode === "focus" && i === state.currentIndex) cls += " current";
      if (r && r.revealed) cls += ` st-${r.status}`;
      const chosenTag = r && r.chosen ? `<span style="font-size:0.64rem; opacity:0.85;">${r.chosen}</span>` : "";
      return `<button class="${cls}" data-jump="${i}" title="${P().esc(q.sourceLabel)} · Soru ${q.num}">${q.num}${chosenTag}</button>`;
    }).join("");

    return `
      <div class="dt-shell">
        <aside class="dt-left" aria-label="Kaynak ve soru türü menüsü">
          <div class="dt-brand">
            <h1>YÖKDİL · Fen</h1>
            <p>Masaüstü Çalışma Masası</p>
          </div>
          <div>
            <div class="dt-sec-title">Kaynak Seç (${sources.length})</div>
            <div class="dt-source-list">${leftSources}</div>
          </div>
          <div>
            <div class="dt-sec-title">Soru Türü</div>
            <div class="dt-cat-list">${leftCats}</div>
          </div>
          <div class="dt-left-foot">
            <button class="btn accent" data-action="open-archive">+ PDF Ekle / Resmi Arşiv</button>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
              <button class="btn sm" data-action="toggle-theme">${state.theme === "ink" ? "Açık Kâğıt" : "Gece Modu"}</button>
              <button class="btn sm" data-action="toggle-sound">${state.soundOn ? "Ses: Açık" : "Ses: Kapalı"}</button>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
              <span style="font-family:var(--font-mono); font-size:0.67rem; color:var(--ink-muted);">Görünüm:</span>
              ${P().deviceSwitcherHtml(state)}
            </div>
          </div>
        </aside>

        <main class="dt-center">
          <div class="dt-toolbar">
            <div style="display:flex; align-items:center; gap:10px;">
              <div class="dt-segmented" role="tablist">
                <button class="${state.mode === "focus" && !state.viewSummary ? "active" : ""}" data-set-mode="focus">Odak Modu</button>
                <button class="${state.mode === "booklet" && !state.viewSummary ? "active" : ""}" data-set-mode="booklet">Kitapçık Modu</button>
              </div>
              <button class="btn sm${state.viewSummary ? " primary" : ""}" data-action="toggle-summary">Özet</button>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <button class="btn sm" data-action="toggle-timer" title="Kronometreyi başlat/duraklat">
                ⏱ <span data-timer-display style="font-family:var(--font-mono)">${store.formatTime(state.elapsedSec)}</span>
              </button>
              <button class="btn sm" data-action="reset-all">Sıfırla</button>
            </div>
          </div>
          ${centerBody}
        </main>

        <aside class="dt-right" aria-label="ÖSYM Optik Cevap Kâğıdı">
          <div class="dt-gauge-card">
            ${P().gaugeRingHtml(stats.pct, true)}
            <div class="dt-stat-col">
              <div style="color:var(--ok); font-weight:700;">● ${stats.ok} Doğru</div>
              <div style="color:var(--err); font-weight:700;">● ${stats.err} Yanlış</div>
              <div style="color:var(--ink-muted);">○ ${stats.total - stats.done} Kalan</div>
            </div>
          </div>

          <div class="dt-optical-sheet">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="dt-sec-title" style="margin:0;">Optik Form (${stats.done}/${stats.total})</span>
              ${stats.err > 0 ? `<button class="btn sm danger" data-action="retry-wrong" style="padding:3px 7px; font-size:0.68rem;">Yanlışlar</button>` : ""}
            </div>
            <div class="dt-optical-grid">${opticalCells}</div>
          </div>

          <div class="dt-kbd-box">
            <div class="dt-sec-title" style="margin:0 0 2px;">Klavye Kısayolları</div>
            <div class="dt-kbd-row"><span>Şık Seç</span><span><kbd>A</kbd> – <kbd>E</kbd></span></div>
            <div class="dt-kbd-row"><span>İpucu Al</span><span><kbd>H</kbd></span></div>
            <div class="dt-kbd-row"><span>Cevap / İlerle</span><span><kbd>Space</kbd></span></div>
            <div class="dt-kbd-row"><span>Önceki / Sonraki</span><span><kbd>←</kbd> <kbd>→</kbd></span></div>
            <div class="dt-kbd-row"><span>Şık Ele</span><span>Sağ Tık</span></div>
          </div>
        </aside>
      </div>
    `;
  }

  return { render };
})();
