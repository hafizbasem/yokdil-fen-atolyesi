window.Yokdil = window.Yokdil || {};

/**
 * Zero-Server Phone <-> Tablet Sync Engine
 * - Native CompressionStream('deflate-raw') + base64url magic link (#sync=...)
 * - Pure-JS ISO/IEC 18004 Byte-Mode QR Code SVG Encoder (Versions 1..10, ECC-L, scannable offline!)
 * - Android Web Share API (navigator.share) + JSON Backup Export/Import
 */
window.Yokdil.Sync = (function () {
  function toBase64Url(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function fromBase64Url(str) {
    const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
    const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  async function compressBytes(str) {
    const raw = new TextEncoder().encode(str);
    if (typeof CompressionStream === "function") {
      try {
        const cs = new CompressionStream("deflate-raw");
        const w = cs.writable.getWriter();
        w.write(raw); w.close();
        const buf = await new Response(cs.readable).arrayBuffer();
        return { mode: "z", bytes: new Uint8Array(buf) };
      } catch (e) {}
    }
    return { mode: "r", bytes: raw };
  }

  async function decompressBytes(mode, bytes) {
    if (mode === "z" && typeof DecompressionStream === "function") {
      const ds = new DecompressionStream("deflate-raw");
      const w = ds.writable.getWriter();
      w.write(bytes); w.close();
      const buf = await new Response(ds.readable).arrayBuffer();
      return new TextDecoder().decode(buf);
    }
    return new TextDecoder().decode(bytes);
  }

  // Ultra-compact payload: maps question index/answers, bookmarks, mistakeBox, vocab, dailyCounts
  async function createSyncLink(store) {
    const s = store.state;
    const compactAnswers = {};
    Object.entries(s.answers || {}).forEach(([id, rec]) => {
      if (rec && rec.revealed) compactAnswers[id] = (rec.chosen || "-") + rec.status[0];
    });
    const payload = {
      v: 3,
      a: compactAnswers,
      b: Object.keys(s.bookmarks || {}).filter(k => s.bookmarks[k]),
      m: s.mistakeBox || {},
      w: (s.vocabDeck || []).slice(0, 60).map(x => [x.en, x.tr, x.pos || ""]),
      d: s.dailyCounts || {},
      n: s.notes || {}
    };
    const { mode, bytes } = await compressBytes(JSON.stringify(payload));
    const token = `${mode}.${toBase64Url(bytes)}`;
    const base = window.location.href.split("#")[0].split("?")[0];
    return { url: `${base}#sync=${token}`, token, byteLen: bytes.length };
  }

  async function parseSyncToken(token) {
    const dot = token.indexOf(".");
    if (dot === -1) throw new Error("Geçersiz aktarım kodu");
    const mode = token.slice(0, dot);
    const bytes = fromBase64Url(token.slice(dot + 1));
    const jsonStr = await decompressBytes(mode, bytes);
    return JSON.parse(jsonStr);
  }

  function applySyncPayload(store, payload) {
    if (!payload || payload.v !== 3) return 0;
    const s = store.state;
    let merged = 0;
    const statusMap = { o: "ok", e: "err", p: "peek" };

    if (payload.a) {
      Object.entries(payload.a).forEach(([id, code]) => {
        const chosen = code[0] === "-" ? null : code[0];
        const status = statusMap[code[1]] || "peek";
        if (!s.answers[id]) merged++;
        s.answers[id] = { chosen, revealed: true, status };
      });
    }
    if (Array.isArray(payload.b)) {
      payload.b.forEach(id => { s.bookmarks[id] = true; });
    }
    if (payload.m) {
      Object.entries(payload.m).forEach(([id, needed]) => {
        s.mistakeBox[id] = Math.max(s.mistakeBox[id] || 0, needed);
      });
    }
    if (Array.isArray(payload.w)) {
      const existing = new Set((s.vocabDeck || []).map(x => x.en.toLowerCase()));
      payload.w.forEach(([en, tr, pos]) => {
        if (en && !existing.has(en.toLowerCase())) {
          s.vocabDeck.push({ en, tr, pos, savedAt: Date.now() });
          existing.add(en.toLowerCase());
        }
      });
    }
    if (payload.d) {
      Object.entries(payload.d).forEach(([day, cnt]) => {
        s.dailyCounts[day] = Math.max(s.dailyCounts[day] || 0, cnt);
      });
    }
    if (payload.n) {
      Object.entries(payload.n).forEach(([id, txt]) => {
        if (txt && !s.notes[id]) s.notes[id] = txt;
      });
    }
    store.save();
    store.notify();
    return merged;
  }

  // ---- Pure-JS ISO/IEC 18004 Byte-Mode QR Code Encoder (ECC Level L, Versions 1..14) ----
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x; GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]; }

  function rsGenPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGenPoly(ecLen);
    const res = new Uint8Array(data.length + ecLen);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const c = res[i];
      if (c !== 0) {
        for (let j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], c);
      }
    }
    return res.slice(data.length);
  }

  // Version tables for ECC-L: [totalCodewords, ecPerBlock, numBlocks1, dataPerBlock1, numBlocks2, dataPerBlock2, alignPos]
  const VER_SPEC = [
    null,
    [26, 7, 1, 19, 0, 0, []],
    [44, 10, 1, 34, 0, 0, [6, 18]],
    [70, 15, 1, 55, 0, 0, [6, 22]],
    [100, 20, 1, 80, 0, 0, [6, 26]],
    [134, 26, 1, 108, 0, 0, [6, 30]],
    [172, 18, 2, 68, 0, 0, [6, 34]],
    [196, 20, 2, 78, 0, 0, [6, 22, 38]],
    [242, 24, 2, 97, 0, 0, [6, 24, 42]],
    [292, 30, 2, 116, 0, 0, [6, 26, 46]],
    [346, 18, 2, 68, 2, 69, [6, 28, 50]],
    [404, 20, 4, 81, 0, 0, [6, 30, 54]],
    [466, 24, 2, 92, 2, 93, [6, 32, 58]],
    [532, 26, 4, 107, 0, 0, [6, 34, 62]],
    [581, 30, 3, 115, 1, 116, [6, 26, 46, 66]]
  ];

  function encodeQRMatrix(text) {
    const bytes = new TextEncoder().encode(text);
    let ver = 1;
    for (; ver < VER_SPEC.length; ver++) {
      const sp = VER_SPEC[ver];
      const cap = sp[2] * sp[3] + sp[4] * sp[5];
      const hdrBits = 4 + (ver < 10 ? 8 : 16);
      if (Math.ceil((hdrBits + bytes.length * 8) / 8) <= cap) break;
    }
    if (ver >= VER_SPEC.length) return null; // Too long for QR; caller falls back to Share Link

    const sp = VER_SPEC[ver];
    const dataCap = sp[2] * sp[3] + sp[4] * sp[5];
    const bits = [];
    const pushBits = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, ver < 10 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);
    for (let i = 0; i < 4 && bits.length < dataCap * 8; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCW = [];
    for (let i = 0; i < bits.length; i += 8) {
      let v = 0;
      for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
      dataCW.push(v);
    }
    const pads = [0xec, 0x11];
    let pi = 0;
    while (dataCW.length < dataCap) { dataCW.push(pads[pi++ & 1]); }

    // Split into RS blocks and interleave
    const blocks = [], ecs = [];
    let offset = 0;
    const addBlocks = (cnt, len) => {
      for (let b = 0; b < cnt; b++) {
        const blk = Uint8Array.from(dataCW.slice(offset, offset + len));
        offset += len;
        blocks.push(blk);
        ecs.push(rsEncode(blk, sp[1]));
      }
    };
    addBlocks(sp[2], sp[3]);
    addBlocks(sp[4], sp[5]);

    const finalCW = [];
    const maxData = Math.max(sp[3], sp[5]);
    for (let i = 0; i < maxData; i++) blocks.forEach(b => { if (i < b.length) finalCW.push(b[i]); });
    for (let i = 0; i < sp[1]; i++) ecs.forEach(e => finalCW.push(e[i]));

    const size = ver * 4 + 17;
    const mat = Array.from({ length: size }, () => new Int8Array(size)); // 0 empty, 1 white, 2 black, -1 reserved
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
    const setMod = (r, c, dark, fn) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      mat[r][c] = dark ? 2 : 1;
      if (fn) isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const dark = (r >= 0 && r <= 6 && c >= 0 && c <= 6) &&
            (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setMod(r0 + r, c0 + c, dark, true);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setMod(6, i, i % 2 === 0, true);
      setMod(i, 6, i % 2 === 0, true);
    }

    // Alignment patterns
    const pos = sp[6];
    for (const r of pos) {
      for (const c of pos) {
        if (isFunc[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setMod(r + dr, c + dc, dark, true);
          }
        }
      }
    }

    // Reserve format & version info areas
    for (let i = 0; i < 9; i++) { isFunc[8][i] = 1; isFunc[i][8] = 1; }
    for (let i = 0; i < 8; i++) { isFunc[8][size - 1 - i] = 1; isFunc[size - 1 - i][8] = 1; }
    setMod(size - 8, 8, true, true); // dark module

    if (ver >= 7) {
      // Version info (18 bits BCH)
      let vBits = ver << 12;
      let rem = vBits;
      for (let i = 17; i >= 12; i--) if ((rem >> i) & 1) rem ^= (0x1f25 << (i - 12));
      const fullV = vBits | rem;
      for (let i = 0; i < 18; i++) {
        const dark = Boolean((fullV >> i) & 1);
        const a = Math.floor(i / 3), b = size - 11 + (i % 3);
        setMod(a, b, dark, true);
        setMod(b, a, dark, true);
      }
    }

    // Place data bits with Mask 0 ((r + c) % 2 === 0)
    const allBits = [];
    for (const cw of finalCW) for (let i = 7; i >= 0; i--) allBits.push((cw >> i) & 1);
    let bi = 0, up = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const r = up ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!isFunc[r][c]) {
            const bit = bi < allBits.length ? allBits[bi++] : 0;
            const masked = ((r + c) % 2 === 0) ? (bit ^ 1) : bit;
            mat[r][c] = masked ? 2 : 1;
          }
        }
      }
      up = !up;
    }

    // Format info for ECC-L (01) + Mask 0 (000) -> 01000 -> BCH + XOR 0x5412 = 0x77c4 (111011111000100)
    const fmt = 0x77c4;
    const fCoords1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
    const fCoords2 = [[size-1,8],[size-2,8],[size-3,8],[size-4,8],[size-5,8],[size-6,8],[size-7,8],[8,size-8],[8,size-7],[8,size-6],[8,size-5],[8,size-4],[8,size-3],[8,size-2],[8,size-1]];
    for (let i = 0; i < 15; i++) {
      const dark = Boolean((fmt >> (14 - i)) & 1);
      setMod(fCoords1[i][0], fCoords1[i][1], dark, true);
      setMod(fCoords2[i][0], fCoords2[i][1], dark, true);
    }

    return mat;
  }

  function renderQRSvg(text) {
    const mat = encodeQRMatrix(text);
    if (!mat) return null;
    const n = mat.length;
    const quiet = 3;
    const total = n + quiet * 2;
    let paths = "";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 2) paths += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
    return `<svg viewBox="0 0 ${total} ${total}" width="210" height="210" shape-rendering="crispEdges" role="img" aria-label="Cihaz aktarım QR kodu" style="background:#fff; border-radius:12px; border:1px solid var(--border); display:block; margin:0 auto;"><path d="${paths}" fill="#17131A"/></svg>`;
  }

  function exportJsonBackup(store) {
    const blob = new Blob([JSON.stringify(store.exportFullSnapshot(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ahsen-yokdil-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return { createSyncLink, parseSyncToken, applySyncPayload, renderQRSvg, exportJsonBackup };
})();
