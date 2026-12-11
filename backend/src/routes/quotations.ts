import { Router, Request, Response } from 'express';
import { z } from 'zod';
import * as crypto from 'crypto';
import { db, admin } from '../middleware/firebaseAdmin';
import { requireAdmin } from '../middleware/authMiddleware';

const router = Router();

// Zod validations
const quotationItemSchema = z.object({
  description: z.string().min(1).max(200),
  itemDescription: z.string().max(2000).optional(),
  qty: z.number().positive(),
  unit: z.string().max(50).optional(),
  unitPrice: z.number().nonnegative(),
  discountType: z.enum(['PERCENTAGE', 'FIXED', 'NONE']),
  discountValue: z.number().nonnegative(),
});

const createQuotationSchema = z.object({
  customerId: z.string().min(1),
  validUntil: z.string().datetime(),
  quotationDate: z.string().datetime().optional(),
  notes: z.string().max(2000).optional(),
  items: z.array(quotationItemSchema).optional(),
  globalDiscountType: z.enum(['PERCENTAGE', 'FIXED', 'NONE']),
  globalDiscountValue: z.number().nonnegative(),
  openingRemarks: z.string().max(2000).optional(),
  closingRemarks: z.string().max(2000).optional(),
  termsAndConditions: z.array(z.string().max(500)).max(20).optional(),
  signatoryName: z.string().max(200).optional(),
  signatoryRole: z.string().max(200).optional(),
  esignBase64: z.string().optional().or(z.literal('')),
  esignUrl: z.string().optional().or(z.literal('')),
});

const updateQuotationSchema = createQuotationSchema.partial().extend({
  status: z.enum(['DRAFT', 'SENT']).optional(),
});

// Helper for integer-safe calculations matching frontend
function calculateQuotationBackend(
  items: z.infer<typeof quotationItemSchema>[],
  globalDiscountType: 'PERCENTAGE' | 'FIXED' | 'NONE',
  globalDiscountValue: number
) {
  const calculatedItems = items.map((item) => {
    const itemSubtotal = item.qty * item.unitPrice;

    let discount = 0;
    if (item.discountType === 'PERCENTAGE') {
      discount = Math.round(itemSubtotal * (item.discountValue / 100));
    } else if (item.discountType === 'FIXED') {
      discount = item.discountValue;
    }

    discount = Math.min(itemSubtotal, discount);
    const subtotalAfterDiscount = itemSubtotal - discount;

    return {
      description: item.description,
      itemDescription: item.itemDescription,
      qty: item.qty,
      unit: item.unit,
      unitPrice: item.unitPrice,
      discountType: item.discountType,
      discountValue: item.discountValue,
      subtotal: itemSubtotal,
      subtotalAfterDiscount,
    };
  });

  const subtotal = calculatedItems.reduce((acc, cur) => acc + cur.subtotalAfterDiscount, 0);

  let globalDiscount = 0;
  if (globalDiscountType === 'PERCENTAGE') {
    globalDiscount = Math.round(subtotal * (globalDiscountValue / 100));
  } else if (globalDiscountType === 'FIXED') {
    globalDiscount = globalDiscountValue;
  }

  globalDiscount = Math.min(subtotal, globalDiscount);
  const grandTotal = subtotal - globalDiscount;

  return {
    items: calculatedItems,
    subtotal,
    globalDiscount,
    grandTotal,
  };
}

