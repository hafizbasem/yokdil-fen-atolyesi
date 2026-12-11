"""
ÖSYM YÖKDİL Fen Bilimleri PDF -> yokdil_fen_calisma.html Birleştirici
Kullanım: Klasöre indirdiğiniz tüm ÖSYM YÖKDİL PDF'lerini bırakın ve PDF_EKLE.bat dosyasını çift tıklayın.
Hem %10 örnek kitapçıkları (DOĞRU CEVAP: X) hem de tam 80 soruluk kitapçıkları (CEVAP ANAHTARI) destekler.
"""
import os
import re
import json
import glob
import math
import pymupdf

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SETS_DIR = os.path.join(BASE_DIR, "js", "data", "sets")
EXTRA_JS_PATH = os.path.join(SETS_DIR, "extra-pdfs.js")
START_MARKER = "/* __EXTRA_PDF_START__ */"
END_MARKER = "/* __EXTRA_PDF_END__ */"


def infer_category(num: int) -> str:
    if num <= 20:
        return "Kelime & Dilbilgisi"
    if num <= 30:
        return "Cloze Test"
    if num <= 41:
        return "Cümle Tamamlama"
    if num <= 53:
        return "Çeviri"
    if num <= 59:
        return "Paragraf Tamamlama"
    if num <= 65:
        return "Anlam Bozan"
    return "Okuma Parçası"


def infer_instruction(num: int) -> str:
    if num <= 20:
        return "1. - 20. sorularda, cümlede boş bırakılan yerlere uygun düşen sözcük veya ifadeyi bulunuz."
    if num <= 25:
        return "21. - 25. sorularda, parçada boş bırakılan yerlere uygun düşen sözcük veya ifadeyi bulunuz."
    if num <= 30:
        return "26. - 30. sorularda, parçada boş bırakılan yerlere uygun düşen sözcük veya ifadeyi bulunuz."
    if num <= 41:
        return "31. - 41. sorularda, verilen cümleyi uygun şekilde tamamlayan ifadeyi bulunuz."
    if num <= 47:
        return "42. - 47. sorularda, verilen İngilizce cümleye anlamca en yakın Türkçe cümleyi bulunuz."
    if num <= 53:
        return "48. - 53. sorularda, verilen Türkçe cümleye anlamca en yakın İngilizce cümleyi bulunuz."
    if num <= 59:
        return "54. - 59. sorularda, parçada anlam bütünlüğünü sağlamak için boş bırakılan yere getirilebilecek cümleyi bulunuz."
    if num <= 65:
        return "60. - 65. sorularda, cümleler sırasıyla okunduğunda parçanın anlam bütünlüğünü bozan cümleyi bulunuz."
    return "Soruyu verilen parçaya göre cevaplayınız."


def extract_column_lines(page):
    """Extract non-rotated text in proper two-column reading order (left col top-to-bottom, then right col)."""
    rect = page.rect
    mid_x = rect.width * 0.49
    top_cut = rect.height * 0.085
    bot_cut = rect.height * 0.915

    d = page.get_text("dict")
    left_spans = []
    right_spans = []

    for blk in d.get("blocks", []):
        if blk.get("type") != 0:
            continue
        for line in blk.get("lines", []):
            # Skip rotated watermark lines (Ö S Y M diagonal text)
            dx, dy = line.get("dir", (1.0, 0.0))
            if abs(dy) > 0.15:
                continue
            bx0, by0, bx1, by1 = line["bbox"]
            if by0 < top_cut or by1 > bot_cut:
                continue
            text = "".join(s.get("text", "") for s in line.get("spans", "")).strip()
            if not text:
                continue
            # Ignore running header/footer remnants
            if re.match(r"^(Diğer sayfaya geçiniz\.?|TEST BİTTİ\.?|CEVAPLARINIZI KONTROL EDİNİZ\.?|Bu testte 80 soru vardır\.?|\d{1,2})$", text, re.I):
                continue
            if re.match(r"^20\d{2}-YÖKDİL", text, re.I) and by0 < rect.height * 0.12:
                continue
            entry = (by0, bx0, text)
            if bx0 < mid_x:
                left_spans.append(entry)
            else:
                right_spans.append(entry)

    def merge_lines(spans):
        # Group spans sharing nearly identical y (within 3.5pt) so inline options A) ... B) ... stay on one line
        spans.sort(key=lambda t: (round(t[0] / 3.5), t[1]))
        lines = []
        cur_y = None
        cur_parts = []
        for y, x, txt in spans:
            if cur_y is None or abs(y - cur_y) > 4.0:
                if cur_parts:
                    lines.append("  ".join(cur_parts))
                cur_y = y
                cur_parts = [txt]
            else:
                cur_parts.append(txt)
        if cur_parts:
            lines.append("  ".join(cur_parts))
        return "\n".join(lines)

    return merge_lines(left_spans), merge_lines(right_spans)


def clean_ws(s: str) -> str:
    s = re.sub(r"\s+", " ", s).strip()
    return s


