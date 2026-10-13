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

interface QuotationDoc {
  id: string;
  createdAt: string;
  [key: string]: unknown;
}

async function runMigration() {
  try {
    console.log('Fetching all quotations from Firestore...');
    const snap = await db.collection('quotations').get();
    console.log(`Fetched ${snap.size} quotations.`);

    // 1. Parse and extract required fields
    const quotations: QuotationDoc[] = [];
    snap.forEach((doc) => {
      const data = doc.data();
      quotations.push({
        id: doc.id,
        createdAt: data.createdAt || new Date().toISOString(),
        ...data,
      });
    });

    // 2. Group by YYYYMM (YearMonth)
    const groups: { [key: string]: QuotationDoc[] } = {};
    for (const q of quotations) {
      const date = new Date(q.createdAt);
      const yearStr = String(date.getFullYear());
      const monthStr = String(date.getMonth() + 1).padStart(2, '0');
      const key = `${yearStr}${monthStr}`; // e.g. "202606"

      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(q);
    }

    console.log('Grouping statistics:');
    for (const key of Object.keys(groups)) {
      console.log(`- Month ${key}: ${groups[key].length} quotations`);
    }

    // 3. For each group, sort by createdAt ASC and generate numbers
    const batchList: Array<{ ref: admin.firestore.DocumentReference; data: Record<string, unknown> }> = [];
    const counterUpdates: Array<{ ref: admin.firestore.DocumentReference; count: number }> = [];

    for (const key of Object.keys(groups)) {
      const groupQuots = groups[key];
      // Sort chronologically
      groupQuots.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      const yearStr = key.slice(0, 4);
      const monthStr = key.slice(4);

      let seq = 1;
      for (const q of groupQuots) {
        const quotationNumber = `Q-${yearStr.slice(-2)}${monthStr}${String(seq).padStart(3, '0')}`;
        console.log(`Assigning ${quotationNumber} to document ID ${q.id} (Created at: ${q.createdAt})`);

        const ref = db.collection('quotations').doc(q.id);
        batchList.push({
          ref,
          data: { quotationNumber, updatedAt: new Date().toISOString() },
        });

        seq++;
      }

      // Initialize counter to the final sequence count
      const counterRef = db.collection('counters').doc(`quotations_${key}`);
      counterUpdates.push({ ref: counterRef, count: seq - 1 });
    }

    // 4. Commit updates in batches of 400
    console.log(`Committing ${batchList.length} updates and ${counterUpdates.length} counters to Firestore...`);
    
    let batch = db.batch();
    let opCount = 0;

    for (const update of batchList) {
      batch.update(update.ref, update.data);
      opCount++;

      if (opCount === 400) {
        await batch.commit();
        console.log('Committed batch of 400 updates.');
        batch = db.batch();
        opCount = 0;
      }
    }

    // Add counter updates to the batch (or final batch)
    for (const cUpdate of counterUpdates) {
      batch.set(cUpdate.ref, { count: cUpdate.count });
      opCount++;

      if (opCount === 400) {
        await batch.commit();
        console.log('Committed batch of 400 updates (including counters).');
        batch = db.batch();
        opCount = 0;
      }
    }

    // Commit any remaining operations
    if (opCount > 0) {
      await batch.commit();
      console.log('Committed final batch.');
    }

    console.log('Migration successfully completed!');
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

runMigration();
