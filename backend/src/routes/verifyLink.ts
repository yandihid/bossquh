import { Router, Request, Response } from 'express';
import { db, admin } from '../middleware/firebaseAdmin';

const router = Router();

/**
 * GET /verify-link/:token
 * Auth: None (public endpoint)
 *
 * Validates a quotation share link using EXACT business-logic.md Section 1.2 logic.
 * Atomically increments accessCount on each call.
 */
router.get('/:token', async (req: Request, res: Response): Promise<void> => {
  const { token } = req.params;

  if (!token || typeof token !== 'string' || token.length !== 64) {
    res.status(404).json({
      error: 'LINK_NOT_FOUND',
      message: 'Link not found.',
      details: {},
    });
    return;
  }

  try {
    // Step 1: Fetch from quotation_links WHERE docId == token
    const linkRef = db.collection('quotation_links').doc(token);
    const linkSnap = await linkRef.get();

    // Step 2: If NOT FOUND → 404
    if (!linkSnap.exists) {
      res.status(404).json({
        error: 'LINK_NOT_FOUND',
        message: 'Link not found. It may have expired or never existed.',
        details: {},
      });
      return;
    }

    const linkData = linkSnap.data()!;

    // Step 3: If isRevoked == true → 410 Gone
    if (linkData.isRevoked === true) {
      res.status(410).json({
        error: 'LINK_REVOKED',
        message: 'This link has been revoked.',
        details: {},
      });
      return;
    }

    // Step 4: If expiresAt < NOW → 410 Gone
    const now = admin.firestore.Timestamp.now();
    if (linkData.expiresAt.toMillis() < now.toMillis()) {
      res.status(410).json({
        error: 'LINK_EXPIRED',
        message: 'This link has expired.',
        details: {},
      });
      return;
    }

    // Step 5: Fetch quotation
    const quotationRef = db.collection('quotations').doc(linkData.quotationId);
    const quotationSnap = await quotationRef.get();

    // Step 6: If quotation NOT FOUND → 404
    if (!quotationSnap.exists) {
      res.status(404).json({
        error: 'QUOTATION_NOT_FOUND',
        message: 'Associated quotation not found.',
        details: { quotationId: linkData.quotationId },
      });
      return;
    }

    const quotation = quotationSnap.data()!;

    // Step 7: Check quotation status
    if (quotation.status === 'EXPIRED') {
      res.status(410).json({
        error: 'QUOTATION_EXPIRED',
        message: 'This quotation has expired.',
        details: { quotationStatus: quotation.status },
      });
      return;
    }

    if (['APPROVED', 'REJECTED'].includes(quotation.status)) {
      res.status(409).json({
        error: 'ALREADY_ACTIONED',
        message: `Quotation is already in a terminal state: ${quotation.status}.`,
        details: { quotationStatus: quotation.status },
      });
      return;
    }

    // Atomically increment accessCount AFTER all validations pass
    await linkRef.update({
      accessCount: admin.firestore.FieldValue.increment(1),
    });

    // Fetch related notes from quotation_notes
    const notesSnap = await db.collection('quotation_notes')
      .where('quotationId', '==', linkData.quotationId)
      .get();

    const notes = notesSnap.docs
      .map((doc) => {
        const data = doc.data();
        return {
          docId: data.docId,
          quotationId: data.quotationId,
          author: data.author,
          message: data.message,
          timestamp: data.timestamp,
          authorName: data.authorName,
        };
      })
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

    // Fetch global settings if they exist
    const settingsSnap = await db.collection('settings').doc('global').get();
    const rawSettings = settingsSnap.exists ? settingsSnap.data() : undefined;
    const settings = rawSettings
      ? {
          ...rawSettings,
          termsAndConditions:
            Array.isArray(rawSettings.termsAndConditions) && rawSettings.termsAndConditions.length > 0
              ? rawSettings.termsAndConditions
              : [
                  'Harga yang tercantum sudah merupakan harga net.',
                  'Pembayaran dilakukan selambat-lambatnya 14 hari kerja.',
                  'Penawaran ini berlaku sesuai dengan tanggal validitas di atas.',
                ],
        }
      : undefined;

    // Step 8: Return quotation data + link metadata + notes + settings
    res.status(200).json({
      status: 'VALID',
      quotation: {
        docId: quotation.docId,
        quotationNumber: quotation.quotationNumber,
        amount: quotation.amount,
        validUntil: quotation.validUntil,
        status: quotation.status,
        _denormalized: quotation._denormalized,
        items: quotation.items ?? [],
        openingRemarks: quotation.openingRemarks,
        closingRemarks: quotation.closingRemarks,
        termsAndConditions: Array.isArray(quotation.termsAndConditions)
          ? quotation.termsAndConditions
          : undefined,
        signatoryName: quotation.signatoryName || '',
        signatoryRole: quotation.signatoryRole || '',
        esignUrl: quotation.esignUrl || '',
      },
      link: {
        expiresAt: linkData.expiresAt.toDate().toISOString(),
        accessCount: (linkData.accessCount ?? 0) + 1, // reflect the increment
      },
      notes,
      settings,
    });
  } catch (err: unknown) {
    console.error('[verify-link] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

export default router;
