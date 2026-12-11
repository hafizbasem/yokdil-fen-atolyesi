window.Yokdil = window.Yokdil || {};

(function () {
  const Store = window.Yokdil.Store;
  const DesktopView = window.Yokdil.DesktopView;
  const TabletView = window.Yokdil.TabletView;
  const MobileView = window.Yokdil.MobileView;
  const PdfImporter = window.Yokdil.PdfImporter;

  const root = document.getElementById("appRoot");

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", Store.state.theme);
    void document.documentElement.offsetHeight;
  }

  function mount() {
    const device = Store.resolveDevice();
    document.documentElement.setAttribute("data-device", device);
    applyTheme();

    if (device === "desktop") root.innerHTML = DesktopView.render(Store);
    else if (device === "tablet") root.innerHTML = TabletView.render(Store);
    else root.innerHTML = MobileView.render(Store);

    Store.state.slideDir = "";
  }

  // Archive Drawer
  function renderArchiveLists() {
    const P = window.Yokdil.Parts;
    document.getElementById("fullArchiveList").innerHTML = window.Yokdil.OSYM_FULL_ARCHIVE.map(item => `
      <div class="archive-item">
        <div>
          <div class="archive-item-title">${P.esc(item.title)}<span class="badge-80">80 SORU</span></div>
          <div class="archive-item-meta">${P.esc(item.meta)}</div>
        </div>
        <div class="archive-links"><a href="${item.pdf}" target="_blank" rel="noopener">PDF İndir ↗</a></div>
      </div>
    `).join("");

    document.getElementById("sampleArchiveList").innerHTML = window.Yokdil.OSYM_SAMPLE_ARCHIVE.map(item => `
      <div class="archive-item">
        <div>
          <div class="archive-item-title">${P.esc(item.title)}</div>
          <div class="archive-item-meta">${P.esc(item.meta)}</div>
        </div>
        <div class="archive-links">
          <a href="${item.page}" target="_blank" rel="noopener">ÖSYM</a>
          <a href="${item.pdf}" target="_blank" rel="noopener">PDF ↗</a>
        </div>
      </div>
    `).join("");

    const lbl = document.getElementById("importedCountLabel");
    const clr = document.getElementById("clearImportedBtn");
    const cnt = Store.state.importedQuestions.length;
    lbl.textContent = cnt > 0 ? `Tarayıcıda kayıtlı ${cnt} ek soru mevcut.` : "Henüz ekstra PDF eklenmedi.";
    clr.style.display = cnt > 0 ? "inline-flex" : "none";
  }

  function openArchive(open) {
    document.getElementById("archiveDrawer").classList.toggle("open", open);
    document.getElementById("drawerBackdrop").classList.toggle("open", open);
    if (open) renderArchiveLists();
  }

  function setImportLog(msg, kind) {
    const el = document.getElementById("importLog");
    el.textContent = msg;
    el.className = `import-log show ${kind || ""}`;
  }

  async function handleImportFiles(files) {
    if (!files || !files.length) return;
    try {
      const parsed = await PdfImporter.parseFiles(files, msg => setImportLog(msg));
      const added = Store.addImportedQuestions(parsed);
      renderArchiveLists();
      if (added > 0) {
        setImportLog(`Harika! ${added} yeni resmi YÖKDİL sorusu eklendi.`, "ok");
        showToast(`${added} yeni soru eklendi!`);
      } else {
        setImportLog("Yeni soru bulunamadı (zaten ekli olabilir veya çevrimdışı PDF_EKLE.bat kullanın).", "err");
      }
    } catch (err) {
      setImportLog(err.message || "Dosya okunamadı.", "err");
    }
  }

  // Unified Event Delegation on #appRoot
  root.addEventListener("click", (e) => {
    // Allow external official source links to open cleanly without triggering parent buttons
    if (e.target.closest('a[data-external-link]')) {
      return;
    }

    const openSrcBtn = e.target.closest("[data-open-source]");
    if (openSrcBtn) {
      Store.openSource(openSrcBtn.getAttribute("data-open-source"));
      return;
    }

    const elimBtn = e.target.closest("[data-elim-qid]");
    if (elimBtn) {
      e.stopPropagation();
      Store.toggleEliminate(elimBtn.getAttribute("data-elim-qid"), elimBtn.getAttribute("data-elim-opt"));
      return;
    }

    const gapEl = e.target.closest("[data-toggle-gap]");
    if (gapEl) {
      Store.toggleGap(gapEl.getAttribute("data-toggle-gap"));
      return;
    }

    const optRow = e.target.closest(".option-row");
    if (optRow && !optRow.classList.contains("locked")) {
      const qid = optRow.getAttribute("data-qid");
      const opt = optRow.getAttribute("data-opt");
      // Ink ripple
      const rect = optRow.getBoundingClientRect();
      const r = document.createElement("span");
      r.className = "ink-ripple";
      const size = Math.max(rect.width, rect.height) * 0.4;
      r.style.width = r.style.height = `${size}px`;
      r.style.left = `${(e.clientX || rect.left + 20) - rect.left - size / 2}px`;
      r.style.top = `${(e.clientY || rect.top + 20) - rect.top - size / 2}px`;
      r.style.background = "var(--accent-soft)";
      optRow.appendChild(r);
      Store.selectOption(qid, opt);
      return;
    }

    const clueBtn = e.target.closest("[data-clue-qid]");
    if (clueBtn) { Store.toggleClue(clueBtn.getAttribute("data-clue-qid")); return; }

    const revBtn = e.target.closest("[data-reveal-qid]");
    if (revBtn) { Store.revealAnswer(revBtn.getAttribute("data-reveal-qid")); return; }

    const retBtn = e.target.closest("[data-retry-qid]");
    if (retBtn) { Store.retryQuestion(retBtn.getAttribute("data-retry-qid")); return; }

    const allReasBtn = e.target.closest("[data-toggle-all-reasons]");
    if (allReasBtn) { Store.toggleAllReasons(allReasBtn.getAttribute("data-toggle-all-reasons")); return; }

    const hintHead = e.target.closest("[data-toggle-hint]");
    if (hintHead) { Store.toggleHintBox(hintHead.getAttribute("data-toggle-hint")); return; }

    const mbPassBtn = e.target.closest("[data-toggle-mb-passage]");
    if (mbPassBtn) {
      const qid = mbPassBtn.getAttribute("data-toggle-mb-passage");
      const cur = Store.state.mobilePassageOpen[qid] !== false;
      Store.state.mobilePassageOpen[qid] = !cur;
      Store.notify();
      return;
    }

    const navBtn = e.target.closest("[data-nav]");
    if (navBtn) { Store.navigate(navBtn.getAttribute("data-nav")); return; }

    const jumpBtn = e.target.closest("[data-jump]");
    if (jumpBtn) {
      const idx = Number(jumpBtn.getAttribute("data-jump"));
      if (Store.resolveDevice() === "desktop" && Store.state.mode === "booklet") {
        Store.state.viewSummary = false;
        Store.notify();
        const list = Store.getFilteredQuestions();
        const t = document.querySelector(`[data-sheet-qid="${list[idx]?.id}"]`);
        if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        Store.jumpTo(idx);
      }
      return;
    }

    const srcBtn = e.target.closest("[data-source-id]");
    if (srcBtn) {
      Store.state.sourceFilter = srcBtn.getAttribute("data-source-id");
      Store.state.category = "Tümü";
      Store.state.currentIndex = 0;
      Store.state.viewSummary = false;
      if (srcBtn.getAttribute("data-goto-solve")) Store.state.mobileTab = "solve";
      Store.playTone("click");
      Store.notify();
      return;
    }

    const catBtn = e.target.closest("[data-cat]");
    if (catBtn) {
      Store.state.category = catBtn.getAttribute("data-cat");
      Store.state.currentIndex = 0;
      Store.state.viewSummary = false;
      if (catBtn.getAttribute("data-goto-solve")) Store.state.mobileTab = "solve";
      Store.playTone("click");
      Store.notify();
      return;
    }

    const modeBtn = e.target.closest("[data-set-mode]");
    if (modeBtn) {
      Store.state.mode = modeBtn.getAttribute("data-set-mode");
      Store.state.viewSummary = false;
      Store.save();
      Store.notify();
      return;
    }

    const mbTabBtn = e.target.closest("[data-mb-tab]");
    if (mbTabBtn) {
      const t = mbTabBtn.getAttribute("data-mb-tab");
      Store.state.mobileTab = t;
      Store.state.page = t === "home" ? "home" : "solve";
      Store.playTone("click");
      Store.notify();
      return;
    }

    const devBtn = e.target.closest("[data-set-device]");
    if (devBtn) {
      Store.state.deviceOverride = devBtn.getAttribute("data-set-device");
      Store.playTone("click");
      Store.notify();
      const labels = { auto: "Otomatik cihaz algılama", desktop: "Bilgisayar (3 Sütun)", tablet: "Tablet (İkili Stüdyo)", mobile: "Mobil (Alt Sekmeli)" };
      showToast(`Görünüm: ${labels[Store.state.deviceOverride]}`);
      return;
    }

    const actBtn = e.target.closest("[data-action]");
    if (actBtn) {
      const act = actBtn.getAttribute("data-action");
      if (act === "go-home") Store.goHome();
      else if (act === "start-study") {
        Store.state.page = "solve";
        Store.state.mobileTab = "solve";
        Store.state.viewSummary = false;
        Store.playTone("click");
        Store.notify();
      }
      else if (act === "open-archive") openArchive(true);
      else if (act === "toggle-theme") {
        Store.state.theme = Store.state.theme === "paper" ? "ink" : "paper";
        Store.save(); Store.playTone("click"); Store.notify();
      } else if (act === "toggle-sound") {
        Store.state.soundOn = !Store.state.soundOn;
        Store.save(); Store.notify();
        showToast(Store.state.soundOn ? "Ses açık" : "Ses kapalı");
      } else if (act === "toggle-timer") {
        const running = Store.toggleTimer();
        showToast(running ? "Kronometre başladı" : "Kronometre duraklatıldı");
      } else if (act === "toggle-summary") {
        Store.state.viewSummary = !Store.state.viewSummary;
        Store.notify();
      } else if (act === "open-summary") {
        Store.state.viewSummary = true;
        Store.notify();
      } else if (act === "close-summary") {
        Store.state.viewSummary = false;
        Store.notify();
      } else if (act === "retry-wrong") {
        const n = Store.retryWrongs();
        showToast(`${n} yanlış soru tekrar açıldı`);
      } else if (act === "reset-all") {
        Store.resetFiltered();
        showToast("Yanıtlar sıfırlandı");
      } else if (act === "clear-filters") {
        Store.state.sourceFilter = "Tümü";
        Store.state.category = "Tümü";
        Store.state.currentIndex = 0;
        Store.notify();
      }
    }
  });

  root.addEventListener("change", (e) => {
    if (e.target.matches('[data-action="select-source"]')) {
      Store.state.sourceFilter = e.target.value;
      Store.state.category = "Tümü";
      Store.state.currentIndex = 0;
      Store.state.viewSummary = false;
      Store.notify();
    } else if (e.target.matches('[data-action="toggle-autonext"]')) {
      Store.state.autoNext = e.target.checked;
      Store.save();
      showToast(Store.state.autoNext ? "Otomatik geçiş açık" : "Otomatik geçiş kapalı");
    }
  });

  // Right-click option elimination
  root.addEventListener("contextmenu", (e) => {
    const optRow = e.target.closest(".option-row");
    if (optRow && !optRow.classList.contains("locked")) {
      e.preventDefault();
      Store.toggleEliminate(optRow.getAttribute("data-qid"), optRow.getAttribute("data-opt"));
    }
  });

  // Touch swipe navigation on Mobile & Tablet
  let tx = 0, ty = 0;
  root.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }
  }, { passive: true });
  root.addEventListener("touchend", (e) => {
    if (!e.changedTouches.length || Store.state.viewSummary) return;
    if (Store.resolveDevice() === "mobile" && Store.state.mobileTab !== "solve") return;
    const dx = e.changedTouches[0].clientX - tx;
    const dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      Store.navigate(dx < 0 ? "next" : "prev");
    }
  }, { passive: true });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
    if (document.getElementById("archiveDrawer").classList.contains("open")) {
      if (e.key === "Escape") openArchive(false);
      return;
    }
    if (Store.state.page === "home" || Store.state.viewSummary) return;
    const list = Store.getFilteredQuestions();
    const q = list[Store.state.currentIndex];
    if (!q) return;

    const k = e.key.toUpperCase();
    if (["A", "B", "C", "D", "E"].includes(k) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      Store.selectOption(q.id, k);
    } else if (k === "H" && !e.ctrlKey && !e.metaKey) {
      Store.toggleClue(q.id);
    } else if (e.code === "Space") {
      e.preventDefault();
      if (!Store.state.answers[q.id]?.revealed) Store.revealAnswer(q.id);
      else Store.navigate("next");
    } else if (e.key === "ArrowRight") {
      Store.navigate("next");
    } else if (e.key === "ArrowLeft") {
      Store.navigate("prev");
    } else if (k === "R" && !e.ctrlKey && !e.metaKey) {
      Store.retryQuestion(q.id);
    }
  });

  // Archive drawer controls
  document.getElementById("closeArchiveBtn").addEventListener("click", () => openArchive(false));
  document.getElementById("drawerBackdrop").addEventListener("click", () => openArchive(false));
  const dz = document.getElementById("pdfDropzone");
  const fi = document.getElementById("pdfFileInput");
  dz.addEventListener("click", () => fi.click());
  fi.addEventListener("change", () => { handleImportFiles(fi.files); fi.value = ""; });
  dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("dragover"); });
  dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
  dz.addEventListener("drop", (e) => { e.preventDefault(); dz.classList.remove("dragover"); handleImportFiles(e.dataTransfer.files); });
  document.getElementById("clearImportedBtn").addEventListener("click", () => {
    Store.clearImported();
    renderArchiveLists();
    showToast("Eklenen PDF soruları temizlendi");
  });

  // Responsive viewport switch listener (re-mounts completely independent view when crossing 700px / 1100px!)
  let lastDevice = null;
  window.addEventListener("resize", () => {
    const next = Store.resolveDevice();
    if (next !== lastDevice) {
      lastDevice = next;
      mount();
    }
  });

  Store.load();
  Store.subscribe(mount);
  lastDevice = Store.resolveDevice();
  mount();
})();
