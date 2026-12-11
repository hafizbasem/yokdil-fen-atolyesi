window.Yokdil = window.Yokdil || {};

/* 100% INDEPENDENT MOBILE SINGLE-HAND 5-TAB NATIVE APP VIEW (< 700px):
   Tabs: Ana Sayfa | Çöz | Kaynak | Optik | Özet */
window.Yokdil.MobileView = (function () {
  const P = () => window.Yokdil.Parts;
  const Cfg = () => window.Yokdil.AHSEN_CONFIG || {};

  function badgeCls(t) {
    return t === "Resmi ÖSYM" ? " osym" : (t === "Çıkmış Soru" ? " past" : "");
  }

  function renderHomeTab(store) {
    const cfg = Cfg();
    const all = store.getAllQuestions();
    const stats = store.getStats(all);
    const sources = store.getSources();

    const sourceCards = sources.map(s => `
      <div class="mb-home-source">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span class="tag${badgeCls(s.type)}">${P().esc(s.type)}</span>
          <span style="font-family:var(--font-mono); font-size:0.72rem; color:var(--ink-muted); font-weight:700;">${s.done}/${s.count} soru</span>
        </div>
        <div style="font-weight:700; font-size:0.9rem;">${P().esc(s.label)}</div>
        <div class="src-prog-bar"><div class="src-prog-fill" style="width:${s.pctDone}%"></div></div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:2px;">
          ${P().sourceLinkHtml(s.url, s.urlLabel)}
          <button class="btn sm primary" data-open-source="${P().esc(s.id)}">Çöz →</button>
        </div>
      </div>
    `).join("");

    return `
      <section class="mb-hero">
        ${P().botanicalFlourishHtml()}
        <span style="font-family:var(--font-mono); font-size:0.68rem; text-transform:uppercase; letter-spacing:0.09em; color:var(--rose); font-weight:700;">${P().esc(cfg.ownerName || "Ahsen")} İçin Özel</span>
        <h1>${P().esc(cfg.welcomeTitle || "Hoş geldin Ahsen")}</h1>
        <p style="margin:0; font-size:0.86rem; color:var(--ink-soft); line-height:1.55;">${P().esc(cfg.welcomeSubtitle || "")}</p>
        <div class="mb-hero-note">${P().esc(cfg.personalNote || "")}</div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; font-family:var(--font-mono); font-size:0.73rem;">
          <span>Toplam: <b>${stats.done}/${stats.total}</b></span>
          <span style="color:var(--ok); font-weight:700;">✓ ${stats.ok}</span>
          <span style="color:var(--err); font-weight:700;">✕ ${stats.err}</span>
          <span style="color:var(--accent); font-weight:700;">%${stats.pct}</span>
        </div>
        <button class="btn primary" data-action="start-study" style="width:100%; padding:13px; font-size:0.92rem; border-radius:12px;">
          ${stats.done > 0 ? "Kaldığın Yerden Devam Et →" : "Çalışmaya Başla →"}
        </button>
      </section>

      <div style="display:flex; justify-content:space-between; align-items:center; padding:2px 2px 0;">
        <span class="mb-panel-title">Kaynaklar (${sources.length})</span>
        <button class="btn sm accent" data-action="open-archive">+ PDF Ekle</button>
      </div>

      ${sourceCards}

      <div class="dedication-note" style="text-align:center; padding:6px 4px;">${P().esc(cfg.dedication || "")}</div>
    `;
  }

  function renderSolveTab(store, list) {
    const state = store.state;
    if (!list.length) {
      return `<div class="mb-card" style="text-align:center; padding:32px 16px;">
        <h3 style="font-family:var(--font-serif); margin:0 0 8px;">Bu filtrede soru yok</h3>
        <button class="btn primary" data-action="clear-filters">Tüm Soruları Göster</button>
      </div>`;
    }
    const q = list[state.currentIndex];
    const slideCls = state.slideDir ? ` ${state.slideDir}` : "";
    const passageOpen = state.mobilePassageOpen[q.id] !== false;

    const passageSection = q.passage ? `
      <button type="button" class="mb-passage-toggle" data-toggle-mb-passage="${q.id}">
        <span>${q.category === "Cloze Test" ? "Cloze Parçası" : "Okuma Parçası"}</span>
        <span>${passageOpen ? "Gizle ▲" : "Parçayı Oku ▼"}</span>
      </button>
      ${passageOpen ? P().passageHtml(q, state) : ""}
    ` : "";

    return `
      <article class="mb-card${slideCls}" data-sheet-qid="${q.id}">
        <div class="mb-meta">
          <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
            <span class="mb-qnum">Soru ${q.num}</span>
            <span class="tag">${P().esc(q.category)}</span>
          </div>
          ${P().statusStampHtml(q, state)}
        </div>
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <span class="tag exam-tag">${P().esc(q.exam || q.sourceLabel)}</span>
          ${P().sourceLinkHtml(q.sourceUrl, q.sourceUrlLabel)}
        </div>
        ${q.instruction ? `<div class="instruction-strip">${P().esc(q.instruction)}</div>` : ""}
        ${passageSection}
        <p class="q-stem">${P().stemHtml(q, state)}</p>
        ${P().clueHtml(q, state)}
        ${P().optionsHtml(q, state)}
        ${P().solutionHtml(q, state)}
      </article>
    `;
  }

  function renderSourcesTab(store) {
    const state = store.state;
    const all = store.getAllQuestions();
    const sources = store.getSources();
    const cats = store.getCategoriesForActiveSource();

    return `
      <div class="mb-panel">
        <div class="mb-panel-title">Soru Kaynağı Seç</div>
        <button class="mb-source-row${state.sourceFilter === "Tümü" ? " active" : ""}" data-source-id="Tümü" data-goto-solve="1">
          <div><div style="font-weight:700; font-size:0.9rem;">Tüm Kaynaklar</div><div style="font-size:0.74rem; color:var(--ink-muted);">Tüm sınavlar bir arada</div></div>
          <span class="tag">${all.length}</span>
        </button>
        ${sources.map(s => `
          <div class="mb-source-row${state.sourceFilter === s.id ? " active" : ""}" role="button" tabindex="0" data-source-id="${P().esc(s.id)}" data-goto-solve="1">
            <div style="min-width:0; display:flex; flex-direction:column; gap:4px;">
              <div style="font-weight:700; font-size:0.88rem;">${P().esc(s.label)}</div>
              <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                <span class="tag${badgeCls(s.type)}">${P().esc(s.type)}</span>
                ${P().sourceLinkHtml(s.url, s.urlLabel)}
              </div>
            </div>
            <span class="tag">${s.count}</span>
          </div>
        `).join("")}
      </div>

      <div class="mb-panel">
        <div class="mb-panel-title">Soru Türü Filtresi</div>
        <div class="mb-cat-grid">
          ${cats.map(c => `<button class="mb-cat-pill${state.category === c.name ? " active" : ""}" data-cat="${P().esc(c.name)}" data-goto-solve="1">${P().esc(c.name)} (${c.count})</button>`).join("")}
        </div>
      </div>

      <div class="mb-panel">
        <div class="mb-panel-title">Yeni ÖSYM PDF Ekle</div>
        <button class="btn accent" data-action="open-archive" style="width:100%; padding:12px;">+ ÖSYM PDF İndir veya Yükle</button>
      </div>
    `;
  }

  function renderOpticalTab(store, list, stats) {
    const state = store.state;
    return `
      <div class="mb-panel">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="mb-panel-title">Optik Form (${stats.done}/${stats.total})</span>
          <span style="font-family:var(--font-mono); font-size:0.74rem;">
            <b style="color:var(--ok);">✓${stats.ok}</b> · <b style="color:var(--err);">✕${stats.err}</b>
          </span>
        </div>
        <div class="mb-opt-grid">
          ${list.map((q, i) => {
            const r = state.answers[q.id];
            let cls = "mb-opt-btn";
            if (i === state.currentIndex) cls += " current";
            if (r && r.revealed) cls += ` st-${r.status}`;
            return `<button class="${cls}" data-jump="${i}">${q.num}</button>`;
          }).join("")}
        </div>
      </div>
    `;
  }

  function renderSummaryTab(store, stats) {
    const state = store.state;
    return `
      ${P().summaryPanelHtml(stats, state, false)}
      <div class="mb-panel">
        <div class="mb-panel-title">Ayarlar & Görünüm</div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <button class="btn" data-action="toggle-theme">${state.theme === "ink" ? "Açık Kâğıt" : "Gece Lavanta"}</button>
          <button class="btn" data-action="toggle-sound">${state.soundOn ? "Ses: Açık" : "Ses: Kapalı"}</button>
          <button class="btn" data-action="toggle-timer">⏱ <span data-timer-display>${store.formatTime(state.elapsedSec)}</span></button>
          <button class="btn accent" data-action="open-archive">+ PDF Arşivi</button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; padding-top:6px;">
          <span style="font-family:var(--font-mono); font-size:0.72rem; color:var(--ink-muted);">Cihaz Görünümü:</span>
          ${P().deviceSwitcherHtml(state)}
        </div>
      </div>
    `;
  }

  function render(store) {
    const state = store.state;
    const cfg = Cfg();
    const list = store.getFilteredQuestions();
    const stats = store.getStats(list);
    const q = list[state.currentIndex];
    const tab = state.mobileTab || "home";
    const pctDone = stats.total ? (stats.done / stats.total) * 100 : 0;

    let body = "";
    if (tab === "home") body = renderHomeTab(store);
    else if (tab === "solve") body = renderSolveTab(store, list);
    else if (tab === "sources") body = renderSourcesTab(store);
    else if (tab === "optical") body = renderOpticalTab(store, list, stats);
    else body = renderSummaryTab(store, stats);

    let thumbBar = "";
    if (tab === "solve" && q) {
      const rec = state.answers[q.id];
      const revealed = Boolean(rec && rec.revealed);
      const clueShown = Boolean(state.cluesOpen[q.id]) && !revealed;
      thumbBar = `
        <div class="mb-thumb-bar">
          <button class="btn" data-nav="prev" ${state.currentIndex === 0 ? "disabled" : ""} aria-label="Önceki soru">←</button>
          ${!revealed
            ? `<button class="btn clue-btn" data-clue-qid="${q.id}">${clueShown ? "İpucunu Kapat" : "İpucu Al"}</button>
               <button class="btn" data-reveal-qid="${q.id}">Cevabı Gör</button>`
            : `<button class="btn" data-retry-qid="${q.id}">Tekrar Çöz</button>
               <button class="btn primary" data-nav="next" ${state.currentIndex >= list.length - 1 ? "disabled" : ""}>Sonraki →</button>`}
          <button class="btn" data-nav="next" ${state.currentIndex >= list.length - 1 ? "disabled" : ""} aria-label="Sonraki soru">→</button>
        </div>
      `;
    }

    return `
      <div class="mb-shell" style="${tab === "solve" ? "" : "padding-bottom:74px;"}">
        <header class="mb-header">
          <div class="mb-header-row">
            <div class="mb-title-stack">
              <span class="mb-title-main">${P().esc(cfg.brandTitle || "Ahsen · YÖKDİL Fen")}</span>
              <span class="mb-title-sub">${tab === "solve" && q ? `${P().esc(q.sourceLabel)} · ${state.currentIndex + 1}/${list.length}` : `${store.getAllQuestions().length} soru · 5 kaynak`}</span>
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="font-family:var(--font-mono); font-size:0.74rem; color:var(--ok); font-weight:700;">${stats.ok}</span>
              <span style="font-family:var(--font-mono); font-size:0.74rem; color:var(--err); font-weight:700;">${stats.err}</span>
              <button class="btn icon-only sm" data-action="toggle-theme" aria-label="Tema">${state.theme === "ink" ? "☀" : "☾"}</button>
            </div>
          </div>
          <div class="mb-progress"><div class="mb-progress-bar" style="width:${pctDone}%"></div></div>
        </header>

        <main class="mb-main">${body}</main>

        ${thumbBar}

        <nav class="mb-tabbar" aria-label="Mobil alt menü">
          <button class="mb-tab${tab === "home" ? " active" : ""}" data-mb-tab="home">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>
            <span>Ana Sayfa</span>
          </button>
          <button class="mb-tab${tab === "solve" ? " active" : ""}" data-mb-tab="solve">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            <span>Çöz</span>
          </button>
          <button class="mb-tab${tab === "sources" ? " active" : ""}" data-mb-tab="sources">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
            <span>Kaynak</span>
          </button>
          <button class="mb-tab${tab === "optical" ? " active" : ""}" data-mb-tab="optical">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
            <span>Optik</span>
          </button>
          <button class="mb-tab${tab === "summary" ? " active" : ""}" data-mb-tab="summary">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>
            <span>Özet</span>
          </button>
        </nav>
      </div>
    `;
  }

  return { render };
})();
