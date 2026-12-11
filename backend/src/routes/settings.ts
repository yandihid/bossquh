import { Router, Request, Response } from 'express';
import { z } from 'zod';
import * as crypto from 'crypto';
import { db, admin } from '../middleware/firebaseAdmin';
import { authMiddleware, requireAdmin } from '../middleware/authMiddleware';

const router = Router();

const DEFAULT_TERMS_AND_CONDITIONS = [
  'Harga yang tercantum sudah merupakan harga net.',
  'Pembayaran dilakukan selambat-lambatnya 14 hari kerja.',
  'Penawaran ini berlaku sesuai dengan tanggal validitas di atas.',
];

const settingsSchema = z.object({
  companyName: z.string().min(1).max(200),
  addressLine1: z.string().min(1).max(200),
  addressLine2: z.string().min(1).max(200),
  contactInfo: z.string().min(1).max(200),
  logoBase64: z.string().optional().or(z.literal('')),
  esignBase64: z.string().optional().or(z.literal('')),
  termsAndConditions: z.array(z.string().max(500)).max(20).optional(),
});

// GET /settings
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const docRef = db.collection('settings').doc('global');
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      res.status(200).json({
        companyName: 'PT Bossquh Solusi Teknologi',
        addressLine1: 'Sudirman Central Business District (SCBD)',
        addressLine2: 'Jakarta Selatan, Indonesia',
        contactInfo: 'support@bossquh.com | +62 (21) 5088-0123',
        logoUrl: '',
        esignUrl: '',
        termsAndConditions: DEFAULT_TERMS_AND_CONDITIONS,
      });
      return;
    }
    const data = docSnap.data() || {};
    const termsAndConditions =
      Array.isArray(data.termsAndConditions) && data.termsAndConditions.length > 0
        ? data.termsAndConditions
        : DEFAULT_TERMS_AND_CONDITIONS;
    res.status(200).json({ ...data, termsAndConditions });
  } catch (err: unknown) {
    console.error('[getSettings] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

// PUT /settings (Admin only)
router.put('/', authMiddleware, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const parseResult = settingsSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Validation failed.',
      details: parseResult.error.flatten().fieldErrors,
    });
    return;
  }

  const {
    companyName,
    addressLine1,
    addressLine2,
    contactInfo,
    logoBase64,
    esignBase64,
    termsAndConditions,
  } = parseResult.data;

  try {
    let logoUrl = '';
    let esignUrl = '';
    let resolvedTerms = [...DEFAULT_TERMS_AND_CONDITIONS];

    // Check if previous settings exist to preserve old URLs and terms if not updated
    const docRef = db.collection('settings').doc('global');
    const docSnap = await docRef.get();
    if (docSnap.exists) {
      const currentData = docSnap.data() || {};
      logoUrl = currentData.logoUrl || '';
      esignUrl = currentData.esignUrl || '';
      if (Array.isArray(currentData.termsAndConditions) && currentData.termsAndConditions.length > 0) {
        resolvedTerms = currentData.termsAndConditions;
      }
    }

    if (termsAndConditions !== undefined) {
      const cleanedTerms = termsAndConditions.map((item) => item.trim()).filter(Boolean);
      if (cleanedTerms.length === 0) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Minimal 1 poin Keterangan / S&K harus diisi.',
          details: { termsAndConditions: ['Minimal 1 poin Keterangan / S&K harus diisi.'] },
        });
        return;
      }
      resolvedTerms = cleanedTerms;
    }

    const bucketName = process.env.FIREBASE_STORAGE_BUCKET || 'bossquh.firebasestorage.app';
    const bucket = admin.storage().bucket(bucketName);

    // If logoBase64 starts with the correct header, decode and save to Firebase Storage
    if (logoBase64 && logoBase64.startsWith('data:image/webp;base64,')) {
      const base64Data = logoBase64.replace(/^data:image\/webp;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      const filePath = 'branding/logo.webp';
      const file = bucket.file(filePath);
      const downloadToken = crypto.randomUUID();

      await file.save(buffer, {
        metadata: {
          contentType: 'image/webp',
          cacheControl: 'public, max-age=31536000',
          metadata: {
            firebaseStorageDownloadTokens: downloadToken,
          },
        },
      });

      logoUrl = `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(filePath)}?alt=media&token=${downloadToken}`;
    }

    // If esignBase64 starts with the correct header, decode and save to Firebase Storage
    if (esignBase64 && esignBase64.startsWith('data:image/webp;base64,')) {
      const base64Data = esignBase64.replace(/^data:image\/webp;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      const filePath = 'branding/esign.webp';
      const file = bucket.file(filePath);
      const downloadToken = crypto.randomUUID();

      await file.save(buffer, {
        metadata: {
          contentType: 'image/webp',
          cacheControl: 'private, max-age=31536000',
          metadata: {
            firebaseStorageDownloadTokens: downloadToken,
          },
        },
      });

      esignUrl = `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(filePath)}?alt=media&token=${downloadToken}`;
    }

    const settingsDoc = {
      companyName,
      addressLine1,
      addressLine2,
      contactInfo,
      logoUrl,
      esignUrl,
      termsAndConditions: resolvedTerms,
      updatedAt: new Date().toISOString(),
    };

    await docRef.set(settingsDoc, { merge: true });
    res.status(200).json({ message: 'Settings updated successfully.', settings: settingsDoc });
  } catch (err: unknown) {
    console.error('[updateSettings] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

export default router;
