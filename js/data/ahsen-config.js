window.Yokdil = window.Yokdil || {};

/**
 * Ahsen'e Özel Çalışma Atölyesi — Kişisel Ayarlar ve Kaynak Rehberi
 * Basem için: Günün notunu, hedef puanı veya yeni kaynakları buradan 10 saniyede güncelleyebilirsin.
 * (Veya uygulama içinde ?studio=1 açarak form üzerinden güncelleyebilirsin.)
 */
window.Yokdil.AHSEN_CONFIG = {
  appVersion: "3.0.0",
  ownerName: "Ahsen",
  brandTitle: "Ahsen · YÖKDİL Fen",
  brandSubtitle: "Kişisel Çalışma Atölyesi",
  welcomeTitle: "Hoş geldin Ahsen",
  welcomeSubtitle: "Her gün birkaç soru bile büyük fark yaratır. İstediğin kaynağı seç, şıkka dokun ve kendi hızında ilerle.",
  noteVersion: "2026-12-11-v3",
  personalNoteTitle: "Basem'den Günün Notu",
  personalNote: "Acele etme; yanlış yaptığın şıkkın neden yanlış olduğunu okuyunca ve bilinmeyen kelimelere dokunup bakınca kalıcı öğrenme başlıyor. Harika gidiyorsun.",
  whatsNewVersion: "v3.0",
  whatsNewText: "Yeni eklendi: Bugünkü Akıllı Ders, Dokun-Anla Sözlük (🔊), Bağlam Işığı + 50/50 İpucu, Cep Rehberi, S-Pen Altını Çiz Kalemi ve QR Aktarım!",
  dailyGoal: 10,
  targetScore: 75,
  dedication: "Ahsen için özenle hazırlandı · Android Telefon & Tablet Atölyesi",

  // Her kaynağın resmi adı, türü ve tıklanabilir bağlantısı
  SOURCES: {
    "osym-2026-1": {
      id: "osym-2026-1",
      label: "2026-YÖKDİL/1 (8 Mart 2026)",
      shortLabel: "2026-YÖKDİL/1",
      type: "Resmi ÖSYM",
      url: "https://www.osym.gov.tr/2026yokdil1-temel-soru-kitapciklarinin-yayimlanmasi-10",
      urlLabel: "osym.gov.tr · Resmi PDF",
      description: "Yüklediğin resmi 2026-YÖKDİL/1 İngilizce Fen Bilimleri kitapçığındaki birebir 8 soru."
    },
    "osym-2019-2021": {
      id: "osym-2019-2021",
      label: "2019–2021 YÖKDİL Fen (ÖSYM)",
      shortLabel: "2019–2021 ÖSYM",
      type: "Resmi ÖSYM",
      url: "https://www.osym.gov.tr/SinavGrubu/Index/12",
      urlLabel: "osym.gov.tr · YÖKDİL Arşivi",
      description: "2019 Sonbahar, 2020/1–2 ve 2021/1–2 ÖSYM resmi İngilizce Fen Bilimleri çıkmış soruları."
    },
    "osym-2017-2018": {
      id: "osym-2017-2018",
      label: "2017–2018 YÖKDİL Fen (Çıkmış)",
      shortLabel: "2017–2018 Çıkmış",
      type: "Çıkmış Soru",
      url: "https://www.osym.gov.tr/SinavGrubu/Index/12",
      urlLabel: "osym.gov.tr · YÖKDİL Arşivi",
      description: "2017 ve 2018 İlkbahar YÖKDİL Fen Bilimleri oturumlarından doğrulanmış çıkmış sorular."
    },
    "fen-bank-core": {
      id: "fen-bank-core",
      label: "YÖKDİL Fen · Kelime, Dilbilgisi & Çeviri",
      shortLabel: "Fen · Kelime & Çeviri",
      type: "Örnek Banka",
      url: "https://yokdilyds.com/sorular/yokdil/fen",
      urlLabel: "yokdilyds.com · Fen Soruları",
      description: "Fen Bilimleri formatında kelime, dilbilgisi, cümle tamamlama ve çeviri çalışma seti."
    },
    "fen-bank-reading": {
      id: "fen-bank-reading",
      label: "YÖKDİL Fen · Cloze, Paragraf & Okuma",
      shortLabel: "Fen · Cloze & Okuma",
      type: "Örnek Banka",
      url: "https://yokdilyds.com/sorular/yokdil/okuma/fen",
      urlLabel: "yokdilyds.com · Okuma & Cloze",
      description: "Süperiletkenler Cloze testi, paragraf tamamlama, anlam bozan ve Metal Yorulması okuma parçası."
    }
  }
};

