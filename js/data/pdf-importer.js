window.Yokdil = window.Yokdil || {};

window.Yokdil.PdfImporter = (function () {
  function inferCategory(num) {
    if (num <= 20) return "Kelime & Dilbilgisi";
    if (num <= 30) return "Cloze Test";
    if (num <= 41) return "Cümle Tamamlama";
    if (num <= 53) return "Çeviri";
    if (num <= 59) return "Paragraf Tamamlama";
    if (num <= 65) return "Anlam Bozan";
    return "Okuma Parçası";
  }

  function inferInstruction(num) {
    if (num <= 20) return "1. - 20. sorularda, cümlede boş bırakılan yerlere uygun düşen sözcük veya ifadeyi bulunuz.";
    if (num <= 25) return "21. - 25. sorularda, parçada boş bırakılan yerlere uygun düşen sözcük veya ifadeyi bulunuz.";
    if (num <= 30) return "26. - 30. sorularda, parçada boş bırakılan yerlere uygun düşen sözcük veya ifadeyi bulunuz.";
    if (num <= 41) return "31. - 41. sorularda, verilen cümleyi uygun şekilde tamamlayan ifadeyi bulunuz.";
    if (num <= 47) return "42. - 47. sorularda, verilen İngilizce cümleye anlamca en yakın Türkçe cümleyi bulunuz.";
    if (num <= 53) return "48. - 53. sorularda, verilen Türkçe cümleye anlamca en yakın İngilizce cümleyi bulunuz.";
    if (num <= 59) return "54. - 59. sorularda, parçada anlam bütünlüğünü sağlamak için boş bırakılan yere getirilebilecek cümleyi bulunuz.";
    if (num <= 65) return "60. - 65. sorularda, cümleler sırasıyla okunduğunda parçanın anlam bütünlüğünü bozan cümleyi bulunuz.";
    return "Soruyu verilen parçaya göre cevaplayınız.";
  }

  function ensurePdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
      s.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        resolve(window.pdfjsLib);
      };
      s.onerror = () => reject(new Error("Çevrimdışı modda tarayıcı PDF motoru yüklenemedi. Klasördeki PDF_EKLE.bat dosyasını kullanabilirsiniz."));
      document.head.appendChild(s);
    });
  }

  function parseOptionsBlock(optBlock) {
    const normalized = optBlock.replace(/(?:^|\s+)([A-E]\))\s*/g, "\n$1 ");
    const opts = {};
    const re = /(?:^|\n)([A-E])\)\s*([\s\S]*?)(?=(?:\n[A-E]\)\s)|$)/g;
    for (const m of normalized.matchAll(re)) {
      const k = m[1], v = m[2].replace(/\s+/g, " ").trim();
      if (!opts[k] && v) opts[k] = v;
    }
    return Object.keys(opts).length === 5 ? opts : null;
  }

  function parseOsymPages(pageTexts, filename) {
    const full = pageTexts.join("\n");
    const examMatch = full.match(/(20\d{2}-YÖKDİL(?:\/[12])?)/i);
    const examCode = examMatch ? examMatch[1].toUpperCase() : filename.replace(/\.pdf$/i, "").slice(0, 22);

    const globalKey = {};
    const keyIdx = full.search(/CEVAP\s+ANAHTARI/i);
    if (keyIdx !== -1) {
      for (const m of full.slice(keyIdx).matchAll(/\b([1-9]|[1-7]\d|80)\.\s*([A-E])\b/g)) {
        globalKey[Number(m[1])] = m[2];
      }
    }

    const passages = [];
    const pRe = /(\d{2})\.\s*[-–]\s*(\d{2})\.\s*sorul(?:arı|arda)[^\n]*\n([\s\S]*?)(?=\n[ \t]*\1\.)/g;
    for (const m of full.matchAll(pRe)) {
      const from = Number(m[1]), to = Number(m[2]);
      const body = m[3].replace(/\s+/g, " ").trim();
      if (body.length > 90 && from >= 21) passages.push({ from, to, text: body });
    }

    const questions = [];
    const seen = new Set();
    const qStarts = [...full.matchAll(/^([1-9]|[1-7]\d|80)\.(?:[ \t]+(.*)|[ \t]*$)/gm)];

    for (let i = 0; i < qStarts.length; i++) {
      const m = qStarts[i];
      const num = Number(m[1]);
      const restFirst = (m[2] || "").trim();
      if (/^[-–]\s*\d+\.\s*soru/i.test(restFirst) || seen.has(num)) continue;

      const startPos = m.index + m[0].length;
      const endPos = i + 1 < qStarts.length ? qStarts[i + 1].index : full.length;
      let block = (restFirst + "\n" + full.slice(startPos, endPos)).trim();
      block = block.split(/^\d{1,2}\.\s*[-–]\s*\d{1,2}\.\s*sorul/m)[0].trim();
      if (!block || !block.includes("A)")) continue;

      const inlineM = block.match(/DOĞRU\s*CEVAP\s*:\s*([A-E])/i);
      const ans = inlineM ? inlineM[1].toUpperCase() : globalKey[num];
      if (inlineM) block = block.slice(0, inlineM.index).trim();

      const optStart = block.search(/(?:^|\n|[ \t]{2,})A\)\s*/);
      if (optStart === -1 || !ans) continue;

      let stem = block.slice(0, optStart).replace(/\s+/g, " ").trim();
      const opts = parseOptionsBlock(block.slice(optStart).trim());
      if (!opts) continue;
      if (!stem && num >= 21 && num <= 30) {
        stem = `Parçada (${num}) numaralı boşluğa uygun düşen sözcük veya ifadeyi bulunuz.`;
      } else if (stem.length < 4) continue;

      seen.add(num);
      const pObj = passages.find(p => num >= p.from && num <= p.to);
      questions.push({
        id: `${examCode}-Q${num}`,
        sourceId: `pdf-${examCode}`,
        sourceLabel: `${examCode} (PDF)`,
        sourceType: "Resmi ÖSYM",
        exam: examCode,
        examCode,
        num,
        category: inferCategory(num),
        instruction: inferInstruction(num),
        passage: pObj ? pObj.text : undefined,
        stem,
        options: opts,
        answer: ans,
        hint: `Resmi ÖSYM (${examCode}) cevap anahtarına göre doğru seçenek <strong>${ans}</strong> şıkkıdır.`
      });
    }
    return questions;
  }

  async function parseFiles(fileList, onStatus) {
    const files = Array.from(fileList || []);
    const added = [];
    for (const file of files) {
      if (file.name.toLowerCase().endsWith(".json")) {
        const parsed = JSON.parse(await file.text());
        const arr = Array.isArray(parsed) ? parsed : (parsed.questions || []);
        arr.forEach(q => { if (q && q.id && q.stem && q.options && q.answer) added.push(q); });
      } else if (file.name.toLowerCase().endsWith(".pdf")) {
        if (onStatus) onStatus(`${file.name} okunuyor...`);
        const pdfjs = await ensurePdfJs();
        const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
        const pageTexts = [];
        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          const midX = page.getViewport({ scale: 1 }).width * 0.48;
          const content = await page.getTextContent();
          const left = [], right = [];
          for (const item of content.items) {
            if (!item.str || !item.str.trim() || Math.abs(item.transform[1]) > 0.2) continue;
            (item.transform[4] < midX ? left : right).push({ x: item.transform[4], y: item.transform[5], str: item.str });
          }
          const toLines = (arr) => {
            arr.sort((a, b) => (Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x));
            let out = "", ly = null;
            for (const it of arr) {
              if (ly !== null && Math.abs(ly - it.y) > 4) out += "\n";
              else if (out && !out.endsWith("\n")) out += " ";
              out += it.str;
              ly = it.y;
            }
            return out;
          };
          pageTexts.push(toLines(left) + "\n" + toLines(right));
        }
        added.push(...parseOsymPages(pageTexts, file.name));
      }
    }
    return added;
  }

  return { parseFiles };
})();
