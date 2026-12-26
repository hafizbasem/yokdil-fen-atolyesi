<div align="center">

<img src="docs/assets/hero.svg" alt="YOKDIL Science Study Studio v4.2" width="100%" />


# YÖKDİL Fen Bilimleri Çalışma Atölyesi (PWA)

**Offline-first, Paper & Ink YÖKDİL Science English study studio with 3 independent device shells (Android Mobile, Android Tablet & Desktop), interactive tap-to-gloss dictionary, S-Pen scratchpad, and serverless QR sync.**

[![Live App](https://img.shields.io/badge/Live_PWA-GitHub_Pages-B45309?style=for-the-badge&logo=githubpages&logoColor=white)](https://hafizbasem.github.io/yokdil-fen-atolyesi/)
[![CI Privacy & Lint](https://github.com/hafizbasem/yokdil-fen-atolyesi/actions/workflows/ci.yml/badge.svg)](https://github.com/hafizbasem/yokdil-fen-atolyesi/actions/workflows/ci.yml)
[![Zero Dependencies](https://img.shields.io/badge/Architecture-Vanilla_JS_PWA-22C55E?style=for-the-badge&logo=pwa&logoColor=white)](#architecture)
[![License: MIT](https://img.shields.io/badge/License-MIT-3B82F6?style=for-the-badge)](LICENSE)

</div>

---

## Overview

**YÖKDİL Fen Bilimleri Çalışma Atölyesi** is a zero-framework Progressive Web Application built for focused YÖKDİL Science English exam preparation. It runs **100% locally in your browser out of the box** (with offline Service Worker caching, `localStorage` persistence, and serverless QR transfer between phone and tablet), while optionally supporting **Bring-Your-Own Cloud Firestore** for real-time multi-device sync and a live educator dashboard (`admin.html`).

### Core Highlights

| Feature | Description |
| :--- | :--- |
| **3 Independent Device Shells** | Dedicated UIs for **Mobile (`<600px`)** (Material 3 bottom bar, swipe-to-strike), **Tablet (`600–1149px`)** (76px Navigation Rail, flippable dual-pane studio), and **Desktop (`≥1150px`)** (3-pane desk + keyboard shortcuts) |
| **YÖKDİL Pedagogy Suite** | Smart Daily 12-question mix, 2-stage hints (**Context Light** + **50/50**), 260+ science-term **Tap-to-Gloss Dictionary** with speech pronunciation (`🔊`), A–E elimination analysis, full Turkish translations, and Pocket Grammar Guide |
| **Stylus & Ink Scratchpad** | Built-in finger / S-Pen underline and annotation canvas directly over questions |
| **Spaced-Repetition Mistake Box** | Automatic tracking of missed questions, Mini Mock Exams with estimated YÖKDİL score, and personal notes |
| **Serverless QR Device Transfer** | Export/import full study progress between phone, tablet, and desktop via QR code or JSON backup — no account required |
| **3 Calm Reading Themes** | `Paper & Ivory`, `Lavender Mist`, and `Night Lavender` + scalable typography (`A− / A / A+`) |
| **ÖSYM PDF Importer** | Local helper (`pdf_ekle.py`) to parse official ÖSYM exam PDFs into structured question sets |

---

## Quick Start (Instant Offline Mode)

No build tools or backend required:

```bash
git clone https://github.com/hafizbasem/yokdil-fen-atolyesi.git
cd yokdil-fen-atolyesi

# Serve locally
python -m http.server 8080
```

Open `http://localhost:8080` in your browser or visit the live hosted PWA:
- **Live URL:** https://hafizbasem.github.io/yokdil-fen-atolyesi/

---

## Optional: Bring Your Own Firebase (Real-Time Cloud Sync)

The public deployment runs completely offline with zero external credentials. If you want real-time phone ↔ tablet sync and the `admin.html` management console on your own deployment:

1. Copy [`js/core/firebase-config.example.js`](js/core/firebase-config.example.js) to `js/core/firebase-config.local.js` (gitignored) and add your Firebase Web App config.
2. Set your project ID in `.firebaserc`.
3. Deploy the included strict [`firestore.rules`](firestore.rules):
   ```bash
   firebase deploy --only firestore:rules
   ```
4. Grant the `{ admin: true }` custom claim to your admin account via Firebase Admin SDK (`auth.setCustomUserClaims(uid, { admin: true })`).

---

## Project Structure

```text
yokdil-fen-atolyesi/
├── index.html                           # Main adaptive PWA entry point
├── admin.html                           # Optional educator/admin live dashboard
├── manifest.webmanifest & sw.js         # PWA manifest + Network-First / SWR Service Worker
├── css/                                 # Independent tokens, mobile, tablet, desktop & admin styles
├── js/
│   ├── app.js & admin.js                # Student & admin orchestrators
│   ├── core/                            # Store, gestures, scratchpad, QR sync, optional Firebase bridge
│   ├── data/studio-config.js            # Customizable study targets, themes & ÖSYM archive links
│   └── views/                           # Mobile, Tablet & Desktop views
├── pdf_ekle.py                          # Python ÖSYM PDF question parser
└── firestore.rules                      # Generic custom-claim Firestore Security Rules
```

---

## Contributing & Security

- Read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before opening a pull request.
- Report security issues privately via [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE).