window.Yokdil.OSYM_FULL_ARCHIVE = [
  { title: "2021-YÖKDİL/2 Fen Bilimleri", meta: "29 Ağustos 2021 · 80 Soru", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2021/YOKDIL-2/CS/YOKDIL2_Ingilizce_fen.pdf" },
  { title: "2021-YÖKDİL/1 Fen Bilimleri", meta: "28 Mart 2021 · 80 Soru", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2021/YOKDILDONEM1/CS/YOKDIL1_Ingilizce_fen.pdf" },
  { title: "2020-YÖKDİL/2 Fen Bilimleri", meta: "28 Şubat 2021 · 80 Soru", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2020/YOKDIL-2/CS/YOKDIL2_Ingilizce_fen.pdf" },
  { title: "2020-YÖKDİL/1 Fen Bilimleri", meta: "1 Mart 2020 · 80 Soru", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2020/YOKDIL-1/CS/YOKDIL1_Ingilizce_fen.pdf" },
  { title: "2019-YÖKDİL Sonbahar Fen", meta: "3 Kasım 2019 · 80 Soru", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2019/YOKDIL/CS/YOKDIL_Ingilizce_fen.pdf" }
];

window.Yokdil.OSYM_SAMPLE_ARCHIVE = [
  { title: "2026-YÖKDİL/2 Fen Bilimleri", meta: "9 Ağustos 2026 · %10", page: "https://www.osym.gov.tr/2026-yokdil2-sinavi-temel-soru-kitapciklarinin-yayimlanmasi-10", pdf: "https://dokuman.osym.gov.tr/web/2026/8/ngilizce-fen-bilimleri-testi-ve-cevap-anahtari-10-4ehn8t-09134606.pdf" },
  { title: "2025-YÖKDİL/2 Fen Bilimleri", meta: "27 Temmuz 2025 · %10", page: "https://www.osym.gov.tr/2025yokdil2-sinavi-temel-soru-kitapciklarinin-yayimlanmasi-10", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2025/YOKDIL-2/TSK/ingilizce-fen_ykdl2d27072025.pdf" },
  { title: "2025-YÖKDİL/1 Fen Bilimleri", meta: "16 Şubat 2025 · %10", page: "https://www.osym.gov.tr/2025yokdil1-temel-soru-kitapciklarinin-yayimlanmasi-10", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2025/YOKDIL-1/ing_fen_bil16022025.pdf" },
  { title: "2024-YÖKDİL/2 Fen Bilimleri", meta: "11 Ağustos 2024 · %10", page: "https://www.osym.gov.tr/2024yokdil2-sinavi-temel-soru-kitapciklarinin-yayimlanmasi-10", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2024/YOKDIL-2/ing-fen11082024.pdf" },
  { title: "2024-YÖKDİL/1 Fen Bilimleri", meta: "25 Şubat 2024 · %10", page: "https://www.osym.gov.tr/2024yokdil1-temel-soru-kitapciklarinin-yayimlanmasi-10", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2024/YOKDIL-1/ing_fen_bil25022024.pdf" },
  { title: "2023-YÖKDİL/2 Fen Bilimleri", meta: "27 Ağustos 2023 · %10", page: "https://www.osym.gov.tr/2023yokdil2-sinavi-temel-soru-kitapciklarinin-yayimlanmasi-10", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2023/YOKDIL-2/ingfb-df_27082023.pdf" },
  { title: "2023-YÖKDİL/1 Fen Bilimleri", meta: "26 Mart 2023 · %10", page: "https://www.osym.gov.tr/2023yokdil1-temel-soru-kitapciklarinin-yayimlanmasi-10", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2023/YOKDIL-1/ingilizce_fen_bilimleri26032023.pdf" },
  { title: "2022-YÖKDİL/2 Fen Bilimleri", meta: "28 Ağustos 2022 · %10", page: "https://www.osym.gov.tr/2022yokdil2-sinavi-temel-soru-kitapciklarinin-yayimlanmasi-10", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2022/YOKDIL-2/yokdil_ingilizce_fenbilimleri_28082022.pdf" },
  { title: "2022-YÖKDİL/1 Fen Bilimleri", meta: "13 Mart 2022 · %10", page: "https://www.osym.gov.tr/2022yokdil1-temel-soru-kitapciklarinin-yayimlanmasi-10", pdf: "https://dokuman.osym.gov.tr/pdfdokuman/2022/YOKDIL-1/yokdil1_ingilizce_fen_bilimleri.pdf" }
];
