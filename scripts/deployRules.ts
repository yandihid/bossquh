import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';

const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || path.resolve(__dirname, '../bossquh-firebase-adminsdk-fbsvc-7fedc56a3d.json');
const rulesPath = path.resolve(__dirname, '../firestore.rules');

// Read service account safely
const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
const rulesSource = fs.readFileSync(rulesPath, 'utf8');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: 'bossquh',
  });
}

async function deploy() {
  try {
    const rules = admin.securityRules();
    console.log('Deploying Firestore Rules from source...');
    await rules.releaseFirestoreRulesetFromSource(rulesSource);
    console.log('Successfully deployed Firestore Security Rules!');
    process.exit(0);
  } catch (error) {
    console.error('Failed to deploy rules:', error);
    process.exit(1);
  }
}

deploy();