def parse_options_block(opt_block: str):
    """Parse A)..E) options whether stacked vertically or laid out in 2-col / 5-col horizontal grids."""
    # Insert newline before every option label A) B) C) D) E)
    normalized = re.sub(r"(?:^|\s{1,})([A-E]\))\s*", r"\n\1 ", opt_block)
    matches = list(re.finditer(r"(?m)^([A-E])\)\s*(.*?)(?=(?:\n[A-E]\)\s)|\Z)", normalized, re.S))
    opts = {}
    for m in matches:
        letter = m.group(1)
        val = clean_ws(m.group(2))
        if letter not in opts and val:
            opts[letter] = val
    if len(opts) == 5:
        return opts
    return None


def parse_pdf(pdf_path: str):
    doc = pymupdf.open(pdf_path)
    raw_full = "\n".join(p.get_text("text") for p in doc)

    # Detect exam label/code from cover or headers
    fname = os.path.basename(pdf_path)
    exam_m = re.search(r"(20\d{2}-YÖKDİL(?:/[12])?)", raw_full, re.I)
    date_m = re.search(r"(\d{1,2}\s+(?:OCAK|ŞUBAT|MART|NİSAN|MAYIS|HAZİRAN|TEMMUZ|AĞUSTOS|EYLÜL|EKİM|KASIM|ARALIK)\s+20\d{2})", raw_full, re.I)
    exam_code = exam_m.group(1).upper() if exam_m else os.path.splitext(fname)[0]
    if "SONBAHAR" in raw_full[:1200].upper() and "/" not in exam_code:
        exam_code = f"{exam_code} Sonbahar"
    exam_label = f"{exam_code} ({date_m.group(1).title()})" if date_m else exam_code

    # 1. Extract end-of-booklet global answer key (for full 80-question booklets)
    global_key = {}
    key_idx = re.search(r"CEVAP\s+ANAHTARI", raw_full, re.I)
    if key_idx:
        key_text = raw_full[key_idx.start():]
        for km in re.finditer(r"\b([1-9]|[1-7]\d|80)\.\s*([A-E])\b", key_text):
            global_key[int(km.group(1))] = km.group(2).upper()

    # 2. Extract clean ordered column stream across question pages (skip cover & rules)
    chunks = []
    for pno, page in enumerate(doc):
        ptxt = page.get_text("text")
        if pno == 0 and ("YABANCI DİL SINAVI" in ptxt.upper() or "FEN BİLİMLERİ" in ptxt.upper()):
            continue
        if "SINAVDA UYULACAK KURALLAR" in ptxt.upper() or "AÇIKLAMA" in ptxt[:250].upper():
            continue
        if "CEVAP ANAHTARI" in ptxt[:300].upper():
            continue
        left, right = extract_column_lines(page)
        if left.strip():
            chunks.append(left)
        if right.strip():
            chunks.append(right)

    stream = "\n".join(chunks)

    # 3. Extract passages for Cloze Tests (21-25, 26-30) and Reading Passages (66-80)
    passages = []
    p_pat = re.compile(
        r"(\d{2})\.\s*[-–]\s*(\d{2})\.\s*sorul(?:arı|arda)[^\n]*(?:\n[^\n]*?(?:bulunuz|cevaplayınız)\.?)?\n(.*?)(?=\n\s*\1\.\s)",
        re.S | re.I,
    )
    for pm in p_pat.finditer(stream):
        q_from, q_to = int(pm.group(1)), int(pm.group(2))
        body = clean_ws(pm.group(3))
        if q_from >= 21 and len(body) > 90:
            passages.append((q_from, q_to, body))

    # 4. Split stream by question markers: lines starting with "<num>." (use horizontal spaces only!)
    q_starts = list(re.finditer(r"(?m)^([1-9]|[1-7]\d|80)\.(?:[ \t]+(.*)|[ \t]*$)", stream))
    questions = []
    seen_nums = set()

    for idx, m in enumerate(q_starts):
        num = int(m.group(1))
        # Skip section header lines like "1. - 20. sorularda..."
        rest_first_line = (m.group(2) or "").strip()
        if re.match(r"^[-–]\s*\d+\.\s*soru", rest_first_line, re.I):
            continue
        if num in seen_nums:
            continue

        start_pos = m.end()
        end_pos = q_starts[idx + 1].start() if idx + 1 < len(q_starts) else len(stream)
        block = (rest_first_line + "\n" + stream[start_pos:end_pos]).strip()

        # Skip empty placeholder numbers in %10 ÖSYM booklets
        if not block or "A)" not in block:
            continue

        # Trim any trailing section instruction box belonging to next section
        block = re.split(r"(?m)^\d{1,2}\.\s*[-–]\s*\d{1,2}\.\s*sorul", block)[0].strip()

        # Check for inline DOĞRU CEVAP: X
        inline_m = re.search(r"DOĞRU\s*CEVAP\s*:\s*([A-E])", block, re.I)
        ans = inline_m.group(1).upper() if inline_m else global_key.get(num)
        if inline_m:
            block = block[:inline_m.start()].strip()

        # Locate start of options ("A)")
        opt_start = re.search(r"(?:^|\n|\s{2,})A\)\s*", block)
        if not opt_start:
            continue

        stem = clean_ws(block[:opt_start.start()])
        opt_raw = block[opt_start.start():].strip()
        opts = parse_options_block(opt_raw)

        # Cloze test questions (21-30) have empty stem (text is in passage)
        if not opts or not ans:
            continue
        if not stem and 21 <= num <= 30:
            stem = f"Parçada ({num}) numaralı boşluğa uygun düşen sözcük veya ifadeyi bulunuz."
        elif len(stem) < 4:
            continue

        passage = None
        for qf, qt, pbody in passages:
            if qf <= num <= qt:
                passage = pbody
                break

        seen_nums.add(num)
        item = {
            "id": f"{exam_code}-Q{num}",
            "sourceId": f"pdf-{exam_code}",
            "sourceLabel": f"{exam_code} (PDF)",
            "sourceType": "Resmi ÖSYM",
            "exam": exam_label,
            "examCode": exam_code,
            "num": num,
            "category": infer_category(num),
            "instruction": infer_instruction(num),
            "stem": stem,
            "options": opts,
            "answer": ans,
            "hint": f"Resmi ÖSYM ({exam_code}) cevap anahtarına göre doğru seçenek <strong>{ans}</strong> şıkkıdır.",
        }
        if passage:
            item["passage"] = passage
        questions.append(item)

    return exam_code, questions


