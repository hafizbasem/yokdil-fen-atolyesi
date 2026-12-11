window.Yokdil = window.Yokdil || {};

window.Yokdil.Parts = (function () {
  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function defaultClue(q) {
    if (q.clue) return q.clue;
    if (q.category === "Kelime & Dilbilgisi") return "Boşluğun önündeki ve sonrasındaki ipucu sözcüklere, zaman uyumuna ve olumlu/olumsuz anlama odaklan.";
    if (q.category === "Cümle Tamamlama") return "Bağlacın yönüne (zıtlık / neden-sonuç) ve iki yarı arasındaki zamir uyumuna bak.";
    if (q.category === "Çeviri") return "Önce özne-yüklem eşleşmesini, ardından bağlaç ve zaman kipini kontrol ederek şıkları ele.";
    if (q.category === "Paragraf Tamamlama") return "Boşluktan hemen önceki ve sonraki cümlelerdeki gönderme zamirlerine (this, these, however, thus) dikkat et.";
    if (q.category === "Anlam Bozan") return "Zamirlerin ve 'for example / this' ifadelerinin hemen önceki cümleye bağlanıp bağlanmadığını kontrol et.";
    return "Parçadaki anahtar ifadeleri tarayıp aşırı genelleme yapan veya metinle çelişen şıkları ele.";
  }

  function stemHtml(q, state) {
    const rec = state.answers[q.id];
    const revealed = Boolean(rec && rec.revealed);
    const ansText = q.options[q.answer] || "";

    if (q.category === "Anlam Bozan" || /\(I\)[\s\S]+\(V\)/.test(q.stem)) {
      const romanMap = { A: "I", B: "II", C: "III", D: "IV", E: "V" };
      const oddRoman = romanMap[q.answer];
      const parts = q.stem.split(/(?=\((?:I|II|III|IV|V)\)\s*)/g);
      if (parts.length >= 5) {
        return parts.map(part => {
          const m = part.match(/^\((I|II|III|IV|V)\)\s*([\s\S]*)$/);
          if (!m) return esc(part);
          const isOdd = revealed && m[1] === oddRoman;
          return `<span class="roman-sent${isOdd ? " is-odd" : ""}"><span class="roman-num">(${m[1]})</span>${esc(m[2])}</span>`;
        }).join(" ");
      }
    }

    const blankCount = (q.stem.match(/----/g) || []).length;
    if (blankCount > 0) {
      const showFilled = revealed && !state.gapToggled[q.id];
      let fills = [ansText];
      if (blankCount >= 2 && ansText.includes("/")) fills = ansText.split("/").map(s => s.trim());
      let idx = 0;
      return esc(q.stem).replace(/----/g, () => {
        const val = fills[idx] || fills[0] || "";
        idx++;
        if (showFilled) {
          const isLong = val.length > 32;
          return `<span class="gap-slot filled${isLong ? " filled-long" : ""}" data-toggle-gap="${q.id}" title="Boşluğu tekrar görmek için dokunun">${esc(val)}</span>`;
        }
        return `<span class="gap-slot"${revealed ? ` data-toggle-gap="${q.id}" style="cursor:pointer"` : ""}>&nbsp;&nbsp;&nbsp;&nbsp;</span>`;
      });
    }
    return esc(q.stem);
  }

  function passageHtml(q, state) {
    if (!q.passage) return "";
    const rec = state.answers[q.id];
    const revealed = Boolean(rec && rec.revealed);
    let safe = esc(q.passage).replace(/\n/g, "<br/>");
    safe = safe.replace(/\((\d{1,2})\)----/g, (_, numStr) => {
      const n = Number(numStr);
      const isCurrent = q.clozeBlank ? n === q.clozeBlank : n === q.num;
      if (isCurrent && revealed && !state.gapToggled[q.id]) {
        return `<span class="cloze-marker filled" data-toggle-gap="${q.id}" title="Boşluğu tekrar görmek için dokunun">(${n}) ${esc(q.options[q.answer] || "")}</span>`;
      }
      if (isCurrent) {
        return `<span class="cloze-marker active"${revealed ? ` data-toggle-gap="${q.id}" style="cursor:pointer"` : ""}>(${n}) ----</span>`;
      }
      return `<span class="cloze-marker">(${n}) ----</span>`;
    });
    return `
      <div class="passage-box">
        <span class="passage-label">${q.category === "Cloze Test" ? "Cloze Test Parçası" : "Okuma Parçası"}</span>
        <div>${safe}</div>
      </div>
    `;
  }

  function optionsHtml(q, state) {
    const rec = state.answers[q.id];
    const revealed = Boolean(rec && rec.revealed);
    const elimList = state.eliminated[q.id] || [];
    const keys = ["A", "B", "C", "D", "E"].filter(k => q.options[k] !== undefined);

    return `<div class="options-list">${keys.map(k => {
      const isCorrect = revealed && k === q.answer;
      const isWrong = revealed && rec.chosen === k && k !== q.answer;
      const isDimmed = revealed && !isCorrect && !isWrong;
      const isElim = !revealed && elimList.includes(k);

      let cls = "option-row";
      if (revealed) cls += " locked";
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
        : isWrong ? `<span class="opt-verdict err">Yanlış</span>` : "";

      return `
        <div class="${cls}" role="button" tabindex="${revealed ? -1 : 0}" data-qid="${q.id}" data-opt="${k}">
          <span class="opt-key">${keyInner}</span>
          <span class="opt-text">${esc(q.options[k])}</span>
          ${verdict}
          <button type="button" class="opt-elim-btn" data-elim-qid="${q.id}" data-elim-opt="${k}" title="${isElim ? "Elemeyi kaldır" : "Şıkkı ele"}">${isElim ? "↺" : "—"}</button>
        </div>
      `;
    }).join("")}</div>`;
  }

  function clueHtml(q, state) {
    const rec = state.answers[q.id];
    if ((rec && rec.revealed) || !state.cluesOpen[q.id]) return "";
    return `
      <div class="clue-card">
        <div class="clue-tag">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/><path d="M9 21h6"/></svg>
          İpucu (Cevabı Göstermeden)
        </div>
        <div>${esc(defaultClue(q))}</div>
      </div>
    `;
  }

  function solutionHtml(q, state) {
    const rec = state.answers[q.id];
    if (!rec || !rec.revealed) return "";
    const collapsed = Boolean(state.collapsedHints[q.id]);
    const allOpen = Boolean(state.allReasonsOpen[q.id]);
    const reasons = q.optionReasons || null;
    const isWrong = rec.status === "err" && rec.chosen;

    const wrongBlock = isWrong ? `
      <div class="reason-callout wrong">
        <span class="reason-callout-title">Neden ${rec.chosen} Şıkkı Yanlış?</span>
        <div>${reasons && reasons[rec.chosen]
          ? esc(reasons[rec.chosen])
          : `Seçtiğiniz <strong>${rec.chosen}</strong> (${esc(q.options[rec.chosen] || "")}) bağlam ve yapı açısından cümleyle örtüşmemektedir.`}</div>
      </div>
    ` : "";

    const rightBlock = `
      <div class="reason-callout right">
        <span class="reason-callout-title">Neden ${q.answer} Şıkkı Doğru?</span>
        <div>${reasons && reasons[q.answer]
          ? esc(reasons[q.answer])
          : (q.hint || `Resmi cevap anahtarına göre doğru seçenek <strong>${q.answer}</strong> şıkkıdır.`)}</div>
      </div>
    `;

    const keys = ["A", "B", "C", "D", "E"].filter(k => q.options[k] !== undefined);
    const allList = reasons && allOpen ? `
      <div class="all-reasons-list">
        ${keys.map(k => {
          const cls = k === q.answer ? " is-ans" : (k === rec.chosen ? " is-picked-wrong" : "");
          return `
            <div class="reason-item${cls}">
              <span class="reason-letter">${k}</span>
              <div><strong>${esc(q.options[k])}</strong> — ${esc(reasons[k] || "")}</div>
            </div>
          `;
        }).join("")}
      </div>
    ` : "";

    const toggleAllBtn = reasons ? `
      <button type="button" class="all-reasons-toggle" data-toggle-all-reasons="${q.id}">
        ${allOpen ? "A–E Şık Analizini Gizle −" : "Diğer Şıklar Neden Yanlış? (A–E Analizi) +"}
      </button>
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
            ${toggleAllBtn}
            ${allList}
          </div>
        </div>
      </div>
    `;
  }

  function statusStampHtml(q, state) {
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

  function summaryPanelHtml(stats, state, includeBackBtn) {
    const catsHtml = Object.entries(stats.byCat).map(([cat, d]) => {
      const cp = d.total ? Math.round((d.ok / d.total) * 100) : 0;
      return `
        <div class="cat-item">
          <div class="cat-item-head">
            <span>${esc(cat)}</span>
            <span style="font-family:var(--font-mono); color:var(--ink-muted)">${d.ok}/${d.total}</span>
          </div>
          <div class="cat-bar"><div class="cat-bar-fill" style="width:${cp}%"></div></div>
        </div>
      `;
    }).join("");

    return `
      <section style="background:var(--surface); border:1px solid var(--border); border-radius:var(--radius); padding:22px; box-shadow:var(--shadow-card); display:flex; flex-direction:column; gap:18px;">
        <div style="display:flex; align-items:center; gap:22px; flex-wrap:wrap; padding-bottom:16px; border-bottom:1px solid var(--border);">
          ${gaugeRingHtml(stats.pct, false)}
          <div style="flex:1; min-width:200px;">
            <h2 style="font-family:var(--font-serif); font-size:1.85rem; margin:0 0 4px; font-weight:400;">Çalışma Özeti</h2>
            <p style="margin:0 0 12px; color:var(--ink-soft); font-size:0.88rem;">${stats.total} sorudan ${stats.done} tanesi incelendi.</p>
            <div style="display:flex; gap:10px; flex-wrap:wrap; font-family:var(--font-mono); font-size:0.78rem;">
              <span class="tag osym">${stats.ok} Doğru</span>
              <span class="tag" style="color:var(--err); background:var(--err-bg); border-color:var(--err-border);">${stats.err} Yanlış</span>
              <span class="tag">${stats.peek} Bakılan</span>
              <span class="tag" data-timer-display>${window.Yokdil.Store.formatTime(state.elapsedSec)}</span>
            </div>
          </div>
        </div>
        <div class="cat-grid">${catsHtml}</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:space-between;">
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${includeBackBtn ? `<button class="btn primary" data-action="close-summary">Sorulara Dön</button>` : ""}
            ${stats.err > 0 ? `<button class="btn danger" data-action="retry-wrong">Sadece Yanlışları Tekrar Çöz (${stats.err})</button>` : ""}
          </div>
          <button class="btn" data-action="reset-all">Tümünü Sıfırla</button>
        </div>
      </section>
    `;
  }

  function deviceSwitcherHtml(state) {
    const opts = [
      { id: "auto", lbl: "Oto" },
      { id: "desktop", lbl: "PC" },
      { id: "tablet", lbl: "Tablet" },
      { id: "mobile", lbl: "Mobil" }
    ];
    return `
      <div class="device-switcher" role="group" aria-label="Cihaz görünümü seçici" title="Bilgisayar, Tablet ve Mobil görünümlerini anında test edin">
        ${opts.map(o => `<button type="button" class="${state.deviceOverride === o.id ? "active" : ""}" data-set-device="${o.id}">${o.lbl}</button>`).join("")}
      </div>
    `;
  }

  function botanicalFlourishHtml() {
    return `
      <svg class="botanical-flourish" width="78" height="78" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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

  return {
    esc, stemHtml, passageHtml, optionsHtml, clueHtml, solutionHtml,
    statusStampHtml, gaugeRingHtml, summaryPanelHtml, deviceSwitcherHtml,
    botanicalFlourishHtml, sourceLinkHtml
  };
})();
