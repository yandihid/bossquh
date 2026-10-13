import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { db, admin } from '../middleware/firebaseAdmin';

const router = Router();

// Zod schema for customer action
const customerActionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  note: z.string().max(2000).optional(),
});

/**
 * Helper: Run exact Section 1.2 token validation logic.
 * Returns { valid: true, linkData, quotation, linkRef } or { valid: false, httpStatus, error, message, details }
 */
async function validateToken(token: string): Promise<
  | { valid: true; linkData: admin.firestore.DocumentData; quotation: admin.firestore.DocumentData; linkRef: admin.firestore.DocumentReference }
  | { valid: false; httpStatus: number; error: string; message: string; details: Record<string, unknown> }
> {
  // Step 1: Fetch link document
  const linkRef = db.collection('quotation_links').doc(token);
  const linkSnap = await linkRef.get();

  // Step 2
  if (!linkSnap.exists) {
    return {
      valid: false,
      httpStatus: 404,
      error: 'LINK_NOT_FOUND',
      message: 'Link not found. It may have expired or never existed.',
      details: {},
    };
  }

  const linkData = linkSnap.data()!;

  // Step 3
  if (linkData.isRevoked === true) {
    return {
      valid: false,
      httpStatus: 410,
      error: 'LINK_REVOKED',
      message: 'This link has been revoked.',
      details: {},
    };
  }

  // Step 4
  const now = admin.firestore.Timestamp.now();
  if (linkData.expiresAt.toMillis() < now.toMillis()) {
    return {
      valid: false,
      httpStatus: 410,
      error: 'LINK_EXPIRED',
      message: 'This link has expired.',
      details: {},
    };
  }

  // Step 5 & 6
  const quotationRef = db.collection('quotations').doc(linkData.quotationId);
  const quotationSnap = await quotationRef.get();

  if (!quotationSnap.exists) {
    return {
      valid: false,
      httpStatus: 404,
      error: 'QUOTATION_NOT_FOUND',
      message: 'Associated quotation not found.',
      details: { quotationId: linkData.quotationId },
    };
  }

  const quotation = quotationSnap.data()!;

  // Step 7
  if (quotation.status === 'EXPIRED') {
    return {
      valid: false,
      httpStatus: 410,
      error: 'QUOTATION_EXPIRED',
      message: 'This quotation has expired.',
      details: { quotationStatus: quotation.status },
    };
  }

  if (['APPROVED', 'REJECTED'].includes(quotation.status)) {
    return {
      valid: false,
      httpStatus: 409,
      error: 'ALREADY_ACTIONED',
      message: `Quotation is already in a terminal state: ${quotation.status}.`,
      details: { quotationStatus: quotation.status },
    };
  }

  return { valid: true, linkData, quotation, linkRef };
}

/**
 * POST /customer-action/:token
 * Auth: None (validated via token)
 *
 * Allows customer to APPROVE or REJECT a quotation.
 * Uses Firestore BATCH write for atomicity.
 */
router.post('/:token', async (req: Request, res: Response): Promise<void> => {
  const { token } = req.params;

  if (!token || typeof token !== 'string' || token.length !== 64) {
    res.status(404).json({
      error: 'LINK_NOT_FOUND',
      message: 'Link not found.',
      details: {},
    });
    return;
  }

  // 1. Validate request body
  const parseResult = customerActionSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Validation failed.',
      details: parseResult.error.flatten().fieldErrors,
    });
    return;
  }

  const { action, note } = parseResult.data;

  try {
    // 2. Re-run full token validation before any mutation
    const validation = await validateToken(token);

    if (!validation.valid) {
      res.status(validation.httpStatus).json({
        error: validation.error,
        message: validation.message,
        details: validation.details,
      });
      return;
    }

    const { linkData, quotation, linkRef } = validation;
    const quotationId: string = linkData.quotationId;
    const quotationRef = db.collection('quotations').doc(quotationId);
    const newStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const now = new Date().toISOString();

    // 3. Atomic BATCH write
    const batch = db.batch();

    // 3.1 Update quotation status + updatedAt
    batch.update(quotationRef, {
      status: newStatus,
      updatedAt: now,
    });

    // 3.2 If note provided: create quotation_notes document
    if (note && note.trim().length > 0) {
      const noteRef = db.collection('quotation_notes').doc();
      const noteDoc: Record<string, unknown> = {
        docId: noteRef.id,
        quotationId,
        author: 'CUSTOMER',
        message: note.trim(),
        timestamp: now,
        authorName: quotation._denormalized?.customerName ?? 'Customer',
        metadata: {
          ip: req.ip ?? '',
          userAgent: req.headers['user-agent'] ?? '',
        },
      };
      batch.set(noteRef, noteDoc);
    }

    // 3.3 Increment quotation_links.accessCount
    batch.update(linkRef, {
      accessCount: admin.firestore.FieldValue.increment(1),
    });

    await batch.commit();

    res.status(200).json({
      success: true,
      quotationStatus: newStatus,
    });
  } catch (err: unknown) {
    console.error('[customer-action] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

export default router;
