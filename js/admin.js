(function () {
  const Y = window.Yokdil;
  const CFG = Y.AHSEN_CONFIG;
  const SRC = CFG.SOURCES || {};
  const KEYS = { pin: "ahsen_admin_pin_v1", draft: "ahsen_admin_drafts_v1", prog: "ahsen_admin_progress_v1", sess: "ahsen_admin_unlocked" };
  const root = document.getElementById("adminRoot");
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const jget = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const jset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  // ---------- Veri ----------
  const SETS = Y.QUESTION_SETS || [];
  const EXTRA_SET = SETS.length ? SETS[SETS.length - 1] : [];
  function normQ(q) {
    const m = SRC[q.sourceId] || {};
    return { ...q, _srcLabel: m.label || q.sourceLabel || q.sourceId || "?", _srcType: m.type || q.sourceType || "?", _srcUrl: q.sourceUrl || m.url || "" };
  }
  function allQuestions() {
    const base = [];
    SETS.forEach((arr) => Array.isArray(arr) && arr.forEach((q) => base.push(normQ(q))));
    const ids = new Set(base.map((q) => q.id));
    (state.progress && state.progress.importedQuestions || []).forEach((q) => { if (q && q.id && !ids.has(q.id)) base.push(normQ(q)); });
    return base;
  }
  function qFlags(q) {
    const f = [];
    if (!q.optionReasons) f.push(["Şık açıklaması yok", false]);
    if (!q.turkishTranslation) f.push(["Türkçe çeviri yok", false]);
    if (!q.clue) f.push(["İpucu yok", false]);
    if (!q.highlightClues || !q.highlightClues.length) f.push(["Bağlam ışığı yok", false]);
    if (!q._srcUrl) f.push(["Kaynak linki yok", true]);
    return f;
  }
  function validate(qs) {
    const issues = [];
    const seen = new Map();
    const G = Y.GLOSSARY || {};
    qs.forEach((q) => {
      const tag = `${q._srcLabel} · Soru ${q.num} (${q.id})`;
      if (seen.has(q.id)) issues.push({ lvl: "err", msg: `Tekrar eden ID: ${q.id}`, id: q.id });
      seen.set(q.id, 1);
      const keys = Object.keys(q.options || {});
      if (keys.length !== 5) issues.push({ lvl: "err", msg: `${tag}: ${keys.length} şık var (5 olmalı)`, id: q.id });
      if (!q.options || q.options[q.answer] === undefined) issues.push({ lvl: "err", msg: `${tag}: doğru cevap (${q.answer}) şıklar arasında yok`, id: q.id });
      if (!q.stem || q.stem.trim().length < 4) issues.push({ lvl: "err", msg: `${tag}: soru kökü boş/çok kısa`, id: q.id });
      if (q.category === "Cloze Test" && !q.passage) issues.push({ lvl: "err", msg: `${tag}: Cloze sorusunda parça yok`, id: q.id });
      if (!q._srcUrl) issues.push({ lvl: "warn", msg: `${tag}: kaynak linki yok`, id: q.id });
      if (!q.optionReasons) issues.push({ lvl: "warn", msg: `${tag}: "neden yanlış" açıklaması yok`, id: q.id });
      if (!q.turkishTranslation && q.category !== "Cloze Test" && q.category !== "Okuma Parçası") issues.push({ lvl: "warn", msg: `${tag}: Türkçe çeviri yok`, id: q.id });
    });
    Object.entries(G).forEach(([en, v]) => { if (!Array.isArray(v) || !v[0]) issues.push({ lvl: "err", msg: `Sözlük: "${en}" anlamı eksik` }); });
    return issues;
  }

  // ---------- Durum ----------
  const state = {
    tab: "overview",
    f: { src: "", cat: "", flag: "", text: "", limit: 50 },
    open: new Set(),
    progress: jget(KEYS.prog, null),
    drafts: jget(KEYS.draft, []),
    live: null
  };

  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2600);
  }

  // ---------- PIN ----------
  async function hash(s) {
    try {
      const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ahsen-admin:" + s));
      return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
    } catch (e) { let h = 5381; for (const c of "ahsen-admin:" + s) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return "d" + h; }
  }
  function renderGate() {
    const hasPin = Boolean(localStorage.getItem(KEYS.pin));
    root.innerHTML = `
      <div class="ad-gate"><form class="box" id="gateForm">
        <div class="ad-brand" style="padding:0;">Yönetim Paneli<small>Sadece Basem</small></div>
        <div class="ad-sub">${hasPin ? "PIN'ini gir." : "İlk kullanım: bu cihaz için bir PIN belirle (en az 4 hane)."}</div>
        <input class="ad-input full" type="password" inputmode="numeric" id="gatePin" autocomplete="off" placeholder="PIN" autofocus />
        <button class="btn primary" type="submit">${hasPin ? "Aç" : "PIN'i Kaydet & Aç"}</button>
        <div id="gateErr" style="color:var(--err); font-size:.8rem;"></div>
      </form></div>`;
    document.getElementById("gateForm").onsubmit = async (e) => {
      e.preventDefault();
      const v = document.getElementById("gatePin").value;
      if (v.length < 4) { document.getElementById("gateErr").textContent = "En az 4 karakter."; return; }
      const h = await hash(v);
      if (!hasPin) localStorage.setItem(KEYS.pin, h);
      else if (localStorage.getItem(KEYS.pin) !== h) { document.getElementById("gateErr").textContent = "Yanlış PIN."; return; }
      sessionStorage.setItem(KEYS.sess, "1");
      render();
    };
  }

  // ---------- İlerleme normalize ----------
  function normalizeProgress(raw, label) {
    const out = { label, loadedAt: Date.now(), answers: {}, bookmarks: {}, mistakeBox: {}, vocabDeck: [], dailyCounts: {}, notes: {}, catTimes: {}, elapsedSec: 0, importedQuestions: [] };
    if (raw && raw.v === 3 && raw.a) { // sync payload
      const sm = { o: "ok", e: "err", p: "peek" };
      Object.entries(raw.a).forEach(([id, c]) => { out.answers[id] = { chosen: c[0] === "-" ? null : c[0], status: sm[c[1]] || "peek", revealed: true }; });
      (raw.b || []).forEach((id) => { out.bookmarks[id] = true; });
      out.mistakeBox = raw.m || {};
      out.vocabDeck = (raw.w || []).map(([en, tr, pos]) => ({ en, tr, pos }));
      out.dailyCounts = raw.d || {};
      out.notes = raw.n || {};
    } else { // tam JSON yedek / localStorage
      ["answers", "bookmarks", "mistakeBox", "dailyCounts", "notes", "catTimes"].forEach((k) => { out[k] = raw[k] || {}; });
      out.vocabDeck = raw.vocabDeck || [];
      out.elapsedSec = raw.elapsedSec || 0;
      out.importedQuestions = raw.importedQuestions || [];
    }
    return out;
  }
  async function loadFromText(text) {
    text = text.trim();
    if (!text) return toast("Boş girdi");
    try {
      let raw, label;
      if (text.startsWith("{")) { raw = JSON.parse(text); label = "JSON yedek"; }
      else {
        const m = text.match(/sync=([^\s&]+)/);
        raw = await Y.Sync.parseSyncToken(m ? m[1] : text);
        label = "Aktarım linki";
      }
      state.progress = normalizeProgress(raw, label);
      jset(KEYS.prog, state.progress);
      toast("Ahsen'in verisi yüklendi");
      state.tab = "progress"; render();
    } catch (e) { toast("Okunamadı: " + e.message); }
  }

  // ---------- Görünümler ----------
  function sourceStats(qs) {
    const m = new Map();
    qs.forEach((q) => {
      const k = q.sourceId;
      if (!m.has(k)) m.set(k, { id: k, label: q._srcLabel, type: q._srcType, url: q._srcUrl, total: 0, done: 0, ok: 0, err: 0, cats: {} });
      const e = m.get(k); e.total++; e.cats[q.category] = (e.cats[q.category] || 0) + 1;
      const r = state.progress && state.progress.answers[q.id];
      if (r && r.revealed) { e.done++; if (r.status === "ok") e.ok++; else if (r.status === "err") e.err++; }
    });
    return [...m.values()];
  }

  function viewOverview() {
    const qs = allQuestions();
    const issues = validate(qs);
    const errs = issues.filter((i) => i.lvl === "err").length;
    const warns = issues.filter((i) => i.lvl === "warn").length;
    const official = qs.filter((q) => q._srcType === "Resmi ÖSYM" || q._srcType === "Çıkmış Soru").length;
    const withReasons = qs.filter((q) => q.optionReasons).length;
    const withTr = qs.filter((q) => q.turkishTranslation).length;
    const catMap = {};
    qs.forEach((q) => { catMap[q.category] = (catMap[q.category] || 0) + 1; });
    const ss = sourceStats(qs);
    return `
      <div class="ad-top"><div><h1>Genel Bakış</h1><div class="ad-sub">Sürüm ${esc(CFG.appVersion)} · Ahsen'in uygulaması: <a href="index.html" target="_blank">index.html ↗</a></div></div></div>
      <div class="ad-cards">
        <div class="ad-card"><div class="n">${qs.length}</div><div class="l">Toplam soru</div></div>
        <div class="ad-card good"><div class="n">${official}</div><div class="l">Resmi ÖSYM / çıkmış</div></div>
        <div class="ad-card"><div class="n">${ss.length}</div><div class="l">Kaynak</div></div>
        <div class="ad-card"><div class="n">${Object.keys(Y.GLOSSARY || {}).length}</div><div class="l">Sözlük kelimesi</div></div>
        <div class="ad-card"><div class="n">${withReasons}/${qs.length}</div><div class="l">Şık açıklaması olan</div></div>
        <div class="ad-card"><div class="n">${withTr}/${qs.length}</div><div class="l">Türkçe çevirisi olan</div></div>
        <div class="ad-card ${errs ? "warn" : "good"}"><div class="n">${errs}</div><div class="l">Hata (kalite kontrol)</div></div>
        <div class="ad-card"><div class="n">${warns}</div><div class="l">Uyarı</div></div>
      </div>
      <div class="ad-grid2">
        <div class="panel-box"><h2>Kaynaklar</h2>
          <table class="ad-table"><tr><th>Kaynak</th><th>Tür</th><th>Soru</th><th></th></tr>
          ${ss.map((s) => `<tr><td>${esc(s.label)}</td><td>${esc(s.type)}</td><td>${s.total}</td><td>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">link ↗</a>` : '<span class="ad-flag bad">link yok</span>'}</td></tr>`).join("")}</table>
        </div>
        <div class="panel-box"><h2>Konulara Göre Dağılım</h2>
          <table class="ad-table">${Object.entries(catMap).map(([c, n]) => `<tr><td>${esc(c)}</td><td style="width:45%"><div class="ad-bar rose"><i style="width:${Math.round((n / qs.length) * 100)}%"></i></div></td><td>${n}</td></tr>`).join("")}</table>
        </div>
      </div>
      <div class="panel-box"><h2>Ahsen'in Verisi</h2>
        ${state.progress ? `<div class="ad-sub">Yüklü: ${esc(state.progress.label)} · ${new Date(state.progress.loadedAt).toLocaleString("tr-TR")} · ${Object.keys(state.progress.answers).length} cevap. <a href="#" data-tab="progress">Detay →</a></div>`
          : `<div class="ad-sub">Henüz yüklenmedi. Ahsen uygulamada <strong>📲 QR Aktarım → Linki Paylaş</strong> ile sana gönderirse, <a href="#" data-tab="progress">İlerleme</a> sekmesine yapıştırıp bütün detayı görebilirsin.</div>`}
      </div>`;
  }

  function viewQuestions() {
    const qs = allQuestions();
    const f = state.f;
    const cats = [...new Set(qs.map((q) => q.category))];
    const srcs = [...new Map(qs.map((q) => [q.sourceId, q._srcLabel])).entries()];
    const text = f.text.toLowerCase();
    const list = qs.filter((q) => {
      if (f.src && q.sourceId !== f.src) return false;
      if (f.cat && q.category !== f.cat) return false;
      if (f.flag === "reasons" && q.optionReasons) return false;
      if (f.flag === "tr" && q.turkishTranslation) return false;
      if (f.flag === "clue" && q.clue) return false;
      if (f.flag === "wrong") { const r = state.progress && state.progress.answers[q.id]; if (!r || r.status !== "err") return false; }
      if (text && !(`${q.stem} ${q.passage || ""} ${Object.values(q.options || {}).join(" ")} ${q.id}`.toLowerCase().includes(text))) return false;
      return true;
    });
    const shown = list.slice(0, f.limit);
    return `
      <div class="ad-top"><div><h1>Sorular</h1><div class="ad-sub">${list.length} / ${qs.length} soru · satıra tıkla = tam içerik</div></div></div>
      <div class="ad-filters">
        <select data-f="src"><option value="">Tüm kaynaklar</option>${srcs.map(([id, l]) => `<option value="${esc(id)}" ${f.src === id ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
        <select data-f="cat"><option value="">Tüm konular</option>${cats.map((c) => `<option ${f.cat === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
        <select data-f="flag">
          <option value="">Eksik filtresi yok</option>
          <option value="reasons" ${f.flag === "reasons" ? "selected" : ""}>Şık açıklaması eksik</option>
          <option value="tr" ${f.flag === "tr" ? "selected" : ""}>Çeviri eksik</option>
          <option value="clue" ${f.flag === "clue" ? "selected" : ""}>İpucu eksik</option>
          <option value="wrong" ${f.flag === "wrong" ? "selected" : ""}>Ahsen yanlış yaptı</option>
        </select>
        <input class="ad-input" data-f="text" value="${esc(f.text)}" placeholder="Ara: kelime, ID..." />
      </div>
      <div class="panel-box" style="padding:6px 10px; overflow-x:auto;">
        <table class="ad-table"><tr><th>#</th><th>Kaynak</th><th>Konu</th><th>Soru</th><th>Cevap</th><th>Durum</th></tr>
        ${shown.map((q) => {
          const r = state.progress && state.progress.answers[q.id];
          const st = r ? (r.status === "ok" ? '<span class="ad-flag" style="background:var(--ok-bg);color:var(--ok)">doğru</span>' : r.status === "err" ? `<span class="ad-flag bad">yanlış (${esc(r.chosen || "-")})</span>` : '<span class="ad-flag">baktı</span>') : '<span style="color:var(--ink-muted)">—</span>';
          const open = state.open.has(q.id);
          return `<tr class="clickable" data-open="${esc(q.id)}"><td>${q.num}</td><td>${esc(q._srcLabel)}</td><td>${esc(q.category)}</td><td>${esc((q.stem || "").slice(0, 90))}</td><td><strong>${esc(q.answer)}</strong></td><td>${st}</td></tr>
          ${open ? `<tr><td colspan="6">${questionDetail(q)}</td></tr>` : ""}`;
        }).join("")}</table>
        ${list.length > shown.length ? `<div style="text-align:center; padding:10px;"><button class="btn sm" data-more="1">Daha fazla göster (${list.length - shown.length})</button></div>` : ""}
      </div>`;
  }
  function questionDetail(q) {
    const flags = qFlags(q).map(([t, bad]) => `<span class="ad-flag ${bad ? "bad" : ""}">${esc(t)}</span>`).join("");
    return `<div class="ad-detail">
      <div style="margin-bottom:6px;"><span class="tag">${esc(q.id)}</span> ${flags}</div>
      ${q.instruction ? `<div style="color:var(--ink-muted)">${esc(q.instruction)}</div>` : ""}
      ${q.passage ? `<div style="margin:6px 0; padding:8px; background:var(--surface); border-radius:8px;">${esc(q.passage)}</div>` : ""}
      <div style="font-weight:600; margin:6px 0;">${esc(q.stem)}</div>
      ${Object.entries(q.options || {}).map(([k, v]) => `<div class="opt ${k === q.answer ? "ans" : ""}">${k}) ${esc(v)}${k === q.answer ? " ✓" : ""}${q.optionReasons && q.optionReasons[k] ? `<div style="font-weight:400; color:var(--ink-soft); font-size:.78rem;">↳ ${esc(q.optionReasons[k])}</div>` : ""}</div>`).join("")}
      ${q.clue ? `<div style="margin-top:6px;"><strong>İpucu:</strong> ${esc(q.clue)}</div>` : ""}
      ${q.turkishTranslation ? `<div><strong>Çeviri:</strong> ${esc(q.turkishTranslation)}</div>` : ""}
      ${q._srcUrl ? `<div style="margin-top:6px;"><a href="${esc(q._srcUrl)}" target="_blank" rel="noopener">${esc(q._srcLabel)} ↗</a></div>` : ""}
    </div>`;
  }

  function viewQuality() {
    const issues = validate(allQuestions());
    const errs = issues.filter((i) => i.lvl === "err");
    const warns = issues.filter((i) => i.lvl === "warn");
    return `
      <div class="ad-top"><div><h1>Kalite Kontrol</h1><div class="ad-sub">Soru verisinin otomatik denetimi. Hata = Ahsen yanlış bilgi görebilir.</div></div></div>
      <div class="ad-cards"><div class="ad-card ${errs.length ? "warn" : "good"}"><div class="n">${errs.length}</div><div class="l">Hata</div></div><div class="ad-card"><div class="n">${warns.length}</div><div class="l">Uyarı</div></div></div>
      ${errs.length ? `<div class="panel-box"><h2>Hatalar</h2><div style="display:grid; gap:7px;">${errs.map((i) => `<div class="ad-issue err">⛔ ${esc(i.msg)}</div>`).join("")}</div></div>` : `<div class="ad-issue" style="border-color:var(--ok-border); background:var(--ok-bg);">✅ Hiç hata yok. Tüm sorularda 5 şık ve geçerli doğru cevap var.</div>`}
      ${warns.length ? `<div class="panel-box"><h2>Uyarılar (${warns.length})</h2><div style="display:grid; gap:7px; max-height:520px; overflow:auto;">${warns.slice(0, 200).map((i) => `<div class="ad-issue warn">⚠ ${esc(i.msg)}</div>`).join("")}</div></div>` : ""}`;
  }

  function viewProgress() {
    const qs = allQuestions();
    const byId = new Map(qs.map((q) => [q.id, q]));
    const P = state.progress;
    const loader = `
      <div class="panel-box"><h2>Ahsen'in Verisini Yükle</h2>
        <div class="ad-sub" style="margin-bottom:8px;">Veri Ahsen'in telefonunda durur; sunucu yoktur. Ahsen uygulamada <strong>📲 QR Aktarım → Linki Paylaş</strong> ile sana linki yollar (WhatsApp vb.), sen de buraya yapıştırırsın. Tam yedek için <strong>Yedeği İndir (.json)</strong> dosyası da olur.</div>
        <div class="ad-form">
          <textarea class="ad-input" id="progText" rows="3" placeholder="Aktarım linkini veya JSON yedeğini buraya yapıştır..."></textarea>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn primary" data-act="load-text">Yükle</button>
            <label class="btn">JSON dosyası seç<input type="file" id="progFile" accept=".json" style="display:none;" /></label>
            <button class="btn" data-act="load-local">Bu cihazdaki uygulamadan oku</button>
            ${P ? `<button class="btn danger" data-act="clear-prog">Temizle</button>` : ""}
          </div>
        </div>
      </div>`;
    if (!P) return `<div class="ad-top"><div><h1>Ahsen'in İlerlemesi</h1></div></div>${loader}`;

    const recs = Object.entries(P.answers).filter(([, r]) => r.revealed);
    const ok = recs.filter(([, r]) => r.status === "ok").length;
    const err = recs.filter(([, r]) => r.status === "err").length;
    const peek = recs.length - ok - err;
    const acc = recs.length ? Math.round((ok / recs.length) * 100) : 0;
    const goal = CFG.dailyGoal || 10;
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      days.push({ k, n: P.dailyCounts[k] || 0, lbl: `${d.getDate()}/${d.getMonth() + 1}` });
    }
    const maxN = Math.max(goal, ...days.map((d) => d.n));
    let streak = 0;
    for (let i = days.length - 1; i >= 0; i--) { if (days[i].n > 0) streak++; else if (i !== days.length - 1) break; }
    const activeDays = Object.values(P.dailyCounts).filter((n) => n > 0).length;

    const catAgg = {};
    qs.forEach((q) => {
      const c = (catAgg[q.category] = catAgg[q.category] || { total: 0, done: 0, ok: 0 });
      c.total++;
      const r = P.answers[q.id];
      if (r && r.revealed) { c.done++; if (r.status === "ok") c.ok++; }
    });
    const ss = sourceStats(qs);
    const wrongs = recs.filter(([, r]) => r.status === "err");
    const mistakes = Object.keys(P.mistakeBox || {});
    const notes = Object.entries(P.notes || {});
    const bms = Object.keys(P.bookmarks || {}).filter((k) => P.bookmarks[k]);
    const qLine = (id) => { const q = byId.get(id); return q ? `${esc(q._srcLabel)} · S${q.num} · ${esc((q.stem || "").slice(0, 70))}` : esc(id); };

    return `
      <div class="ad-top"><div><h1>Ahsen'in İlerlemesi</h1><div class="ad-sub">${esc(P.label)} · ${new Date(P.loadedAt).toLocaleString("tr-TR")}</div></div></div>
      <div class="ad-cards">
        <div class="ad-card"><div class="n">${recs.length}</div><div class="l">Çözülen / bakılan soru</div></div>
        <div class="ad-card good"><div class="n">%${acc}</div><div class="l">Doğruluk (${ok} doğru)</div></div>
        <div class="ad-card ${err ? "warn" : ""}"><div class="n">${err}</div><div class="l">Yanlış</div></div>
        <div class="ad-card"><div class="n">${peek}</div><div class="l">Cevaba bakıp geçen</div></div>
        <div class="ad-card"><div class="n">${mistakes.length}</div><div class="l">Tekrar kutusunda</div></div>
        <div class="ad-card"><div class="n">${streak}</div><div class="l">Gün üst üste (son 14 g.)</div></div>
        <div class="ad-card"><div class="n">${activeDays}</div><div class="l">Toplam aktif gün</div></div>
        <div class="ad-card"><div class="n">${(P.vocabDeck || []).length}</div><div class="l">Kelime defteri</div></div>
      </div>
      <div class="ad-grid2">
        <div class="panel-box"><h2>Son 14 Gün (hedef ${goal}/gün)</h2>
          <div class="ad-bars7">${days.map((d) => `<div><span>${d.n || ""}</span><i class="${d.n >= goal ? "hit" : ""}" style="height:${Math.max(3, Math.round((d.n / maxN) * 80))}px"></i><span>${d.lbl}</span></div>`).join("")}</div>
        </div>
        <div class="panel-box"><h2>Kaynağa Göre</h2>
          <table class="ad-table"><tr><th>Kaynak</th><th>Çözülen</th><th>Doğru</th></tr>
          ${ss.map((s) => `<tr><td>${esc(s.label)}</td><td>${s.done}/${s.total}<div class="ad-bar rose"><i style="width:${s.total ? Math.round((s.done / s.total) * 100) : 0}%"></i></div></td><td>${s.ok}</td></tr>`).join("")}</table>
        </div>
      </div>
      <div class="ad-grid2">
        <div class="panel-box"><h2>Konulara Göre Doğruluk</h2>
          <table class="ad-table"><tr><th>Konu</th><th>Doğruluk</th><th>Ort. süre</th></tr>
          ${Object.entries(catAgg).map(([c, a]) => {
            const t = P.catTimes && P.catTimes[c];
            const avg = t && t.count ? Math.round(t.totalSec / t.count) + " sn" : "—";
            const pct = a.done ? Math.round((a.ok / a.done) * 100) : null;
            return `<tr><td>${esc(c)}<div style="font-size:.7rem;color:var(--ink-muted)">${a.done}/${a.total} çözüldü</div></td><td style="width:42%">${pct === null ? "—" : `<div class="ad-bar"><i style="width:${pct}%; ${pct < 50 ? "background:var(--err)" : ""}"></i></div>%${pct}`}</td><td>${avg}</td></tr>`;
          }).join("")}</table>
        </div>
        <div class="panel-box"><h2>Yanlış Yaptığı Sorular (${wrongs.length})</h2>
          <div style="max-height:360px; overflow:auto;"><table class="ad-table"><tr><th>Soru</th><th>Seçtiği</th><th>Doğru</th></tr>
          ${wrongs.map(([id, r]) => `<tr><td>${qLine(id)}</td><td>${esc(r.chosen || "-")}</td><td>${esc((byId.get(id) || {}).answer || "?")}</td></tr>`).join("") || `<tr><td colspan="3" style="color:var(--ink-muted)">Yok</td></tr>`}</table></div>
        </div>
      </div>
      <div class="ad-grid2">
        <div class="panel-box"><h2>Notları (${notes.length})</h2>${notes.map(([id, t]) => `<div class="ad-issue" style="margin-bottom:6px;"><div><div style="font-size:.72rem;color:var(--ink-muted)">${qLine(id)}</div>${esc(t)}</div></div>`).join("") || '<div class="ad-sub">Not yok</div>'}</div>
        <div class="panel-box"><h2>Kelime Defteri (${(P.vocabDeck || []).length})</h2>${(P.vocabDeck || []).map((w) => `<span class="kv-pill" style="display:inline-block; margin:2px;"><b>${esc(w.en)}</b> · ${esc(w.tr)}</span>`).join("") || '<div class="ad-sub">Boş</div>'}
          <h2 style="margin-top:14px;">★ İşaretliler (${bms.length})</h2>${bms.map((id) => `<div style="font-size:.8rem; padding:3px 0;">${qLine(id)}</div>`).join("") || '<div class="ad-sub">Yok</div>'}</div>
      </div>
      ${loader}`;
  }

  function buildConfigFile(cfg) {
    return `window.Yokdil = window.Yokdil || {};\nwindow.Yokdil.AHSEN_CONFIG = ${JSON.stringify(cfg, null, 2)};\nwindow.Yokdil.OSYM_FULL_ARCHIVE = ${JSON.stringify(Y.OSYM_FULL_ARCHIVE, null, 2)};\nwindow.Yokdil.OSYM_SAMPLE_ARCHIVE = ${JSON.stringify(Y.OSYM_SAMPLE_ARCHIVE, null, 2)};\n`;
  }
  function buildExtraFile() {
    const merged = [...EXTRA_SET, ...state.drafts];
    return `window.Yokdil = window.Yokdil || {};\nwindow.Yokdil.QUESTION_SETS = window.Yokdil.QUESTION_SETS || [];\n/* __EXTRA_PDF_START__ */\nwindow.Yokdil.QUESTION_SETS.push(${JSON.stringify(merged, null, 2)});\n/* __EXTRA_PDF_END__ */\n`;
  }
  function download(name, text) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/javascript" }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function viewManage() {
    const srcOpts = Object.values(SRC).map((s) => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join("");
    const cats = ["Kelime & Dilbilgisi", "Cloze Test", "Cümle Tamamlama", "Çeviri", "Paragraf Tamamlama", "Anlam Bozan", "Okuma Parçası"];
    return `
      <div class="ad-top"><div><h1>İçerik Yönetimi</h1><div class="ad-sub">Burada hazırladığın dosyaları indirip <code>OYSM</code> klasöründeki yerine koy, sonra <code>GUNCELLE_YAYINLA.bat</code> çalıştır.</div></div></div>
      <div class="ad-grid2">
        <div class="panel-box"><h2>Ahsen'e Günün Notu & Metinler</h2>
          <div class="ad-form" id="cfgForm">
            <input class="ad-input full" id="cfNoteTitle" value="${esc(CFG.personalNoteTitle)}" placeholder="Not başlığı" />
            <textarea class="ad-input" id="cfNote" rows="4">${esc(CFG.personalNote)}</textarea>
            <input class="ad-input full" id="cfWelcome" value="${esc(CFG.welcomeSubtitle)}" placeholder="Karşılama cümlesi" />
            <input class="ad-input full" id="cfNews" value="${esc(CFG.whatsNewText)}" placeholder="Yenilik metni" />
            <div class="ad-row2"><input class="ad-input" id="cfNewsV" value="${esc(CFG.whatsNewVersion)}" placeholder="Yenilik sürümü (değişirse tekrar görünür)" /><input class="ad-input" id="cfGoal" type="number" value="${CFG.dailyGoal}" placeholder="Günlük hedef" /></div>
            <input class="ad-input full" id="cfTarget" type="number" value="${CFG.targetScore}" placeholder="Hedef puan" />
            <div style="display:flex; gap:8px; flex-wrap:wrap;"><button class="btn primary" data-act="dl-config">⬇ ahsen-config.js indir</button></div>
            <div class="ad-sub">Not metni değiştiyse Ahsen'in uygulamasında yeniden mühür noktası belirir. Dosyayı <code>js/data/</code> içine koy.</div>
          </div>
        </div>
        <div class="panel-box"><h2>Soru Taslağı Ekle</h2>
          <div class="ad-form">
            <div class="ad-row2"><select class="ad-input" id="dqSrc">${srcOpts}</select><select class="ad-input" id="dqCat">${cats.map((c) => `<option>${c}</option>`).join("")}</select></div>
            <textarea class="ad-input" id="dqPassage" rows="2" placeholder="Parça (sadece Cloze/Okuma için)"></textarea>
            <textarea class="ad-input" id="dqStem" rows="2" placeholder="Soru kökü (boşluk için ----)"></textarea>
            <div class="ad-row2"><input class="ad-input" id="dqA" placeholder="A" /><input class="ad-input" id="dqB" placeholder="B" /><input class="ad-input" id="dqC" placeholder="C" /><input class="ad-input" id="dqD" placeholder="D" /><input class="ad-input" id="dqE" placeholder="E" /><select class="ad-input" id="dqAns">${["A", "B", "C", "D", "E"].map((x) => `<option>${x}</option>`).join("")}</select></div>
            <input class="ad-input full" id="dqHint" placeholder="Türkçe kısa açıklama / ipucu" />
            <button class="btn primary" data-act="add-draft">+ Taslağa Ekle</button>
          </div>
        </div>
      </div>
      <div class="panel-box"><h2>Taslaklar (${state.drafts.length})</h2>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
          <label class="btn">📄 ÖSYM PDF / JSON'dan taslak çıkar<input type="file" id="draftFile" accept=".pdf,.json" multiple style="display:none;" /></label>
          <button class="btn primary" data-act="dl-extra" ${state.drafts.length ? "" : "disabled"}>⬇ extra-pdfs.js indir</button>
          ${state.drafts.length ? `<button class="btn danger" data-act="clear-drafts">Taslakları sil</button>` : ""}
        </div>
        <div id="draftStatus" class="ad-sub"></div>
        <table class="ad-table">${state.drafts.map((q, i) => `<tr><td>${esc(q.category)}</td><td>${esc((q.stem || "").slice(0, 80))}</td><td>${esc(q.answer)}</td><td><button class="btn sm" data-del-draft="${i}">Sil</button></td></tr>`).join("") || '<tr><td class="ad-sub">Taslak yok. <code>OYSM</code> klasörüne PDF bırakıp .bat çalıştırmak da aynı işi yapar.</td></tr>'}</table>
        <div class="ad-sub" style="margin-top:8px;">İndirdiğin <code>extra-pdfs.js</code> dosyasını <code>js/data/sets/</code> içine koy (mevcut ekler korunur).</div>
      </div>`;
  }

  function viewRelease() {
    const live = state.live;
    return `
      <div class="ad-top"><div><h1>Yayın & Bakım</h1></div></div>
      <div class="ad-grid2">
        <div class="panel-box"><h2>Canlı Site Kontrolü</h2>
          <div class="ad-form">
            <div class="ad-sub">Yerel sürüm: <strong>${esc(CFG.appVersion)}</strong></div>
            <button class="btn" data-act="check-live">Canlı sürümü kontrol et</button>
            ${live ? `<div class="ad-issue ${live.ok ? "" : "err"}">${live.ok ? "✅" : "⛔"} ${esc(live.msg)}</div>` : ""}
          </div>
        </div>
        <div class="panel-box"><h2>Ahsen'in Göreceği Ekranlar</h2>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <a class="btn" href="index.html?view=mobile" target="_blank">📱 Telefon</a>
            <a class="btn" href="index.html?view=tablet" target="_blank">📲 Tablet</a>
            <a class="btn" href="index.html?view=desktop" target="_blank">🖥 Bilgisayar</a>
          </div>
          <div class="ad-sub" style="margin-top:8px;">Ahsen'in uygulamasında yönetim, stüdyo veya PDF yükleme gibi geliştirici araçları yoktur; hepsi bu sayfadadır.</div>
        </div>
      </div>
      <div class="panel-box"><h2>Güncelleme Adımları</h2>
        <ol style="line-height:1.9; margin:0; padding-left:20px; font-size:.86rem;">
          <li>İçerik Yönetimi'nden dosyayı indir (veya PDF'yi <code>OYSM</code> klasörüne bırak).</li>
          <li>Dosyayı ilgili klasöre koy (<code>js/data/</code> ya da <code>js/data/sets/</code>).</li>
          <li><code>GUNCELLE_YAYINLA.bat</code> dosyasına çift tıkla.</li>
          <li>~30 sn sonra canlı site güncellenir; Ahsen'in uygulamasında "Yenile" bildirimi çıkar.</li>
        </ol>
      </div>
      <div class="panel-box"><h2>Bağlantılar</h2>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a class="btn" href="https://hafizbasem.github.io/yokdil-fen-atolyesi/" target="_blank">Canlı Site ↗</a>
          <a class="btn" href="https://github.com/hafizbasem/yokdil-fen-atolyesi" target="_blank">GitHub Repo ↗</a>
          <a class="btn" href="https://github.com/hafizbasem/yokdil-fen-atolyesi/commits/main" target="_blank">Değişiklik Geçmişi ↗</a>
        </div>
        <div class="ad-sub" style="margin-top:10px;">Güvenlik notu: Bu sayfa herkese açık adreste durur; PIN yalnızca bu cihazda kilit görevi görür ve içerik zaten herkese açık olduğundan kişisel veri içermez. Ahsen'in ilerleme verisi yalnızca sen yüklediğinde, bu tarayıcıda saklanır.</div>
        <div style="margin-top:10px;"><button class="btn sm" data-act="lock">🔒 Kilitle</button> <button class="btn sm" data-act="reset-pin">PIN'i sıfırla</button></div>
      </div>`;
  }

  // ---------- Kabuk ----------
  function render() {
    if (!sessionStorage.getItem(KEYS.sess)) return renderGate();
    const qs = allQuestions();
    const errCount = validate(qs).filter((i) => i.lvl === "err").length;
    const tabs = [
      ["overview", "Genel Bakış"], ["progress", "Ahsen'in İlerlemesi"], ["questions", "Sorular"],
      ["quality", "Kalite Kontrol"], ["manage", "İçerik Yönetimi"], ["release", "Yayın & Bakım"]
    ];
    const view = { overview: viewOverview, progress: viewProgress, questions: viewQuestions, quality: viewQuality, manage: viewManage, release: viewRelease }[state.tab]();
    root.innerHTML = `
      <div class="ad-shell">
        <aside class="ad-side">
          <div class="ad-brand">Yönetim<small>Ahsen Atölyesi · Basem</small></div>
          ${tabs.map(([id, l]) => `<button class="ad-nav ${state.tab === id ? "active" : ""}" data-tab="${id}"><span>${l}</span>${id === "quality" ? `<span class="ad-badge ${errCount ? "" : "ok"}">${errCount ? errCount : "✓"}</span>` : ""}</button>`).join("")}
        </aside>
        <main class="ad-main">${view}</main>
      </div>`;
  }

  // ---------- Olaylar ----------
  document.addEventListener("click", async (e) => {
    const t = e.target;
    const tab = t.closest("[data-tab]");
    if (tab) { e.preventDefault(); state.tab = tab.getAttribute("data-tab"); render(); window.scrollTo(0, 0); return; }
    const op = t.closest("[data-open]");
    if (op) { const id = op.getAttribute("data-open"); state.open.has(id) ? state.open.delete(id) : state.open.add(id); render(); return; }
    if (t.closest("[data-more]")) { state.f.limit += 50; render(); return; }
    const del = t.closest("[data-del-draft]");
    if (del) { state.drafts.splice(Number(del.getAttribute("data-del-draft")), 1); jset(KEYS.draft, state.drafts); render(); return; }
    const a = t.closest("[data-act]");
    if (!a) return;
    const act = a.getAttribute("data-act");
    const val = (id) => (document.getElementById(id) || {}).value || "";
    if (act === "load-text") loadFromText(val("progText"));
    else if (act === "load-local") {
      const raw = jget("ahsen_yokdil_v3", null);
      if (!raw) return toast("Bu tarayıcıda uygulama verisi yok");
      state.progress = normalizeProgress(raw, "Bu cihazın tarayıcısı"); jset(KEYS.prog, state.progress); render();
    }
    else if (act === "clear-prog") { state.progress = null; localStorage.removeItem(KEYS.prog); render(); }
    else if (act === "dl-config") {
      const cfg = JSON.parse(JSON.stringify(CFG));
      cfg.personalNoteTitle = val("cfNoteTitle"); cfg.personalNote = val("cfNote");
      cfg.welcomeSubtitle = val("cfWelcome"); cfg.whatsNewText = val("cfNews"); cfg.whatsNewVersion = val("cfNewsV");
      cfg.dailyGoal = Number(val("cfGoal")) || 10; cfg.targetScore = Number(val("cfTarget")) || 75;
      if (cfg.personalNote !== CFG.personalNote || cfg.personalNoteTitle !== CFG.personalNoteTitle) cfg.noteVersion = new Date().toISOString().slice(0, 10) + "-" + Math.floor(Math.random() * 900 + 100);
      download("ahsen-config.js", buildConfigFile(cfg));
      toast("ahsen-config.js indirildi → js/data/ içine koy");
    }
    else if (act === "add-draft") {
      const opts = { A: val("dqA").trim(), B: val("dqB").trim(), C: val("dqC").trim(), D: val("dqD").trim(), E: val("dqE").trim() };
      const stem = val("dqStem").trim();
      if (!stem || Object.values(opts).some((x) => !x)) return toast("Soru kökü ve 5 şık da gerekli");
      const q = { id: "ahsen-" + Date.now(), sourceId: val("dqSrc"), num: allQuestions().length + state.drafts.length + 1, category: val("dqCat"), stem, options: opts, answer: val("dqAns"), hint: val("dqHint") || `Doğru cevap ${val("dqAns")}.` };
      const p = val("dqPassage").trim(); if (p) q.passage = p;
      state.drafts.push(q); jset(KEYS.draft, state.drafts); toast("Taslağa eklendi"); render();
    }
    else if (act === "dl-extra") { download("extra-pdfs.js", buildExtraFile()); toast("extra-pdfs.js indirildi → js/data/sets/ içine koy"); }
    else if (act === "clear-drafts") { if (confirm("Tüm taslaklar silinsin mi?")) { state.drafts = []; jset(KEYS.draft, []); render(); } }
    else if (act === "check-live") {
      try {
        const r = await fetch("sw.js?_=" + Date.now(), { cache: "no-store" });
        const txt = await r.text();
        const m = txt.match(/APP_VERSION\s*=\s*"([^"]+)"/);
        state.live = { ok: r.ok, msg: r.ok ? `Bu adreste yayında olan sürüm: ${m ? m[1] : "bilinmiyor"}` : `Sunucu yanıtı: ${r.status}` };
      } catch (err) { state.live = { ok: false, msg: "Ulaşılamadı: " + err.message }; }
      render();
    }
    else if (act === "lock") { sessionStorage.removeItem(KEYS.sess); render(); }
    else if (act === "reset-pin") { if (confirm("PIN silinsin ve yeniden belirlensin mi?")) { localStorage.removeItem(KEYS.pin); sessionStorage.removeItem(KEYS.sess); render(); } }
  });

  document.addEventListener("input", (e) => {
    const f = e.target.getAttribute && e.target.getAttribute("data-f");
    if (!f) return;
    state.f[f] = e.target.value; state.f.limit = 50;
    const pos = e.target.selectionStart;
    render();
    if (f === "text") { const el = document.querySelector('[data-f="text"]'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (x) {} } }
  });
  document.addEventListener("change", async (e) => {
    if (e.target.getAttribute && e.target.getAttribute("data-f") && e.target.tagName === "SELECT") { /* handled by input */ }
    if (e.target.id === "progFile") {
      const file = e.target.files[0]; if (file) loadFromText(await file.text());
    }
    if (e.target.id === "draftFile") {
      const st = document.getElementById("draftStatus");
      try {
        st.textContent = "Okunuyor...";
        const qs = await Y.PdfImporter.parseFiles(e.target.files, (m) => { st.textContent = m; });
        const known = new Set([...allQuestions().map((q) => q.id), ...state.drafts.map((q) => q.id)]);
        const fresh = qs.filter((q) => !known.has(q.id));
        state.drafts.push(...fresh); jset(KEYS.draft, state.drafts);
        toast(`${fresh.length} yeni soru taslağa eklendi`); render();
      } catch (err) { st.textContent = "Hata: " + err.message; }
    }
  });

  render();
})();