// POST /
router.post('/', async (req: Request, res: Response): Promise<void> => {
  const parseResult = createQuotationSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Validation failed.',
      details: parseResult.error.flatten().fieldErrors,
    });
    return;
  }

  const {
    customerId,
    validUntil,
    notes,
    items = [],
    globalDiscountType,
    globalDiscountValue,
    openingRemarks,
    closingRemarks,
    termsAndConditions,
    signatoryName,
    signatoryRole,
    esignBase64,
    esignUrl,
    quotationDate,
  } = parseResult.data;

  try {
    // 1. Fetch customer for write-time denormalization
    const customerSnap = await db.collection('customers').doc(customerId).get();
    if (!customerSnap.exists) {
      res.status(400).json({
        error: 'CUSTOMER_NOT_FOUND',
        message: `Customer with ID "${customerId}" not found.`,
        details: { customerId },
      });
      return;
    }
    const customer = customerSnap.data()!;

    // 2. Perform calculations
    const calcResult = calculateQuotationBackend(items, globalDiscountType, globalDiscountValue);

    // 3. Generate sequential quotationNumber via transactional counter
    const now = new Date();
    const yearStr = String(now.getFullYear());
    const monthStr = String(now.getMonth() + 1).padStart(2, '0');
    const counterRef = db.collection('counters').doc(`quotations_${yearStr}${monthStr}`);

    const sequence = await db.runTransaction(async (transaction) => {
      const counterSnap = await transaction.get(counterRef);
      if (!counterSnap.exists) {
        transaction.set(counterRef, { count: 1 });
        return 1;
      } else {
        const currentCount = counterSnap.data()?.count || 0;
        const nextCount = currentCount + 1;
        transaction.update(counterRef, { count: nextCount });
        return nextCount;
      }
    });

    const quotationNumber = `Q-${yearStr.slice(-2)}${monthStr}${String(sequence).padStart(3, '0')}`;

    // 4. Construct document
    const docRef = db.collection('quotations').doc();
    const docId = docRef.id;

    let finalEsignUrl = esignUrl || '';
    if (esignBase64 && esignBase64.startsWith('data:image/webp;base64,')) {
      const base64Data = esignBase64.replace(/^data:image\/webp;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      const bucketName = process.env.FIREBASE_STORAGE_BUCKET || 'bossquh.firebasestorage.app';
      const bucket = admin.storage().bucket(bucketName);
      const filePath = `quotations/${docId}/esign.webp`;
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

      finalEsignUrl = `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(filePath)}?alt=media&token=${downloadToken}`;
    }

    const cleanedTerms = termsAndConditions?.map((t) => t.trim()).filter(Boolean);

    const quotationDoc = {
      docId,
      quotationNumber,
      customerId,
      subtotal: calcResult.subtotal,
      globalDiscountType,
      globalDiscountValue,
      amount: calcResult.grandTotal,
      validUntil,
      quotationDate: quotationDate || now.toISOString(),
      status: 'DRAFT',
      _denormalized: {
        customerName: customer.name,
        contactEmail: customer.contactEmail,
        company: customer.company,
        phone: customer.phone || '',
        showEmailOnPdf: customer.showEmailOnPdf !== false,
        showPhoneOnPdf: customer.showPhoneOnPdf !== false,
      },
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      createdBy: req.user?.uid || 'anonymous',
      items: calcResult.items,
      notes,
      openingRemarks,
      closingRemarks,
      ...(cleanedTerms && cleanedTerms.length > 0 ? { termsAndConditions: cleanedTerms } : {}),
      signatoryName: signatoryName || '',
      signatoryRole: signatoryRole || '',
      esignUrl: finalEsignUrl,
    };

    await docRef.set(quotationDoc);
    res.status(201).json(quotationDoc);
  } catch (err: unknown) {
    console.error('[createQuotation] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

// PUT /:id
router.put('/:id', async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  const parseResult = updateQuotationSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Validation failed.',
      details: parseResult.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const docRef = db.collection('quotations').doc(id);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      res.status(404).json({
        error: 'QUOTATION_NOT_FOUND',
        message: 'Quotation not found.',
        details: { id },
      });
      return;
    }
    const currentData = docSnap.data()!;

    // §2.3 Aturan #2: Immutabilitas Terminal State: APPROVED, REJECTED, EXPIRED cannot be altered
    if (['APPROVED', 'REJECTED', 'EXPIRED'].includes(currentData.status)) {
      res.status(409).json({
        error: 'TERMINAL_STATE_LOCKED',
        message: `Quotation is in terminal state '${currentData.status}' and cannot be modified.`,
        details: { currentStatus: currentData.status },
      });
      return;
    }

    const updateData: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (parseResult.data.quotationDate !== undefined) {
      updateData.quotationDate = parseResult.data.quotationDate;
    }

    // Customer update
    if (parseResult.data.customerId && parseResult.data.customerId !== currentData.customerId) {
      const customerSnap = await db.collection('customers').doc(parseResult.data.customerId).get();
      if (!customerSnap.exists) {
        res.status(400).json({
          error: 'CUSTOMER_NOT_FOUND',
          message: `Customer with ID "${parseResult.data.customerId}" not found.`,
          details: { customerId: parseResult.data.customerId },
        });
        return;
      }
      const customer = customerSnap.data()!;
      updateData.customerId = parseResult.data.customerId;
      updateData._denormalized = {
        customerName: customer.name,
        contactEmail: customer.contactEmail,
        company: customer.company,
        phone: customer.phone || '',
        showEmailOnPdf: customer.showEmailOnPdf !== false,
        showPhoneOnPdf: customer.showPhoneOnPdf !== false,
      };
    }

    // Calculations update
    const items = parseResult.data.items !== undefined ? parseResult.data.items : currentData.items || [];
    const globalDiscountType = parseResult.data.globalDiscountType !== undefined ? parseResult.data.globalDiscountType : currentData.globalDiscountType || 'NONE';
    const globalDiscountValue = parseResult.data.globalDiscountValue !== undefined ? parseResult.data.globalDiscountValue : currentData.globalDiscountValue || 0;

    const calcResult = calculateQuotationBackend(items, globalDiscountType, globalDiscountValue);
    updateData.items = calcResult.items;
    updateData.subtotal = calcResult.subtotal;
    updateData.globalDiscountType = globalDiscountType;
    updateData.globalDiscountValue = globalDiscountValue;
    updateData.amount = calcResult.grandTotal;

    if (parseResult.data.validUntil !== undefined) updateData.validUntil = parseResult.data.validUntil;
    if (parseResult.data.notes !== undefined) updateData.notes = parseResult.data.notes;
    if (parseResult.data.status !== undefined) updateData.status = parseResult.data.status;
    if (parseResult.data.openingRemarks !== undefined) updateData.openingRemarks = parseResult.data.openingRemarks;
    if (parseResult.data.closingRemarks !== undefined) updateData.closingRemarks = parseResult.data.closingRemarks;
    if (parseResult.data.termsAndConditions !== undefined) {
      updateData.termsAndConditions = parseResult.data.termsAndConditions.map((t) => t.trim()).filter(Boolean);
    }
    if (parseResult.data.signatoryName !== undefined) updateData.signatoryName = parseResult.data.signatoryName;
    if (parseResult.data.signatoryRole !== undefined) updateData.signatoryRole = parseResult.data.signatoryRole;

    // eSign update
    if (parseResult.data.esignBase64 && parseResult.data.esignBase64.startsWith('data:image/webp;base64,')) {
      const base64Data = parseResult.data.esignBase64.replace(/^data:image\/webp;base64,/, '');
      const buffer = Buffer.from(base64Data, 'base64');
      const bucketName = process.env.FIREBASE_STORAGE_BUCKET || 'bossquh.firebasestorage.app';
      const bucket = admin.storage().bucket(bucketName);
      const filePath = `quotations/${id}/esign.webp`;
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

      updateData.esignUrl = `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(filePath)}?alt=media&token=${downloadToken}`;
    } else if (parseResult.data.esignUrl !== undefined) {
      updateData.esignUrl = parseResult.data.esignUrl;
    }

    await docRef.update(updateData);
    res.status(200).json({ message: 'Quotation updated successfully.' });
  } catch (err: unknown) {
    console.error('[updateQuotation] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

// DELETE /:id — Delete Quotation (Protected per business-logic.md §2.3 Aturan #1)
router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  try {
    const docRef = db.collection('quotations').doc(id);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      res.status(404).json({
        error: 'QUOTATION_NOT_FOUND',
        message: 'Quotation not found.',
        details: { id },
      });
      return;
    }

    const currentData = docSnap.data()!;

    // §2.3 Aturan #1: Proteksi Penghapusan — Hanya DRAFT yang boleh dihapus
    if (currentData.status !== 'DRAFT') {
      res.status(409).json({
        error: 'CANNOT_DELETE_ACTIVE_QUOTATION',
        message: `Quotation dengan status '${currentData.status}' dilarang dihapus. Hanya status 'DRAFT' yang boleh dihapus.`,
        details: { status: currentData.status },
      });
      return;
    }

    // §2.3 Aturan #1: Dilarang menghapus jika memiliki dokumen di quotation_notes
    const notesSnap = await db.collection('quotation_notes').where('quotationId', '==', id).limit(1).get();
    if (!notesSnap.empty) {
      res.status(409).json({
        error: 'QUOTATION_HAS_NOTES',
        message: 'Quotation yang memiliki catatan negosiasi/notes dilarang dihapus.',
        details: { quotationId: id },
      });
      return;
    }

    // §2.3 Aturan #1: Dilarang menghapus jika memiliki pesan diskusi di subkoleksi messages
    const messagesSnap = await docRef.collection('messages').limit(1).get();
    if (!messagesSnap.empty) {
      res.status(409).json({
        error: 'QUOTATION_HAS_NOTES',
        message: 'Quotation yang memiliki pesan diskusi dilarang dihapus.',
        details: { quotationId: id },
      });
      return;
    }

    // Safe to delete draft quotation document
    await docRef.delete();

    // Clean up storage attachments if any
    try {
      const bucketName = process.env.FIREBASE_STORAGE_BUCKET || 'bossquh.firebasestorage.app';
      const bucket = admin.storage().bucket(bucketName);
      await bucket.deleteFiles({ prefix: `quotations/${id}/` });
    } catch (storageErr) {
      console.warn('[deleteQuotation] Storage cleanup warning:', storageErr);
    }

    res.status(200).json({ message: 'Quotation deleted successfully.' });
  } catch (err: unknown) {
    console.error('[deleteQuotation] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

// DELETE /:id/messages — Clear chat history (Admin only)
router.delete('/:id/messages', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  try {
    const messagesRef = db.collection('quotations').doc(id).collection('messages');
    const snapshot = await messagesRef.get();

    // 1. Delete message documents in Firestore
    if (!snapshot.empty) {
      const batch = db.batch();
      snapshot.docs.forEach((doc) => {
        batch.delete(doc.ref);
      });
      await batch.commit();
    }

    // 2. Clear associated attachment files in Firebase Storage bucket
    try {
      const bucketName = process.env.FIREBASE_STORAGE_BUCKET || 'bossquh.firebasestorage.app';
      const bucket = admin.storage().bucket(bucketName);
      await bucket.deleteFiles({ prefix: `quotations/${id}/attachments/` });
    } catch (storageErr) {
      console.warn('[deleteMessages] Storage attachments clean warning:', storageErr);
    }

    res.status(200).json({ message: 'Chat history and attachments deleted successfully.' });
  } catch (err: unknown) {
    console.error('[deleteMessages] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

export default router;
