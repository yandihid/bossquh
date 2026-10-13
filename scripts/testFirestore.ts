import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';

const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || path.resolve(__dirname, '../bossquh-firebase-adminsdk-fbsvc-7fedc56a3d.json');
const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: 'bossquh',
  });
}

const db = admin.firestore();

async function testRead() {
  try {
    console.log('Fetching quotations via Admin SDK...');
    const snap = await db.collection('quotations').orderBy('createdAt', 'desc').get();
    console.log(`Successfully fetched ${snap.size} quotations!`);
    snap.forEach(doc => {
      console.log(doc.id, doc.data());
    });
    process.exit(0);
  } catch (error) {
    console.error('Failed to read from Firestore:', error);
    process.exit(1);
  }
}

testRead();
