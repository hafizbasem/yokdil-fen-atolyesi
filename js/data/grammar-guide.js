window.Yokdil = window.Yokdil || {};

/**
 * YÖKDİL Fen Bilimleri Cep Rehberi — Bağlaçlar, Edatlar, Zaman Uyumu ve Soru Taktikleri
 */
window.Yokdil.GRAMMAR_GUIDE = [
  {
    id: "zitlik",
    title: "Zıtlık Bağlaçları",
    badge: "En Sık Çıkan",
    summary: "İki cümle arasında yön değişimi (+ / −) varsa ilk bakılacak aile.",
    rows: [
      { expr: "Although / Even though / Though", rule: "+ Tam Cümle", tr: "-mesine rağmen, -sa da" },
      { expr: "While / Whereas", rule: "+ Tam Cümle", tr: "oysa, -iken, -masına karşın" },
      { expr: "Despite / In spite of", rule: "+ İsim / V-ing", tr: "-e rağmen (asla tam cümle almaz!)" },
      { expr: "However / Nevertheless / Yet", rule: "Noktalı virgül / Nokta sonrası", tr: "ancak, yine de, buna karşın" },
      { expr: "Even if", rule: "+ Tam Cümle (Varsayım)", tr: "-sa bile (olmamış varsayımsal durum)" }
    ]
  },
  {
    id: "kosul",
    title: "Koşul & Zaman Bağlaçları",
    badge: "Dilbilgisi",
    summary: "Koşul yan cümlesinde (unless, if, once, provided that) 'will / would' gelmez!",
    rows: [
      { expr: "Unless", rule: "+ Olumlu cümle (= If ... not)", tr: "-medikçe, eğer ... -mezse" },
      { expr: "Provided that / As long as", rule: "+ Tam Cümle (Olumlu koşul)", tr: "-ması şartıyla, -dığı sürece" },
      { expr: "Once", rule: "+ Tam Cümle", tr: "-dığında, bir kez ... olduktan sonra" },
      { expr: "Not until + geçmiş zaman", rule: "Ana cümlede DEVRİK (did + S + V1)", tr: "... tarihine kadar ... olmadı" },
      { expr: "Type 1 Koşul", rule: "Present Simple → will / can / may", tr: "Gerçek ve geleceğe dönük koşul" }
    ]
  },
  {
    id: "neden-sonuc",
    title: "Neden–Sonuç & İkili Yapılar",
    badge: "Çok Kritik",
    summary: "ÖSYM'nin 1–20 ve 31–41 aralığında neredeyse her sınavda sorduğu kalıplar.",
    rows: [
      { expr: "Because / Since / As", rule: "+ Tam Cümle", tr: "-dığı için, çünkü" },
      { expr: "Due to / Because of / Thanks to", rule: "+ İsim / V-ing", tr: "-den dolayı, sayesinde" },
      { expr: "Thus / Therefore / As a result", rule: "Sonuç cümlesi başında", tr: "bu nedenle, sonuç olarak" },
      { expr: "so + sıfat/zarf + that", rule: "Tek başına sıfat/zarf", tr: "o kadar ... ki" },
      { expr: "such + (a/an) + sıfat + isim + that", rule: "Mutlaka İSİM gerekir", tr: "öyle bir ... ki" }
    ]
  },
  {
    id: "edatlar",
    title: "Sık Çıkan Fen Edatları",
    badge: "Ezber Listesi",
    summary: "YÖKDİL Fen sorularında doğrudan boşluk olarak gelen sabit edat eşdizimleri.",
    rows: [
      { expr: "resistance to / threat to", rule: "to", tr: "-e karşı direnç / -e yönelik tehdit" },
      { expr: "obtain from / derive from", rule: "from", tr: "-den elde etmek / türetmek" },
      { expr: "use for / responsible for", rule: "for", tr: "-için kullanmak / -den sorumlu" },
      { expr: "rely on / depend on / focus on", rule: "on", tr: "-e dayanmak / odaklanmak" },
      { expr: "collision with / interact with", rule: "with", tr: "ile çarpışma / etkileşime girme" },
      { expr: "refer to / lead to / contribute to", rule: "to", tr: "-i ifade etmek / yol açmak / katkıda bulunmak" }
    ]
  },
  {
    id: "taktikler",
    title: "Soru Türüne Göre Hızlı Taktikler",
    badge: "Puan Artırıcı",
    summary: "Sınavda zaman kazanmak ve çeldirici elemek için 4 altın kural.",
    rows: [
      { expr: "Çeviri (42–53)", rule: "3 Adım Eleme", tr: "Önce bağlaç (although/until), sonra özne-yüklem, sonra zaman kipi (may/can/is causing) kontrol et." },
      { expr: "Paragraf Tamamlama (54–59)", rule: "Gönderme Zamiri Avı", tr: "Boşluktan hemen sonraki 'this / these / such / thus / however' kelimesi boşlukta ne olması gerektiğini söyler." },
      { expr: "Anlam Bozan (60–65)", rule: "Zincir Testi", tr: "(III)'teki 'this theory / for example' (II)'ye değil (I)'e bağlanıyorsa (II) akışı bozuyordur." },
      { expr: "Okuma Parçası (66–80)", rule: "Aşırı Genelleme Ele", tr: "'only / never / always / completely' içeren iddialı şıklar metinde birebir yoksa genellikle yanlıştır." }
    ]
  }
];
