window.Yokdil = window.Yokdil || {};

/* 100% INDEPENDENT DESKTOP VIEW:
   - Home Page: Editorial 2-Column Magazine Cover Spread for Ahsen
   - Solve Page: 3-Pane Editorial Workbench (Left Rail + Center Folio + Right Vertical ÖSYM Optical Form) */
window.Yokdil.DesktopView = (function () {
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
    const officialCount = all.filter(q => q.sourceType === "Resmi ÖSYM" || q.sourceType === "Çıkmış Soru").length;

    const sourceCards = sources.map(s => `
      <article class="dt-lib-card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
          <span class="tag${badgeCls(s.type)}">${P().esc(s.type)}</span>
          <span style="font-family:var(--font-mono); font-size:0.74rem; color:var(--ink-muted); font-weight:700;">${s.done}/${s.count} soru</span>
        </div>
        <h3>${P().esc(s.label)}</h3>
        <p class="dt-lib-desc">${P().esc(s.description)}</p>
        <div class="src-prog-bar"><div class="src-prog-fill" style="width:${s.pctDone}%"></div></div>
        <div class="dt-lib-foot">
          ${P().sourceLinkHtml(s.url, s.urlLabel)}
          <button class="btn sm primary" data-open-source="${P().esc(s.id)}">Çöz →</button>
        </div>
      </article>
    `).join("");

    return `
      <div class="dt-home-shell">
        <header class="dt-home-nav">
          <div style="display:flex; align-items:baseline; gap:12px;">
            <span style="font-family:var(--font-serif); font-size:1.75rem;">${P().esc(cfg.brandTitle || "Ahsen · YÖKDİL Fen")}</span>
            <span class="tag exam-tag">${P().esc(cfg.brandSubtitle || "Kişisel Çalışma Atölyesi")}</span>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <button class="btn sm accent" data-action="open-archive">+ PDF Ekle / ÖSYM Arşivi</button>
            <button class="btn sm" data-action="toggle-theme">${state.theme === "ink" ? "Açık Kâğıt" : "Gece Lavanta"}</button>
            ${P().deviceSwitcherHtml(state)}
          </div>
        </header>

        <div class="dt-home-grid">
          <section class="dt-hero-card">
            ${P().botanicalFlourishHtml()}
            <span class="dt-hero-eyebrow">${P().esc(cfg.ownerName || "Ahsen")} İçin Özel Çalışma Alanı</span>
            <h1 class="dt-hero-title">${P().esc(cfg.welcomeTitle || "Hoş geldin Ahsen")}</h1>
            <p class="dt-hero-sub">${P().esc(cfg.welcomeSubtitle || "")}</p>

            <div class="dt-note-box">
              <div style="font-family:var(--font-mono); font-size:0.68rem; text-transform:uppercase; letter-spacing:0.08em; color:var(--rose); font-weight:700; margin-bottom:4px;">${P().esc(cfg.personalNoteTitle || "Günün Notu")}</div>
              <div>${P().esc(cfg.personalNote || "")}</div>
            </div>

            <div class="dt-home-stats">
              ${P().gaugeRingHtml(stats.pct, true)}
              <div style="display:flex; flex-direction:column; gap:5px; flex:1;">
                <div style="font-weight:700; font-size:0.95rem;">Genel İlerleme · ${stats.done} / ${stats.total} Soru</div>
                <div style="display:flex; gap:8px; flex-wrap:wrap; font-family:var(--font-mono); font-size:0.74rem;">
                  <span style="color:var(--ok); font-weight:700;">● ${stats.ok} Doğru</span>
                  <span style="color:var(--err); font-weight:700;">● ${stats.err} Yanlış</span>
                  <span style="color:var(--accent); font-weight:700;">★ ${officialCount} Resmi Çıkmış</span>
                </div>
              </div>
            </div>

            <div style="display:flex; gap:10px; flex-wrap:wrap; padding-top:4px;">
              <button class="btn primary" data-action="start-study" style="padding:11px 20px; font-size:0.9rem;">
                ${stats.done > 0 ? "Kaldığın Yerden Devam Et →" : "Çalışmaya Başla →"}
              </button>
              <button class="btn rose" data-open-source="osym-2026-1" style="padding:11px 16px;">2026-YÖKDİL/1 Resmi PDF</button>
              ${stats.err > 0 ? `<button class="btn danger" data-action="retry-wrong">Yanlışları Tekrar Çöz (${stats.err})</button>` : ""}
            </div>

            <div class="dedication-note" style="padding-top:6px;">${P().esc(cfg.dedication || "")}</div>
          </section>

          <section class="dt-lib-col">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
              <span class="dt-sec-title" style="margin:0;">Kaynak Kütüphanesi (${sources.length} Kaynak · ${all.length} Soru)</span>
              <button class="btn sm" data-open-source="Tümü">Tümünü Karışık Çöz →</button>
            </div>
            <div class="dt-lib-grid">${sourceCards}</div>
          </section>
        </div>
      </div>
    `;
  }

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
          <div style="display:flex; align-items:center; gap:9px; flex-wrap:wrap;">
            <span class="dt-qnum">Soru ${q.num}<small>/ 80</small></span>
            <span class="tag exam-tag">${P().esc(q.exam || q.sourceLabel)}</span>
            <span class="tag">${P().esc(q.category)}</span>
            ${P().sourceLinkHtml(q.sourceUrl, q.sourceUrlLabel)}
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

  function renderSolve(store) {
    const state = store.state;
    const cfg = Cfg();
    const all = store.getAllQuestions();
    const sources = store.getSources();
    const cats = store.getCategoriesForActiveSource();
    const list = store.getFilteredQuestions();
    const stats = store.getStats(list);

    const leftSources = `
      <button class="dt-source-btn${state.sourceFilter === "Tümü" ? " active" : ""}" data-source-id="Tümü">
        <div class="dt-source-row"><span class="tag">Tümü</span><span class="dt-source-cnt">${all.length} soru</span></div>
        <div class="dt-source-name">Tüm Kaynaklar</div>
      </button>
      ${sources.map(s => `
        <div class="dt-source-btn${state.sourceFilter === s.id ? " active" : ""}" role="button" tabindex="0" data-source-id="${P().esc(s.id)}">
          <div class="dt-source-row"><span class="tag${badgeCls(s.type)}">${P().esc(s.type)}</span><span class="dt-source-cnt">${s.count} soru</span></div>
          <div class="dt-source-name">${P().esc(s.label)}</div>
          <div style="margin-top:3px;">${P().sourceLinkHtml(s.url, s.urlLabel)}</div>
        </div>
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
      return `<button class="${cls}" data-jump="${i}" title="${P().esc(q.exam || q.sourceLabel)} · Soru ${q.num}">${q.num}${chosenTag}</button>`;
    }).join("");

    return `
      <div class="dt-shell">
        <aside class="dt-left" aria-label="Kaynak ve soru türü menüsü">
          <div class="dt-brand">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">
              <button class="btn sm rose" data-action="go-home">← Ana Sayfa</button>
            </div>
            <h1>${P().esc(cfg.brandTitle || "Ahsen · YÖKDİL Fen")}</h1>
            <p>Masaüstü Çalışma Masası</p>
          </div>
          <div>
            <div class="dt-sec-title">Kaynaklar (${sources.length})</div>
            <div class="dt-source-list">${leftSources}</div>
          </div>
          <div>
            <div class="dt-sec-title">Soru Türü</div>
            <div class="dt-cat-list">${leftCats}</div>
          </div>
          <div class="dt-left-foot">
            <button class="btn accent" data-action="open-archive">+ PDF Ekle / Resmi Arşiv</button>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
              <button class="btn sm" data-action="toggle-theme">${state.theme === "ink" ? "Açık Kâğıt" : "Gece Lavanta"}</button>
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

  function render(store) {
    return store.state.page === "home" ? renderHome(store) : renderSolve(store);
  }

  return { render };
})();
