import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Database IDs
export const PRIMARY_DB_ID = firebaseConfig.firestoreDatabaseId || '(default)';
export const NAGPUR_POLICE_DB_ID = PRIMARY_DB_ID;
export const AEGIS_SAFE_DB_ID = PRIMARY_DB_ID;
export const DEFAULT_DB_ID = '(default)';

// Use the same explicitly named Firestore database as the Citizen SOS writer.
export const db: Firestore = getFirestore(app, PRIMARY_DB_ID);

export const auth = getAuth(app);

// Database instance accessor with graceful fallback to standard default db
export function getDb(databaseId?: string): Firestore {
  if (!databaseId || databaseId === '(default)' || databaseId === 'default') {
    return db;
  }
  try {
    return getFirestore(app, databaseId);
  } catch {
    return db;
  }
}

export const TARGET_DB_ID = PRIMARY_DB_ID;

export default firebaseConfig;
