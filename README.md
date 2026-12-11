# YÖKDİL Fen Bilimleri — Kâğıt & Mürekkep Çalışma Atölyesi

**Canlı Adres:** https://hafizbasem.github.io/yokdil-fen-atolyesi/

Bilgisayar, Tablet ve Mobil için birbirinden **%100 bağımsız 3 ayrı arayüz mimarisine** sahip, çevrimdışı da çalışabilen etkileşimli YÖKDİL İngilizce Fen Bilimleri ders çalışma uygulaması.

## Dosya ve Altyapı Dağılımı

```text
OYSM/
├── index.html                 # Ana giriş (GitHub Pages kökü)
├── yokdil_fen_calisma.html    # Eski yer imleri için index.html yönlendirmesi
├── assets/
│   └── favicon.svg            # Vektör uygulama simgesi
├── css/
│   ├── tokens.css             # Kâğıt & Gece Mürekkebi renk paleti, yazı tipleri ve animasyonlar
│   ├── shared.css             # Ortak bileşenler (şıkkı eleme, canlı boşluk doldurma, çözüm analizi, PDF çekmecesi)
│   ├── desktop.css            # Bilgisayar (≥1100px): 3 sütunlu çalışma masası + sağ dikey ÖSYM optik formu
│   ├── tablet.css             # Tablet (700–1099px): İkili bölünmüş stüdyo (sol metin/analiz, sağ şık pedi)
│   └── mobile.css             # Mobil (<700px): 4 alt sekmeli tek-el yerel uygulama görünümü
├── js/
│   ├── data/
│   │   ├── questions.js       # 44 soru (4 kaynak · 220 şık bazlı yanlış/doğru analizi + ipucu) & ÖSYM arşivi
│   │   └── pdf-importer.js    # Tarayıcı içi ÖSYM PDF/JSON ayrıştırıcısı
│   ├── core/
│   │   ├── store.js           # Durum yönetimi, LocalStorage, kronometre, ses ve cihaz yönlendiricisi
│   │   └── render-parts.js    # Soru kökü, canlı boşluk/cloze yerleşimi, ipucu ve A–E analiz bileşenleri
│   ├── views/
│   │   ├── desktopView.js     # Bağımsız Bilgisayar DOM düzeni
│   │   ├── tabletView.js      # Bağımsız Tablet DOM düzeni
│   │   └── mobileView.js      # Bağımsız Mobil DOM düzeni
│   └── app.js                 # Uygulama başlatıcı, cihaz geçişleri ve olay yöneticisi
├── pdf_ekle.py                # Çevrimdışı toplu ÖSYM PDF birleştirici (js/data/questions.js günceller)
├── PDF_EKLE.bat               # Tek tık Windows başlatıcı
└── ing_fenbil08032026.pdf     # 2026-YÖKDİL/1 İngilizce Fen Bilimleri resmi PDF'i
```

## Öne Çıkan Özellikler
- **3 Bağımsız Cihaz Arayüzü:** Bilgisayar (`?view=desktop`), Tablet (`?view=tablet`) ve Mobil (`?view=mobile`) görünümleri hem CSS hem de DOM yapısı olarak tamamen ayrıdır; ekran boyutuna göre otomatik seçilir ve uygulama içinden anında değiştirilebilir.
- **4 Seçilebilir Kaynak (44 Soru):** `2026-YÖKDİL/1 (PDF)`, `2017–2018 YÖKDİL Fen (Çıkmış)`, `Fen · Kelime, Dilbilgisi & Çeviri` ve `Fen · Cloze, Paragraf & Okuma` + sürükle-bırak yeni ÖSYM PDF desteği.
- **İsteğe Bağlı İpucu (`H`):** Cevabı görmeden önce stratejik Türkçe ipucu açma.
- **Neden Yanlış? & A–E Analizi:** Her soruda seçilen yanlış şıkkın hatasını, doğru şıkkın gerekçesini ve 5 şıkkın tamamının eleme analizini gösterme.
