# Ahsen · YÖKDİL Fen Bilimleri Çalışma Atölyesi (v3 Master)

Canlı Adres: **https://hafizbasem.github.io/yokdil-fen-atolyesi/**

Ahsen için özel olarak tasarlanmış, **Android Telefon & Android Tablet öncelikli (PWA)** ve **Masaüstü** için %100 bağımsız 3 ayrı uygulama kabuğuna sahip YÖKDİL İngilizce Fen Bilimleri çalışma atölyesi.

## Öne Çıkan Özellikler
- **Android Native PWA:** Ana ekrana eklenebilir (`manifest.webmanifest`), çevrimdışı çalışan Service Worker (`sw.js`), yeni içerik eklendiğinde canlı *"Basem yeni sorular ekledi · Yenile"* bildirimi, donanım Geri tuşu entegrasyonu, Ekranı Uyanık Tutma (Wake Lock) ve dokunsal titreşim (Haptics).
- **3 Tamamen Bağımsız Cihaz Kabuğu:**
  - **Android Mobil (`<600px`):** 4 geniş Material 3 alt sekme (`Ana Sayfa · Çöz · Optik · Atölyem`), başparmak barı, Bölünmüş Okuyucu (Split-Reader), sola kaydırarak şık eleme (*Swipe-to-Strike*).
  - **Android Tablet (`600px–1149px`):** 76px sabit sol Material 3 Navigation Rail, Yatayda `⇄` yer değiştirebilen Çift Panel Stüdyo, Dikeyde tek sütun okuma düzeni.
  - **Masaüstü (`≥1150px`):** 2 sütunlu kapak Ana Sayfa + 3 panelli (Kaynak · Soru · Dikey ÖSYM Optik) çalışma masası ve tam klavye kısayolları.
- **YÖKDİL Pedagojisi:** Bugünkü Dersin (akıllı 12 soru karması), 2 kademeli İpucu (**Bağlam Işığı** + **50/50**), 260+ Fen terimli **Dokun-Anla Sözlük** (`🔊` telaffuz + flashcard + `🎧` sesli tekrar), **A–E Neden Yanlış/Doğru** analizi + **Tam Türkçe Çeviri**, **YÖKDİL Fen Cep Rehberi**, **S-Pen / Parmak Altını Çiz Tuvali**, **Akıllı Tekrar Kutusu**, **Mini Deneme (YÖKDİL Puanı)** ve sunucusuz **Telefon ↔ Tablet QR Aktarım**.
- **3 Dingin Tema & Yazı Ölçeği:** `Gül & Fildişi`, `Lavanta Sis`, `Gece Lavanta` + `A− / A / A+`.

## Basem İçin 10 Saniyede Güncelleme & Yayınlama
1. Yeni ÖSYM PDF'lerini bu klasöre bırak veya `js/data/ahsen-config.js` içindeki günün notunu düzenle (veya yönetim panelini kullan: `admin.html`).
2. **`GUNCELLE_YAYINLA.bat`** dosyasına çift tıkla — yeni PDF'ler otomatik taranır, sürüm numarası yükselir ve GitHub Pages canlı yayını güncellenir.

## Yönetim Paneli (sadece Basem)
`admin.html` (Ahsen'in uygulamasında bağlantısı yoktur, PIN ile açılır): genel bakış, Ahsen'in ilerlemesi (aktarım linkinden), tüm soruların içeriği, kalite kontrol, günün notu / yeni soru / PDF taslağı hazırlama ve yayın kontrolü.
