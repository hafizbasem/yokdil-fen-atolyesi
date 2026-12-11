(function () {
  const Store = window.Yokdil.Store;
  const Parts = window.Yokdil.Parts;
  const Haptics = window.Yokdil.Haptics;
  const Sync = window.Yokdil.Sync;
  const Scratchpad = window.Yokdil.Scratchpad;
  const Gestures = window.Yokdil.Gestures;

  const root = document.getElementById("appRoot");
  const glossEl = document.getElementById("glossPopover");
  const sheetBackdrop = document.getElementById("sheetBackdrop");
  const sheetEl = document.getElementById("m3Sheet");
  const sheetTitle = document.getElementById("m3SheetTitle");
  const sheetBody = document.getElementById("m3SheetBody");
  const updateBanner = document.getElementById("updateBanner");
  const toastEl = document.getElementById("toast");
  const metaTheme = document.getElementById("metaThemeColor");

  let toastTimer = null;
  let activeSheet = null;
  let deferredInstallPrompt = null;
  let waitingSW = null;
  let lastTapToken = { key: "", time: 0 };

  const THEME_COLORS = {
    paper: "#FAF6F3",
    lavender: "#F6F4FA",
    ink: "#161219"
  };

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  function applyDocumentAttributes() {
    const s = Store.state;
    const dev = Store.resolveDevice();
    document.documentElement.setAttribute("data-device", dev);
    document.documentElement.setAttribute("data-theme", s.theme || "paper");
    document.documentElement.setAttribute("data-font", s.fontScale || "md");
    if (metaTheme) metaTheme.setAttribute("content", THEME_COLORS[s.theme] || THEME_COLORS.paper);
    return dev;
  }

  function closeGloss() {
    if (glossEl) glossEl.classList.remove("open");
  }

  function openGloss(wordKey) {
    const G = window.Yokdil.GLOSSARY || {};
    const entry = G[wordKey];
    if (!entry || !glossEl) return;
    const [tr, pos] = entry;
    const saved = (Store.state.vocabDeck || []).some(x => x.en.toLowerCase() === wordKey);
    glossEl.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
        <div>
          <div style="display:flex; align-items:center; gap:7px;">
            <strong style="font-size:1.08rem; color:var(--accent);">${Parts.esc(wordKey)}</strong>
            <span class="tag">${Parts.esc(pos || "terim")}</span>
          </div>
          <div style="font-size:0.9rem; color:var(--ink); margin-top:4px; line-height:1.45;">${Parts.esc(tr)}</div>
        </div>
        <button type="button" class="btn icon-only sm" data-close-gloss="1" aria-label="Kapat">✕</button>
      </div>
      <div style="display:flex; gap:7px; margin-top:10px;">
        <button type="button" class="btn sm" data-speak-en="${Parts.esc(wordKey)}">🔊 Dinle</button>
        <button type="button" class="btn sm ${saved ? "primary" : "rose"}" data-save-vocab="${Parts.esc(wordKey)}" data-save-tr="${Parts.esc(tr)}" data-save-pos="${Parts.esc(pos || "")}">
          ${saved ? "✓ Defterde Kayıtlı" : "+ Kelime Defterine Ekle"}
        </button>
      </div>
    `;
    glossEl.classList.add("open");
    Store.feedback("click");
  }

  function closeSheet() {
    activeSheet = null;
    if (sheetBackdrop) sheetBackdrop.classList.remove("open");
    if (sheetEl) sheetEl.classList.remove("open");
  }

  function openSheet(kind, opts) {
    closeGloss();
    activeSheet = kind;
    Gestures.pushBackLayer();

    if (kind === "sources") {
      sheetTitle.textContent = "Kaynak & Konu Seç";
      const sources = Store.getSources();
      const cats = Store.getCategoriesForActiveSource();
      const s = Store.state;
      sheetBody.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:8px;">
          <button type="button" class="btn ${!s.customSessionIds && s.sourceFilter === "Tümü" ? "primary" : ""}" style="justify-content:space-between;" data-sheet-source="Tümü">
            <span>Tüm Kaynaklar</span><span>${Store.getAllQuestions().length} soru</span>
          </button>
          ${sources.map(src => `
            <div class="panel-box" style="padding:11px 12px; display:flex; flex-direction:column; gap:6px; ${!s.customSessionIds && s.sourceFilter === src.id ? "border-color:var(--accent);" : ""}">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <strong style="font-size:0.87rem;">${Parts.esc(src.label)}</strong>
                <span class="tag ${src.type === "Resmi ÖSYM" ? "osym" : ""}">${src.done}/${src.count}</span>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                ${Parts.sourceLinkHtml(src.url, src.urlLabel)}
                <button type="button" class="btn sm primary" data-sheet-source="${Parts.esc(src.id)}">Seç →</button>
              </div>
            </div>
          `).join("")}
        </div>
        <div>
          <div style="font-family:var(--font-mono); font-size:0.68rem; text-transform:uppercase; color:var(--ink-muted); margin-bottom:7px;">Konu Filtresi</div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${cats.map(c => `<button type="button" class="btn sm ${s.category === c.name ? "primary" : ""}" data-sheet-cat="${Parts.esc(c.name)}">${Parts.esc(c.name)} (${c.count})</button>`).join("")}
          </div>
        </div>
      `;
    } else if (kind === "search") {
      sheetTitle.textContent = "Sorularda & Sözlükte Ara";
      sheetBody.innerHTML = `
        <input type="search" id="universalSearchInput" class="search-input" placeholder="İngilizce/Türkçe kelime, bağlaç (although), konu yaz..." autocomplete="off" />
        <div id="universalSearchResults" style="display:flex; flex-direction:column; gap:8px;">
          <div style="font-size:0.8rem; color:var(--ink-muted);">Örnek: <em>although</em>, <em>mitigate</em>, <em>photosynthesis</em>, <em>2026</em>, <em>Çeviri</em></div>
        </div>
      `;
      setTimeout(() => {
        const inp = document.getElementById("universalSearchInput");
        if (inp) inp.focus();
      }, 80);
    } else if (kind === "guide") {
      sheetTitle.textContent = "YÖKDİL Fen Cep Rehberi";
      sheetBody.innerHTML = Parts.grammarGuideHtml(opts?.topicId || Store.state.activeGuideTopic);
      if (opts?.topicId) {
        setTimeout(() => {
          const target = document.getElementById("guide_" + opts.topicId);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 120);
      }
    } else if (kind === "sync") {
      sheetTitle.textContent = "Telefon ↔ Tablet Aktarım";
      sheetBody.innerHTML = `
        <div style="font-size:0.83rem; color:var(--ink-soft); line-height:1.55;">
          Hiçbir sunucu veya üyelik gerekmez. Çözdüğün sorular, Tekrar Kutusu, notların ve Kelime Defterin tek QR koda sıkıştırılır.
        </div>
        <div id="syncQrWrap" style="text-align:center; padding:8px 0;">QR kod hazırlanıyor...</div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <button type="button" class="btn primary" id="btnShareSync">📤 Linki Paylaş</button>
          <button type="button" class="btn" id="btnCopySync">📋 Linki Kopyala</button>
        </div>
        <div style="border-top:1px solid var(--border); padding-top:12px; display:flex; flex-direction:column; gap:8px;">
          <strong style="font-size:0.82rem;">JSON Yedekleme</strong>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn sm" id="btnExportJson">⬇ Yedeği İndir (.json)</button>
            <label class="btn sm" style="cursor:pointer;">⬆ Yedek Yükle<input type="file" id="jsonRestoreInput" accept=".json" style="display:none;" /></label>
          </div>
        </div>
      `;
      Sync.createSyncLink(Store).then(({ url, byteLen }) => {
        const wrap = document.getElementById("syncQrWrap");
        if (!wrap) return;
        const svg = Sync.renderQRSvg(url);
        wrap.innerHTML = svg
          ? `${svg}<div style="font-family:var(--font-mono); font-size:0.7rem; color:var(--ink-muted); margin-top:7px;">Diğer cihazın kamerasıyla okut (${byteLen} bayt sıkıştırıldı)</div>`
          : `<div class="panel-box" style="font-size:0.8rem;">Veri boyutu QR sınırını aştı (${byteLen} bayt). Aşağıdaki <strong>Linki Paylaş</strong> veya <strong>JSON Yedek</strong> butonunu kullanabilirsin.</div>`;

        const btnShare = document.getElementById("btnShareSync");
        const btnCopy = document.getElementById("btnCopySync");
        if (btnShare) btnShare.onclick = async () => {
          if (navigator.share) {
            try { await navigator.share({ title: "Ahsen YÖKDİL İlerleme Aktarımı", url }); showToast("Aktarım bağlantısı paylaşıldı"); return; }
            catch (e) {}
          }
          try { await navigator.clipboard.writeText(url); showToast("Aktarım linki panoya kopyalandı!"); }
          catch (e) { showToast("Kopyalanamadı, JSON yedek kullanabilirsin."); }
        };
        if (btnCopy) btnCopy.onclick = async () => {
          try { await navigator.clipboard.writeText(url); showToast("Aktarım linki kopyalandı!"); }
          catch (e) { showToast("Tarayıcı panoya izin vermedi."); }
        };
      });
    } else if (kind === "pdf") {
      sheetTitle.textContent = "Resmi ÖSYM PDF Ekle & Arşiv";
      const fullArch = window.Yokdil.OSYM_FULL_ARCHIVE || [];
      const sampArch = window.Yokdil.OSYM_SAMPLE_ARCHIVE || [];
      sheetBody.innerHTML = `
        <label class="dropzone" id="pdfDropzone">
          <div style="font-weight:700; font-size:0.9rem; margin-bottom:4px;">📄 ÖSYM YÖKDİL Fen PDF veya JSON Yükle</div>
          <div style="font-size:0.77rem; color:var(--ink-muted);">Telefon veya bilgisayardan indirdiğin resmi ÖSYM PDF'sini seç; sorular ve cevap anahtarı otomatik ayrıştırılır.</div>
          <input type="file" id="pdfFileInput" accept=".pdf,.json" multiple style="display:none;" />
        </label>
        <div id="pdfImportStatus" style="font-size:0.8rem; color:var(--accent); font-weight:600; display:none;"></div>
        ${Store.state.importedQuestions.length ? `
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="tag osym">${Store.state.importedQuestions.length} içe aktarılmış soru</span>
            <button type="button" class="btn sm danger" data-action="clear-imported">İçe Aktarılanları Sil</button>
          </div>
        ` : ""}
        <div>
          <div style="font-family:var(--font-mono); font-size:0.69rem; text-transform:uppercase; color:var(--ok); font-weight:700; margin-bottom:6px;">Tam 80 Soruluk Resmi ÖSYM Kitapçıkları (400 Soru)</div>
          <div class="archive-list">
            ${fullArch.map(a => `
              <div class="archive-item">
                <div><strong>${Parts.esc(a.title)}</strong><span class="badge-80">80 SORU</span><div style="font-size:0.72rem; color:var(--ink-muted);">${Parts.esc(a.meta)}</div></div>
                <div class="archive-links"><a href="${Parts.esc(a.pdf)}" target="_blank" rel="noopener">Resmi PDF ↗</a></div>
              </div>
            `).join("")}
          </div>
        </div>
        <div>
          <div style="font-family:var(--font-mono); font-size:0.69rem; text-transform:uppercase; color:var(--ink-muted); font-weight:700; margin-bottom:6px;">2022–2026 ÖSYM %10 Temel Soru Kitapçıkları</div>
          <div class="archive-list">
            ${sampArch.map(a => `
              <div class="archive-item">
                <div><strong>${Parts.esc(a.title)}</strong><div style="font-size:0.72rem; color:var(--ink-muted);">${Parts.esc(a.meta)}</div></div>
                <div class="archive-links">
                  <a href="${Parts.esc(a.page)}" target="_blank" rel="noopener">Duyuru</a>
                  <a href="${Parts.esc(a.pdf)}" target="_blank" rel="noopener">PDF ↗</a>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      `;
    } else if (kind === "studio") {
      sheetTitle.textContent = "Basem'in İçerik Stüdyosu";
      const cfg = window.Yokdil.AHSEN_CONFIG || {};
      sheetBody.innerHTML = `
        <div style="font-size:0.81rem; color:var(--ink-soft);">
          Günün notunu veya yeni bir soruyu hızlıca hazırlayıp anında önizleyebilir, güncellenmiş dosyayı tek tıkla indirebilirsin.
        </div>
        <div class="panel-box" style="display:flex; flex-direction:column; gap:8px;">
          <strong style="font-size:0.85rem;">Günün Notunu Güncelle</strong>
          <input type="text" id="stNoteTitle" class="search-input" value="${Parts.esc(cfg.personalNoteTitle || "")}" placeholder="Not başlığı" />
          <textarea id="stNoteBody" class="search-input" rows="3" placeholder="Ahsen'e bugünkü notun...">${Parts.esc(cfg.personalNote || "")}</textarea>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn sm primary" id="btnStudioApplyNote">Canlı Önizle</button>
            <button type="button" class="btn sm rose" id="btnStudioDownloadCfg">⬇ ahsen-config.js İndir</button>
          </div>
        </div>
        <div class="panel-box" style="display:flex; flex-direction:column; gap:8px;">
          <strong style="font-size:0.85rem;">Hızlı Tek Soru Ekle (Test &amp; JSON Kopyala)</strong>
          <input type="text" id="stQStem" class="search-input" placeholder="Soru kökü (boşluk için ---- kullan)..." />
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
            <input type="text" id="stOptA" class="search-input" placeholder="A) şıkkı" />
            <input type="text" id="stOptB" class="search-input" placeholder="B) şıkkı" />
            <input type="text" id="stOptC" class="search-input" placeholder="C) şıkkı" />
            <input type="text" id="stOptD" class="search-input" placeholder="D) şıkkı" />
            <input type="text" id="stOptE" class="search-input" placeholder="E) şıkkı" />
            <select id="stQAns" class="search-input"><option value="A">Doğru: A</option><option value="B">Doğru: B</option><option value="C">Doğru: C</option><option value="D">Doğru: D</option><option value="E">Doğru: E</option></select>
          </div>
          <input type="text" id="stQHint" class="search-input" placeholder="Türkçe kısa açıklama..." />
          <button type="button" class="btn sm primary" id="btnStudioAddQ">+ Soruyu Ekle &amp; Kopyala</button>
        </div>
      `;
    }

    if (sheetBackdrop) sheetBackdrop.classList.add("open");
    if (sheetEl) sheetEl.classList.add("open");
  }

  function renderApp() {
    const dev = applyDocumentAttributes();
    let html = "";
    if (dev === "mobile") html = window.Yokdil.MobileView.render(Store);
    else if (dev === "tablet") html = window.Yokdil.TabletView.render(Store);
    else html = window.Yokdil.DesktopView.render(Store);

    root.innerHTML = html;
    Store.state.slideDir = "";

    // Attach scratchpad canvases after paint
    requestAnimationFrame(() => {
      Scratchpad.setPen(Store.state.scratchPen || "rose");
      root.querySelectorAll("canvas.scratch-canvas").forEach(cv => {
        Scratchpad.attach(cv, cv.getAttribute("data-scratch-qid"));
      });
    });
  }

  function spawnRipple(row, e) {
    if (!row || !e) return;
    const rect = row.getBoundingClientRect();
    const r = Math.max(rect.width, rect.height);
    const span = document.createElement("span");
    span.className = "ink-ripple";
    span.style.width = span.style.height = r + "px";
    span.style.left = (e.clientX - rect.left - r / 2) + "px";
    span.style.top = (e.clientY - rect.top - r / 2) + "px";
    span.style.background = "color-mix(in srgb, var(--rose) 18%, transparent)";
    row.appendChild(span);
    setTimeout(() => span.remove(), 500);
  }

  // ---- Global Click Delegation ----
  document.addEventListener("click", (e) => {
    const target = e.target;

    // 1) Close gloss popover
    if (target.closest("[data-close-gloss]")) { closeGloss(); return; }
    if (glossEl && glossEl.classList.contains("open") && !target.closest("#glossPopover") && !target.closest(".gloss-word")) {
      closeGloss();
    }

    // 2) Close sheet backdrop or close button
    if (target === sheetBackdrop || target.closest("[data-close-sheet]")) {
      closeSheet();
      return;
    }

    // 3) Speak English TTS
    const speakBtn = target.closest("[data-speak-en]");
    if (speakBtn) {
      e.stopPropagation();
      const w = speakBtn.getAttribute("data-speak-en");
      if (!Haptics.speak(w, "en-US")) showToast("Bu tarayıcı sesli telaffuzu desteklemiyor");
      return;
    }

    // 4) Save/Delete Vocab
    const saveVocabBtn = target.closest("[data-save-vocab]");
    if (saveVocabBtn) {
      e.stopPropagation();
      const en = saveVocabBtn.getAttribute("data-save-vocab");
      const tr = saveVocabBtn.getAttribute("data-save-tr");
      const pos = saveVocabBtn.getAttribute("data-save-pos");
      const added = Store.saveVocabWord(en, tr, pos);
      showToast(added ? `"${en}" Kelime Defterine eklendi!` : `"${en}" zaten defterde kayıtlı.`);
      if (glossEl && glossEl.classList.contains("open")) openGloss(en);
      return;
    }
    const delVocabBtn = target.closest("[data-del-vocab]");
    if (delVocabBtn) {
      e.stopPropagation();
      Store.removeVocabWord(delVocabBtn.getAttribute("data-del-vocab"));
      showToast("Kelime defterden kaldırıldı");
      return;
    }

    // 5) Flashcard flip
    const fc = target.closest("[data-flip-card]");
    if (fc) {
      fc.classList.toggle("flipped");
      Store.feedback("click");
      return;
    }

    // 6) Passage token double-tap highlight OR Dokun-Anla gloss word tap
    const pTok = target.closest("[data-ptok-qid]");
    if (pTok) {
      const key = pTok.getAttribute("data-ptok-qid") + ":" + pTok.getAttribute("data-ptok-idx");
      const now = Date.now();
      if (lastTapToken.key === key && now - lastTapToken.time < 340) {
        lastTapToken = { key: "", time: 0 };
        closeGloss();
        Store.togglePassageHighlight(pTok.getAttribute("data-ptok-qid"), Number(pTok.getAttribute("data-ptok-idx")));
        return;
      }
      lastTapToken = { key, time: now };
      const gKey = pTok.getAttribute("data-gloss");
      if (gKey) { openGloss(gKey); return; }
    } else {
      const gWord = target.closest(".gloss-word[data-gloss]");
      if (gWord) {
        e.stopPropagation();
        openGloss(gWord.getAttribute("data-gloss"));
        return;
      }
    }

    // 7) Eliminate button on option row (must run before option-row select)
    const elimBtn = target.closest("[data-elim-qid]");
    if (elimBtn) {
      e.stopPropagation();
      Store.toggleEliminate(elimBtn.getAttribute("data-elim-qid"), elimBtn.getAttribute("data-elim-opt"));
      return;
    }

    // 8) Select option row
    const optRow = target.closest(".option-row[data-qid]");
    if (optRow && !optRow.classList.contains("locked")) {
      spawnRipple(optRow, e);
      const res = Store.selectOption(optRow.getAttribute("data-qid"), optRow.getAttribute("data-opt"));
      if (res && res.hitGoal) showToast("Harikasın Ahsen! Bugünkü 10 soru hedefini tamamladın!");
      return;
    }

    // 9) Gap toggle
    const gapEl = target.closest("[data-toggle-gap]");
    if (gapEl) {
      const qid = gapEl.getAttribute("data-toggle-gap");
      Store.state.gapToggled[qid] = !Store.state.gapToggled[qid];
      Store.notify();
      return;
    }

    // 10) Clue / Reveal / Retry / Solution toggles / Bookmark
    const clueBtn = target.closest("[data-clue-qid]");
    if (clueBtn) {
      const lvl = Store.advanceClue(clueBtn.getAttribute("data-clue-qid"));
      if (lvl === 1) showToast("Bağlam ışığı ve ipucu açıldı!");
      else if (lvl === 2) showToast("50/50 · İki yanlış şık elendi!");
      return;
    }
    const revBtn = target.closest("[data-reveal-qid]");
    if (revBtn) { Store.revealAnswer(revBtn.getAttribute("data-reveal-qid")); return; }
    const retBtn = target.closest("[data-retry-qid]");
    if (retBtn) { Store.retryQuestion(retBtn.getAttribute("data-retry-qid")); return; }

    const thBtn = target.closest("[data-toggle-hint]");
    if (thBtn) {
      const qid = thBtn.getAttribute("data-toggle-hint");
      Store.state.collapsedHints[qid] = !Store.state.collapsedHints[qid];
      Store.notify();
      return;
    }
    const arBtn = target.closest("[data-toggle-all-reasons]");
    if (arBtn) {
      const qid = arBtn.getAttribute("data-toggle-all-reasons");
      Store.state.allReasonsOpen[qid] = !Store.state.allReasonsOpen[qid];
      Store.notify();
      return;
    }
    const trBtn = target.closest("[data-toggle-tr]");
    if (trBtn) {
      const qid = trBtn.getAttribute("data-toggle-tr");
      Store.state.translationOpen[qid] = !Store.state.translationOpen[qid];
      Store.notify();
      return;
    }
    const bmBtn = target.closest("[data-bookmark-qid]");
    if (bmBtn) {
      const on = Store.toggleBookmark(bmBtn.getAttribute("data-bookmark-qid"));
      showToast(on ? "Soru ★ İşaretliler'e eklendi" : "İşaret kaldırıldı");
      return;
    }

    // 11) Grammar guide jump from inside solution
    const guideJump = target.closest("[data-open-guide]");
    if (guideJump) {
      const topicId = guideJump.getAttribute("data-open-guide");
      Store.state.activeGuideTopic = topicId;
      if (Store.resolveDevice() === "mobile") openSheet("guide", { topicId });
      else {
        Store.state.page = "guide";
        Store.notify();
        setTimeout(() => {
          const el = document.getElementById("guide_" + topicId);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 80);
      }
      return;
    }

    // 12) Scratchpad pens & undo/clear
    const penBtn = target.closest("[data-set-pen]");
    if (penBtn) {
      Store.state.scratchPen = penBtn.getAttribute("data-set-pen");
      Scratchpad.setPen(Store.state.scratchPen);
      Store.notify();
      return;
    }
    const scrAct = target.closest("[data-scratch-act]");
    if (scrAct) {
      const act = scrAct.getAttribute("data-scratch-act");
      root.querySelectorAll("canvas.scratch-canvas").forEach(cv => {
        if (act === "undo" && cv._undo) cv._undo();
        if (act === "clear" && cv._clear) cv._clear();
      });
      return;
    }

    // 13) Source / Category / Optical filter / Jump / Search hit
    const openSrc = target.closest("[data-open-source]");
    if (openSrc) {
      Gestures.pushBackLayer();
      Store.openSource(openSrc.getAttribute("data-open-source"), "Tümü");
      return;
    }
    const sheetSrc = target.closest("[data-sheet-source]");
    if (sheetSrc) {
      closeSheet();
      Store.openSource(sheetSrc.getAttribute("data-sheet-source"), "Tümü");
      return;
    }
    const setCat = target.closest("[data-set-cat]");
    if (setCat) {
      Store.state.customSessionIds = null;
      Store.state.customSessionTitle = "";
      Store.state.category = setCat.getAttribute("data-set-cat");
      Store.state.currentIndex = 0;
      Store.state.page = "solve";
      Store.notify();
      return;
    }
    const sheetCat = target.closest("[data-sheet-cat]");
    if (sheetCat) {
      closeSheet();
      Store.state.customSessionIds = null;
      Store.state.customSessionTitle = "";
      Store.state.category = sheetCat.getAttribute("data-sheet-cat");
      Store.state.currentIndex = 0;
      Store.state.mobileTab = "solve";
      Store.state.page = "solve";
      Store.notify();
      return;
    }
    const optF = target.closest("[data-opt-filter]");
    if (optF) {
      Store.state.opticalFilter = optF.getAttribute("data-opt-filter");
      Store.notify();
      return;
    }
    const jumpBtn = target.closest("[data-jump-idx]");
    if (jumpBtn) {
      Store.jumpTo(Number(jumpBtn.getAttribute("data-jump-idx")));
      return;
    }
    const hitBtn = target.closest("[data-search-qid]");
    if (hitBtn) {
      const qid = hitBtn.getAttribute("data-search-qid");
      closeSheet();
      Store.state.customSessionIds = null;
      Store.state.customSessionTitle = "";
      Store.state.sourceFilter = "Tümü";
      Store.state.category = "Tümü";
      const idx = Store.getFilteredQuestions().findIndex(x => x.id === qid);
      Store.jumpTo(idx >= 0 ? idx : 0);
      return;
    }

    // 14) Navigation Tabs & Rail & Desktop Pages
    const mbTab = target.closest("[data-mb-tab]");
    if (mbTab) {
      const t = mbTab.getAttribute("data-mb-tab");
      if (t !== "home") Gestures.pushBackLayer();
      Store.state.mobileTab = t;
      Store.state.page = t === "home" ? "home" : "solve";
      Store.feedback("click");
      Store.notify();
      return;
    }
    const tbPage = target.closest("[data-tb-page]");
    if (tbPage) {
      const p = tbPage.getAttribute("data-tb-page");
      if (p !== "home") Gestures.pushBackLayer();
      Store.state.page = p;
      Store.feedback("click");
      Store.notify();
      return;
    }
    const dtPage = target.closest("[data-dt-page]");
    if (dtPage) {
      Store.state.page = dtPage.getAttribute("data-dt-page");
      Store.feedback("click");
      Store.notify();
      return;
    }

    // 15) Theme / Font / Device switchers
    const themeBtn = target.closest("[data-set-theme]");
    if (themeBtn) {
      Store.state.theme = themeBtn.getAttribute("data-set-theme");
      Store.save(); Store.notify();
      return;
    }
    const fontBtn = target.closest("[data-set-font]");
    if (fontBtn) {
      Store.state.fontScale = fontBtn.getAttribute("data-set-font");
      Store.save(); Store.notify();
      return;
    }
    const devBtn = target.closest("[data-set-device]");
    if (devBtn) {
      Store.state.deviceOverride = devBtn.getAttribute("data-set-device");
      Store.notify();
      return;
    }

    // 16) Open Sheet
    const sheetTrigger = target.closest("[data-open-sheet]");
    if (sheetTrigger) {
      openSheet(sheetTrigger.getAttribute("data-open-sheet"));
      return;
    }

    // 17) Studio & Sync Sheet buttons
    if (target.id === "btnExportJson") {
      Sync.exportJsonBackup(Store);
      showToast("JSON yedeği indirildi");
      return;
    }
    if (target.id === "btnStudioApplyNote") {
      const t = document.getElementById("stNoteTitle")?.value || "";
      const b = document.getElementById("stNoteBody")?.value || "";
      window.Yokdil.AHSEN_CONFIG.personalNoteTitle = t;
      window.Yokdil.AHSEN_CONFIG.personalNote = b;
      window.Yokdil.AHSEN_CONFIG.noteVersion = "live-" + Date.now();
      Store.notify();
      showToast("Not canlı önizlemede güncellendi!");
      return;
    }
    if (target.id === "btnStudioDownloadCfg") {
      const cfg = window.Yokdil.AHSEN_CONFIG;
      const t = document.getElementById("stNoteTitle")?.value;
      const b = document.getElementById("stNoteBody")?.value;
      if (t !== undefined) cfg.personalNoteTitle = t;
      if (b !== undefined) cfg.personalNote = b;
      cfg.noteVersion = new Date().toISOString().slice(0, 10) + "-" + Math.floor(Math.random() * 90 + 10);
      const src = `window.Yokdil = window.Yokdil || {};\nwindow.Yokdil.AHSEN_CONFIG = ${JSON.stringify(cfg, null, 2)};\nwindow.Yokdil.OSYM_FULL_ARCHIVE = ${JSON.stringify(window.Yokdil.OSYM_FULL_ARCHIVE, null, 2)};\nwindow.Yokdil.OSYM_SAMPLE_ARCHIVE = ${JSON.stringify(window.Yokdil.OSYM_SAMPLE_ARCHIVE, null, 2)};\n`;
      const blob = new Blob([src], { type: "application/javascript" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "ahsen-config.js";
      a.click();
      showToast("ahsen-config.js indirildi! js/data/ klasörüne koyup GUNCELLE_YAYINLA.bat çalıştır.");
      return;
    }
    if (target.id === "btnStudioAddQ") {
      const stem = document.getElementById("stQStem")?.value.trim();
      const opts = {
        A: document.getElementById("stOptA")?.value.trim(),
        B: document.getElementById("stOptB")?.value.trim(),
        C: document.getElementById("stOptC")?.value.trim(),
        D: document.getElementById("stOptD")?.value.trim(),
        E: document.getElementById("stOptE")?.value.trim()
      };
      const ans = document.getElementById("stQAns")?.value || "A";
      const hint = document.getElementById("stQHint")?.value.trim() || `Doğru cevap ${ans}.`;
      if (!stem || !opts.A || !opts.B) { showToast("Soru kökü ve en az A, B şıkları gerekli"); return; }
      const newQ = {
        id: "studio-" + Date.now(),
        sourceId: "osym-2026-1",
        num: Store.getAllQuestions().length + 1,
        category: "Kelime & Dilbilgisi",
        stem, options: opts, answer: ans, hint
      };
      Store.addImportedQuestions([newQ]);
      try { navigator.clipboard.writeText(JSON.stringify(newQ, null, 2)); } catch (err) {}
      showToast("Soru eklendi ve JSON panoya kopyalandı!");
      closeSheet();
      return;
    }

    // 18) General Actions
    const actEl = target.closest("[data-action]");
    if (!actEl) return;
    const act = actEl.getAttribute("data-action");
    if (act === "go-home") Store.goHome();
    else if (act === "prev") Store.navigate("prev");
    else if (act === "next") Store.navigate("next");
    else if (act === "start-daily") { Gestures.pushBackLayer(); Store.startDailyLesson(); showToast("Bugünkü 12 soruluk akıllı dersin hazır!"); }
    else if (act === "start-weakest") { Gestures.pushBackLayer(); Store.startWeakestDrill(); }
    else if (act === "start-mini-exam") { Gestures.pushBackLayer(); Store.startMiniExam(Store.state.sourceFilter); showToast("Mini Deneme başladı! Bitirince puanın hesaplanacak."); }
    else if (act === "finish-exam") { Store.finishExamMode(); showToast("Mini Deneme tamamlandı! Çözüm analizleri açıldı."); }
    else if (act === "exit-exam") { Store.exitExamMode(); showToast("Çalışma moduna dönüldü"); }
    else if (act === "retry-wrong") {
      const n = Store.retryWrongs();
      showToast(n ? `${n} soru Tekrar Kutusu için açıldı` : "Tekrar kutun boş, harikasın!");
    }
    else if (act === "reset-all") {
      if (confirm("Bu filtredeki cevapları sıfırlamak istediğine emin misin?")) {
        Store.resetFiltered(); showToast("Filtre sıfırlandı");
      }
    }
    else if (act === "close-summary") { Store.state.page = "solve"; Store.notify(); }
    else if (act === "toggle-scratch") { Store.state.scratchOn = !Store.state.scratchOn; Store.feedback("click"); Store.notify(); }
    else if (act === "toggle-mb-split") { Store.state.mobileSplitOpen = !Store.state.mobileSplitOpen; Store.notify(); }
    else if (act === "toggle-tablet-flip") { Store.state.tabletFlip = !Store.state.tabletFlip; Store.save(); Store.notify(); }
    else if (act === "toggle-haptics") { Store.state.hapticsOn = !Store.state.hapticsOn; Store.save(); Store.notify(); }
    else if (act === "toggle-sound") { Store.state.soundOn = !Store.state.soundOn; Store.save(); Store.notify(); }
    else if (act === "toggle-autonext") { Store.state.autoNext = !Store.state.autoNext; Store.save(); Store.notify(); }
    else if (act === "toggle-wakelock") {
      Store.state.wakeLockOn = !Store.state.wakeLockOn;
      Gestures.setWakeLock(Store.state.wakeLockOn);
      showToast(Store.state.wakeLockOn ? "Ekran uyanık tutulacak" : "Ekran kilidi normale döndü");
      Store.notify();
    }
    else if (act === "toggle-timer") {
      const run = Store.toggleTimer();
      showToast(run ? "Sayaç başlatıldı" : "Sayaç duraklatıldı");
    }
    else if (act === "toggle-vocab-radio") {
      if (Haptics.isRadioActive()) {
        Haptics.stopVocabRadio();
        showToast("Sesli kelime tekrarı durduruldu");
      } else {
        const ok = Haptics.startVocabRadio(Store.state.vocabDeck, (_, item) => showToast(`🎧 ${item.en} — ${item.tr}`), () => Store.notify());
        if (!ok) showToast("Sesli tekrar için defterde kelime olmalı");
      }
      Store.notify();
    }
    else if (act === "cycle-theme") {
      const order = ["paper", "lavender", "ink"];
      const next = order[(order.indexOf(Store.state.theme) + 1) % order.length];
      Store.state.theme = next;
      Store.save(); Store.notify();
      showToast(next === "paper" ? "Gül & Fildişi teması" : next === "lavender" ? "Lavanta Sis teması" : "Gece Lavanta teması");
    }
    else if (act === "mark-note-read") {
      const cfg = window.Yokdil.AHSEN_CONFIG || {};
      if (Store.state.seenNoteVersion !== cfg.noteVersion) {
        Store.state.seenNoteVersion = cfg.noteVersion;
        Store.save(); Store.notify();
      }
    }
    else if (act === "dismiss-whatsnew") {
      const cfg = window.Yokdil.AHSEN_CONFIG || {};
      Store.state.seenWhatsNew = cfg.whatsNewVersion || "v3.0";
      Store.save(); Store.notify();
    }
    else if (act === "clear-imported") {
      Store.clearImported();
      closeSheet();
      showToast("İçe aktarılan PDF soruları temizlendi");
    }
    else if (act === "install-pwa" && deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(() => {
        deferredInstallPrompt = null;
        window.Yokdil.canInstallPWA = false;
        Store.notify();
      });
    }
    else if (act === "apply-sw-update" && waitingSW) {
      waitingSW.postMessage({ type: "SKIP_WAITING" });
    }
  });

  // ---- Input Handlers (Personal Note & Universal Search) ----
  let noteDebounce = null;
  document.addEventListener("input", (e) => {
    const noteInp = e.target.closest("[data-note-qid]");
    if (noteInp) {
      const qid = noteInp.getAttribute("data-note-qid");
      const val = noteInp.value;
      clearTimeout(noteDebounce);
      noteDebounce = setTimeout(() => Store.saveNote(qid, val), 300);
      return;
    }

    if (e.target && e.target.id === "universalSearchInput") {
      const q = e.target.value.trim().toLowerCase();
      const box = document.getElementById("universalSearchResults");
      if (!box) return;
      if (q.length < 2) {
        box.innerHTML = `<div style="font-size:0.8rem; color:var(--ink-muted);">En az 2 harf yazarak ara...</div>`;
        return;
      }
      const G = window.Yokdil.GLOSSARY || {};
      const gHits = Object.entries(G).filter(([en, v]) => en.includes(q) || v[0].toLowerCase().includes(q)).slice(0, 5);
      const qHits = Store.getAllQuestions().filter(item =>
        (item.stem || "").toLowerCase().includes(q) ||
        (item.category || "").toLowerCase().includes(q) ||
        (item.sourceLabel || "").toLowerCase().includes(q) ||
        (item.passage || "").toLowerCase().includes(q) ||
        Object.values(item.options || {}).some(v => String(v).toLowerCase().includes(q))
      ).slice(0, 10);

      let out = "";
      if (gHits.length) {
        out += `<div style="font-family:var(--font-mono); font-size:0.68rem; text-transform:uppercase; color:var(--rose);">Sözlük Eşleşmeleri</div>`;
        out += gHits.map(([en, v]) => `
          <div class="panel-box" style="padding:9px 11px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div><strong style="color:var(--accent);">${Parts.esc(en)}</strong> <span class="tag">${Parts.esc(v[1])}</span><div style="font-size:0.8rem; color:var(--ink-soft);">${Parts.esc(v[0])}</div></div>
            <button type="button" class="btn sm rose" data-save-vocab="${Parts.esc(en)}" data-save-tr="${Parts.esc(v[0])}" data-save-pos="${Parts.esc(v[1])}">+ Ekle</button>
          </div>
        `).join("");
      }
      if (qHits.length) {
        out += `<div style="font-family:var(--font-mono); font-size:0.68rem; text-transform:uppercase; color:var(--accent); margin-top:4px;">Sorular (${qHits.length})</div>`;
        out += qHits.map(item => `
          <button type="button" class="search-hit" data-search-qid="${Parts.esc(item.id)}">
            <div style="display:flex; justify-content:space-between; font-family:var(--font-mono); font-size:0.69rem; color:var(--ink-muted);">
              <span>Soru ${item.num} · ${Parts.esc(item.category)}</span><span>${Parts.esc(item.sourceLabel)}</span>
            </div>
            <div style="font-size:0.82rem; line-height:1.42;">${Parts.esc((item.stem || "").slice(0, 120))}...</div>
          </button>
        `).join("");
      }
      if (!out) out = `<div style="font-size:0.83rem; color:var(--ink-muted);">Eşleşme bulunamadı.</div>`;
      box.innerHTML = out;
    }
  });

  // ---- File Uploads (PDF Importer & JSON Restore) ----
  document.addEventListener("change", async (e) => {
    if (e.target && e.target.id === "pdfFileInput") {
      const statusEl = document.getElementById("pdfImportStatus");
      if (statusEl) { statusEl.style.display = "block"; statusEl.textContent = "PDF çözümleniyor..."; }
      try {
        const qs = await window.Yokdil.PdfImporter.parseFiles(e.target.files, (m) => { if (statusEl) statusEl.textContent = m; });
        const added = Store.addImportedQuestions(qs);
        if (added > 0) {
          showToast(`${added} yeni ÖSYM sorusu eklendi!`);
          closeSheet();
        } else {
          if (statusEl) statusEl.textContent = "Yeni soru bulunamadı (zaten kayıtlı veya desteklenmeyen PDF düzeni).";
        }
      } catch (err) {
        if (statusEl) statusEl.textContent = "Hata: " + err.message;
      }
      e.target.value = "";
    }

    if (e.target && e.target.id === "jsonRestoreInput") {
      try {
        const file = e.target.files[0];
        if (!file) return;
        const data = JSON.parse(await file.text());
        if (data && data.answers) {
          Object.assign(Store.state.answers, data.answers);
          Object.assign(Store.state.bookmarks, data.bookmarks || {});
          Object.assign(Store.state.mistakeBox, data.mistakeBox || {});
          Object.assign(Store.state.notes, data.notes || {});
          Object.assign(Store.state.dailyCounts, data.dailyCounts || {});
          if (Array.isArray(data.vocabDeck)) {
            const seen = new Set(Store.state.vocabDeck.map(x => x.en.toLowerCase()));
            data.vocabDeck.forEach(w => { if (w?.en && !seen.has(w.en.toLowerCase())) Store.state.vocabDeck.push(w); });
          }
          Store.save(); Store.notify();
          closeSheet();
          showToast("JSON yedeği başarıyla geri yüklendi!");
        }
      } catch (err) {
        showToast("Geçersiz JSON yedek dosyası");
      }
      e.target.value = "";
    }
  });

  // ---- Keyboard Shortcuts (Desktop) ----
  document.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    if (e.key === "Escape") {
      if (glossEl?.classList.contains("open")) { closeGloss(); return; }
      if (activeSheet) { closeSheet(); return; }
      return;
    }
    if (activeSheet) return;
    if (Store.state.page !== "solve") return;

    const list = Store.getFilteredQuestions();
    const q = list[Store.state.currentIndex];
    if (!q) return;

    const k = e.key.toUpperCase();
    if (["A", "B", "C", "D", "E"].includes(k) && q.options[k] !== undefined) {
      e.preventDefault();
      Store.selectOption(q.id, k);
    } else if (k === "H") {
      e.preventDefault();
      Store.advanceClue(q.id);
    } else if (e.key === " ") {
      e.preventDefault();
      Store.revealAnswer(q.id);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      Store.navigate("next");
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      Store.navigate("prev");
    } else if (k === "F") {
      e.preventDefault();
      Store.toggleBookmark(q.id);
    } else if (k === "R") {
      e.preventDefault();
      Store.retryQuestion(q.id);
    }
  });

  // ---- Android Hardware Back Button Integration ----
  Gestures.registerBackHandler(() => {
    if (glossEl && glossEl.classList.contains("open")) { closeGloss(); return true; }
    if (activeSheet) { closeSheet(); return true; }
    if (Store.resolveDevice() === "mobile" && Store.state.mobileTab !== "home") {
      Store.goHome();
      return true;
    }
    if (Store.state.page !== "home") {
      Store.goHome();
      return true;
    }
    return false;
  });

  // ---- PWA Install Prompt & Service Worker Update Banner ----
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    window.Yokdil.canInstallPWA = true;
    Store.notify();
  });

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./sw.js").then(reg => {
      if (reg.waiting) {
        waitingSW = reg.waiting;
        if (updateBanner) updateBanner.classList.add("show");
      }
      reg.addEventListener("updatefound", () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener("statechange", () => {
          if (nw.state === "installed" && navigator.serviceWorker.controller) {
            waitingSW = nw;
            if (updateBanner) updateBanner.classList.add("show");
          }
        });
      });
    }).catch(() => {});
    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload());
  }

  // ---- URL Hash Sync (#sync=...) & Hidden Studio (?studio=1) ----
  async function checkIncomingSync() {
    const hash = window.location.hash || "";
    if (!hash.startsWith("#sync=")) return;
    const token = hash.slice(6);
    try {
      const payload = await Sync.parseSyncToken(token);
      const merged = Sync.applySyncPayload(Store, payload);
      history.replaceState(null, "", window.location.pathname + window.location.search);
      showToast(`Aktarım tamamlandı! ${merged} yeni çözüm eşitlendi.`);
    } catch (e) {
      showToast("Aktarım linki okunamadı.");
    }
  }

  // ---- Responsive Resize Re-render ----
  let lastDev = "";
  window.addEventListener("resize", () => {
    const nowDev = Store.resolveDevice();
    if (nowDev !== lastDev) { lastDev = nowDev; renderApp(); }
  });

  // ---- Boot ----
  Store.load();
  Store.subscribe(renderApp);
  Gestures.bindTouchGestures(root, Store);
  lastDev = Store.resolveDevice();
  renderApp();
  checkIncomingSync();

  if (new URLSearchParams(window.location.search).get("studio") === "1") {
    setTimeout(() => openSheet("studio"), 160);
  }
})();
