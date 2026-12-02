import { initializeApp } from "firebase/app";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateEmail,
  updateProfile
} from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch
} from "firebase/firestore";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyA9QsbH3RGj352hHZYIyHq69BPHejB-EiU",
  authDomain: "pidr-48d48.firebaseapp.com",
  projectId: "pidr-48d48",
  storageBucket: "pidr-48d48.firebasestorage.app",
  messagingSenderId: "431648679886",
  appId: "1:431648679886:web:11a5b52bb2844dd2d2ed9f",
  measurementId: "G-QLTZ6YYJT9"
};

const firebaseApp = initializeApp(FIREBASE_CONFIG);

export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export const ADMIN_EMAIL = "rashid221097@gmail.com";
export const SETTINGS_DOC_PATH = ["settings", "integrations"];

export {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onAuthStateChanged,
  onSnapshot,
  serverTimestamp,
  setDoc,
  signInWithEmailAndPassword,
  signOut,
  updateDoc,
  updateEmail,
  updateProfile,
  writeBatch
};