def load_all_existing_sets():
    """Load all existing questions across js/data/sets/*.js for deduplication, plus extra-pdfs.js."""
    all_existing = []
    extra_src = ""
    extra_list = []

    for js_path in sorted(glob.glob(os.path.join(SETS_DIR, "*.js"))):
        with open(js_path, "r", encoding="utf-8") as f:
            txt = f.read()
        if os.path.abspath(js_path) == os.path.abspath(EXTRA_JS_PATH):
            extra_src = txt
            m = re.search(
                re.escape(START_MARKER) + r"\s*window\.Yokdil\.QUESTION_SETS\.push\((\[[\s\S]*?\])\);\s*" + re.escape(END_MARKER),
                txt,
            )
            if m:
                extra_list = json.loads(m.group(1))
                all_existing.extend(extra_list)
        else:
            m = re.search(r"window\.Yokdil\.QUESTION_SETS\.push\((\[[\s\S]*?\])\);", txt)
            if m:
                try:
                    all_existing.extend(json.loads(m.group(1)))
                except Exception:
                    pass

    return all_existing, extra_src, extra_list


def main():
    if not os.path.exists(EXTRA_JS_PATH):
        print("HATA: js/data/sets/extra-pdfs.js bulunamadı:", EXTRA_JS_PATH)
        return

    all_existing, extra_src, extra_list = load_all_existing_sets()
    existing_ids = {q["id"] for q in all_existing if "id" in q}
    existing_stems = {(q.get("num"), (q.get("stem") or "")[:60]) for q in all_existing}

    pdf_files = sorted(glob.glob(os.path.join(BASE_DIR, "**", "*.pdf"), recursive=True))
    print(f"Taranan PDF sayısı: {len(pdf_files)}")

    total_new = 0
    for pdf_path in pdf_files:
        try:
            exam_code, parsed = parse_pdf(pdf_path)
            added = 0
            for q in parsed:
                stem_key = (q["num"], q["stem"][:60])
                if q["id"] in existing_ids or stem_key in existing_stems:
                    continue
                extra_list.append(q)
                existing_ids.add(q["id"])
                existing_stems.add(stem_key)
                added += 1
                total_new += 1
            print(f"  [OK] {os.path.basename(pdf_path):35s} -> {len(parsed):2d} soru bulundu, {added:2d} yeni eklendi ({exam_code})")
        except Exception as e:
            print(f"  [HATA] {os.path.basename(pdf_path)}: {e}")

    def sort_key(q):
        ym = re.search(r"(20\d{2})", q.get("examCode", ""))
        yr = int(ym.group(1)) if ym else 0
        term = 2 if "/2" in q.get("examCode", "") or "Sonbahar" in q.get("examCode", "") else 1
        return (-yr, -term, q.get("num", 0))

    extra_list.sort(key=sort_key)

    if total_new > 0:
        json_blob = json.dumps(extra_list, ensure_ascii=False, indent=2)
        replacement = f"{START_MARKER}\nwindow.Yokdil.QUESTION_SETS.push({json_blob});\n{END_MARKER}"
        new_src = re.sub(
            re.escape(START_MARKER) + r"[\s\S]*?" + re.escape(END_MARKER),
            lambda _: replacement,
            extra_src,
            count=1,
        )
        with open(EXTRA_JS_PATH, "w", encoding="utf-8") as f:
            f.write(new_src)
        print(f"\nTamamlandı! +{total_new} yeni soru js/data/sets/extra-pdfs.js dosyasına eklendi (Toplam havuz: {len(existing_ids)} soru).")
    else:
        print(f"\nYeni eklenecek soru yok. Mevcut toplam soru sayısı: {len(existing_ids)}.")


if __name__ == "__main__":
    main()
