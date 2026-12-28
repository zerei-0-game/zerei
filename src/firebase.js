// Só o que o site usa do Firebase. "npm run vendor" gera js/firebase.js a partir daqui.
export { initializeApp } from 'firebase/app';
export {
  getAuth, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signInWithPopup, GoogleAuthProvider, sendPasswordResetEmail, sendEmailVerification, updateProfile, signOut
} from 'firebase/auth';
export {
  getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query,
  where, serverTimestamp, Timestamp, writeBatch, deleteField
} from 'firebase/firestore';
