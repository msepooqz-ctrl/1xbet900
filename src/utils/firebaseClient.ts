import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAnalytics,
  isSupported as isAnalyticsSupported,
  type Analytics,
} from 'firebase/analytics';

export const firebaseConfig = {
  apiKey: 'AIzaSyDcT4KhPWduKq4AzpGhyxxaD2MU4DjCSDQ',
  authDomain: 'c8ad7c49-cb5.firebaseapp.com',
  projectId: 'c8ad7c49-cb5',
  storageBucket: 'c8ad7c49-cb5.firebasestorage.app',
  messagingSenderId: '51872434462',
  appId: '1:51872434462:web:998414723144a95dfe610f',
  measurementId: 'G-DNEWP38T17',
} as const;

export const firebaseApp: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let analyticsPromise: Promise<Analytics | null> | null = null;

export function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!analyticsPromise) {
    analyticsPromise = isAnalyticsSupported()
      .then((supported) => (supported ? getAnalytics(firebaseApp) : null))
      .catch(() => null);
  }
  return analyticsPromise;
}
