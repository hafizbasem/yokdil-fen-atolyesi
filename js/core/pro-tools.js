/* YÖKDİL Fen Atölyesi v4.1 — Pomodoro Focus Timer, SM-2 Flashcard Trainer, Analytics & Shortcuts */
(function () {
  "use strict";

  const SM2_KEY = "yokdil_sm2_v1";
  const POMO_KEY = "yokdil_pomo_count_v1";

  let pomoSeconds = 25 * 60;
  let pomoRunning = false;
  let pomoInterval = null;
  let pomoMode = "focus"; // focus | break

  function fmtTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function loadSm2() {
    try {
      return JSON.parse(localStorage.getItem(SM2_KEY) || "{}");
    } catch {
      return {};
    }
  }

  function saveSm2(obj) {
    try {
      localStorage.setItem(SM2_KEY, JSON.stringify(obj));
    } catch {}
  }

  function getGlossaryEntries() {
    const g = (window.Yokdil && window.Yokdil.GLOSSARY) || {};
    return Object.entries(g)
      .filter(([, val]) => val && (val.tr || typeof val === "string"))
      .map(([word, val]) => ({
        en: word,
        tr: typeof val === "string" ? val : val.tr || "",
        pos: typeof val === "object" ? val.pos || "terim" : "terim"
      }));
  }

  function mountProTools() {
    const dock = document.createElement("div");
    dock.className = "yk-pro-dock";
    dock.innerHTML = `
      <button class="yk-pro-btn" id="ykPomoBtn" title="Pomodoro Odak Zamanlayıcı">⏱ 25:00</button>
      <button class="yk-pro-btn" id="ykFlashBtn" title="SM-2 Aralıklı Tekrar Kartları">🃏 Kartlar</button>
      <button class="yk-pro-btn" id="ykStatsBtn" title="Kategori Analizi">📊 Analiz</button>
      <button class="yk-pro-btn" id="ykHelpBtn" title="Klavye Kısayolları (?)">?</button>
    `;

    const backdrop = document.createElement("div");
    backdrop.className = "yk-pro-backdrop";
    backdrop.innerHTML = `<div class="yk-pro-modal" id="ykProModal"></div>`;
    const modal = backdrop.querySelector("#ykProModal");

    const openModal = (html) => {
      modal.innerHTML = html;
      backdrop.classList.add("open");
      const closeBtn = modal.querySelector("[data-yk-close]");
      if (closeBtn) closeBtn.addEventListener("click", () => backdrop.classList.remove("open"));
    };

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.classList.remove("open");
    });

    // Pomodoro logic
    const pomoBtn = dock.querySelector("#ykPomoBtn");
    const syncPomoBtn = () => {
      const icon = pomoRunning ? "⏸" : "⏱";
      pomoBtn.textContent = `${icon} ${fmtTime(pomoSeconds)}`;
    };

    pomoBtn.addEventListener("click", () => {
      if (pomoRunning) {
        clearInterval(pomoInterval);
        pomoRunning = false;
      } else {
        pomoRunning = true;
        pomoInterval = setInterval(() => {
          pomoSeconds -= 1;
          if (pomoSeconds <= 0) {
            clearInterval(pomoInterval);
            pomoRunning = false;
            if (pomoMode === "focus") {
              const cnt = Number(localStorage.getItem(POMO_KEY) || "0") + 1;
              localStorage.setItem(POMO_KEY, String(cnt));
              pomoMode = "break";
              pomoSeconds = 5 * 60;
            } else {
              pomoMode = "focus";
              pomoSeconds = 25 * 60;
            }
          }
          syncPomoBtn();
        }, 1000);
      }
      syncPomoBtn();
    });

    pomoBtn.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      clearInterval(pomoInterval);
      pomoRunning = false;
      pomoMode = "focus";
      pomoSeconds = 25 * 60;
      syncPomoBtn();
    });

    // SM-2 Flashcard Trainer
    function openFlashcards() {
      const entries = getGlossaryEntries();
      if (!entries.length) {
        openModal(`<div style="display:flex;justify-content:space-between;"><h3>SM-2 Kelime Kartları</h3><button class="yk-pro-btn" data-yk-close>✕</button></div><p>Sözlük yükleniyor...</p>`);
        return;
      }
      const sm2 = loadSm2();
      const now = Date.now();
      const due = entries.filter((item) => !sm2[item.en] || (sm2[item.en].nextDue || 0) <= now);
      const card = due[0] || entries[Math.floor(Math.random() * entries.length)];
      let revealed = false;

      const renderCard = () => {
        openModal(`
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h3 style="margin:0;">🃏 SM-2 Fen Terimleri Kartları (${due.length} tekrar bekliyor)</h3>
            <button class="yk-pro-btn" data-yk-close>Kapat</button>
          </div>
          <div class="yk-fc-card" id="ykCardFace">
            <div style="font-size:11px;text-transform:uppercase;color:#a1a1aa;letter-spacing:1px;">${card.pos}</div>
            <div style="font-size:26px;font-weight:800;margin-top:8px;">${card.en}</div>
            ${
              revealed
                ? `<div style="font-size:18px;color:#fda4af;margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,0.12);">${card.tr}</div>`
                : `<div style="font-size:12px;color:#a1a1aa;margin-top:14px;">Anlamı görmek için karta dokun</div>`
            }
          </div>
          ${
            revealed
              ? `<div style="display:flex;gap:8px;justify-content:center;">
                  <button class="yk-pro-btn" data-rate="1">Zor (10 dk)</button>
                  <button class="yk-pro-btn" data-rate="3">Orta (1 gün)</button>
                  <button class="yk-pro-btn" data-rate="5">Kolay (4 gün)</button>
                </div>`
              : ""
          }
        `);
        modal.querySelector("#ykCardFace").addEventListener("click", () => {
          revealed = !revealed;
          renderCard();
        });
        modal.querySelectorAll("[data-rate]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const q = Number(btn.dataset.rate);
            const delayMs = q === 1 ? 10 * 60e3 : q === 3 ? 24 * 3600e3 : 4 * 24 * 3600e3;
            sm2[card.en] = { nextDue: Date.now() + delayMs, reps: ((sm2[card.en] && sm2[card.en].reps) || 0) + 1 };
            saveSm2(sm2);
            openFlashcards();
          });
        });
      };
      renderCard();
    }

    // Study Analytics Modal
    function openAnalytics() {
      let state = {};
      try {
        state = JSON.parse(localStorage.getItem("yokdil_studio_v4") || "{}");
      } catch {}
      const answers = state.answers || {};
      const totalAnswered = Object.keys(answers).length;
      const pomos = Number(localStorage.getItem(POMO_KEY) || "0");
      const sm2Reviewed = Object.keys(loadSm2()).length;
      const vocabCount = Array.isArray(state.vocabDeck) ? state.vocabDeck.length : 0;

      const daily = state.dailyCounts || {};
      const days = Object.entries(daily).slice(-7);
      const dayBars = days.length
        ? days
            .map(([day, count]) => {
              const pct = Math.min(100, Math.round((Number(count) / 20) * 100));
              return `<div style="margin-bottom:8px;font-size:12.5px;">
                <div style="display:flex;justify-content:space-between;"><span>${day}</span><strong>${count} soru</strong></div>
                <div class="yk-bar-track"><div class="yk-bar-fill" style="width:${pct}%"></div></div>
              </div>`;
            })
            .join("")
        : `<p style="color:#a1a1aa;font-size:13px;">Soru çözdükçe son 7 günlük çalışma grafiğiniz burada oluşacaktır.</p>`;

      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="margin:0;">📊 Çalışma Performans Analizi</h3>
          <button class="yk-pro-btn" data-yk-close>Kapat</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:16px;">
          <div style="background:#27272a;padding:12px;border-radius:12px;"><div style="font-size:11px;color:#a1a1aa;">Çözülen Soru</div><strong style="font-size:22px;">${totalAnswered}</strong></div>
          <div style="background:#27272a;padding:12px;border-radius:12px;"><div style="font-size:11px;color:#a1a1aa;">Tamamlanan Pomodoro</div><strong style="font-size:22px;">${pomos}</strong></div>
          <div style="background:#27272a;padding:12px;border-radius:12px;"><div style="font-size:11px;color:#a1a1aa;">SM-2 Tekrar</div><strong style="font-size:22px;">${sm2Reviewed}</strong></div>
          <div style="background:#27272a;padding:12px;border-radius:12px;"><div style="font-size:11px;color:#a1a1aa;">Kayıtlı Kelime</div><strong style="font-size:22px;">${vocabCount}</strong></div>
        </div>
        <h4 style="margin:0 0 10px;font-size:13.5px;color:#d4d4d8;">Son 7 Günlük Aktivite</h4>
        ${dayBars}
      `);
    }

    function openShortcuts() {
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 style="margin:0;">⌨️ Klavye Kısayolları</h3>
          <button class="yk-pro-btn" data-yk-close>Kapat</button>
        </div>
        <ul style="line-height:1.9;font-size:13.5px;padding-left:18px;color:#e4e4e7;">
          <li><strong>A – E:</strong> Şık işaretleme</li>
          <li><strong>← / →:</strong> Önceki / Sonraki soru</li>
          <li><strong>? :</strong> Bu kısayol penceresini aç</li>
          <li><strong>Pomodoro Sağ Tık:</strong> Zamanlayıcıyı 25:00'a sıfırla</li>
          <li><strong>Esc:</strong> Açık pencereleri kapat</li>
        </ul>
      `);
    }

    dock.querySelector("#ykFlashBtn").addEventListener("click", openFlashcards);
    dock.querySelector("#ykStatsBtn").addEventListener("click", openAnalytics);
    dock.querySelector("#ykHelpBtn").addEventListener("click", openShortcuts);

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") backdrop.classList.remove("open");
      if (e.key === "?" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
        e.preventDefault();
        openShortcuts();
      }
    });

    document.body.appendChild(dock);
    document.body.appendChild(backdrop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountProTools);
  } else {
    mountProTools();
  }
})();
