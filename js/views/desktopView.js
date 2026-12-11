window.Yokdil = window.Yokdil || {};

/**
 * 100% INDEPENDENT DESKTOP EDITORIAL WORKBENCH (>= 1150px)
 * - 2-Column Magazine Cover Home Page
 * - 3-Pane Solve Workbench (268px Left Rail · Center Editorial Folio · 256px Right Vertical ÖSYM Optical Form)
 * - Dedicated inline sub-pages: Kelime Defterim · Cep Rehberi · Çalışma Karnesi
 */
window.Yokdil.DesktopView = (function () {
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
      <div class="dt-home-shell">
        <header class="dt-home-nav">
          <div style="display:flex; align-items:center; gap:10px;">
            <span style="font-family:var(--font-serif); font-size:1.65rem; color:var(--accent);">Ahsen</span>
            <span class="tag exam-tag">YÖKDİL Fen Bilimleri Atölyesi</span>
          </div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn sm" data-open-sheet="search">🔍 Ara</button>
            <button type="button" class="btn sm" data-dt-page="vocab">Kelimeler (${state.vocabDeck.length})</button>
            <button type="button" class="btn sm" data-dt-page="guide">📖 Cep Rehberi</button>
            <button type="button" class="btn sm rose" data-open-sheet="sync">📲 QR Aktarım</button>
            <button type="button" class="btn sm" data-open-sheet="pdf">Çıkmış Sorular</button>
            ${P.themeFontControlsHtml(state)}
            ${P.deviceSwitcherHtml(state)}
          </div>
        </header>

        ${showWhatsNew ? `
          <div class="whatsnew-pill">
            <div><strong>Yenilik (${P.esc(cfg.whatsNewVersion)}):</strong> ${P.esc(cfg.whatsNewText)}</div>
            <button type="button" class="btn sm" data-action="dismiss-whatsnew">Tamam</button>
          </div>
        ` : ""}

        <div class="dt-home-grid">
          <section class="dt-hero-card">
            ${P.botanicalFlourishHtml()}
            <span class="dt-hero-eyebrow">${P.esc(P.timeAtmosphere())}</span>
            <h1 class="dt-hero-title">${P.esc(P.timeGreeting(cfg.ownerName || "Ahsen"))}</h1>
            <p style="margin:0; font-size:0.92rem; line-height:1.6; color:var(--ink-soft);">${P.esc(cfg.welcomeSubtitle || "")}</p>

            <div class="dt-note-box" data-action="mark-note-read" role="button" tabindex="0">
              <div style="display:flex; align-items:center; gap:7px; margin-bottom:4px;">
                ${unreadNote ? `<span class="wax-dot" title="Yeni not"></span>` : ""}
                <strong style="font-family:var(--font-mono); font-size:0.7rem; text-transform:uppercase; color:var(--rose); letter-spacing:0.06em;">${P.esc(cfg.personalNoteTitle || "Günün Notu")}</strong>
              </div>
              <div>${P.esc(cfg.personalNote || "")}</div>
            </div>

            <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:4px;">
              <button type="button" class="btn primary" data-action="start-daily">✨ Bugünkü Dersin (12 Soru)</button>
              <button type="button" class="btn rose" data-action="start-mini-exam">⏱ Mini Deneme</button>
              ${mistakeCount > 0 ? `<button type="button" class="btn danger" data-action="retry-wrong">Tekrar Kutusu (${mistakeCount})</button>` : ""}
              <button type="button" class="btn" data-open-source="Tümü">Tüm Sorular (${all.length})</button>
            </div>

            ${P.dailyRhythmHtml(store)}

            <div style="display:flex; align-items:center; gap:14px; padding-top:8px; border-top:1px solid var(--border);">
              ${P.gaugeRingHtml(allStats.pct, true)}
              <div style="font-size:0.83rem; color:var(--ink-soft);">
                <div><strong>${allStats.done} / ${all.length}</strong> soru tamamlandı · <strong>${allStats.ok}</strong> doğru</div>
                <div style="font-size:0.76rem; color:var(--ink-muted); margin-top:2px;">Tahmini YÖKDİL puanı: <strong>${allStats.estYokdil}</strong> / 100 (Hedef: ${cfg.targetScore || 75})</div>
              </div>
            </div>
          </section>

          <section style="display:flex; flex-direction:column; gap:13px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <h2 style="font-family:var(--font-serif); font-size:1.75rem; margin:0; font-weight:400;">Kaynak Kütüphanesi</h2>
              <span style="font-family:var(--font-mono); font-size:0.74rem; color:var(--ink-muted);">${sources.length} Kaynak · ${all.length} Soru</span>
            </div>
            <div class="dt-lib-grid">
              ${sources.map(src => `
                <article class="dt-lib-card">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <span class="tag ${src.type === "Resmi ÖSYM" ? "osym" : src.type === "Çıkmış Soru" ? "past" : ""}">${P.esc(src.type)}</span>
                    <span style="font-family:var(--font-mono); font-size:0.73rem; color:var(--ink-muted);">${src.done}/${src.count}</span>
                  </div>
                  <h3>${P.esc(src.label)}</h3>
                  <p class="dt-lib-desc">${P.esc(src.description)}</p>
                  <div class="src-prog-bar"><div class="src-prog-fill" style="width:${src.pctDone}%"></div></div>
                  <div class="dt-lib-foot">
                    ${P.sourceLinkHtml(src.url, src.urlLabel)}
                    <button type="button" class="btn sm primary" data-open-source="${P.esc(src.id)}">${src.done > 0 ? "Devam" : "Başla"} →</button>
                  </div>
                </article>
              `).join("")}
            </div>
          </section>
        </div>

        <footer style="text-align:center; padding-top:12px; border-top:1px solid var(--border); font-size:0.77rem; color:var(--ink-muted);">
          ${P.esc(cfg.dedication || "")}
        </footer>
      </div>
    `;
  }

  function renderWorkbench(store, P) {
    const state = store.state;
    const sources = store.getSources();
    const cats = store.getCategoriesForActiveSource();
    const list = store.getFilteredQuestions();
    const stats = store.getStats(list);
    const page = state.page || "solve";
    const q = list[state.currentIndex];
    const inExam = state.examMode && !state.examFinished;

    let centerHtml = "";
    if (page === "summary") {
      centerHtml = P.summaryPanelHtml(store, true);
    } else if (page === "vocab") {
      centerHtml = P.vocabNotebookHtml(store);
    } else if (page === "guide") {
      centerHtml = P.grammarGuideHtml(state.activeGuideTopic);
    } else if (!q) {
      centerHtml = `<div class="panel-box" style="text-align:center; padding:42px;">
        <h3 style="font-family:var(--font-serif); font-size:1.6rem; margin:0 0 8px; font-weight:400;">Bu filtrede soru bulunamadı</h3>
        <button type="button" class="btn primary" data-open-source="Tümü">Tüm Soruları Göster</button>
      </div>`;
    } else {
      const rec = state.answers[q.id];
      const revealed = !inExam && Boolean(rec && rec.revealed);
      const isBm = Boolean(state.bookmarks[q.id]);
      const clueLvl = state.clueLevel[q.id] || 0;
      const clueLabel = clueLvl === 0 ? "✨ Bağlam İpucu (H)" : clueLvl === 1 ? "✂️ 50/50 Ele (H)" : "İpucu Açık";

      const innerBody = q.passage ? `
        <div class="dt-split-passage">
          <div>${P.passageHtml(q, state)}</div>
          <div style="display:flex; flex-direction:column; gap:14px;">
            <p class="q-stem">${P.stemHtml(q, state)}</p>
            ${P.clueHtml(q, state)}
            ${P.optionsHtml(q, state)}
            ${P.solutionHtml(q, state)}
            ${P.noteBoxHtml(q, state)}
          </div>
        </div>
      ` : `
        <p class="q-stem">${P.stemHtml(q, state)}</p>
        ${P.clueHtml(q, state)}
        ${P.optionsHtml(q, state)}
        ${P.solutionHtml(q, state)}
        ${P.noteBoxHtml(q, state)}
      `;

      centerHtml = `
        ${P.scratchToolbarHtml(state)}
        <article class="dt-card scratch-stage ${state.slideDir}">
          <canvas class="scratch-canvas${state.scratchOn ? " active" : ""}" data-scratch-qid="${P.esc(q.id)}"></canvas>
          <div class="dt-card-head">
            <div style="display:flex; align-items:center; gap:9px; flex-wrap:wrap;">
              <span style="font-family:var(--font-serif); font-size:1.6rem;">Soru ${q.num}</span>
              <span class="tag">${P.esc(q.category)}</span>
              ${P.sourceLinkHtml(q.sourceUrl, q.sourceLabel)}
            </div>
            <div style="display:flex; align-items:center; gap:7px;">
              ${P.statusStampHtml(q, state)}
              <button type="button" class="btn icon-only sm ${isBm ? "rose" : ""}" data-bookmark-qid="${P.esc(q.id)}" title="İşaretle (F)">${isBm ? "★" : "☆"}</button>
              <button type="button" class="btn icon-only sm ${state.scratchOn ? "primary" : ""}" data-action="toggle-scratch" title="Altını Çiz / Karala">✎</button>
            </div>
          </div>
          <div class="dt-card-body">
            ${q.instruction ? `<div class="instruction-strip">${P.esc(q.instruction)}</div>` : ""}
            ${innerBody}
          </div>
          <div class="dt-card-foot">
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn clue-btn" data-clue-qid="${P.esc(q.id)}" ${revealed || inExam ? "disabled" : ""}>${clueLabel}</button>
              ${revealed
                ? `<button type="button" class="btn" data-retry-qid="${P.esc(q.id)}">↺ Tekrar Çöz (R)</button>`
                : `<button type="button" class="btn rose" data-reveal-qid="${P.esc(q.id)}" ${inExam ? "disabled" : ""}>Cevabı Gör (Space)</button>`}
            </div>
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn" data-action="prev" ${state.currentIndex === 0 ? "disabled" : ""}>← Önceki</button>
              <button type="button" class="btn primary" data-action="next" ${state.currentIndex >= list.length - 1 ? "disabled" : ""}>Sonraki →</button>
            </div>
          </div>
        </article>
      `;
    }

    return `
      <div class="dt-shell">
        <aside class="dt-left">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <button type="button" class="btn sm" data-action="go-home">← Ana Sayfa</button>
            <button type="button" class="btn icon-only sm" data-open-sheet="search" title="Ara">🔍</button>
          </div>

          <div>
            <div class="dt-sec-title">Kaynaklar</div>
            <div style="display:flex; flex-direction:column; gap:6px;">
              <button type="button" class="dt-source-btn${!state.customSessionIds && state.sourceFilter === "Tümü" ? " active" : ""}" data-open-source="Tümü">
                <strong style="font-size:0.82rem;">Tüm Kaynaklar</strong>
                <span style="font-family:var(--font-mono); font-size:0.69rem; color:var(--ink-muted);">${store.getAllQuestions().length} soru</span>
              </button>
              ${sources.map(src => `
                <button type="button" class="dt-source-btn${!state.customSessionIds && state.sourceFilter === src.id ? " active" : ""}" data-open-source="${P.esc(src.id)}">
                  <strong style="font-size:0.8rem;">${P.esc(src.shortLabel)}</strong>
                  <span style="font-family:var(--font-mono); font-size:0.68rem; color:var(--ink-muted);">${src.done}/${src.count} · ${P.esc(src.type)}</span>
                </button>
              `).join("")}
            </div>
          </div>

          <div>
            <div class="dt-sec-title">Konular</div>
            <div style="display:flex; flex-direction:column; gap:2px;">
              ${cats.map(c => `
                <button type="button" class="dt-cat-btn${!state.customSessionIds && state.category === c.name ? " active" : ""}" data-set-cat="${P.esc(c.name)}">
                  <span>${P.esc(c.name)}</span><span>${c.count}</span>
                </button>
              `).join("")}
            </div>
          </div>

          <div style="margin-top:auto; display:flex; flex-direction:column; gap:6px; padding-top:10px; border-top:1px solid var(--border);">
            <button type="button" class="btn sm" data-dt-page="vocab">Kelime Defterim (${state.vocabDeck.length})</button>
            <button type="button" class="btn sm" data-dt-page="guide">📖 YÖKDİL Cep Rehberi</button>
            <button type="button" class="btn sm rose" data-open-sheet="sync">📲 QR Aktarım</button>
            <button type="button" class="btn sm" data-open-sheet="pdf">Resmi Çıkmış Sorular</button>
          </div>
        </aside>

        <main class="dt-center">
          <div class="dt-toolbar">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong style="font-size:0.9rem;">${P.esc(state.customSessionTitle || (state.sourceFilter === "Tümü" ? "Tüm Kaynaklar" : (sources.find(s => s.id === state.sourceFilter)?.label || state.sourceFilter)))}</strong>
              ${inExam ? `<span class="tag exam-tag">Mini Deneme Modu</span><button type="button" class="btn sm primary" data-action="finish-exam">Bitir &amp; Puanla</button><button type="button" class="btn sm" data-action="exit-exam">Çık</button>` : ""}
              ${page !== "solve" ? `<button type="button" class="btn sm primary" data-dt-page="solve">Sorulara Dön</button>` : ""}
            </div>
            <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
              <button type="button" class="btn sm" data-dt-page="summary">Karne (%${stats.pct})</button>
              ${P.themeFontControlsHtml(state)}
              ${P.deviceSwitcherHtml(state)}
            </div>
          </div>

          ${centerHtml}
        </main>

        <aside class="dt-right">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="dt-sec-title" style="margin:0;">ÖSYM Optik Form</span>
            <button type="button" class="btn sm" data-action="toggle-timer" data-timer-display>${store.formatTime(state.elapsedSec)}</button>
          </div>
          <div class="src-prog-bar"><div class="src-prog-fill" style="width:${list.length ? Math.round((stats.done / list.length) * 100) : 0}%"></div></div>
          <div style="display:flex; justify-content:space-between; font-family:var(--font-mono); font-size:0.71rem; color:var(--ink-muted);">
            <span>${stats.ok} Doğru</span><span>${stats.err} Yanlış</span><span>${list.length - stats.done} Boş</span>
          </div>

          <div class="dt-optical-grid">
            ${list.map((item, idx) => {
              const r = state.answers[item.id];
              const st = r && r.revealed ? ` st-${r.status}` : (inExam && state.examChoices[item.id] ? " st-peek" : "");
              return `<button type="button" class="dt-opt-cell${st}${idx === state.currentIndex ? " current" : ""}" data-jump-idx="${idx}">${item.num}${state.bookmarks[item.id] ? "★" : ""}</button>`;
            }).join("")}
          </div>

          <div style="margin-top:auto; padding-top:12px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:7px; font-size:0.75rem; color:var(--ink-muted);">
            <div class="dt-sec-title" style="margin:0;">Kısayollar</div>
            <div><kbd>A</kbd>–<kbd>E</kbd> Şık seç · <kbd>H</kbd> İpucu / 50-50</div>
            <div><kbd>Space</kbd> Cevap · <kbd>←</kbd><kbd>→</kbd> Geç</div>
            <div><kbd>F</kbd> İşaretle · <kbd>R</kbd> Tekrar çöz</div>
            <div style="display:flex; gap:6px; margin-top:4px;">
              <button type="button" class="btn sm" style="flex:1;" data-action="toggle-autonext">Oto: ${state.autoNext ? "Açık" : "Kapalı"}</button>
              <button type="button" class="btn sm" style="flex:1;" data-action="toggle-sound">Ses: ${state.soundOn ? "Açık" : "Kapalı"}</button>
            </div>
          </div>
        </aside>
      </div>
    `;
  }

  function render(store) {
    const P = window.Yokdil.Parts;
    return store.state.page === "home" ? renderHome(store, P) : renderWorkbench(store, P);
  }

  return { render };
})();
