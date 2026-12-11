// =============================================================================
// Bossquh CRM — Quotation Types
// Source of Truth: business-logic.md
// NOTE: erasableSyntaxOnly=true → no enum, use const object + type union
// =============================================================================

// ---------------------------------------------------------------------------
// QuotationStatus — const object (replaces enum, compatible with erasableSyntaxOnly)
// ---------------------------------------------------------------------------
export const QuotationStatus = {
  DRAFT:    'DRAFT',
  SENT:     'SENT',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  EXPIRED:  'EXPIRED',
} as const;

export type QuotationStatus = typeof QuotationStatus[keyof typeof QuotationStatus];

// ---------------------------------------------------------------------------
// Core Domain Types
// ---------------------------------------------------------------------------

export type UserRole = 'ADMIN' | 'STAFF';

export interface User {
  uid:          string;
  email:        string;
  displayName:  string;
  role:         UserRole;
  isActive:     boolean;
  createdAt:    string;
}

export interface Customer {
  docId:        string;
  name:         string;
  contactEmail: string;
  company:      string;
  phone?:       string;
  address?:     string;
  showEmailOnPdf?: boolean;
  showPhoneOnPdf?: boolean;
  createdAt:    string;
}

export interface QuotationDenormalized {
  customerName:  string;
  contactEmail:  string;
  company:       string;
  phone?:        string;
  showEmailOnPdf?: boolean;
  showPhoneOnPdf?: boolean;
}

export interface QuotationItem {
  description: string;
  itemDescription?: string;
  qty:         number;
  unit?:       string;
  unitPrice:   number;
  discountType: 'PERCENTAGE' | 'FIXED' | 'NONE';
  discountValue: number;
  subtotal:    number;
  subtotalAfterDiscount: number;
}

export interface Quotation {
  [key: string]: unknown;        // Index signature — allows Record<string,unknown> compat
  docId:               string;
  quotationNumber?:    string;
  customerId:          string;
  subtotal:            number;
  globalDiscountType:  'PERCENTAGE' | 'FIXED' | 'NONE';
  globalDiscountValue: number;
  amount:              number;
  validUntil:          string;   // ISO 8601 UTC
  quotationDate?:      string;   // ISO 8601 UTC (user editable date)
  status:              QuotationStatus;
  _denormalized:       QuotationDenormalized;
  createdAt:           string;   // ISO 8601 UTC
  updatedAt:           string;   // ISO 8601 UTC
  createdBy:           string;   // Firebase UID
  items?:              QuotationItem[];
  notes?:              string;   // Internal notes only
  openingRemarks?:     string;
  closingRemarks?:     string;
  termsAndConditions?: string[];
  signatoryName?:      string;
  signatoryRole?:      string;
  esignUrl?:           string;
  esignBase64?:        string;
}

export interface QuotationNote {
  docId:        string;
  quotationId:  string;
  author:       'INTERNAL_USER' | 'CUSTOMER';
  message:      string;          // Max 2000 chars, no HTML
  timestamp:    string;          // ISO 8601 UTC
  authorName?:  string;
  metadata?:    {
    ip:        string;
    userAgent: string;
  };
}

export interface QuotationLink {
  token:          string;        // 64-char hex, also document ID
  quotationId:    string;
  expiresAt:      string;        // ISO 8601 UTC (from Firestore Timestamp)
  createdAt:      string;        // ISO 8601 UTC
  validityInDays: number;
  isRevoked:      boolean;
  accessCount:    number;
}

// ---------------------------------------------------------------------------
// DTOs (Data Transfer Objects)
// ---------------------------------------------------------------------------

export interface CreateQuotationDTO {
  customerId:          string;
  subtotal:            number;
  globalDiscountType:  'PERCENTAGE' | 'FIXED' | 'NONE';
  globalDiscountValue: number;
  amount:              number;
  validUntil:          string;   // ISO 8601 UTC
  quotationDate?:      string;
  items?:              Omit<QuotationItem, 'subtotal' | 'subtotalAfterDiscount'>[];
  notes?:              string;
  openingRemarks?:     string;
  closingRemarks?:     string;
  termsAndConditions?: string[];
  signatoryName?:      string;
  signatoryRole?:      string;
  esignUrl?:           string;
  esignBase64?:        string;
}

export interface UpdateQuotationDTO {
  customerId?:          string;
  subtotal?:            number;
  globalDiscountType?:  'PERCENTAGE' | 'FIXED' | 'NONE';
  globalDiscountValue?: number;
  amount?:              number;
  validUntil?:          string;
  quotationDate?:       string;
  status?:              QuotationStatus;
  items?:               QuotationItem[];
  notes?:               string;
  openingRemarks?:      string;
  closingRemarks?:      string;
  termsAndConditions?:  string[];
  signatoryName?:       string;
  signatoryRole?:       string;
  esignUrl?:            string;
  esignBase64?:         string;
}

// ---------------------------------------------------------------------------
// API Response Types
// ---------------------------------------------------------------------------

export interface GenerateLinkResponse {
  token:     string;
  url:       string;
  expiresAt: string;             // ISO 8601 UTC
}

export interface CompanySettings {
  companyName: string;
  addressLine1: string;
  addressLine2: string;
  contactInfo: string;
  logoUrl: string;
  esignUrl: string;
  termsAndConditions?: string[];
}

export interface VerifyLinkResponse {
  status:    'VALID';
  quotation: Pick<Quotation, 'docId' | 'quotationNumber' | 'amount' | 'validUntil' | 'quotationDate' | 'status' | '_denormalized' | 'items' | 'openingRemarks' | 'closingRemarks' | 'termsAndConditions' | 'signatoryName' | 'signatoryRole' | 'esignUrl'>;
  link: {
    expiresAt:   string;
    accessCount: number;
  };
  notes?: QuotationNote[];
  settings?: CompanySettings;
}

export interface CustomerActionResponse {
  success:         boolean;
  quotationStatus: 'APPROVED' | 'REJECTED';
}

export type CustomerAction = 'APPROVE' | 'REJECT';
