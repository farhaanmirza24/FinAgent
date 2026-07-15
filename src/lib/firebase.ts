import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

// Declare compile-time global injected by Vite
declare const __FIREBASE_CONFIG__: any;

// Safe access to Vite's environment variables to satisfy compiler checks
const appEnv = (import.meta as any).env || {};

// Use injected build-time config or fallback to environment variables
const firebaseConfig = {
  projectId: appEnv.VITE_FIREBASE_PROJECT_ID || (typeof __FIREBASE_CONFIG__ !== 'undefined' ? __FIREBASE_CONFIG__?.projectId : undefined),
  appId: appEnv.VITE_FIREBASE_APP_ID || (typeof __FIREBASE_CONFIG__ !== 'undefined' ? __FIREBASE_CONFIG__?.appId : undefined),
  apiKey: appEnv.VITE_FIREBASE_API_KEY || (typeof __FIREBASE_CONFIG__ !== 'undefined' ? __FIREBASE_CONFIG__?.apiKey : undefined),
  authDomain: appEnv.VITE_FIREBASE_AUTH_DOMAIN || (typeof __FIREBASE_CONFIG__ !== 'undefined' ? __FIREBASE_CONFIG__?.authDomain : undefined),
  storageBucket: appEnv.VITE_FIREBASE_STORAGE_BUCKET || (typeof __FIREBASE_CONFIG__ !== 'undefined' ? __FIREBASE_CONFIG__?.storageBucket : undefined),
  messagingSenderId: appEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || (typeof __FIREBASE_CONFIG__ !== 'undefined' ? __FIREBASE_CONFIG__?.messagingSenderId : undefined),
  measurementId: appEnv.VITE_FIREBASE_MEASUREMENT_ID || (typeof __FIREBASE_CONFIG__ !== 'undefined' ? __FIREBASE_CONFIG__?.measurementId : undefined),
  oAuthClientId: appEnv.VITE_FIREBASE_OAUTH_CLIENT_ID || (typeof __FIREBASE_CONFIG__ !== 'undefined' ? __FIREBASE_CONFIG__?.oAuthClientId : undefined),
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
