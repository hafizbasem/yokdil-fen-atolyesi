window.Yokdil = window.Yokdil || {};

/**
 * Modular UI Builders — Shared Across All 3 Independent Device Shells
 */
window.Yokdil.Parts = (function () {
  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function timeGreeting(name) {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return `Günaydın ${name}`;
    if (h >= 12 && h < 18) return `Hoş geldin ${name}`;
    return `İyi akşamlar ${name}`;
  }

  function timeAtmosphere() {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return "Zihin en açık saatinde · sakin bir başlangıç";
    if (h >= 12 && h < 18) return "Güzel bir çalışma ritmi";
    return "Sakin bir akşam tekrarı";
  }

  function botanicalFlourishHtml() {
    return `
      <svg class="botanical-flourish" width="76" height="76" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M18 82 C36 62, 54 44, 82 18" />
        <path d="M44 56 C38 42, 46 30, 58 34 C54 46, 50 52, 44 56 Z" />
        <path d="M58 42 C72 38, 82 46, 76 58 C66 54, 62 48, 58 42 Z" />
        <path d="M32 68 C22 60, 22 48, 34 48 C36 56, 36 62, 32 68 Z" />
        <circle cx="82" cy="18" r="2.2" fill="currentColor" />
      </svg>
    `;
  }

  function sourceLinkHtml(url, label) {
    if (!url) return "";
    return `<a class="source-link" href="${esc(url)}" target="_blank" rel="noopener" data-external-link="1" title="Resmi kaynağı yeni sekmede aç">${esc(label || "Kaynak")} ↗</a>`;
  }

  // Wrap known YÖKDİL Fen words with tap-to-gloss spans ("Dokun-Anla")
  function glossifyText(escapedText) {
    const G = window.Yokdil.GLOSSARY || {};
    return escapedText.replace(/\b([A-Za-z][A-Za-z-]{3,})\b/g, (word) => {
      const low = word.toLowerCase();
      if (G[low]) {
        return `<span class="gloss-word" data-gloss="${low}" role="button" tabindex="0">${word}</span>`;
      }
      return word;
    });
  }

  // Apply "Bağlam Işığı" (Context Spotlight) when Hint Level >= 1
  function applySpotlight(htmlText, clues, active) {
    if (!active || !Array.isArray(clues) || !clues.length) return htmlText;
    let out = htmlText;
    clues.forEach(phrase => {
      if (!phrase || phrase.length < 3) return;
      const safeP = esc(phrase).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      // Match safely even when gloss spans are not yet applied (apply spotlight BEFORE glossify? Better: apply on plain escaped text then glossify segments!)
      const re = new RegExp(`(${safeP})`, "i");
      out = out.replace(re, `<mark class="ctx-spotlight">$1</mark>`);
    });
    return out;
  }

  function enrichProse(plainText, clues, spotlightOn) {
    let safe = esc(plainText);
    if (spotlightOn && clues && clues.length) {
      safe = applySpotlight(safe, clues, true);
      // Glossify only outside HTML tags
      return safe.replace(/(<[^>]+>)|([^<]+)/g, (_, tag, txt) => tag ? tag : glossifyText(txt));
    }
    return glossifyText(safe);
  }

  function stemHtml(q, state) {
    const rec = state.answers[q.id];
    const revealed = !state.examMode && Boolean(rec && rec.revealed);
    const spotlightOn = !state.examMode && ((state.clueLevel[q.id] || 0) >= 1 || revealed);
    const ansText = q.options[q.answer] || "";

    // Irrelevant Sentence (I)-(V) with editorial strike-through + flow bridge
    if (q.category === "Anlam Bozan" || /\(I\)[\s\S]+\(V\)/.test(q.stem)) {
      const romanMap = { A: "I", B: "II", C: "III", D: "IV", E: "V" };
      const order = ["I", "II", "III", "IV", "V"];
      const oddRoman = romanMap[q.answer];
      const oddIdx = order.indexOf(oddRoman);
      const parts = q.stem.split(/(?=\((?:I|II|III|IV|V)\)\s*)/g);
      if (parts.length >= 5) {
        const rendered = parts.map(part => {
          const m = part.match(/^\((I|II|III|IV|V)\)\s*([\s\S]*)$/);
          if (!m) return enrichProse(part, q.highlightClues, spotlightOn);
          const rNum = m[1];
          const isOdd = revealed && rNum === oddRoman;
          return `<span class="roman-sent${isOdd ? " is-odd" : ""}"><span class="roman-num">(${rNum})</span>${enrichProse(m[2], q.highlightClues, spotlightOn)}</span>`;
        }).join(" ");
        const bridge = revealed && oddIdx > 0 && oddIdx < 4
          ? `<div class="flow-bridge">Akış Köprüsü: <strong>(${order[oddIdx - 1]})</strong> ⟶ <strong>(${order[oddIdx + 1]})</strong> · (${oddRoman}) çıkarılınca paragraf kesintisiz bağlanır.</div>`
          : "";
        return rendered + bridge;
      }
    }

    // Blanks (----)
    const blankCount = (q.stem.match(/----/g) || []).length;
    if (blankCount > 0) {
      const showFilled = revealed && !state.gapToggled[q.id];
      let fills = [ansText];
      if (blankCount >= 2 && ansText.includes("/")) fills = ansText.split("/").map(s => s.trim());
      let idx = 0;
      const chunks = q.stem.split("----");
      return chunks.map((chunk, ci) => {
        const piece = enrichProse(chunk, q.highlightClues, spotlightOn);
        if (ci === chunks.length - 1) return piece;
        const val = fills[idx] || fills[0] || "";
        idx++;
        if (showFilled) {
          const isLong = val.length > 32;
          return `${piece}<span class="gap-slot filled${isLong ? " filled-long" : ""}" data-toggle-gap="${q.id}" title="Boşluğu tekrar görmek için dokunun">${esc(val)}</span>`;
        }
        return `${piece}<span class="gap-slot"${revealed ? ` data-toggle-gap="${q.id}" style="cursor:pointer"` : ""}>&nbsp;&nbsp;&nbsp;&nbsp;</span>`;
      }).join("");
    }

    return enrichProse(q.stem, q.highlightClues, spotlightOn);
  }

  function passageHtml(q, state) {
    if (!q.passage) return "";
    const rec = state.answers[q.id];
    const revealed = !state.examMode && Boolean(rec && rec.revealed);
    const hlSet = new Set(state.highlights[q.id] || []);
    const G = window.Yokdil.GLOSSARY || {};

    // Split keeping Cloze markers (1)---- intact, allowing both Dokun-Anla gloss & pastel highlight!
    let wIdx = 0;
    const tokens = q.passage.split(/(\(\d{1,2}\)----|\s+)/g);
    const html = tokens.map(tok => {
      if (!tok) return "";
      if (/^\s+$/.test(tok)) return tok.includes("\n") ? "<br/>" : " ";
      const cm = tok.match(/^\((\d{1,2})\)----$/);
      if (cm) {
        const n = Number(cm[1]);
        const isCurrent = q.clozeBlank ? n === q.clozeBlank : n === q.num;
        if (isCurrent && revealed && !state.gapToggled[q.id]) {
          return `<span class="cloze-marker filled" data-toggle-gap="${q.id}">(${n}) ${esc(q.options[q.answer] || "")}</span>`;
        }
        if (isCurrent) return `<span class="cloze-marker active">(${n}) ----</span>`;
        return `<span class="cloze-marker">(${n}) ----</span>`;
      }
      const curIdx = wIdx++;
      const cleanWord = tok.replace(/[^A-Za-z-]/g, "").toLowerCase();
      const hasGloss = Boolean(G[cleanWord]);
      const isHl = hlSet.has(curIdx);
      const cls = `p-tok${hasGloss ? " gloss-word" : ""}${isHl ? " p-hl" : ""}`;
      return `<span class="${cls}" data-ptok-qid="${q.id}" data-ptok-idx="${curIdx}"${hasGloss ? ` data-gloss="${cleanWord}"` : ""}>${esc(tok)}</span>`;
    }).join("");

    return `
      <div class="passage-box">
        <div class="passage-head">
          <span class="passage-label">${q.category === "Cloze Test" ? "Cloze Test Parçası" : "Okuma Parçası"}</span>
          <span class="passage-tip">Kelimeye dokun: Anlam · Çift dokun: Vurgula</span>
        </div>
        <div class="passage-text">${html}</div>
      </div>
    `;
  }

  function optionsHtml(q, state) {
    const rec = state.answers[q.id];
    const inExam = state.examMode && !state.examFinished;
    const examChosen = inExam ? state.examChoices[q.id] : null;
    const revealed = !inExam && Boolean(rec && rec.revealed);
    const elimList = state.eliminated[q.id] || [];
    const keys = ["A", "B", "C", "D", "E"].filter(k => q.options[k] !== undefined);

    return `<div class="options-list">${keys.map(k => {
      const isExamPicked = inExam && examChosen === k;
      const isCorrect = revealed && k === q.answer;
      const isWrong = revealed && rec.chosen === k && k !== q.answer;
      const isDimmed = revealed && !isCorrect && !isWrong;
      const isElim = !revealed && elimList.includes(k);

      let cls = "option-row";
      if (revealed) cls += " locked";
      if (isExamPicked) cls += " is-exam-picked";
      if (isCorrect) cls += " is-correct";
      else if (isWrong) cls += " is-wrong";
      else if (isDimmed) cls += " is-dimmed";
      if (isElim) cls += " eliminated";

      let keyInner = k;
      if (isCorrect) {
        keyInner = `<svg class="svg-stroke" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>`;
      } else if (isWrong) {
        keyInner = `<svg class="svg-stroke" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6l-12 12"/></svg>`;
      }

      const verdict = isCorrect
        ? `<span class="opt-verdict ok">Doğru</span>`
        : isWrong ? `<span class="opt-verdict err">Yanlış</span>`
        : isExamPicked ? `<span class="opt-verdict exam">Seçildi</span>` : "";

      return `
        <div class="${cls}" role="button" tabindex="${revealed ? -1 : 0}" data-qid="${q.id}" data-opt="${k}">
          <span class="opt-key">${keyInner}</span>
          <span class="opt-text">${esc(q.options[k])}</span>
          ${verdict}
          <button type="button" class="opt-elim-btn" data-elim-qid="${q.id}" data-elim-opt="${k}" title="${isElim ? "Elemeyi kaldır" : "Şıkkı ele (veya sola kaydır)"}">${isElim ? "↺" : "—"}</button>
        </div>
      `;
    }).join("")}</div>`;
  }

  function clueHtml(q, state) {
    if (state.examMode) return "";
    const rec = state.answers[q.id];
    const lvl = state.clueLevel[q.id] || 0;
    if ((rec && rec.revealed) || lvl === 0) return "";
    return `
      <div class="clue-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
          <span class="clue-tag">✨ Bağlam Işığı &amp; İpucu (${lvl}/2)</span>
          ${lvl === 1 ? `<button type="button" class="btn sm rose" data-clue-qid="${q.id}">50/50 · 2 Şık Ele</button>` : `<span class="tag osym">2 Yanlış Şık Elendi</span>`}
        </div>
        <div>${esc(q.clue || "Cümledeki anahtar bağlaç ve zaman uyumuna dikkat et.")}</div>
      </div>
    `;
  }

  function extractKeyVocab(q) {
    const G = window.Yokdil.GLOSSARY || {};
    const found = [];
    const seen = new Set();
    const corpus = `${q.options[q.answer] || ""} ${q.stem || ""}`;
    for (const m of corpus.matchAll(/\b([A-Za-z][A-Za-z-]{4,})\b/g)) {
      const low = m[1].toLowerCase();
      if (G[low] && !seen.has(low)) {
        seen.add(low);
        found.push({ en: low, tr: G[low][0], pos: G[low][1] });
        if (found.length >= 4) break;
      }
    }
    return found;
  }

  function solutionHtml(q, state) {
    if (state.examMode && !state.examFinished) return "";
    const rec = state.answers[q.id];
    if (!rec || !rec.revealed) return "";
    const collapsed = Boolean(state.collapsedHints[q.id]);
    const allOpen = Boolean(state.allReasonsOpen[q.id]);
    const trOpen = Boolean(state.translationOpen[q.id]);
    const reasons = q.optionReasons || null;
    const isWrong = rec.status === "err" && rec.chosen;
    const keyVocab = extractKeyVocab(q);
    const savedSet = new Set((state.vocabDeck || []).map(x => x.en.toLowerCase()));

    const topicMap = { zitlik: "Zıtlık Bağlaçları", kosul: "Koşul & Zaman", "neden-sonuc": "Neden–Sonuç", edatlar: "Fen Edatları", taktikler: "Çözüm Taktikleri" };
    const topicTitle = topicMap[q.grammarTopic] || "Cep Rehberi";

    const wrongBlock = isWrong ? `
      <div class="reason-callout wrong">
        <span class="reason-callout-title">Neden ${rec.chosen} Şıkkı Yanlış?</span>
        <div>${reasons && reasons[rec.chosen] ? esc(reasons[rec.chosen]) : `Seçtiğiniz <strong>${rec.chosen}</strong> bağlamla örtüşmemektedir.`}</div>
      </div>
    ` : "";

    const rightBlock = `
      <div class="reason-callout right">
        <span class="reason-callout-title">Neden ${q.answer} Şıkkı Doğru?</span>
        <div>${reasons && reasons[q.answer] ? esc(reasons[q.answer]) : (q.hint || `Doğru cevap <strong>${q.answer}</strong>.`)}</div>
      </div>
    `;

    const trBlock = q.turkishTranslation && trOpen ? `
      <div class="tr-box">
        <span class="tr-box-label">Tam Türkçe Çeviri</span>
        <div>${esc(q.turkishTranslation)}</div>
      </div>
    ` : "";

    const keys = ["A", "B", "C", "D", "E"].filter(k => q.options[k] !== undefined);
    const allList = reasons && allOpen ? `
      <div class="all-reasons-list">
        ${keys.map(k => {
          const cls = k === q.answer ? " is-ans" : (k === rec.chosen ? " is-picked-wrong" : "");
          return `<div class="reason-item${cls}"><span class="reason-letter">${k}</span><div><strong>${esc(q.options[k])}</strong> — ${esc(reasons[k] || "")}</div></div>`;
        }).join("")}
      </div>
    ` : "";

    const vocabStrip = keyVocab.length ? `
      <div class="key-vocab-strip">
        <span class="kv-lbl">Anahtar Kelimeler (Dokun &amp; Deftere Ekle):</span>
        <div class="kv-pills">
          ${keyVocab.map(v => {
            const isSaved = savedSet.has(v.en);
            return `<button type="button" class="kv-pill${isSaved ? " saved" : ""}" data-save-vocab="${esc(v.en)}" data-save-tr="${esc(v.tr)}" data-save-pos="${esc(v.pos)}"><b>${esc(v.en)}</b> · ${esc(v.tr)} ${isSaved ? "✓" : "+"}</button>`;
          }).join("")}
        </div>
      </div>
    ` : "";

    return `
      <div class="solution-box${collapsed ? " collapsed" : ""}">
        <div class="solution-head" data-toggle-hint="${q.id}">
          <span class="solution-title" style="color:${isWrong ? "var(--err)" : "var(--ok)"}">
            ${isWrong ? `SEÇİMİNİZ: ${rec.chosen} (YANLIŞ) · DOĞRU: ${q.answer}` : `DOĞRU CEVAP: ${q.answer} · Çözüm Analizi`}
          </span>
          <span style="font-family:var(--font-mono); font-size:0.71rem; color:var(--ink-muted)">${collapsed ? "Göster +" : "Gizle −"}</span>
        </div>
        <div class="solution-body">
          <div class="reason-stack">
            ${wrongBlock}
            ${rightBlock}
            <div style="display:flex; gap:7px; flex-wrap:wrap; align-items:center;">
              ${reasons ? `<button type="button" class="all-reasons-toggle" data-toggle-all-reasons="${q.id}">${allOpen ? "A–E Analizi Gizle −" : "Tüm Şıklar (A–E) +"}</button>` : ""}
              ${q.turkishTranslation ? `<button type="button" class="all-reasons-toggle" data-toggle-tr="${q.id}">${trOpen ? "Çeviriyi Gizle" : "Türkçe Çeviri"}</button>` : ""}
              <button type="button" class="all-reasons-toggle" data-open-guide="${esc(q.grammarTopic || "taktikler")}">📖 ${esc(topicTitle)}</button>
            </div>
            ${trBlock}
            ${allList}
            ${vocabStrip}
          </div>
        </div>
      </div>
    `;
  }

  function noteBoxHtml(q, state) {
    const val = state.notes[q.id] || "";
    return `
      <div class="personal-note-wrap">
        <label class="pn-label" for="note_${esc(q.id)}">✎ Kendi Notum</label>
        <input type="text" id="note_${esc(q.id)}" class="pn-input" data-note-qid="${q.id}" value="${esc(val)}" placeholder="Bu soruyla ilgili kısa notunu yaz (otomatik kaydedilir)..." />
      </div>
    `;
  }

  function scratchToolbarHtml(state) {
    if (!state.scratchOn) return "";
    const pens = window.Yokdil.Scratchpad.PENS;
    return `
      <div class="scratch-bar">
        <span style="font-family:var(--font-mono); font-size:0.68rem; color:var(--rose); font-weight:700;">KALEM AÇIK</span>
        <div style="display:flex; gap:5px; align-items:center;">
          ${pens.map(p => `<button type="button" class="pen-dot${state.scratchPen === p.id ? " active" : ""}" data-set-pen="${p.id}" style="--dot:${p.color}" title="${p.label}"></button>`).join("")}
        </div>
        <div style="display:flex; gap:5px; margin-left:auto;">
          <button type="button" class="btn sm" data-scratch-act="undo">Geri Al</button>
          <button type="button" class="btn sm" data-scratch-act="clear">Temizle</button>
          <button type="button" class="btn sm primary" data-action="toggle-scratch">Bitti</button>
        </div>
      </div>
    `;
  }

  function statusStampHtml(q, state) {
    if (state.examMode && !state.examFinished) {
      return state.examChoices[q.id] ? `<span class="status-stamp peek">İşaretli · ${state.examChoices[q.id]}</span>` : `<span class="tag">Deneme</span>`;
    }
    const rec = state.answers[q.id];
    if (!rec || !rec.revealed) return "";
    if (rec.status === "ok") return `<span class="status-stamp ok">Doğru · ${q.answer}</span>`;
    if (rec.status === "err") return `<span class="status-stamp err">Yanlış · Doğrusu ${q.answer}</span>`;
    return `<span class="status-stamp peek">Cevap · ${q.answer}</span>`;
  }

  function gaugeRingHtml(pct, small) {
    const r = 44;
    const circ = 2 * Math.PI * r;
    const off = circ - (circ * pct) / 100;
    return `
      <div class="ring-wrap${small ? " sm" : ""}">
        <svg viewBox="0 0 104 104">
          <circle class="ring-track" cx="52" cy="52" r="${r}" />
          <circle class="ring-value" cx="52" cy="52" r="${r}" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" />
        </svg>
        <div class="ring-center">
          <span class="ring-pct">%${pct}</span>
          <span class="ring-lbl">Başarı</span>
        </div>
      </div>
    `;
  }

  function dailyRhythmHtml(store) {
    const days = store.getLast7Days();
    const today = store.getTodayCount();
    const goal = (window.Yokdil.AHSEN_CONFIG && window.Yokdil.AHSEN_CONFIG.dailyGoal) || 10;
    const pct = Math.min(100, Math.round((today / goal) * 100));
    return `
      <div class="rhythm-card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span style="font-weight:700; font-size:0.84rem;">Bugünkü Hedef · ${today}/${goal} soru</span>
          <span style="font-family:var(--font-mono); font-size:0.72rem; color:${today >= goal ? "var(--ok)" : "var(--rose)"}; font-weight:700;">${today >= goal ? "Tamamlandı ✓" : `%${pct}`}</span>
        </div>
        <div class="src-prog-bar"><div class="src-prog-fill" style="width:${pct}%"></div></div>
        <div class="week-dots">
          ${days.map(d => `
            <div class="wday${d.isToday ? " today" : ""}${d.hit ? " hit" : (d.count > 0 ? " partial" : "")}">
              <span class="wday-dot">${d.count > 0 ? d.count : ""}</span>
              <span class="wday-lbl">${d.label}</span>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function vocabNotebookHtml(store) {
    const deck = store.state.vocabDeck || [];
    const radioOn = window.Yokdil.Haptics.isRadioActive();
    if (!deck.length) {
      return `<div class="panel-box" style="text-align:center; padding:28px 16px;">
        <h3 style="font-family:var(--font-serif); font-size:1.5rem; margin:0 0 6px; font-weight:400;">Kelime Defterin Henüz Boş</h3>
        <p style="margin:0; font-size:0.84rem; color:var(--ink-muted);">Sorulardaki altı noktalı İngilizce kelimelere dokunup <strong>+ Deftere Ekle</strong> dediğinde burada flashcard olarak birikir.</p>
      </div>`;
    }
    return `
      <div class="panel-box" style="display:flex; flex-direction:column; gap:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div>
            <div style="font-family:var(--font-serif); font-size:1.45rem;">Kelime Defterim (${deck.length})</div>
            <div style="font-size:0.76rem; color:var(--ink-muted);">Kartlara dokunup çevir, kulaklıkla sesli dinle.</div>
          </div>
          <button type="button" class="btn sm ${radioOn ? "danger" : "rose"}" data-action="toggle-vocab-radio">
            ${radioOn ? "⏹ Dinlemeyi Durdur" : "🎧 Sesli Tekrar"}
          </button>
        </div>
        <div class="flashcard-grid">
          ${deck.map(item => `
            <div class="flashcard" data-flip-card="1">
              <div class="fc-top">
                <span class="tag">${esc(item.pos || "terim")}</span>
                <div style="display:flex; gap:4px;">
                  <button type="button" class="btn icon-only sm" data-speak-en="${esc(item.en)}" title="Telaffuz et">🔊</button>
                  <button type="button" class="btn icon-only sm" data-del-vocab="${esc(item.en)}" title="Kaldır">✕</button>
                </div>
              </div>
              <div class="fc-en">${esc(item.en)}</div>
              <div class="fc-tr">${esc(item.tr)}</div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  function grammarGuideHtml(activeTopicId) {
    const sections = window.Yokdil.GRAMMAR_GUIDE || [];
    return `
      <div style="display:flex; flex-direction:column; gap:12px;">
        ${sections.map(sec => `
          <article class="panel-box${activeTopicId === sec.id ? " guide-focus" : ""}" id="guide_${sec.id}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
              <h3 style="font-family:var(--font-serif); font-size:1.38rem; margin:0; font-weight:400;">${esc(sec.title)}</h3>
              <span class="tag exam-tag">${esc(sec.badge)}</span>
            </div>
            <p style="margin:0 0 10px; font-size:0.82rem; color:var(--ink-soft);">${esc(sec.summary)}</p>
            <div class="guide-table">
              ${sec.rows.map(r => `
                <div class="guide-row">
                  <div><strong style="color:var(--accent);">${esc(r.expr)}</strong> <span class="tag" style="margin-left:4px;">${esc(r.rule)}</span></div>
                  <div style="font-size:0.82rem; color:var(--ink-soft);">${esc(r.tr)}</div>
                </div>
              `).join("")}
            </div>
          </article>
        `).join("")}
      </div>
    `;
  }

  function examTrendHtml(exams, target) {
    if (!Array.isArray(exams) || !exams.length) return "";
    const chrono = exams.slice(0, 12).reverse();
    const w = 320, h = 84, pad = 12;
    const pts = chrono.map((e, i) => {
      const x = chrono.length === 1 ? w / 2 : pad + (i / (chrono.length - 1)) * (w - pad * 2);
      const y = h - pad - ((Math.max(0, Math.min(100, e.score || 0)) / 100) * (h - pad * 2));
      return { x: +x.toFixed(1), y: +y.toFixed(1), e };
    });
    const ty = (h - pad - ((Math.min(100, target || 75) / 100) * (h - pad * 2))).toFixed(1);
    const poly = pts.map(p => `${p.x},${p.y}`).join(" ");
    return `
      <div style="border-top:1px solid var(--border); padding-top:12px; display:flex; flex-direction:column; gap:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong style="font-size:0.84rem;">Deneme Puanı Gelişimin (Son ${chrono.length})</strong>
          <span style="font-family:var(--font-mono); font-size:0.7rem; color:var(--rose);">Hedef çizgisi: ${target || 75}</span>
        </div>
        <svg viewBox="0 0 ${w} ${h}" style="width:100%; max-height:92px; background:var(--bg); border:1px solid var(--border); border-radius:10px;">
          <line x1="${pad}" y1="${ty}" x2="${w - pad}" y2="${ty}" stroke="var(--rose)" stroke-dasharray="4 4" stroke-width="1" opacity="0.6" />
          ${pts.length > 1 ? `<polyline fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />` : ""}
          ${pts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="3.8" fill="var(--ok)" stroke="var(--surface)" stroke-width="1.5"><title>${esc(p.e.sourceLabel)}: ${p.e.score} puan</title></circle>`).join("")}
        </svg>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${exams.slice(0, 4).map(e => `<span class="tag">${esc(e.sourceLabel)} · <strong>${e.score}</strong> puan (${e.ok}/${e.total})</span>`).join("")}
        </div>
      </div>
    `;
  }

  function summaryPanelHtml(store, includeBackBtn) {
    const state = store.state;
    const list = store.getFilteredQuestions();
    const stats = store.getStats(list);
    const mistakeCount = Object.keys(state.mistakeBox || {}).length;
    const target = (window.Yokdil.AHSEN_CONFIG && window.Yokdil.AHSEN_CONFIG.targetScore) || 75;

    const catsHtml = Object.entries(stats.byCat).map(([cat, d]) => {
      const cp = d.total ? Math.round((d.ok / d.total) * 100) : 0;
      const tInfo = state.catTimes[cat];
      const avgSec = tInfo && tInfo.count ? Math.round(tInfo.totalSec / tInfo.count) : null;
      return `
        <div class="cat-item">
          <div class="cat-item-head">
            <span>${esc(cat)}</span>
            <span style="font-family:var(--font-mono); color:var(--ink-muted)">${d.ok}/${d.total}${avgSec ? ` · ${avgSec}sn` : ""}</span>
          </div>
          <div class="cat-bar"><div class="cat-bar-fill" style="width:${cp}%"></div></div>
        </div>
      `;
    }).join("");

    return `
      <section class="panel-box" style="display:flex; flex-direction:column; gap:16px;">
        <div style="display:flex; align-items:center; gap:20px; flex-wrap:wrap; padding-bottom:14px; border-bottom:1px solid var(--border);">
          ${gaugeRingHtml(stats.pct, false)}
          <div style="flex:1; min-width:190px;">
            <h2 style="font-family:var(--font-serif); font-size:1.8rem; margin:0 0 4px; font-weight:400;">Çalışma Karnesi</h2>
            <p style="margin:0 0 10px; color:var(--ink-soft); font-size:0.86rem;">Tahmini YÖKDİL Puanı: <strong>${stats.estYokdil}</strong> / 100 (Hedef: ${target}) · Hız standardı: 135 sn/soru</p>
            <div style="display:flex; gap:8px; flex-wrap:wrap; font-family:var(--font-mono); font-size:0.75rem;">
              <span class="tag osym">${stats.ok} Doğru</span>
              <span class="tag" style="color:var(--err); background:var(--err-bg); border-color:var(--err-border);">${stats.err} Yanlış</span>
              <span class="tag">${mistakeCount} Tekrar Kutusunda</span>
              <span class="tag" data-timer-display>${store.formatTime(state.elapsedSec)}</span>
            </div>
          </div>
        </div>
        <div class="cat-grid">${catsHtml}</div>
        ${examTrendHtml(state.examHistory, target)}
        <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:space-between;">
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${includeBackBtn ? `<button class="btn primary" data-action="close-summary">Sorulara Dön</button>` : ""}
            <button class="btn rose" data-action="start-weakest">En Zayıf Konudan 5 Soru</button>
            ${mistakeCount > 0 ? `<button class="btn danger" data-action="retry-wrong">Tekrar Kutusu (${mistakeCount})</button>` : ""}
          </div>
          <button class="btn" data-action="reset-all">Sıfırla</button>
        </div>
      </section>
    `;
  }

  function themeFontControlsHtml(state) {
    const themes = [
      { id: "paper", lbl: "Gül" },
      { id: "lavender", lbl: "Lavanta" },
      { id: "ink", lbl: "Gece" }
    ];
    const fonts = [
      { id: "sm", lbl: "A−" },
      { id: "md", lbl: "A" },
      { id: "lg", lbl: "A+" }
    ];
    return `
      <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
        <div class="device-switcher" role="group" aria-label="Tema seçici">
          ${themes.map(t => `<button type="button" class="${state.theme === t.id ? "active" : ""}" data-set-theme="${t.id}">${t.lbl}</button>`).join("")}
        </div>
        <div class="device-switcher" role="group" aria-label="Yazı boyutu">
          ${fonts.map(f => `<button type="button" class="${state.fontScale === f.id ? "active" : ""}" data-set-font="${f.id}">${f.lbl}</button>`).join("")}
        </div>
      </div>
    `;
  }

  function deviceSwitcherHtml(state) {
    const opts = [
      { id: "auto", lbl: "Oto" },
      { id: "mobile", lbl: "Mobil" },
      { id: "tablet", lbl: "Tablet" },
      { id: "desktop", lbl: "PC" }
    ];
    return `
      <div class="device-switcher" role="group" aria-label="Cihaz görünümü seçici">
        ${opts.map(o => `<button type="button" class="${state.deviceOverride === o.id ? "active" : ""}" data-set-device="${o.id}">${o.lbl}</button>`).join("")}
      </div>
    `;
  }

  function customMissionCardHtml() {
    const cfg = window.Yokdil.AHSEN_CONFIG || {};
    const maint = cfg.maintenanceMode ? `
      <div class="whatsnew-pill" style="border-color:var(--accent); background:var(--accent-soft);">
        <div><strong>✨ Basem'den Duyuru:</strong> ${esc(cfg.maintenanceMessage || "Yeni sorular ekleniyor, birkaç dakika içinde güncellenecek.")}</div>
      </div>
    ` : "";
    const m = cfg.customMission;
    const mission = (m && m.active) ? `
      <section class="panel-box" style="border:1.5px solid var(--rose); background:linear-gradient(135deg, var(--rose-soft), var(--surface)); display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
        <div style="min-width:0; flex:1;">
          <div style="font-family:var(--font-mono); font-size:0.67rem; text-transform:uppercase; color:var(--rose); font-weight:700; letter-spacing:0.06em;">✨ Basem'den Özel Görev</div>
          <div style="font-family:var(--font-serif); font-size:1.38rem; line-height:1.15; margin:2px 0;">${esc(m.title || "Bugünkü Özel Çalışma")}</div>
          ${m.message ? `<div style="font-size:0.81rem; color:var(--ink-soft); line-height:1.48;">${esc(m.message)}</div>` : ""}
        </div>
        <button type="button" class="btn primary" data-action="start-mission">Göreve Başla →</button>
      </section>
    ` : "";
    return maint + mission;
  }

  return {
    esc, timeGreeting, timeAtmosphere, botanicalFlourishHtml, sourceLinkHtml,
    stemHtml, passageHtml, optionsHtml, clueHtml, solutionHtml, noteBoxHtml,
    scratchToolbarHtml, statusStampHtml, gaugeRingHtml, dailyRhythmHtml,
    vocabNotebookHtml, grammarGuideHtml, summaryPanelHtml, themeFontControlsHtml,
    deviceSwitcherHtml, customMissionCardHtml
  };
})();
