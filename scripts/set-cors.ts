import * as admin from 'firebase-admin';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env') });

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  process.env.GOOGLE_APPLICATION_CREDENTIALS = path.resolve(__dirname, '../bossquh-firebase-adminsdk-fbsvc-7fedc56a3d.json');
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId: 'bossquh',
  });
}

async function setCors() {
  const bucketName = 'bossquh.firebasestorage.app';
  console.log(`Setting CORS for bucket: ${bucketName}...`);
  
  try {
    const bucket = admin.storage().bucket(bucketName);
    
    await bucket.setCorsConfiguration([
      {
        maxAgeSeconds: 3600,
        method: ['GET', 'HEAD', 'OPTIONS'],
        origin: ['*'],
        responseHeader: ['Content-Type', 'Access-Control-Allow-Origin', 'Authorization'],
      },
    ]);
    
    console.log('CORS configuration updated successfully!');
  } catch (err) {
    console.error('Error setting CORS:', err);
  }
}

setCors();
