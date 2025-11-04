// src/firebase.js
import { initializeApp, getApps, getApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBNgh2yvTVHIm3bOK4XS7aHKmnMHUiV5vE",
  authDomain: "nvoiceabc.firebaseapp.com",
  databaseURL: "https://nvoiceabc-default-rtdb.firebaseio.com",
  projectId: "nvoiceabc",
  storageBucket: "nvoiceabc.firebasestorage.app",
  messagingSenderId: "474797124501",
  appId: "1:474797124501:web:f9c57ded6d581717b1249c",
  measurementId: "G-GTNHT51814"
};

// ✅ prevent app/duplicate-app
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const rtdb = getDatabase(app);   // Realtime DB (used by booking)
export const auth = getAuth(app);       // Auth
export const firestore = getFirestore(app); // Firestore
