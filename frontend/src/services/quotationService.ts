// =============================================================================
// Quotation Service — Direct Firestore reads for internal users
// =============================================================================
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  orderBy,
  where,
  type DocumentData,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Quotation, QuotationNote } from '../types/quotation';

const QUOTATIONS_COL = 'quotations';
const NOTES_COL      = 'quotation_notes';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Cast a Firestore QueryDocumentSnapshot to Quotation (safe: shape enforced by Cloud Run writes) */
function snapshotToQuotation(snap: QueryDocumentSnapshot<DocumentData>): Quotation {
  const data = snap.data();
  return { ...data, docId: snap.id } as unknown as Quotation;
}

/** Cast a Firestore DocumentSnapshot to Quotation */
function docSnapshotToQuotation(snap: DocumentSnapshot<DocumentData>): Quotation {
  const data = snap.data() ?? {};
  return { ...data, docId: snap.id } as unknown as Quotation;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Fetch all quotations ordered by createdAt DESC.
 * Internal users only — Firestore rules enforce auth.
 */
export async function getQuotations(): Promise<Quotation[]> {
  const q    = query(collection(db, QUOTATIONS_COL), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(snapshotToQuotation);
}

/**
 * Fetch a single quotation by its Firestore document ID.
 */
export async function getQuotation(id: string): Promise<Quotation | null> {
  const ref  = doc(db, QUOTATIONS_COL, id);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return docSnapshotToQuotation(snap);
}

/**
 * Fetch notes for a given quotationId, ordered by timestamp ASC.
 * Internal users only — Firestore rules enforce auth.
 */
export async function getNotes(quotationId: string): Promise<QuotationNote[]> {
  const q = query(
    collection(db, NOTES_COL),
    where('quotationId', '==', quotationId),
    orderBy('timestamp', 'asc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data();
    return { ...data, docId: d.id } as unknown as QuotationNote;
  });
}
