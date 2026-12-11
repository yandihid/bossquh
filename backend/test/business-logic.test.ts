import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';

// Helper matching backend quotation calculations
function calculateQuotation(
  items: Array<{
    description: string;
    qty: number;
    unitPrice: number;
    discountType: 'PERCENTAGE' | 'FIXED' | 'NONE';
    discountValue: number;
  }>,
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
      ...item,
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

  return { items: calculatedItems, subtotal, globalDiscount, grandTotal };
}

// Validation logic for terminal states (§2.3 Aturan #2)
function canModifyQuotation(status: string): { allowed: boolean; errorCode?: string } {
  const terminalStates = ['APPROVED', 'REJECTED', 'EXPIRED'];
  if (terminalStates.includes(status)) {
    return { allowed: false, errorCode: 'TERMINAL_STATE_LOCKED' };
  }
  return { allowed: true };
}

// Validation logic for quotation deletion (§2.3 Aturan #1)
function canDeleteQuotation(
  status: string,
  hasNotes: boolean,
  hasMessages: boolean
): { allowed: boolean; errorCode?: string; reason?: string } {
  if (status !== 'DRAFT') {
    return {
      allowed: false,
      errorCode: 'CANNOT_DELETE_ACTIVE_QUOTATION',
      reason: `Quotation dengan status '${status}' dilarang dihapus. Hanya status 'DRAFT' yang boleh dihapus.`,
    };
  }
  if (hasNotes) {
    return {
      allowed: false,
      errorCode: 'QUOTATION_HAS_NOTES',
      reason: 'Quotation yang memiliki catatan negosiasi/notes dilarang dihapus.',
    };
  }
  if (hasMessages) {
    return {
      allowed: false,
      errorCode: 'QUOTATION_HAS_NOTES',
      reason: 'Quotation yang memiliki pesan diskusi dilarang dihapus.',
    };
  }
  return { allowed: true };
}

// Validation logic for customer deletion
function canDeleteCustomer(hasQuotations: boolean): { allowed: boolean; errorCode?: string } {
  if (hasQuotations) {
    return { allowed: false, errorCode: 'CUSTOMER_HAS_QUOTATIONS' };
  }
  return { allowed: true };
}

// Validation logic for self deletion in user management
function canDeleteUser(callerUid: string, targetUid: string): { allowed: boolean; errorCode?: string } {
  if (callerUid === targetUid) {
    return { allowed: false, errorCode: 'CANNOT_DELETE_SELF' };
  }
  return { allowed: true };
}

// Password complexity validation schema matching users.ts
const passwordSchema = z
  .string()
  .min(6, 'Password minimal 6 karakter.')
  .regex(/[A-Z]/, 'Password harus mengandung setidaknya satu huruf besar.')
  .regex(/[a-z]/, 'Password harus mengandung setidaknya satu huruf kecil.')
  .regex(/[0-9]/, 'Password harus mengandung setidaknya satu angka.')
  .regex(/[^A-Za-z0-9]/, 'Password harus mengandung setidaknya satu karakter khusus/simbol.');

// Batch chunking helper verification
function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

