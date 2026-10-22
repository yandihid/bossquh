import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';

if (!admin.apps.length) {
  let credential: admin.credential.Credential;

  const credEnv = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const isSafeCredEnv = credEnv && !credEnv.includes('\0') && !credEnv.includes('\u0000') && !/%00/i.test(credEnv);
  const resolvedCred = isSafeCredEnv
    ? (path.isAbsolute(credEnv) ? path.resolve(credEnv) : path.resolve(process.cwd(), credEnv))
    : null;

  if (resolvedCred && fs.existsSync(resolvedCred)) {
    const sa = JSON.parse(fs.readFileSync(resolvedCred, 'utf8'));
    credential = admin.credential.cert(sa);
  } else {
    const cwd = process.cwd();
    const candidates = [
      path.resolve(cwd, 'bossquh-firebase-adminsdk-fbsvc-7fedc56a3d.json'),
      path.resolve(cwd, '../bossquh-firebase-adminsdk-fbsvc-7fedc56a3d.json'),
      path.resolve(__dirname, '../../../bossquh-firebase-adminsdk-fbsvc-7fedc56a3d.json'),
      path.resolve(__dirname, '../../bossquh-firebase-adminsdk-fbsvc-7fedc56a3d.json'),
    ].filter((p) => !p.includes('\0') && !p.includes('\u0000') && !/%00/i.test(p));
    const found = candidates.find((p) => fs.existsSync(p));
    if (found) {
      const sa = JSON.parse(fs.readFileSync(found, 'utf8'));
      credential = admin.credential.cert(sa);
    } else {
      credential = admin.credential.applicationDefault();
    }
  }

  admin.initializeApp({
    credential,
    projectId: process.env.FIREBASE_PROJECT_ID || 'bossquh',
  });
}

const db: admin.firestore.Firestore = admin.firestore();
db.settings({ ignoreUndefinedProperties: true });
const auth: admin.auth.Auth = admin.auth();

export { db, auth, admin };
