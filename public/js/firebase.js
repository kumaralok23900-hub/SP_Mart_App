import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, addDoc, updateDoc, deleteDoc, doc, collection, query, where, getDocs, serverTimestamp, orderBy
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const fb = { RecaptchaVerifier, signInWithPhoneNumber, onAuthStateChanged, signOut, addDoc, updateDoc, deleteDoc, doc, collection, query, where, getDocs, serverTimestamp, orderBy };
