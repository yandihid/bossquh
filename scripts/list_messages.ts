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

async function listMessages() {
  try {
    const quotationId = 'BjQEWqbHmWJuH2XG3Cwo';
    console.log(`Fetching messages for quotation ${quotationId} from Firestore...`);
    const snap = await db.collection('quotations').doc(quotationId).collection('messages').get();
    console.log(`Found ${snap.size} messages:`);
    snap.forEach((doc) => {
      console.log(`ID: ${doc.id}, Sender: ${doc.data().sender}, Text: ${doc.data().text}, Timestamp: ${doc.data().timestamp?.toDate()}`);
    });
  } catch (error) {
    console.error('Error fetching messages:', error);
  }
  process.exit(0);
}

listMessages();
