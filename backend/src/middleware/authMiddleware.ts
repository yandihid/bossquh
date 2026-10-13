import { Request, Response, NextFunction } from 'express';
import { auth, db } from './firebaseAdmin';

// Extend Express Request type to carry authenticated user info
declare global {
  namespace Express {
    interface Request {
      user?: {
        uid: string;
        email?: string;
        role?: 'ADMIN' | 'STAFF';
      };
    }
  }
}

/**
 * Middleware: Verify Firebase Auth Bearer token.
 * Extracts uid from the decoded token and attaches to req.user.
 * Returns 401 if token is missing or invalid.
 */
export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'UNAUTHENTICATED',
      message: 'Unauthorized: Missing or malformed Authorization header.',
      details: {},
    });
    return;
  }

  const token = authHeader.split('Bearer ')[1];

  try {
    const decodedToken = await auth.verifyIdToken(token);
    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
    };
    next();
  } catch {
    res.status(401).json({
      error: 'UNAUTHENTICATED',
      message: 'Unauthorized: Invalid or expired Firebase token.',
      details: {},
    });
  }
};

/**
 * Middleware: Require ADMIN role.
 * Queries Firestore users collection for the authenticated UID.
 * Returns 403 if user is not active or does not have ADMIN role.
 */
export const requireAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.user || !req.user.uid) {
    res.status(401).json({
      error: 'UNAUTHENTICATED',
      message: 'Unauthorized: Authentication required.',
      details: {},
    });
    return;
  }

  try {
    const userDoc = await db.collection('users').doc(req.user.uid).get();
    if (!userDoc.exists) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: 'Akses ditolak: Profil pengguna tidak ditemukan dalam data master.',
        details: {},
      });
      return;
    }

    const userData = userDoc.data();
    if (userData?.role !== 'ADMIN' || userData?.isActive === false) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: 'Akses ditolak: Hanya ADMIN aktif yang diizinkan untuk mengelola pengguna.',
        details: { role: userData?.role, isActive: userData?.isActive },
      });
      return;
    }

    req.user.role = 'ADMIN';
    next();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal memverifikasi hak akses pengguna.';
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message,
      details: {},
    });
  }
};
