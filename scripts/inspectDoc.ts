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

async function inspect() {
  const docId = 'udoCXz0WzSHU9sS9zZHJ';
  const snap = await db.collection('quotations').doc(docId).get();
  if (snap.exists) {
    console.log('Quotation document:', snap.id, snap.data());
  } else {
    console.log('Quotation document not found.');
  }

  // Also print customers
  const customersSnap = await db.collection('customers').get();
  customersSnap.forEach((doc) => {
    console.log('Customer document:', doc.id, doc.data());
  });
}

inspect();
