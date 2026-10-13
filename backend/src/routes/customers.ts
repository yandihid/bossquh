import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { db } from '../middleware/firebaseAdmin';

const router = Router();

const customerSchema = z.object({
  name: z.string().min(1),
  contactEmail: z.string().email(),
  company: z.string().min(1),
  phone: z.string().optional(),
  address: z.string().optional(),
  showEmailOnPdf: z.boolean().optional(),
  showPhoneOnPdf: z.boolean().optional(),
});

// POST /
router.post('/', async (req: Request, res: Response): Promise<void> => {
  const parseResult = customerSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Validasi customer gagal.',
      details: parseResult.error.flatten().fieldErrors,
    });
    return;
  }

  const { name, contactEmail, company, phone, address, showEmailOnPdf, showPhoneOnPdf } = parseResult.data;

  try {
    const docRef = db.collection('customers').doc();
    const docId = docRef.id;

    const customerDoc = {
      docId,
      name,
      contactEmail,
      company,
      phone,
      address,
      showEmailOnPdf: showEmailOnPdf !== false,
      showPhoneOnPdf: showPhoneOnPdf !== false,
      createdAt: new Date().toISOString(),
    };

    await docRef.set(customerDoc);
    res.status(201).json(customerDoc);
  } catch (err: unknown) {
    console.error('[createCustomer] Error:', err);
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
  const parseResult = customerSchema.partial().safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Validasi update customer gagal.',
      details: parseResult.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const docRef = db.collection('customers').doc(id);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      res.status(404).json({
        error: 'CUSTOMER_NOT_FOUND',
        message: 'Customer tidak ditemukan.',
        details: { id },
      });
      return;
    }

    await docRef.update(parseResult.data);

    // Sync denormalized copy in all quotations for this customer using chunking (max 400 ops per batch)
    const quotationsSnap = await db.collection('quotations').where('customerId', '==', id).get();
    if (!quotationsSnap.empty) {
      const CHUNK_SIZE = 400;
      const docs = quotationsSnap.docs;

      for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
        const chunk = docs.slice(i, i + CHUNK_SIZE);
        const batch = db.batch();
        let opsInBatch = 0;

        for (const qDoc of chunk) {
          const updateFields: Record<string, unknown> = {};
          if (parseResult.data.name !== undefined) {
            updateFields['_denormalized.customerName'] = parseResult.data.name;
          }
          if (parseResult.data.contactEmail !== undefined) {
            updateFields['_denormalized.contactEmail'] = parseResult.data.contactEmail;
          }
          if (parseResult.data.company !== undefined) {
            updateFields['_denormalized.company'] = parseResult.data.company;
          }
          if (parseResult.data.phone !== undefined) {
            updateFields['_denormalized.phone'] = parseResult.data.phone;
          }
          if (parseResult.data.showEmailOnPdf !== undefined) {
            updateFields['_denormalized.showEmailOnPdf'] = parseResult.data.showEmailOnPdf;
          }
          if (parseResult.data.showPhoneOnPdf !== undefined) {
            updateFields['_denormalized.showPhoneOnPdf'] = parseResult.data.showPhoneOnPdf;
          }

          if (Object.keys(updateFields).length > 0) {
            batch.update(qDoc.ref, updateFields);
            opsInBatch++;
          }
        }

        if (opsInBatch > 0) {
          await batch.commit();
        }
      }
    }

    res.status(200).json({ message: 'Customer updated successfully.' });
  } catch (err: unknown) {
    console.error('[updateCustomer] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

// DELETE /:id
router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
  try {
    const docRef = db.collection('customers').doc(id);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      res.status(404).json({
        error: 'CUSTOMER_NOT_FOUND',
        message: 'Customer tidak ditemukan.',
        details: { id },
      });
      return;
    }

    // Check if customer has associated quotations
    const quotationsSnap = await db.collection('quotations').where('customerId', '==', id).limit(1).get();
    if (!quotationsSnap.empty) {
      res.status(409).json({
        error: 'CUSTOMER_HAS_QUOTATIONS',
        message: 'Pelanggan tidak dapat dihapus karena masih memiliki riwayat penawaran (quotations).',
        details: { customerId: id },
      });
      return;
    }

    await docRef.delete();
    res.status(200).json({ message: 'Customer deleted successfully.' });
  } catch (err: unknown) {
    console.error('[deleteCustomer] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

export default router;

