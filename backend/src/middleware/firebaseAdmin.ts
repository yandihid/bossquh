import * as admin from 'firebase-admin';

// Initialize Firebase Admin SDK using Application Default Credentials (ADC)
// On Cloud Run, ADC automatically uses the service account attached to the Cloud Run service.
// Locally, set GOOGLE_APPLICATION_CREDENTIALS env var to point to a service account key JSON.
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId: process.env.FIREBASE_PROJECT_ID,
  });
}

const db: admin.firestore.Firestore = admin.firestore();
db.settings({ ignoreUndefinedProperties: true });
const auth: admin.auth.Auth = admin.auth();


export { db, auth, admin };
