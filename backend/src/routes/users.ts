import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { db, auth as adminAuth, admin } from '../middleware/firebaseAdmin';
import { requireAdmin } from '../middleware/authMiddleware';

const router = Router();

// Password complexity: min 6 chars, uppercase, lowercase, number, special char
const passwordValidation = z
  .string()
  .min(6, 'Password minimal 6 karakter.')
  .regex(/[A-Z]/, 'Password harus mengandung setidaknya satu huruf besar.')
  .regex(/[a-z]/, 'Password harus mengandung setidaknya satu huruf kecil.')
  .regex(/[0-9]/, 'Password harus mengandung setidaknya satu angka.')
  .regex(/[^A-Za-z0-9]/, 'Password harus mengandung setidaknya satu karakter khusus/simbol.');

const createUserSchema = z.object({
  uid: z.string().optional(),
  email: z.string().email('Format email tidak valid.'),
  displayName: z.string().min(1, 'Display Name wajib diisi.'),
  role: z.enum(['ADMIN', 'STAFF']),
  isActive: z.boolean(),
  password: passwordValidation,
});

const updateUserSchema = z.object({
  email: z.string().email('Format email tidak valid.').optional(),
  displayName: z.string().min(1, 'Display Name wajib diisi.').optional(),
  role: z.enum(['ADMIN', 'STAFF']).optional(),
  isActive: z.boolean().optional(),
  password: passwordValidation.optional(),
});

// GET / — List users (Authenticated Staff/Admin)
router.get('/', async (_req: Request, res: Response): Promise<void> => {
  try {
    const snap = await db.collection('users').orderBy('displayName', 'asc').get();
    const users = snap.docs.map((doc) => ({
      ...doc.data(),
      uid: doc.id,
    }));
    res.status(200).json(users);
  } catch (err: unknown) {
    console.error('[getUsers] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

// POST / — Create user (ADMIN only)
router.post('/', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const parseResult = createUserSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Validasi data pengguna gagal.',
      details: parseResult.error.flatten().fieldErrors,
    });
    return;
  }

  const { uid, email, displayName, role, isActive, password } = parseResult.data;

  try {
    let authUid = uid;

    // 1. Create or sync user in Firebase Auth
    try {
      const createParams: admin.auth.CreateRequest = {
        email,
        displayName,
        disabled: !isActive,
        password,
      };
      const userRecord = await adminAuth.createUser(createParams);
      authUid = userRecord.uid;
    } catch (authErr: unknown) {
      const isAuthError = typeof authErr === 'object' && authErr !== null && 'code' in authErr;
      if (isAuthError && (authErr as { code: string }).code === 'auth/email-already-exists') {
        const userRecord = await adminAuth.getUserByEmail(email);
        authUid = userRecord.uid;
        // Sync display name, status, and password
        const updateParams: admin.auth.UpdateRequest = {
          displayName,
          disabled: !isActive,
          password,
        };
        await adminAuth.updateUser(authUid, updateParams);
      } else {
        throw authErr;
      }
    }

    if (!authUid) {
      res.status(500).json({
        error: 'INTERNAL_ERROR',
        message: 'Gagal mengidentifikasi UID pengguna yang dibuat.',
        details: {},
      });
      return;
    }

    // Set custom claims for RBAC
    await adminAuth.setCustomUserClaims(authUid, { role });

    // 2. Save/Update in Firestore users collection
    const docRef = db.collection('users').doc(authUid);
    const existingDoc = await docRef.get();
    const createdAt = existingDoc.exists ? (existingDoc.data()?.createdAt || new Date().toISOString()) : new Date().toISOString();

    const userDoc = {
      uid: authUid,
      email,
      displayName,
      role,
      isActive,
      createdAt,
    };

    await docRef.set(userDoc);
    res.status(201).json(userDoc);
  } catch (err: unknown) {
    console.error('[createUser] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

// PUT /:uid — Update user (ADMIN only)
router.put('/:uid', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { uid } = req.params;
  const parseResult = updateUserSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Validasi data update pengguna gagal.',
      details: parseResult.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    // 1. Update in Firebase Auth
    try {
      const updateData: admin.auth.UpdateRequest = {};
      if (parseResult.data.email) updateData.email = parseResult.data.email;
      if (parseResult.data.displayName) updateData.displayName = parseResult.data.displayName;
      if (parseResult.data.isActive !== undefined) updateData.disabled = !parseResult.data.isActive;
      if (parseResult.data.password) updateData.password = parseResult.data.password;

      if (Object.keys(updateData).length > 0) {
        await adminAuth.updateUser(uid, updateData);
      }

      if (parseResult.data.role) {
        await adminAuth.setCustomUserClaims(uid, { role: parseResult.data.role });
      }
    } catch (authErr) {
      console.warn('[updateUser] Auth Sync Warning:', authErr);
    }

    // 2. Update in Firestore users collection
    const docRef = db.collection('users').doc(uid);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      res.status(404).json({
        error: 'NOT_FOUND',
        message: 'Pengguna tidak ditemukan.',
        details: { uid },
      });
      return;
    }

    const firestoreUpdateData = { ...parseResult.data };
    delete firestoreUpdateData.password;
    await docRef.update(firestoreUpdateData);
    res.status(200).json({ message: 'User updated successfully.' });
  } catch (err: unknown) {
    console.error('[updateUser] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

// DELETE /:uid — Delete user (ADMIN only, cannot delete self)
router.delete('/:uid', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const { uid } = req.params;

  // Prevent self-deletion
  if (req.user?.uid === uid) {
    res.status(400).json({
      error: 'CANNOT_DELETE_SELF',
      message: 'Dilarang menghapus akun sendiri.',
      details: { uid },
    });
    return;
  }

  try {
    // 1. Delete from Firebase Auth
    try {
      await adminAuth.deleteUser(uid);
    } catch (authErr) {
      console.warn('[deleteUser] Auth Sync Warning:', authErr);
    }

    // 2. Delete from Firestore users collection
    const docRef = db.collection('users').doc(uid);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
      res.status(404).json({
        error: 'NOT_FOUND',
        message: 'Pengguna tidak ditemukan.',
        details: { uid },
      });
      return;
    }

    await docRef.delete();
    res.status(200).json({ message: 'User deleted successfully.' });
  } catch (err: unknown) {
    console.error('[deleteUser] Error:', err);
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
});

export default router;
