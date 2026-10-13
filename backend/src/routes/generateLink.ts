import { Router, Request, Response } from 'express';
import { z } from 'zod';
import * as crypto from 'crypto';
import { db, admin } from '../middleware/firebaseAdmin';

const router = Router();

// Zod validation schema
const generateLinkSchema = z.object({
  quotationId: z.string().min(1, 'quotationId is required'),
  validityInDays: z.number().int().min(1).max(90),
});

/**
 * POST /generate-link
 * Auth: Required (Firebase Auth Bearer token via authMiddleware)
 *
 * Creates a cryptographically secure shareable link for a quotation.
 * Side effects:
 *   - Creates quotation_links document (token as docId)
 *   - If quotation.status === 'DRAFT', transitions to 'SENT'
 */
router.post('/', async (req: Request, res: Response): Promise<void> => {
  // 1. Validate request body
  const parseResult = generateLinkSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Validation failed.',
      details: parseResult.error.flatten().fieldErrors,
    });
    return;
  }

  const { quotationId, validityInDays } = parseResult.data;

  try {
    // 2. Verify quotation exists and is in DRAFT or SENT status
    const quotationRef = db.collection('quotations').doc(quotationId);
    const quotationSnap = await quotationRef.get();

    if (!quotationSnap.exists) {
      res.status(404).json({
        error: 'QUOTATION_NOT_FOUND',
        message: 'Quotation not found.',
        details: { quotationId },
      });
      return;
    }

    const quotation = quotationSnap.data()!;

    if (!['DRAFT', 'SENT'].includes(quotation.status)) {
      res.status(409).json({
        error: 'INVALID_STATUS',
        message: `Cannot generate link for quotation with status "${quotation.status}". Only DRAFT or SENT quotations are allowed.`,
        details: { currentStatus: quotation.status },
      });
      return;
    }

    // 3. Generate cryptographically secure token (64-char hex)
    const token = crypto.randomBytes(32).toString('hex');

    // 4. Calculate expiresAt using createdAt as base (business-logic.md Section 1.2)
    const createdAt = admin.firestore.Timestamp.now();
    const expiresAt = admin.firestore.Timestamp.fromMillis(
      createdAt.toMillis() + validityInDays * 86_400_000
    );

    // 5. Build the link document
    const linkDoc = {
      token,
      quotationId,
      expiresAt,
      createdAt,
      validityInDays,
      isRevoked: false,
      accessCount: 0,
    };

    // 6. Atomic batch: create link + conditionally update quotation status
    const batch = db.batch();

    const linkRef = db.collection('quotation_links').doc(token);
    batch.set(linkRef, linkDoc);

    if (quotation.status === 'DRAFT') {
      batch.update(quotationRef, {
        status: 'SENT',
        updatedAt: new Date().toISOString(),
      });
    }

    await batch.commit();

    // 7. Return response
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    res.status(201).json({
      token,
      url: `${frontendUrl}/q/${token}`,
      expiresAt: expiresAt.toDate().toISOString(),
    });
  } catch (err: unknown) {
    console.error('[generate-link] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

export default router;
