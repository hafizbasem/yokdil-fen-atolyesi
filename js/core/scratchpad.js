window.Yokdil = window.Yokdil || {};

/**
 * Lightweight S-Pen & Finger Scratchpad Canvas ("Altını Çiz / Karala")
 */
window.Yokdil.Scratchpad = (function () {
  const STORAGE_PREFIX = "yokdil_ink_v4_";
  let activeColor = "#B85D78";
  let activeWidth = 2.6;
  let activeAlpha = 1;

  const PENS = [
    { id: "rose", label: "Gül", color: "#B85D78", width: 2.6, alpha: 0.92 },
    { id: "lav", label: "Lavanta", color: "#6E4F8C", width: 2.6, alpha: 0.92 },
    { id: "high", label: "Fosforlu", color: "#F2C94C", width: 14, alpha: 0.34 },
    { id: "ink", label: "Kalem", color: "#1F1921", width: 2.2, alpha: 0.9 }
  ];

  function setPen(penId) {
    const p = PENS.find(x => x.id === penId) || PENS[0];
    activeColor = p.color;
    activeWidth = p.width;
    activeAlpha = p.alpha;
  }

  function loadStrokes(qid) {
    try { return JSON.parse(localStorage.getItem(STORAGE_PREFIX + qid) || "[]"); }
    catch (e) { return []; }
  }

  function saveStrokes(qid, strokes, skipCloud) {
    try {
      if (!strokes.length) localStorage.removeItem(STORAGE_PREFIX + qid);
      else localStorage.setItem(STORAGE_PREFIX + qid, JSON.stringify(strokes.slice(-40)));
    } catch (e) {}
    if (!skipCloud && window.Yokdil.Cloud && typeof window.Yokdil.Cloud.saveDrawing === "function") {
      window.Yokdil.Cloud.saveDrawing(qid, strokes.slice(-40));
    }
  }

  function hydrateCloudDrawings(map) {
    if (!map || typeof map !== "object") return;
    let updatedAny = false;
    Object.entries(map).forEach(([qid, jsonStr]) => {
      try {
        const cur = localStorage.getItem(STORAGE_PREFIX + qid);
        if (cur !== jsonStr) {
          localStorage.setItem(STORAGE_PREFIX + qid, jsonStr);
          updatedAny = true;
        }
      } catch (e) {}
    });
    if (updatedAny) {
      document.querySelectorAll("canvas.scratch-canvas[data-scratch-qid]").forEach(cv => {
        const qid = cv.getAttribute("data-scratch-qid");
        if (qid && map[qid]) redraw(cv, loadStrokes(qid));
      });
    }
  }

  function redraw(canvas, strokes) {
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const st of strokes) {
      if (!st.pts || st.pts.length < 2) continue;
      ctx.beginPath();
      ctx.strokeStyle = st.color;
      ctx.lineWidth = st.width;
      ctx.globalAlpha = st.alpha ?? 1;
      ctx.moveTo(st.pts[0][0] * w, st.pts[0][1] * h);
      for (let i = 1; i < st.pts.length; i++) {
        ctx.lineTo(st.pts[i][0] * w, st.pts[i][1] * h);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function attach(canvas, qid) {
    if (!canvas || canvas._attached) return;
    canvas._attached = true;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    let strokes = loadStrokes(qid);
    redraw(canvas, strokes);

    let drawing = false;
    let cur = null;

    canvas.addEventListener("pointerdown", (e) => {
      if (!canvas.classList.contains("active")) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      const r = canvas.getBoundingClientRect();
      drawing = true;
      cur = {
        color: activeColor,
        width: activeWidth,
        alpha: activeAlpha,
        pts: [[(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]]
      };
      strokes.push(cur);
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!drawing || !cur) return;
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      cur.pts.push([(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]);
      redraw(canvas, strokes);
    });

    const finish = () => {
      if (!drawing) return;
      drawing = false;
      cur = null;
      saveStrokes(qid, strokes);
    };
    canvas.addEventListener("pointerup", finish);
    canvas.addEventListener("pointercancel", finish);

    canvas._undo = () => { strokes.pop(); saveStrokes(qid, strokes); redraw(canvas, strokes); };
    canvas._clear = () => { strokes = []; saveStrokes(qid, strokes); redraw(canvas, strokes); };
  }

  return { PENS, setPen, attach, loadStrokes, hydrateCloudDrawings };
})();