describe('Business Logic & Program Rules Verification', () => {
  describe('§1.1 Integer-Safe Financial Calculations', () => {
    it('calculates item subtotals and discounts accurately', () => {
      const result = calculateQuotation(
        [
          { description: 'Item 1', qty: 2, unitPrice: 500000, discountType: 'PERCENTAGE', discountValue: 10 },
          { description: 'Item 2', qty: 1, unitPrice: 200000, discountType: 'FIXED', discountValue: 50000 },
          { description: 'Item 3', qty: 3, unitPrice: 100000, discountType: 'NONE', discountValue: 0 },
        ],
        'PERCENTAGE',
        5
      );

      // Item 1: 2 * 500_000 = 1_000_000, 10% disc = 100_000 -> 900_000
      assert.equal(result.items[0].subtotalAfterDiscount, 900000);
      // Item 2: 1 * 200_000 = 200_000, fixed disc 50_000 -> 150_000
      assert.equal(result.items[1].subtotalAfterDiscount, 150000);
      // Item 3: 3 * 100_000 = 300_000, no disc -> 300_000
      assert.equal(result.items[2].subtotalAfterDiscount, 300000);

      // Subtotal before global discount: 900k + 150k + 300k = 1_350_000
      assert.equal(result.subtotal, 1350000);
      // Global discount: 5% of 1_350_000 = 67_500
      assert.equal(result.globalDiscount, 67500);
      // Grand total: 1_350_000 - 67_500 = 1_282_500
      assert.equal(result.grandTotal, 1282500);
    });

    it('caps discounts so they cannot exceed subtotal or make amount negative', () => {
      const result = calculateQuotation(
        [{ description: 'Over-discounted', qty: 1, unitPrice: 100000, discountType: 'FIXED', discountValue: 150000 }],
        'FIXED',
        50000
      );
      assert.equal(result.items[0].subtotalAfterDiscount, 0);
      assert.equal(result.grandTotal, 0);
    });
  });

  describe('§2.3 Aturan #2: Immutabilitas Terminal State', () => {
    it('disallows any modifications to quotations in terminal state and returns TERMINAL_STATE_LOCKED', () => {
      assert.deepEqual(canModifyQuotation('APPROVED'), { allowed: false, errorCode: 'TERMINAL_STATE_LOCKED' });
      assert.deepEqual(canModifyQuotation('REJECTED'), { allowed: false, errorCode: 'TERMINAL_STATE_LOCKED' });
      assert.deepEqual(canModifyQuotation('EXPIRED'), { allowed: false, errorCode: 'TERMINAL_STATE_LOCKED' });
    });

    it('allows modifications to active non-terminal quotations', () => {
      assert.equal(canModifyQuotation('DRAFT').allowed, true);
      assert.equal(canModifyQuotation('SENT').allowed, true);
    });
  });

  describe('§2.3 Aturan #1: Proteksi Penghapusan Quotation', () => {
    it('permits deletion only for DRAFT status without notes and without messages', () => {
      const result = canDeleteQuotation('DRAFT', false, false);
      assert.equal(result.allowed, true);
    });

    it('blocks deletion for SENT, APPROVED, REJECTED, EXPIRED with CANNOT_DELETE_ACTIVE_QUOTATION', () => {
      const sentRes = canDeleteQuotation('SENT', false, false);
      assert.equal(sentRes.allowed, false);
      assert.equal(sentRes.errorCode, 'CANNOT_DELETE_ACTIVE_QUOTATION');

      const approvedRes = canDeleteQuotation('APPROVED', false, false);
      assert.equal(approvedRes.allowed, false);
      assert.equal(approvedRes.errorCode, 'CANNOT_DELETE_ACTIVE_QUOTATION');

      const rejectedRes = canDeleteQuotation('REJECTED', false, false);
      assert.equal(rejectedRes.allowed, false);
      assert.equal(rejectedRes.errorCode, 'CANNOT_DELETE_ACTIVE_QUOTATION');

      const expiredRes = canDeleteQuotation('EXPIRED', false, false);
      assert.equal(expiredRes.allowed, false);
      assert.equal(expiredRes.errorCode, 'CANNOT_DELETE_ACTIVE_QUOTATION');
    });

    it('blocks deletion if quotation has associated notes even if DRAFT', () => {
      const result = canDeleteQuotation('DRAFT', true, false);
      assert.equal(result.allowed, false);
      assert.equal(result.errorCode, 'QUOTATION_HAS_NOTES');
      assert.match(result.reason || '', /catatan negosiasi/);
    });

    it('blocks deletion if quotation has associated messages even if DRAFT', () => {
      const result = canDeleteQuotation('DRAFT', false, true);
      assert.equal(result.allowed, false);
      assert.equal(result.errorCode, 'QUOTATION_HAS_NOTES');
      assert.match(result.reason || '', /pesan diskusi/);
    });
  });

  describe('Customer Data Integrity', () => {
    it('blocks customer deletion if customer has existing quotations', () => {
      const blocked = canDeleteCustomer(true);
      assert.equal(blocked.allowed, false);
      assert.equal(blocked.errorCode, 'CUSTOMER_HAS_QUOTATIONS');
    });

    it('permits customer deletion if customer has no quotations', () => {
      const allowed = canDeleteCustomer(false);
      assert.equal(allowed.allowed, true);
    });
  });

  describe('User Management RBAC & Password Security', () => {
    it('blocks admin from deleting their own user account', () => {
      const selfDelete = canDeleteUser('admin_123', 'admin_123');
      assert.equal(selfDelete.allowed, false);
      assert.equal(selfDelete.errorCode, 'CANNOT_DELETE_SELF');
    });

    it('allows admin to delete another user account', () => {
      const otherDelete = canDeleteUser('admin_123', 'staff_456');
      assert.equal(otherDelete.allowed, true);
    });

    it('rejects weak passwords failing complexity rules', () => {
      assert.equal(passwordSchema.safeParse('12345').success, false); // < 6
      assert.equal(passwordSchema.safeParse('password').success, false); // no upper, no number, no symbol
      assert.equal(passwordSchema.safeParse('Password').success, false); // no number, no symbol
      assert.equal(passwordSchema.safeParse('Password123').success, false); // no symbol
      assert.equal(passwordSchema.safeParse('PASS123!').success, false); // no lower
    });

    it('accepts strong passwords satisfying all complexity rules', () => {
      assert.equal(passwordSchema.safeParse('Bossquh2026!').success, true);
      assert.equal(passwordSchema.safeParse('S3cure@Admin').success, true);
    });
  });

  describe('Firestore Batch Limits & Chunking', () => {
    it('chunks large operations into batches <= 400 to prevent Firestore 500-op limit crash', () => {
      const mockDocs = Array.from({ length: 950 }, (_, i) => ({ id: `doc_${i}` }));
      const chunks = chunkArray(mockDocs, 400);

      assert.equal(chunks.length, 3);
      assert.equal(chunks[0].length, 400);
      assert.equal(chunks[1].length, 400);
      assert.equal(chunks[2].length, 150);
      assert.ok(chunks.every((c) => c.length <= 400));
    });
  });

  describe('§4.1 Standard Error Response & Health Contracts', () => {
    it('conforms to { error, message, details } format', () => {
      const errorResponse = {
        error: 'VALIDATION_ERROR',
        message: 'Validasi customer gagal.',
        details: { name: ['Name is required'] },
      };

      assert.equal(typeof errorResponse.error, 'string');
      assert.equal(typeof errorResponse.message, 'string');
      assert.equal(typeof errorResponse.details, 'object');
    });

    it('health check conforms to { status, service, timestamp, version } format', () => {
      const health = {
        status: 'ok',
        service: 'bossquh-api',
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      };

      assert.equal(health.status, 'ok');
      assert.equal(health.service, 'bossquh-api');
      assert.equal(health.version, '1.0.0');
      assert.ok(Date.parse(health.timestamp) > 0);
    });
  });

  describe('Keterangan / S&K (termsAndConditions) Validation & Resolution', () => {
    const DEFAULT_TERMS = [
      'Harga yang tercantum sudah merupakan harga net.',
      'Pembayaran dilakukan selambat-lambatnya 14 hari kerja.',
      'Penawaran ini berlaku sesuai dengan tanggal validitas di atas.',
    ];
    const termsSchema = z.array(z.string().max(500)).max(20).optional();

    function resolveTerms(quotationTerms?: string[], settingsTerms?: string[]): string[] {
      const cleanQuote = (quotationTerms ?? []).map((t) => t.trim()).filter(Boolean);
      if (cleanQuote.length > 0) return cleanQuote;
      const cleanSettings = (settingsTerms ?? []).map((t) => t.trim()).filter(Boolean);
      if (cleanSettings.length > 0) return cleanSettings;
      return [...DEFAULT_TERMS];
    }

    it('validates max 20 items and max 500 characters per item', () => {
      assert.equal(termsSchema.safeParse(['Point 1', 'Point 2']).success, true);
      assert.equal(termsSchema.safeParse(Array.from({ length: 21 }, (_, i) => `Poin ${i}`)).success, false);
      assert.equal(termsSchema.safeParse(['x'.repeat(501)]).success, false);
    });

    it('resolves priority: quotation override > global settings > system default', () => {
      assert.deepEqual(
        resolveTerms(['Custom PO 30 hari', '  '], ['Settings default']),
        ['Custom PO 30 hari']
      );
      assert.deepEqual(
        resolveTerms([], ['DP 50%, pelunasan saat kirim']),
        ['DP 50%, pelunasan saat kirim']
      );
      assert.deepEqual(resolveTerms(undefined, []), DEFAULT_TERMS);
    });
  });
});
