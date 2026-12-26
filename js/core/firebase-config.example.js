/**
 * Optional Cloud Firestore Sync Configuration Template
 *
 * By default, YÖKDİL Fen Atölyesi works 100% offline using browser localStorage
 * and serverless QR-code cross-device transfer.
 *
 * To enable optional real-time Cloud Firestore sync on your own deployment:
 * 1. Copy this file to `js/core/firebase-config.local.js` (gitignored).
 * 2. Fill in your own Firebase Web App credentials.
 * 3. Deploy `firestore.rules` to your Firebase project and set the `admin: true`
 *    custom claim on your admin account via Firebase Admin SDK.
 */
window.YOKDIL_FIREBASE_CONFIG = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_FIREBASE_APP_ID"
};
