/**
 * Firebase web configuration.
 *
 * These values are public by design (they ship to every browser). Environment
 * variables override them so the same build can target another Firebase project.
 */
export const firebaseWebConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDSprTTSGQMqNXsn_F8WJamJOXq9rhXA1Y",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "telestore-cloud.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "telestore-cloud",
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "telestore-cloud.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "782478617976",
  appId:
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:782478617976:web:0849ae4a6fb5aca5256c8d",
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-2W9VJTJHRQ",
};

export function isAuthConfigured(): boolean {
  return Boolean(firebaseWebConfig.apiKey && firebaseWebConfig.projectId);
}

/**
 * Server-side access (Firestore + user management) needs a service account.
 * Pass the full JSON in FIREBASE_SERVICE_ACCOUNT, or the three split values.
 */
export function hasAdminCredentials(): boolean {
  if (process.env.FIREBASE_SERVICE_ACCOUNT && process.env.FIREBASE_SERVICE_ACCOUNT.trim()) return true;
  return Boolean(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY);
}
