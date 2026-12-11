# Business Logic & Program Rules — Bossquh CRM

> **Status:** Living Document — Single Source of Truth untuk aturan logika program · **Version:** 1.7.1
> **Google Cloud Project:** `bossquh` · **Owner:** `yandih.id@gmail.com`
> **Wajib Dibaca:** Semua agen dan developer WAJIB membaca dokumen ini sebelum menulis kode operasional
> **Last Updated:** 2026-12-11 (v1.7.1 Customizable Keterangan / S&K Settings & Per-Quotation)

---

## BAGIAN 1: DATA CONTRACT — FIRESTORE COLLECTIONS

### 1.1 Collection: `quotations`

**Document ID:** Auto-generated Firestore ID (di-mirror ke field `docId`)

| Field | Type | Required | Validasi & Aturan |
|-------|------|----------|-------------------|
| `docId` | `string` | ✅ | Sama dengan Firestore Document ID |
| `quotationNumber` | `string` | ✅ | Nomor urut otomatis format `Q-YYMMNNN` via transaksi koleksi `counters` (`quotations_YYYYMM`) |
| `customerId` | `string` | ✅ | Reference ke koleksi `customers` |
| `subtotal` | `number` | ✅ | Harus >= 0. Total seluruh `subtotalAfterDiscount` pada items |
| `globalDiscountType` | `string` | ✅ | Enum: `PERCENTAGE` \| `FIXED` \| `NONE` |
| `globalDiscountValue` | `number` | ✅ | Nilai diskon global (harus >= 0) |
| `amount` | `number` | ✅ | Harus >= 0. Grand Total setelah dikurangi `globalDiscount`. Satuan: IDR (Rupiah) |
| `validUntil` | `string` | ✅ | ISO 8601 UTC: `2026-07-01T00:00:00.000Z` |
| `quotationDate` | `string` | ❌ | ISO 8601 UTC (dapat diedit user; default waktu server saat pembuatan) |
| `status` | `string` | ✅ | Enum: `DRAFT` \| `SENT` \| `APPROVED` \| `REJECTED` \| `EXPIRED` |
| `openingRemarks` | `string` | ❌ | Paragraf pembuka surat penawaran (opsional, maks 2000 karakter) |
| `closingRemarks` | `string` | ❌ | Paragraf penutup surat penawaran (opsional, maks 2000 karakter) |
| `termsAndConditions` | `string[]` | ❌ | Daftar poin *Keterangan / S&K* khusus transaksi (maks 20 poin, @500 karakter) |
| `signatoryName` | `string` | ❌ | Nama penandatangan kustom pada dokumen penawaran |
| `signatoryRole` | `string` | ❌ | Jabatan penandatangan kustom (default `"Sales Team"`) |
| `esignUrl` | `string` | ❌ | Tokenized download URL tanda tangan khusus penawaran (`quotations/{docId}/esign.webp`) |
| `_denormalized` | `object` | ✅ | Write-time denormalization (lihat §1.1.1) |
| `items` | `array` | ❌ | Array of `QuotationItem` (lihat §1.1.2) |
| `notes` | `string` | ❌ | Catatan internal (BUKAN customer-facing, maks 2000 karakter) |
| `createdAt` | `string` | ✅ | ISO 8601 UTC, di-set saat dokumen dibuat |
| `updatedAt` | `string` | ✅ | ISO 8601 UTC, diperbarui di setiap mutasi |
| `createdBy` | `string` | ✅ | Firebase Auth UID dari internal user |

#### 1.1.1 Struktur `_denormalized` (Write-Time Denormalization)

```json
{
  "_denormalized": {
    "customerName":   "string — Nama lengkap customer",
    "contactEmail":   "string — Email kontak customer",
    "company":        "string — Nama perusahaan customer",
    "phone":          "string — Nomor telepon customer (opsional, default \"\")",
    "showEmailOnPdf": "boolean — Tampilkan email di A4 PDF (default true)",
    "showPhoneOnPdf": "boolean — Tampilkan telepon di A4 PDF (default true)"
  }
}
```

> **ATURAN MUTLAK — Write-Time Denormalization:**
> Saat membuat atau mengupdate quotation, Cloud Run API **WAJIB**:
> 1. Fetch data customer dari koleksi `customers` menggunakan `customerId`
> 2. Ekstrak seluruh 6 field: `name` (`customerName`), `contactEmail`, `company`, `phone`, `showEmailOnPdf` (`!== false`), dan `showPhoneOnPdf` (`!== false`)
> 3. Simpan ke `quotations._denormalized` pada saat penulisan
>
> **ANTI-PATTERN (DILARANG KERAS):**
> ```ts
> // ❌ N+1 Query - DILARANG
> const quotations = await getQuotations();
> for (const q of quotations) {
>   const customer = await getCustomer(q.customerId); // N+1!
> }
>
> // ✅ BENAR — gunakan data _denormalized
> const quotations = await getQuotations();
> quotations[0]._denormalized.customerName; // langsung tersedia
> ```
>
> **ATURAN BATCH CHUNKING (Sinkronisasi Update Customer):**
> Ketika data profil customer di-update (`PUT /customers/:id`), Cloud Run API memperbarui ke-6 field `_denormalized` pada seluruh dokumen quotation terkait. Karena Firestore membatasi maksimal 500 operasi per `WriteBatch`, operasi sinkronisasi **WAJIB dipecah (chunked) maksimal 400 dokumen per batch commit** (`CHUNK_SIZE = 400`) untuk mencegah kegagalan fatal limit batch.


#### 1.1.2 Struktur `QuotationItem` (items array)

```json
{
  "description": "string — Nama pendek produk/layanan",
  "itemDescription": "string — (Opsional) Spesifikasi panjang yang dirender di bawah nama",
  "qty":         "number — Kuantitas (harus > 0)",
  "unit":        "string — (Opsional) Satuan kuantitas (pcs, roll, set, dll)",
  "unitPrice":   "number — Harga per unit (IDR, harus > 0)",
  "discountType": "string — Enum: PERCENTAGE | FIXED | NONE",
  "discountValue": "number — Nilai diskon per item (harus >= 0)",
  "subtotal":    "number — Dihitung: qty × unitPrice (server-side)",
  "subtotalAfterDiscount": "number — Dihitung: subtotal - discount (server-side)"
}
```

---


### 1.2 Collection: `quotation_links`

**Document ID:** `token` — string kriptografis 64 karakter hex

> **⚠️ Firestore TTL Policy:** Field `expiresAt` dikonfigurasi sebagai TTL field.
> Dokumen akan **DIHAPUS OTOMATIS** oleh Firestore setelah `expiresAt` berlalu.
> Zero compute cost — tidak memerlukan Cloud Function atau Cloud Scheduler.

```bash
# Konfigurasi TTL Policy (jalankan sekali per project):
gcloud firestore fields ttls update expiresAt \
  --collection-group=quotation_links \
  --project=bossquh \
  --account=yandih.id@gmail.com
```

| Field | Type | Required | Aturan |
|-------|------|----------|--------|
| `token` | `string` | ✅ | Document ID. `crypto.randomBytes(32).toString('hex')` — 256-bit entropy |
| `quotationId` | `string` | ✅ | Reference ke `quotations.docId` |
| `expiresAt` | `Timestamp` | ✅ | Firestore Timestamp — digunakan oleh TTL Policy |
| `createdAt` | `Timestamp` | ✅ | Firestore Timestamp saat link dibuat |
| `validityInDays` | `number` | ✅ | Input dari internal user (1–90 hari) |
| `isRevoked` | `boolean` | ✅ | Default: `false`. Revokasi manual oleh internal user |
| `accessCount` | `number` | ✅ | Default: `0`. Diincrement atomic setiap `/verify-link` call |

**Formula Kalkulasi `expiresAt`:**

$$\text{expiresAt} = \text{createdAt} + (\text{validityInDays} \times 86{,}400{,}000 \text{ ms})$$

```typescript
// Implementasi TypeScript (backend):
const expiresAt = admin.firestore.Timestamp.fromMillis(
  createdAt.toMillis() + (validityInDays * 86_400_000)
);
```

---

### 1.3 Collection: `quotation_notes`

**Document ID:** Auto-generated Firestore ID (di-mirror ke field `docId`)

| Field | Type | Required | Aturan |
|-------|------|----------|--------|
| `docId` | `string` | ✅ | Sama dengan Firestore Document ID |
| `quotationId` | `string` | ✅ | Reference ke `quotations.docId` |
| `author` | `string` | ✅ | Enum: `INTERNAL_USER` \| `CUSTOMER` |
| `message` | `string` | ✅ | Maks 2000 karakter. No HTML. No script tags. |
| `timestamp` | `string` | ✅ | ISO 8601 UTC: `2026-06-18T05:00:00.000Z` |
| `authorName` | `string` | ❌ | Nama tampilan author |
| `metadata` | `object` | ❌ | `{ ip: string, userAgent: string }` — untuk CUSTOMER notes |

---

### 1.4 Collection: `customers` (Reference Data)

| Field | Type | Required | Aturan |
|-------|------|----------|--------|
| `docId` | `string` | ✅ | Firestore Document ID |
| `name` | `string` | ✅ | Nama lengkap customer |
| `contactEmail` | `string` | ✅ | Email utama kontak |
| `company` | `string` | ✅ | Nama perusahaan |
| `phone` | `string` | ❌ | Nomor telepon |
| `address` | `string` | ❌ | Alamat perusahaan |
| `showEmailOnPdf` | `boolean` | ❌ | Default `true`. Mengontrol visibilitas email pada dokumen A4/PDF |
| `showPhoneOnPdf` | `boolean` | ❌ | Default `true`. Mengontrol visibilitas telepon pada dokumen A4/PDF |
| `createdAt` | `string` | ✅ | ISO 8601 UTC |

> **ATURAN INTEGRITAS PENGHAPUSAN:**
> Penghapusan customer (`DELETE /customers/:id`) DILARANG jika customer masih memiliki riwayat penawaran (`quotations`) terkait di database. Pelanggaran aturan mengembalikan HTTP `409 Conflict` (`CUSTOMER_HAS_QUOTATIONS`).

---

### 1.5 Collection: `users` (Master User)

| Field | Type | Required | Aturan |
|-------|------|----------|--------|
| `uid` | `string` | ✅ | Firebase Auth UID (juga sebagai Document ID) |
| `email` | `string` | ✅ | Email user |
| `displayName` | `string` | ✅ | Nama tampilan user |
| `role` | `string` | ✅ | Enum: `ADMIN` \| `STAFF` |
| `isActive` | `boolean` | ✅ | Status keaktifan user |
| `createdAt` | `string` | ✅ | ISO 8601 UTC |

> **ATURAN RBAC & KEAMANAN:**
> - Koleksi `users` hanya dapat dibaca oleh authenticated user internal (`request.auth != null`).
> - Seluruh operasi mutasi (create, update, delete, role change) **DIBLOKIR TOTAL** dari sisi client Firestore (`allow write: if false;`).
> - Mutasi user dikelola secara eksklusif oleh Cloud Run API (`/users`) dengan middleware `requireAdmin`. Hanya user ber-role `ADMIN` yang dapat membuat user baru, mengedit data user, atau menghapus user.
> - **Larangan Self-Deletion:** Admin **DILARANG** menghapus akunnya sendiri (`DELETE /users/:uid` mengembalikan HTTP `400 Bad Request` dengan error code `CANNOT_DELETE_SELF` jika target UID sama dengan UID pemanggil).
> - **Keamanan Password:** Pembuatan user baru wajib menyertakan password kuat (minimal 6 karakter, mengandung huruf besar, huruf kecil, angka, dan karakter khusus).

---

### 1.6 Subcollection: `quotations/{docId}/messages/{messageId}` (Live Chat & Negotiation)

**Document ID:** Auto-generated Firestore ID (dari client SDK atau Admin SDK)

| Field | Type | Required | Aturan |
|-------|------|----------|--------|
| `sender` | `string` | ✅ | Enum: `ADMIN` \| `CUSTOMER` |
| `text` | `string` | ✅ | String teks pesan, panjang 0–2000 karakter (wajib > 0 jika tidak ada attachment). Script/HTML sanitized. |
| `timestamp` | `string` \| `Timestamp` | ✅ | Waktu pesan dikirim |
| `attachmentUrl` | `string` | ❌ | URL unduh dokumen/lampiran yang aman di Firebase Storage |
| `attachmentName` | `string` | ❌ | Nama file lampiran (maks 5MB) |

> **ATURAN KEAMANAN & INTEGRITAS SUBCOLLECTION:**
> - **READ:** Authenticated internal user ATAU customer publik jika `sender in ['ADMIN', 'CUSTOMER']`.
> - **CREATE:**
>   - Jika `sender == 'ADMIN'`: Wajib memiliki auth internal (`request.auth != null`) dan `text.size() <= 2000`.
>   - Jika `sender == 'CUSTOMER'`: Diperbolehkan tanpa auth internal (akses token customer), namun dibatasi ketat: panjang `text <= 2000` (harus `> 0` atau menyertakan `attachmentUrl` non-kosong), dan payload keys **WAJIB HANYA** berisi atribut yang diizinkan (`['text', 'sender', 'timestamp', 'attachmentUrl', 'attachmentName']`).
> - **UPDATE & DELETE:** **DIBLOKIR TOTAL** pada Firestore Client Rules (`allow update, delete: if false;`). Pembersihan riwayat chat penawaran (`DELETE /quotations/:id/messages`) dikelola secara eksklusif oleh Cloud Run API dan dilindungi middleware `requireAdmin`.

---

### 1.7 Collection: `settings` (Company Branding & Profile)

**Document ID:** `global` (Singleton document)

| Field | Type | Required | Aturan |
|-------|------|----------|--------|
| `companyName` | `string` | ❌ | Nama resmi perusahaan penerbit penawaran |
| `addressLine1` | `string` | ❌ | Alamat perusahaan baris 1 |
| `addressLine2` | `string` | ❌ | Alamat perusahaan baris 2 |
| `contactInfo` | `string` | ❌ | Kontak telepon / email |
| `logoUrl` | `string` | ❌ | Tokenized download URL logo perusahaan |
| `esignUrl` | `string` | ❌ | Tokenized download URL tanda tangan digital otoritas |
| `termsAndConditions` | `string[]` | ❌ | Daftar poin default *Keterangan / S&K* pada PDF penawaran (maks 20 poin, @500 karakter; fallback 3 poin default sistem) |
| `updatedAt` | `string` | ✅ | ISO 8601 UTC |

> **ATURAN AKSES:**
> - **READ:** Publik (`allow read: if true;`) agar logo dan informasi kop surat dapat dirender di `/q/:token` kustomer.
> - **WRITE:** Diblokir untuk client (`allow write: if false;`). Hanya dapat diperbarui melalui Cloud Run API (`PUT /settings`) oleh internal user dengan role `ADMIN`.

---

### 1.8 Collection: `counters` (Transactional Sequence Numbering)

**Document ID:** `quotations_{YYYYMM}` (contoh: `quotations_202612`)

| Field | Type | Required | Aturan |
|-------|------|----------|--------|
| `count` | `number` | ✅ | Counter urut per bulan untuk generasi `quotationNumber` format `Q-{YY}{MM}{NNN}` |

> **ATURAN ATOMISITAS PENOMORAN:**
> Saat `POST /quotations` dijalankan, backend menggunakan `db.runTransaction()` untuk membaca dan menaikkan nilai `count` secara atomik, memastikan tidak terjadi duplikasi `quotationNumber` walaupun terdapat pembuatan quotation secara paralel. Koleksi ini diakses khusus oleh Admin SDK backend dan diblokir untuk client oleh catch-all rule Firestore.

---


## BAGIAN 2: STATUS MACHINE — QUOTATION

### 2.1 State Transition Diagram

```
         ┌──────────────────────┐
         │         DRAFT         │ ← Status awal saat dibuat
         └──────────┬───────────┘
                    │ POST /generate-link (internal user)
                    │ ATAU manual status update
                    ▼
         ┌──────────────────────┐
         │         SENT          │ ← Link dikirim ke customer
         └──────┬──────┬────────┘
                │      │
    customer    │      │  validUntil
    APPROVE     │      │  terlewati
                ▼      ▼
         ┌──────────┐ ┌──────────────┐
         │ APPROVED │ │   EXPIRED    │
         └──────────┘ └──────────────┘
                │
    customer    │
    REJECT      │
                ▼
         ┌──────────┐
         │ REJECTED │
         └──────────┘

DRAFT ──→ EXPIRED (jika validUntil terlewati sebelum SENT)
```

### 2.2 Aturan Transisi Status (DILARANG Dilanggar)

| Dari | Ke | Trigger | Siapa |
|------|----|---------|-------|
| `DRAFT` | `SENT` | `POST /generate-link` berhasil | Internal user (via API) |
| `DRAFT` | `EXPIRED` | `validUntil < NOW` | Sistem/cron check |
| `SENT` | `APPROVED` | `POST /customer-action { action: "APPROVE" }` | Customer (via token) |
| `SENT` | `REJECTED` | `POST /customer-action { action: "REJECT" }` | Customer (via token) |
| `SENT` | `EXPIRED` | `validUntil < NOW` | Sistem/cron check |
| `APPROVED` | *(tidak ada)* | Terminal state | — |
| `REJECTED` | *(tidak ada)* | Terminal state | — |
| `EXPIRED` | *(tidak ada)* | Terminal state | — |

### 2.3 Aturan Integritas Data

> **ATURAN #1 — Proteksi Penghapusan (`DELETE /quotations/:id`):**
> Dokumen `quotations` **DILARANG KERAS dihapus** jika:
> - `status` bukan `DRAFT` (misalnya `SENT`, `APPROVED`, `REJECTED`, atau `EXPIRED`)
> - Memiliki satu atau lebih catatan di `quotation_notes` dengan `quotationId` terkait
> - Memiliki satu atau lebih pesan diskusi di subkoleksi `quotations/{id}/messages`
>
> Hanya penawaran berstatus `DRAFT` tanpa riwayat catatan/diskusi yang boleh dihapus. Pelanggaran aturan ini menghasilkan HTTP `409 Conflict` (`CANNOT_DELETE_ACTIVE_QUOTATION` / `QUOTATION_HAS_NOTES`).

> **ATURAN #2 — Immutabilitas Terminal State:**
> Setelah status mencapai `APPROVED`, `REJECTED`, atau `EXPIRED`, dokumen penawaran **TERKUNCI PERMANEN**.
> Operasi pengeditan (`PUT /quotations/:id`) DIBLOKIR MUTLAK dan mengembalikan HTTP `409 Conflict` (`TERMINAL_STATE_LOCKED`). Tidak boleh ada celah bypass status dalam payload request.

> **ATURAN #3 — Atomic Write:**
> Perubahan status quotation yang melibatkan pembuatan note HARUS menggunakan Firestore `WriteBatch` untuk menjamin atomisitas.

---

## BAGIAN 3: API CONTRACT — CLOUD RUN ENDPOINTS

### 3.1 `POST /generate-link`

**Auth:** Bearer token (Firebase ID Token — internal users only)
**Content-Type:** `application/json`

**Request Body (Zod Schema):**
```typescript
const generateLinkSchema = z.object({
  quotationId:    z.string().min(1),
  validityInDays: z.number().int().min(1).max(90),
});
```

**Urutan Operasi (WAJIB diikuti):**
1. Verify Firebase Auth Bearer token → extract `uid`
2. Validate request body dengan Zod
3. Fetch quotation dari Firestore WHERE `docId == quotationId`
4. Jika tidak ditemukan → `404 Not Found`
5. Jika `status` bukan `DRAFT` atau `SENT` → `409 Conflict`
6. Generate token: `crypto.randomBytes(32).toString('hex')`
7. Hitung `expiresAt = Timestamp.fromMillis(Date.now() + validityInDays * 86_400_000)`
8. **WriteBatch** (atomic):
   - Create `quotation_links/{token}` document
   - Jika `quotation.status === 'DRAFT'`: Update `quotations/{id}.status = 'SENT'` + `updatedAt`
9. Return response 201

**Response 201:**
```json
{
  "token":     "a3f8b2c9d1e4f6a8b2c9d1e4f6a8b2c9d1e4f6a8b2c9d1e4f6a8b2c9d1e4f6a8",
  "url":       "https://bossquh.web.app/q/a3f8b2c9...",
  "expiresAt": "2026-06-25T05:43:06.000Z"
}
```

---

### 3.2 `GET /verify-link/:token`

**Auth:** Tidak ada (public endpoint)
**Side Effect:** Increment `accessCount` secara atomic menggunakan `FieldValue.increment(1)`

**Urutan Validasi 7 Langkah (WAJIB — tidak boleh diubah urutannya):**

```
Step 1: Fetch document dari quotation_links WHERE docId == :token
        → Jika NOT FOUND: return 404 { error: "LINK_NOT_FOUND" }
          (Dokumen sudah dihapus oleh TTL Policy atau tidak pernah ada)

Step 2: Jika document.isRevoked == true
        → return 410 { error: "LINK_REVOKED" }

Step 3: Jika document.expiresAt.toDate() < new Date() (server time)
        → return 410 { error: "LINK_EXPIRED" }
          (Firestore TTL belum sempat menghapus, tapi sudah lewat)

Step 4: Fetch quotation dari quotations WHERE docId == document.quotationId
        → Jika NOT FOUND: return 404 { error: "QUOTATION_NOT_FOUND" }

Step 5: Jika quotation.status === 'EXPIRED'
        → return 410 { error: "QUOTATION_EXPIRED" }

Step 6: Jika quotation.status === 'APPROVED' || quotation.status === 'REJECTED'
        → return 409 { error: "ALREADY_ACTIONED", status: quotation.status }

Step 7: Increment accessCount (FieldValue.increment(1)) — fire and forget
        return 200 dengan quotation data + link metadata
```

**Response 200:**
```json
{
  "status": "VALID",
  "quotation": {
    "docId":           "string",
    "quotationNumber": "Q-2612001",
    "amount":          15000000,
    "validUntil":      "2026-07-01T00:00:00.000Z",
    "status":          "SENT",
    "_denormalized": {
      "customerName":   "Budi Santoso",
      "contactEmail":   "budi@company.com",
      "company":        "PT Maju Bersama",
      "phone":          "+62811-903-973",
      "showEmailOnPdf": true,
      "showPhoneOnPdf": true
    },
    "items":              [],
    "openingRemarks":     "string",
    "closingRemarks":     "string",
    "termsAndConditions": ["string"],
    "signatoryName":      "string",
    "signatoryRole":      "Sales Team",
    "esignUrl":           "string"
  },
  "link": {
    "expiresAt":   "2026-06-25T05:43:06.000Z",
    "accessCount": 3
  },
  "notes":    [],
  "settings": {}
}
```

---

### 3.3 `POST /customer-action/:token`

**Auth:** Tidak ada (divalidasi via token)
**Content-Type:** `application/json`

**Request Body (Zod Schema):**
```typescript
const customerActionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  note:   z.string().max(2000).optional(),
});
```

**Urutan Operasi (WAJIB — ATOMIC):**
1. Jalankan ulang 7-langkah validasi dari `/verify-link` (panggil fungsi `validateToken()` yang sama)
2. Jika validasi gagal → return error code yang sesuai
3. Siapkan `WriteBatch` Firestore:
   ```typescript
   const batch = db.batch();
   // a. Update quotation status
   batch.update(quotationRef, {
     status:    action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
     updatedAt: new Date().toISOString(),
   });
   // b. Increment accessCount
   batch.update(linkRef, {
     accessCount: FieldValue.increment(1),
   });
   // c. Buat note jika ada (opsional)
   if (note && note.trim().length > 0) {
     const noteRef = db.collection('quotation_notes').doc();
     batch.set(noteRef, {
       docId:       noteRef.id,
       quotationId: quotationId,
       author:      'CUSTOMER',
       message:     note.trim(),
       timestamp:   new Date().toISOString(),
     });
   }
   await batch.commit(); // Atomic!
   ```
4. Return response 200

**Response 200:**
```json
{
  "success":         true,
  "quotationStatus": "APPROVED"
}
```

---

### 3.4 `GET /health`

**Auth:** Tidak ada

**Response 200:**
```json
{
  "status":    "ok",
  "service":   "bossquh-api",
  "timestamp": "2026-06-18T05:43:06.000Z",
  "version":   "1.0.0"
}
```

---

### 3.5 `DELETE /quotations/:id`

**Auth:** Bearer token (Firebase ID Token — internal users)

**Urutan Validasi & Operasi (Proteksi Integritas §2.3 Aturan #1):**
1. Verifikasi Firebase ID Token pengguna.
2. Fetch quotation dari Firestore: `quotations/{id}`. Jika tidak ada → `404 Not Found`.
3. Verifikasi status quotation: jika `status !== 'DRAFT'` → `409 Conflict` (`CANNOT_DELETE_ACTIVE_QUOTATION`).
4. Cek riwayat internal notes: query `quotation_notes` WHERE `quotationId == id`. Jika ditemukan catatan → `409 Conflict` (`QUOTATION_HAS_NOTES`).
5. Cek riwayat pesan diskusi: query subkoleksi `quotations/{id}/messages`. Jika terdapat pesan → `409 Conflict` (`QUOTATION_HAS_NOTES`).
6. Jika semua syarat terpenuhi:
   - Hapus seluruh pesan di subkoleksi `quotations/{id}/messages` menggunakan batch delete.
   - Hapus dokumen `quotations/{id}`.
7. Return response 200: `{ "success": true, "message": "Quotation deleted successfully" }`.

---

### 3.6 User Management API (`/users`) — RBAC Enforced

| Endpoint | Method | RBAC Scope | Deskripsi & Validasi |
|----------|--------|------------|-----------------------|
| `/users` | `GET` | Authenticated Staff / Admin | Mengambil seluruh daftar pengguna internal |
| `/users` | `POST` | **ADMIN Only** | Membuat user baru di Firebase Auth & Firestore `users/{uid}` |
| `/users/:uid` | `PUT` | **ADMIN Only** | Memperbarui profil, status aktif, role, atau kata sandi |
| `/users/:uid` | `DELETE` | **ADMIN Only** | Menghapus user dari Firebase Auth & Firestore (Dilarang hapus diri sendiri) |

> **Keamanan Password:**
> Pembuatan dan pembaruan password wajib memenuhi kriteria: minimal 6 karakter, mengandung huruf besar, huruf kecil, angka, dan karakter spesial. Dilarang menggunakan default password statis atau hardcoded fallback.

---

### 3.7 Settings & Branding API (`/settings`)

| Endpoint | Method | RBAC Scope | Deskripsi |
|----------|--------|------------|-----------|
| `/settings` | `GET` | Public / All | Mengambil informasi branding, logo, dan alamat resmi |
| `/settings` | `PUT` | **ADMIN Only** | Memperbarui identitas perusahaan, logo, dan eSign |

---

### 3.8 Storage & E-Sign Security Policy (Tokenized Download URLs)

> **ATURAN MUTLAK KEAMANAN ASSET STORAGE:**
> 1. **DILARANG KERAS** memanggil `file.makePublic()` pada Google Cloud Storage / Firebase Storage. Panggilan tersebut memberikan izin ACL `allUsers:R` secara luas dan rentan audit keamanan.
> 2. **Tokenized Download Enforced:** Seluruh file unggahan (Logo, E-Sign, Lampiran Diskusi) wajib menggunakan token kriptografis unik (`crypto.randomUUID()`) yang disematkan pada metadata `firebaseStorageDownloadTokens`:
>    ```typescript
>    const downloadToken = crypto.randomUUID();
>    await file.setMetadata({
>      metadata: { firebaseStorageDownloadTokens: downloadToken }
>    });
>    const publicUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(fileName)}?alt=media&token=${downloadToken}`;
>    ```
> 3. Token ini bertindak sebagai secure capability token yang dapat di-revoke kapan saja dengan merotasi metadata tanpa membuka public bucket ACL.

---

## BAGIAN 4: ERROR HANDLING STANDARDS

### 4.1 Error Response Format (Semua Endpoint)

```json
{
  "error":   "ERROR_CODE_STRING",
  "message": "Human-readable pesan untuk debugging",
  "details": {}
}
```

### 4.2 HTTP Status Code Mapping

| HTTP Code | Error Code | Frontend Behavior | UI State |
|-----------|------------|-------------------|----------|
| `200` | — | Update store | Normal |
| `201` | — | Update store + toast "Berhasil dibuat" | Normal |
| `400` | `VALIDATION_ERROR` | Tampilkan error per field | Form error |
| `401` | `UNAUTHENTICATED` | Redirect ke login | Login form |
| `403` | `FORBIDDEN` | Toast error permission | Error state |
| `404` | `LINK_NOT_FOUND` / `QUOTATION_NOT_FOUND` | Tampilkan halaman "expired" | `expired` state |
| `409` | `ALREADY_ACTIONED` / `CONFLICT` | Tampilkan status sudah diproses | `already_actioned` state |
| `410` | `LINK_REVOKED` / `LINK_EXPIRED` | Tampilkan halaman "revoked" | `revoked` state |
| `500` | `INTERNAL_ERROR` | Toast error + tombol retry | `error` state |

---

## BAGIAN 5: FIRESTORE SECURITY RULES

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // ── quotations ─────────────────────────────────────────────
    // READ:   Authenticated internal users only
    // WRITE:  Admin SDK (Cloud Run SA) only
    // DELETE: Admin SDK only — integrity enforced in API layer
    match /quotations/{docId} {
      allow read: if request.auth != null;
      allow create: if false;   // Admin SDK only
      allow update: if false;   // Admin SDK only
      allow delete: if false;   // Admin SDK only — integrity enforced in API

      // quotation messages subcollection for customer-admin live chat
      // Enforced validation to prevent spam, script injection, and payload tampering
      match /messages/{messageId} {
        allow read: if request.auth != null || (resource.data.sender in ['ADMIN', 'CUSTOMER']);
        allow create: if (
          request.auth != null &&
          request.resource.data.sender == 'ADMIN' &&
          request.resource.data.text is string &&
          request.resource.data.text.size() <= 2000
        ) || (
          request.resource.data.sender == 'CUSTOMER' &&
          request.resource.data.text is string &&
          request.resource.data.text.size() <= 2000 &&
          (request.resource.data.text.size() > 0 || ('attachmentUrl' in request.resource.data && request.resource.data.attachmentUrl is string && request.resource.data.attachmentUrl.size() > 0)) &&
          request.resource.data.keys().hasOnly(['text', 'sender', 'timestamp', 'attachmentUrl', 'attachmentName']) &&
          (!('attachmentUrl' in request.resource.data) || request.resource.data.attachmentUrl is string) &&
          (!('attachmentName' in request.resource.data) || request.resource.data.attachmentName is string)
        );
        allow update, delete: if false; // Purges handled strictly via Backend Admin SDK
      }
    }

    // ── quotation_links ─────────────────────────────────────────
    // FULLY LOCKED — Cloud Run Service Account via Admin SDK only
    // TTL deletion handled by Firestore TTL Policy on expiresAt field
    match /quotation_links/{token} {
      allow read:   if false;
      allow write:  if false;
      allow delete: if false;
    }

    // ── quotation_notes ─────────────────────────────────────────
    // READ:  Authenticated internal users only
    // WRITE: Cloud Run Service Account via Admin SDK only
    match /quotation_notes/{docId} {
      allow read:  if request.auth != null;
      allow write: if false;   // Admin SDK only
    }

    // ── customers ───────────────────────────────────────────────
    // READ:  Authenticated internal users only
    // WRITE: Admin SDK only
    match /customers/{docId} {
      allow read:  if request.auth != null;
      allow write: if false;
    }

    // ── users ───────────────────────────────────────────────────
    // READ:  Authenticated internal users only
    // WRITE: Blocked for clients (handled via backend Admin SDK only)
    match /users/{docId} {
      allow read:  if request.auth != null;
      allow write: if false;
    }

    // ── settings ────────────────────────────────────────────────
    // READ:  Public access allowed (required for customers to see brand details)
    // WRITE: Cloud Run Service Account via Admin SDK only
    match /settings/{docId} {
      allow read:  if true;
      allow write: if false;
    }

    // ── Catch-all: deny semua akses lain ────────────────────────
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

---

## BAGIAN 6: FRONTEND LOGIC RULES

### 6.1 Zustand Store — Aturan Cache

```typescript
const TTL_MS = 3_600_000; // 1 jam dalam milliseconds

// ATURAN FETCH:
// 1. Cek lastFetchedAt
// 2. Jika null ATAU (Date.now() - lastFetchedAt) > TTL_MS → fetch Firestore
// 3. Jika dalam TTL → skip fetch (gunakan cache)
// 4. Setelah fetch sukses → set lastFetchedAt = Date.now()

// ATURAN INVALIDASI:
// Setelah setiap mutasi (create, update, generateLink) → set lastFetchedAt = null
// Ini memaksa refetch pada navigasi berikutnya
```

### 6.2 CustomerQuotationView — State Machine

```
URL: /q/:token
     │
     ▼
[LOADING] → fetch GET /verify-link/:token
     │
     ├── 200 → [VALID] → render quotation + actions
     │             │
     │             ├── user klik Approve/Reject
     │             │     │
     │             │     ▼
     │             │   [SUBMITTING] → POST /customer-action/:token
     │             │     │
     │             │     ├── 200 → [ACTION_SUCCESS] → animate + pesan sukses
     │             │     └── error → [ERROR] + retry
     │             │
     │             └── expiresAt countdown mencapai 0 → tampilkan pesan expired
     │
     ├── 404 → [EXPIRED] → render halaman "tautan kadaluarsa"
     ├── 409 → [ALREADY_ACTIONED] → render "sudah diproses"
     ├── 410 → [REVOKED] → render halaman "tautan dicabut"
     └── 5xx/network → [ERROR] → render error + tombol "Coba Lagi"
```

### 6.3 Aturan Validasi Form (Frontend)

**QuotationForm:**
- `customerId`: required, min 1 karakter
- `quotationDate`: opsional saat pembuatan (default server `now`), dapat diedit admin; `validUntil` tidak boleh mendahului `quotationDate` (`validUntil >= quotationDate`)
- `validUntil`: required; pada mode create baru wajib tanggal hari ini atau masa depan (`valDate >= today`) — pada mode edit diperbolehkan mempertahankan/memperpanjang tanggal sesuai kebutuhan
- `items[].qty`: min 1 (`> 0` di backend)
- `items[].unitPrice`: min 0 (`>= 0` di backend)
- `items[].description`: required, max 200 karakter; `items[].itemDescription`: opsional, max 2000 karakter
- `openingRemarks`, `closingRemarks`, `notes`: masing-masing maks 2000 karakter
- `signatoryName`, `signatoryRole`: opsional, maks 200 karakter; custom eSign dikonversi ke WebP (`maxDim = 400`, maks raw upload 5MB)

**Note/Message:**
- `message`: required untuk submit (atau menyertakan `attachmentUrl`), max 2000 karakter
- Tampilkan counter: `{length}/2000`

### 6.4 Aturan Display Data

- **Amount:** Selalu format sebagai IDR menggunakan `formatIDR()` dari `utils/formatters.ts`
- **Date:** Selalu format menggunakan `formatDate()` dari `utils/formatters.ts`
- **Status:** Selalu tampilkan dengan `StatusPill` component — JANGAN hard-code warna
- **Loading:** SELALU gunakan skeleton shimmer — JANGAN gunakan bare spinner
- **Error:** SELALU sertakan tombol retry atau action lanjutan

### 6.5 System Architecture & Process Visualization (`/internal/architecture`)

Modul dokumentasi visual dan tata kelola sistem interaktif internal (`v1.7.0 Living Spec`) yang merender 5 mode diagram resmi menggunakan engine Archify (v3.0):

1. **Architecture Mode (`/diagrams/architecture.html`)**:
   - Menampilkan 10 komponen infrastruktur inti (Internal Staff Portal + Adaptive A4 PDF Engine, Customer View `/q/:token`, Firebase Hosting, Cloud Run API `bossquh-api` dengan `node:22.23.4-alpine` & Defense-in-Depth middleware, Firebase Auth, Cloud Storage Capability Tokens, Firestore `quotations`/`customers`/`counters`, `quotation_links`, Live Collab `messages`/`notes`, TTL Cleaner).
   - Memvisualisasikan batas komputasi Zero-Trust, Scale-to-Zero, dan isolasi keamanan runtime & SSRF.
2. **Workflow Mode (`/diagrams/workflow.html`)**:
   - Memodelkan tata kelola lintas 4 swimlane: Internal Staff/Sales, Cloud Run API (`bossquh-api` + Defense-in-Depth Shield 415/413), Customer/Recipient, dan Firestore TTL & Integrity Guard.
   - Menggambarkan *happy path* dari draft & penomoran transaksional `Q-YYMMNNN`, validasi 7-langkah, review A4 single-page adaptif, komit atomik `WriteBatch`, hingga penguncian status terminal (404, 409, 410).
3. **Sequence Mode (`/diagrams/sequence.html`)**:
   - Memetakan trace end-to-end permintaan publik `/q/:token`: middleware guard (`brotliShield`, `payloadSizeGuard`, `headerSanitizer`), siklus validasi 7-langkah token (`GET /verify-link/:token`), render A4 adaptif & ekspor PDF client-side (`buildQuotationPDF`), komit atomik `WriteBatch` (`POST /customer-action/:token`), dan background TTL auto-purge.
4. **Dataflow Mode (`/diagrams/dataflow.html`)**:
   - Menggambarkan perjalanan data dari input form → Security & Zod Gateway → Denormalisasi, kalkulasi integer-safe, & transaksi `counters` → Firestore & Tokenized Storage → Admin Dashboard (Zustand 1h TTL) serta Adaptive A4 PDF Engine (`quotationPagination.ts` + `pdfGenerator.ts` dengan sinkronisasi `--scale-factor`).
5. **Lifecycle Mode (`/diagrams/lifecycle.html`)**:
   - Memodelkan mesin status dokumen penawaran: `DRAFT` → `SENT` → `REVIEWING` ↔ `NEGOTIATING` → `APPROVED` / `REJECTED` / `EXPIRED`, serta jalur `PURGED` (khusus `DRAFT` tanpa notes/messages) beserta garansi immutabilitas status terminal (§2.3 Aturan #2) dan integritas master customer/RBAC.

**Penyimpanan & Hosting Diagram:**
- Sumber JSON kandidat tersimpan di `docs/diagrams/*.candidate.json`.
- Output mandiri terkompilasi HTML tersimpan di `frontend/public/diagrams/*.html`.
- Pengaturan `X-Frame-Options` pada `firebase.json` wajib disetel ke `SAMEORIGIN` untuk memungkinkan render iframe internal yang aman dari serangan clickjacking.

---

### 6.6 Adaptive Single-Page A4 PDF Rendering & Export Engine

Arsitektur pratinjau dan ekspor dokumen penawaran (`A4QuotationSheet.tsx`, `quotationPagination.ts`, `pdfGenerator.ts`) dirancang agar memaksimalkan seluruh format penawaran menjadi **1 halaman A4 yang padat, proporsional, dan rapi** (dengan fallback multi-halaman seimbang bila item melebihi kapasitas 1 halaman):

1. **Adaptive 3-Tier Density Engine (`utils/quotationPagination.ts`)**:
   - Dimensi kanonis A4: `A4_WIDTH_PX = 794`, `A4_HEIGHT_PX = 1123`, `SAFETY_BUFFER_PX = 24`.
   - `computeQuotationLayout()` mengevaluasi secara berurutan tiga tingkat kepadatan:
     - `standard` (1–6 item normal, padding & tipografi lega)
     - `compact` (7–12 item normal, spasi & margin seimbang)
     - `dense` (13–15 item normal, tetap terbaca jelas minimal `9px–10px`)
   - Prioritas mutlak: pilih tier pertama di mana estimasi tinggi total (header, intro band penerima + total, opening remarks, tabel item beserta diskon item, ringkasan S&K dinamis via `resolveTermsAndConditions()` + total, closing remarks, eSign, dan footer) muat pada 1 halaman (`<= A4_HEIGHT_PX - SAFETY_BUFFER_PX`). Urutan prioritas resolusi S&K adalah: `quotation.termsAndConditions` (kustom transaksi) → `settings.termsAndConditions` (default di Pengaturan Branding) → 3 poin fallback sistem.
   - **Real-DOM Overflow Guard (`A4QuotationSheet.tsx`)**: Pada layout 1 halaman, `useLayoutEffect` mengukur `scrollHeight` aktual di DOM; jika `scrollHeight > 1123`, komponen otomatis menurunkan kepadatan ke tier berikutnya via `getNextTighterDensity()` untuk menjamin nol pemotongan teks pada kasus baris panjang.
   - **Balanced Multi-Page Overflow**: Jika bahkan mode `dense` melebihi 1 halaman, dokumen dipaginasi memakai tier `compact` dengan header lanjutan ringkas, `<thead>` berulang pada tiap halaman, dan penyeimbangan ulang hingga 4 item akhir agar ringkasan S&K dan tanda tangan tidak berdiri terisolasi di halaman terakhir.
2. **Executive A4 Visual & `html2canvas` Safety Rules (`A4QuotationSheet.module.css`)**:
   - Menggunakan tata letak terintegrasi: header strip aksen brand, metadata referensi terbingkai aksen merah, blok penerima & kotak *Total Penawaran* sejajar, tabel header gelap dengan zebra striping dan dukungan diskon per-item, kotak S&K berbasis flex-row (mencegah bug penomoran superscript `<ol>` pada `html2canvas`), kotak tanda tangan bebas margin negatif, serta footer korporat dengan nomor halaman (`Halaman X dari Y`).
   - Menghindari `font-variant-numeric: tabular-nums` dan `font-kerning: none` di dalam area A4 agar metrik Canvas 2D `html2canvas` selaras sempurna dengan layout DOM (mencegah celah ganda atau tabrakan spasi kata).
3. **High-DPI Unscaled PDF Pipeline (`utils/pdfGenerator.ts`)**:
   - `buildQuotationPDF(elementId)` memaksa `--scale-factor: 1` pada wrapper pratinjau responsif, menunggu `document.fonts.ready` + 2 siklus `requestAnimationFrame`, dan mengembalikan `--scale-factor` semula dalam blok `finally`.
   - Menangkap setiap elemen `[class*="a4Page"]` pada `scale: 2` dengan `useCORS: true`, `allowTaint: false`, serta menonaktifkan duplikasi kloning tag `<link>`/`<style>` pada `onclone` agar font tidak mengalami reload glitch.
   - Mengekspor halaman sebagai gambar PNG beresolusi tinggi ke `jsPDF` A4 (`595.28 × 841.89 pt`) menggunakan *aspect-ratio-preserving containment*, sementara wrapper pratinjau di `QuotationDetail.tsx` dan `CustomerQuotationView.tsx` menyelaraskan tinggi kontainer langsung dari `computeQuotationLayout(...).pageCount`.
   - Gambar logo/eSign dengan URI `data:` digunakan langsung tanpa fetch CORS ulang, sedangkan URL HTTP dikonversi ke Base64 secara aman.

---

## BAGIAN 7: COMPOSITE INDEXES (Firestore)

```json
{
  "indexes": [
    {
      "collectionGroup": "quotation_notes",
      "fields": [
        { "fieldPath": "quotationId", "order": "ASCENDING" },
        { "fieldPath": "timestamp",   "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "quotation_links",
      "fields": [
        { "fieldPath": "quotationId", "order": "ASCENDING" },
        { "fieldPath": "expiresAt",   "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "quotations",
      "fields": [
        { "fieldPath": "status",    "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "quotations",
      "fields": [
        { "fieldPath": "customerId", "order": "ASCENDING" },
        { "fieldPath": "createdAt",  "order": "DESCENDING" }
      ]
    }
  ],
  "fieldOverrides": [
    {
      "collectionGroup": "quotation_links",
      "fieldPath":       "expiresAt",
      "ttl":             true,
      "indexes":         []
    }
  ]
}
```

---

## BAGIAN 7B: DEVSECOPS & DEFENSE-IN-DEPTH SECURITY ARCHITECTURE

Dokumentasi spesifikasi arsitektur keamanan bertingkat (*defense-in-depth*) untuk menambal gelombang kerentanan kritis Node.js Runtime & Supply Chain tanpa merusak fungsionalitas bisnis.

### 7B.1 Node.js Engine Pinning & Container Security
1. **Engine Version Specification (`package.json`)**:
   - `engines.node` dipin secara ketat ke `>=22.23.4 <23.0.0` (LTS 22.23.4).
   - `.npmrc` disetel dengan `engine-strict=true` untuk mencegah instalasi pada host/lingkungan yang tidak memenuhi syarat runtime aman.
   - Sinkronisasi versi dilakukan pada `.nvmrc` (`22.23.4`) dan `.node-version` (`22.23.4`).
2. **Container OS-Level Brotli Library Upgrade (`backend/Dockerfile`)**:
   - Base image multi-stage build dialihkan dari `node:20-alpine` ke `node:22.23.4-alpine` baik pada tahap `builder` maupun `runner`.
   - Instruksi pembaruan paket sistem ditambahkan: `apk upgrade --no-cache brotli-libs ca-certificates` untuk menutup CVE-2026-111497 (Brotli RCE) pada level OS shared C-library sebelum disentuh oleh binding Node.js.
   - Eksekusi runtime tetap berpegang pada prinsip least-privilege dengan user non-root `USER node`.

### 7B.2 Supply-Chain Hardening & Dependency Resolutions
1. **Dependency Overrides (`package.json`)**:
   - Menambahkan blok `overrides` untuk memaksakan versi resolusi aman pada dependency transitif:
     - `"undici"`: `">=6.29.1 <7.0.0 || >=7.30.1 <8.0.0 || >=8.12.2"` (Menutup CVE-2026-109869 & CVE-2026-87029: HTTP/2 DoS & Decompression DoS).
     - `"basic-ftp"`: `">=5.2.0"` (Mencegah kelemahan parsing FTP pada dependensi transitif).
2. **Supply-Chain Verification**:
   - Resolusi diverifikasi via `npm audit --omit=dev`.

### 7B.3 Application & Middleware Layer Defense (`securityMiddleware.ts`)
Setiap request masuk ke Cloud Run API (`bossquh-api`) melewati pipeline middleware keamanan berlapis sebelum mencapai route handler:
1. **Brotli RCE & Decompression Bomb Shield (`brotliShield`)**:
   - Memeriksa header `Content-Encoding` dan `Transfer-Encoding`.
   - Menolak secara tegas request masuk dengan enkoding `br` atau `brotli` dari klien publik dengan HTTP 415 (`UNSUPPORTED_MEDIA_TYPE`). Hal ini mencegah penyerang mengirim payload Brotli termalformasi ke native decompressor `node:zlib`.
2. **Strict Payload Size Enforcement (`payloadSizeGuard`)**:
   - Menolak request mutasi (`POST`, `PUT`, `PATCH`) yang memiliki `Content-Length` melebihi `MAX_PAYLOAD_BYTES` (1MB / 1.048.576 bytes) dengan HTTP 413 (`PAYLOAD_TOO_LARGE`).
   - Memvalidasi batas integritas bilangan: jika `Content-Length` bernilai negatif (`length < 0`) atau `NaN`, request langsung ditolak (HTTP 413).
3. **Internal Routing Header Sanitizer (`headerSanitizer`)**:
   - Menghapus header internal yang berpotensi disalahgunakan untuk request spoofing / middleware bypass: `x-middleware-subrequest`, `x-invoke-path`, `x-invoke-status`, `x-invoke-query`.
   - Memasang response security headers standar industri:
     - `X-Content-Type-Options: nosniff` (Mencegah MIME-type sniffing).
     - `Strict-Transport-Security: max-age=31536000; includeSubDomains` (HSTS).
     - `X-Frame-Options: DENY` (Anti-clickjacking).

### 7B.4 Outbound URL, DNS & TLS Hostname Guard (`safeUrl.ts`)
Semua pemanggilan jaringan outbound (webhook, verifikasi URL pihak ketiga, DNS lookup) WAJIB divalidasi menggunakan `validateSafeUrl(inputUrl)` atau `assertSafeUrl(inputUrl)`.
1. **Iterative Multi-Level Decoding**:
   - Mengurai input hingga 3 tingkat decoding URI untuk mendeteksi payload terselubung (*double/triple percent-encoded attacks*).
2. **DNS & URL NUL Truncation Protection (CVE-2026-105482)**:
   - Menolak karakter NUL (`\0`, `\u0000`) baik dalam bentuk raw maupun terenkode (`%00`) untuk mencegah pemotongan string hostname pada resolver C-library DNS.
3. **TLS Hostname & Unicode Spoofing Protection (CVE-2026-105483 & CVE-2026-106069)**:
   - Menolak karakter angka fullwidth Unicode (`[\uFF10-\uFF19]`).
   - Menolak pemisah titik non-standar Unicode (`[\u3002\uFF0E\uFF61]`).
   - Pengecekan dijalankan pada string raw, string terurai, dan hostname hasil parsing.
4. **Non-Canonical IPv4 & SSRF Protection (CVE-2026-106072)**:
   - **Authority Isolation**: Ekstraksi host dilakukan dengan mengisolasi kredensial `user:pass@` sebelum mengevaluasi format host, mencegah bypass parser standar.
   - **Rejection of Non-Canonical Notations**:
     - Format heksadesimal (`0x7f000001` atau segmen `0x...`).
     - Format oktal / leading zeros (`0177.0.0.1`, `127.000.000.001`).
     - Format integer tunggal / dword (`http://2130706433/`).
     - Format segmen tak lengkap (`127.1`).
   - **Comprehensive SSRF IP Filtering**:
     - Loopback (`127.0.0.0/8`, `::1`).
     - Private networks (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`).
     - Cloud Metadata Endpoint (`169.254.169.254`).
     - Carrier-Grade NAT (`100.64.0.0/10`) & Benchmark ranges (`198.18.0.0/15`).
     - Multicast & Reserved (`>= 224.0.0.0`).
     - IPv4-Mapped IPv6 (`::ffff:127.0.0.1` dan format hex words `::ffff:7f00:1`).
     - IPv4-Compatible IPv6 (`::127.0.0.1` dan format hex words `::7f00:1`).
     - Localhost dan internal domains (`*.internal`, `*.local`, `*.corp`, `*.lan`).
     - Disallowed protocols: Membatasi protokol hanya pada `http:` dan `https:`.

### 7B.5 Outbound HTTP Client Stream Protection (`safeHttp.ts`)
Pemanggilan outbound eksternal menggunakan `safeFetch(inputUrl, init)` dengan proteksi berlapis:
1. Validasi URL tujuan via `assertSafeUrl`.
2. Fallback header `Accept-Encoding: gzip, deflate` (menghindari stream `br` tak tepercaya dari server target).
3. **Decompression Stream Boundary**:
   - Membungkus `response.body` dengan `TransformStream<Uint8Array, Uint8Array>` byte-limiter (default maks 10MB).
   - Menghitung akumulasi ukuran byte riil yang didekompresi, secara instan memutus stream dan melempar `SecurityException` jika melampaui batas, mencegah serangan *decompression bomb / zip bomb memory exhaustion*.

### 7B.6 Filesystem & Dynamic Path Traversal Guard (`safePath.ts`)
1. **Iterative NUL Byte Sanitization (CVE-2026-106073)**:
   - Memeriksa string path terhadap karakter NUL raw dan percent-encoded sebelum diserahkan ke fungsi `fs` atau `path`.
2. **Cross-Platform Directory Containment**:
   - Menggunakan `path.relative(resolvedBase, resolvedPath)` untuk memastikan path target tidak keluar dari direktori root yang diizinkan (`!rel.startsWith('..') && !path.isAbsolute(rel)`), kebal terhadap variasi case-sensitivity dan drive letter Windows (`C:` vs `c:`).
3. **Firebase Admin SDK Hardening (`firebaseAdmin.ts`)**:
   - Memverifikasi variabel environment `GOOGLE_APPLICATION_CREDENTIALS` dan kandidat service account JSON path agar bebas dari NUL bytes dan terkurung dalam direktori yang sah.

### 7B.7 Crypto Entropy Hardening (`cryptoEntropy.ts`)
1. **Entropy Cache Bypass (CVE-2026-106074)**:
   - Fungsi utilitas `generateSecureEntropyToken(byteLength)` dan `generateSecureUUID()` menggunakan CSPRNG langsung `crypto.randomBytes()`, mencegah pembacaan entropy cache yang berpotensi cacat atau dapat diprediksi pada runtime Node.js tertentu.

### 7B.8 Automated Security Test Pipeline (`test/security-hardening.test.ts`)
- Sebanyak 20 unit test keamanan mencakup seluruh vektor ancaman CVE telah diintegrasikan langsung ke dalam runner `npm test`.
- Menjamin pipeline otomatis menguji:
  - Penolakan NUL byte raw dan percent-encoded.
  - Penolakan angka fullwidth dan Unicode dots.
  - Penolakan format non-kanonik IPv4 (hex, octal, single integer, kredensial).
  - Pemblokiran SSRF loopback, internal IP, metadata server, dan IPv4-mapped IPv6.
  - Penolakan traversal path dan proteksi NUL file.
  - Penolakan Brotli `Content-Encoding` dan `Transfer-Encoding` dengan HTTP 415.
  - Penolakan payload melampaui batas dan negatif `Content-Length` dengan HTTP 413.
  - Sanitasi header dan penempelan security headers response.

---

## BAGIAN 8: ATURAN PENGEMBANGAN (UNTUK SEMUA AGEN)

### 8.1 Code Standards

1. **TypeScript Strict Mode** — `"strict": true` di semua tsconfig. Zero `any` type.
2. **No Hardcoded Colors** — Semua warna via CSS variables. Violation = build fail.
3. **No N+1 Queries** — Gunakan `_denormalized` data. Batch reads jika diperlukan.
4. **Atomic Writes** — Semua multi-document mutations menggunakan `WriteBatch`.
5. **Error Boundaries** — Semua async operations dibungkus try/catch.
6. **Import dari Utils** — `formatIDR`, `formatDate`, `STATUS_LABELS` SELALU import dari `utils/`.

### 8.2 Import Path Conventions

```typescript
// Dari features/quotation-management/
import { useQuotationStore }   from '../../store/quotationStore';
import { useAuth }             from '../../context/AuthContext';
import { useQuotationStats }   from '../../hooks/useQuotationStats';
import { formatIDR, formatDate } from '../../utils/formatters';
import { STATUS_LABELS }       from '../../utils/constants';
import type { Quotation }      from '../../types/quotation';

// Dari pages/CustomerQuotationView/
import { useCountdown }        from '../../hooks/useCountdown';
import { formatIDR, formatDate, formatCountdown } from '../../utils/formatters';
```

### 8.3 Self-Healing Protocol (Semua Agen)

Sebelum melaporkan selesai, agen WAJIB:
1. Jalankan `npx tsc --noEmit` (backend) atau `npm run build` (frontend)
2. Perbaiki SEMUA TypeScript error secara mandiri
3. Verifikasi tidak ada hardcoded color di file CSS
4. Verifikasi semua import path valid
5. Laporan: daftar file + hasil build (pass/fail + error yang diperbaiki)

### 8.4 Forbidden Patterns

```typescript
// ❌ DILARANG: Hardcoded color
style={{ color: '#10B981' }}
// ✅ BENAR:
style={{ color: 'var(--accent-green)' }}

// ❌ DILARANG: Any type
const data: any = await fetchQuotation();
// ✅ BENAR:
const data: Quotation = await fetchQuotation();

// ❌ DILARANG: N+1 query
for (const q of quotations) { const c = await getCustomer(q.customerId); }
// ✅ BENAR: gunakan q._denormalized.customerName

// ❌ DILARANG: Non-atomic multi-write
await db.collection('quotations').doc(id).update({ status: 'APPROVED' });
await db.collection('quotation_notes').add({ message: note });
// ✅ BENAR: WriteBatch
const batch = db.batch();
batch.update(quotationRef, { status: 'APPROVED' });
batch.set(noteRef, { message: note });
await batch.commit();
```

---

## BAGIAN 9: CHANGELOG

### v1.2.2 — Quotation Item Enhancement (23 Juni 2026)
- **Data Contract Update (`quotations.items`)**: Struktur `QuotationItem` pada Frontend (dan secara implisit di Firestore) diperbarui dengan penambahan field:
  - `unit` (string, opsional): Untuk menyimpan satuan kuantitas (misal: pcs, kg, lot).
  - `itemDescription` (string, opsional): Untuk menyimpan deskripsi/spesifikasi tambahan yang panjang, dirender terpisah di bawah nama item untuk memaksimalkan ruang tabel tanpa merusak layout.

### v1.2.3 — Quotation Editing & Mobile Scaling (23 Juni 2026)
- **Feature (Quotation Editing)**: Implementasi fitur pengeditan untuk data penawaran yang sudah ada (status non-terminal) langsung dari halaman detail admin. Form input terisi otomatis dengan data terkini termasuk penambahan/pengurangan item, diskon, dan remarks.
- **Backend API Update**: Memperbarui validasi skema Zod dan handler di Cloud Run API untuk memproses dan menyimpan data `openingRemarks`, `closingRemarks`, `unit`, dan `itemDescription` pada database Firestore.
- **UI/UX (Responsive A4 Preview)**: Menggunakan `ResizeObserver` dan CSS Custom Properties (`--scale-factor`) untuk menghitung dan menerapkan skala A4 secara dinamis sesuai lebar layar container, mencegah tampilan terpotong pada perangkat mobile dengan tetap mempertahankan ukuran 100% saat dicetak (PDF).
- **Fix (Live Preview Sync)**: Memperbaiki status `isLoading` pada store Zustand yang membekukan pembaruan otomatis, serta memperbarui `selectedQuotation` di memori store secara langsung saat pengeditan selesai sehingga pratinjau terupdate instan tanpa refresh browser.
### v1.4.0 — Security Hardening, Audit Remediation & Data Integrity (13 Oktober 2026)
- **Security & RBAC Enforcement**:
  - Mengamankan subkoleksi `/quotations/{id}/messages` di `firestore.rules` dengan validasi skema payload, restriksi keys, pembatasan karakter teks (maks 2000), penanganan lampiran tanpa teks, validasi sender ('ADMIN' vs 'CUSTOMER'), serta memblokir update/delete.
  - Menerapkan middleware `requireAdmin` pada backend Cloud Run API untuk membatasi endpoint sensitif (`POST/PUT/DELETE /users`, `PUT /settings`, dan `DELETE /quotations/:id/messages`) khusus bagi user dengan role `ADMIN`.
  - Menghapus fallback password statis pada pembuatan user dan menerapkan validasi ketat kompleksitas password (huruf besar, huruf kecil, angka, dan karakter khusus).
  - Melarang penghapusan akun diri sendiri (`CANNOT_DELETE_SELF`) pada API dan antarmuka manajemen pengguna.
  - Memperbarui mekanisme penyimpanan file (logo, eSign, attachment): menghapus `file.makePublic()` dan menggantikannya dengan `firebaseStorageDownloadTokens` (UUID kriptografis aman).
- **Data Integrity & Business Logic**:
  - Menutup celah bypass status terminal pada update quotation: status `APPROVED`, `REJECTED`, dan `EXPIRED` sepenuhnya immutable dengan error code standar `TERMINAL_STATE_LOCKED` (§2.3 Aturan #2).
  - Mengimplementasikan endpoint `DELETE /quotations/:id` yang strictly menerapkan proteksi penghapusan penawaran (§2.3 Aturan #1: hanya status `DRAFT` tanpa notes dan tanpa messages yang dapat dihapus).
  - Menambahkan proteksi integritas referensi pelanggan (`DELETE /customers/:id`): menolak penghapusan pelanggan yang memiliki riwayat penawaran dengan error code `CUSTOMER_HAS_QUOTATIONS`.
  - Menerapkan batch chunking (maksimal 400 mutasi per commit) pada sinkronisasi pembaruan profil kustomer (`PUT /customers/:id`) untuk mencegah crash akibat limit 500-op Firestore batch write.
  - Mematikan operasi ilegal `setDoc` ke koleksi `users` dari sisi client React (`AuthContext.tsx`).
  - Menstandarisasi seluruh format response error backend menjadi `{ error, message, details }` (§4.1) dan menyelaraskan response endpoint `GET /health` (`status`, `service`, `timestamp`, `version`).
- **Code Quality, Architecture & Anti-Slop**:
  - Menghilangkan seluruh anotasi tipe `any` pada backend dan frontend.
  - Mengisolasi seluruh inline styling halaman login ke CSS Module (`LoginForm.module.css`) serta styling action group ke `MasterData.module.css`.
  - Menghapus pembuatan mock UID di sisi frontend; delegasi penuh pembuatan kredensial ke Firebase Auth via Cloud Run API.
  - Menghapus folder asing `tictactoe/` dan dead code halaman usang (`CustomerView/`, `QuotationDashboard/`, `QuotationDetail/`).
  - Memindahkan script adhoc dari `backend/src/` ke folder root `scripts/` dan membersihkan `backend/tsconfig.json`.
  - Mengoptimasi `backend/Dockerfile` dengan multi-stage build, `npm prune --production`, dan eksekusi non-root `USER node`.
- **Verification & Testing**:
  - Menyediakan 17 unit tests pada 8 test suites di `backend/test/business-logic.test.ts` untuk verifikasi kalkulasi finansial aman integer, immutabilitas status terminal, proteksi penghapusan penawaran & pelanggan, kompleksitas password & pencegahan self-delete, batch chunking, serta format response error & health check standar.

### v1.5.0 — System Architecture Visualization & Interactive Process Documentation (13 Oktober 2026)
- **Archify Engine Integration**:
  - Pemasangan engine `archify` (v3.0) pada direktori skill `.agents/skills/archify` dan global runtime Antigravity.
  - Kompilasi 5 modul visualisasi SVG mandiri berkualitas *showcase* ke `frontend/public/diagrams/`:
    1. `architecture.html`: Topologi 10 komponen GCP serverless dan batas Zero-Trust.
    2. `workflow.html`: Tata kelola alur kerja 4 swimlane (Staff, API, Customer, Guard) dengan happy path dan branch 404/409/410.
    3. `sequence.html`: Trace 7-langkah validasi `/verify-link/:token` dan eksekusi atomik `WriteBatch` `/customer-action`.
    4. `dataflow.html`: Perjalanan data bebas N+1, chunked batch sync (400 ops), dan streaming chat negotiation.
    5. `lifecycle.html`: State machine quotation (`DRAFT` → `SENT` → `APPROVED` / `REJECTED` / `EXPIRED`) dengan garansi immutabilitas.
- **Frontend Interactive Module**:
  - Implementasi halaman dedicated `SystemArchitecture.tsx` dan `SystemArchitecture.module.css` yang dilengkapi tab selector, embedded interactive viewer, serta dekonstruksi teknis sub-fase langsung dari `business-logic.md`.
  - Penambahan menu navigasi "Sistem & Arsitektur" pada `Sidebar.tsx` dan pendaftaran protected route `/internal/architecture` di `App.tsx`.
  - Penyesuaian `X-Frame-Options` pada `firebase.json` menjadi `SAMEORIGIN` agar viewer iframe internal dapat dirender secara aman.
### v1.6.0 — DevSecOps Defense-in-Depth, Node.js Runtime & Supply Chain Hardening (22 Oktober 2026)
- **Runtime Pinning & Container Hardening**:
  - Memperbarui `engines.node` di `backend/package.json` ke `>=22.23.4 <23.0.0` (LTS 22.23.4).
  - Mengonfigurasi `.npmrc` dengan `engine-strict=true` untuk mencegah eksekusi dependency pada environment tidak aman.
  - Memutakhirkan base image `backend/Dockerfile` ke `node:22.23.4-alpine` pada tahap builder dan runner.
  - Menambahkan instruksi OS package upgrade `apk upgrade --no-cache brotli-libs ca-certificates` untuk menutup CVE-2026-111497 (Brotli RCE) di tingkat OS shared library.
  - Menyelaraskan `.nvmrc` dan `.node-version` ke `22.23.4`.
- **Supply Chain & Dependency Resolutions**:
  - Menambahkan blok `overrides` di `backend/package.json` untuk mengunci `undici` (`>=6.29.1 <7.0.0 || >=7.30.1 <8.0.0 || >=8.12.2`) dan `basic-ftp` (`>=5.2.0`), menutup CVE-2026-109869 dan CVE-2026-87029.
- **Application & Middleware Shielding**:
  - Mengimplementasikan `brotliShield` di `backend/src/middleware/securityMiddleware.ts` untuk menolak request dengan `Content-Encoding: br` atau `Transfer-Encoding: br` dengan HTTP 415.
  - Menerapkan `payloadSizeGuard` untuk membatasi ukuran request maksimum 1MB dan menolak request dengan `Content-Length` negatif (HTTP 413).
  - Mengimplementasikan `headerSanitizer` untuk membersihkan header internal (`x-middleware-subrequest`, `x-invoke-path`) serta menyematkan security headers (`nosniff`, `HSTS`, `X-Frame-Options: DENY`).
- **Network, Outbound URL & SSRF Guard**:
  - Membuat utilitas terpusat `validateSafeUrl` dan `assertSafeUrl` di `backend/src/lib/security/safeUrl.ts` dengan decoding berulang (iterative decoding), isolasi authority userinfo, penolakan NUL byte (CVE-2026-105482), penolakan karakter angka fullwidth Unicode (CVE-2026-105483), penolakan pemisah titik Unicode non-standar (CVE-2026-106069), penolakan format non-kanonik IPv4 (hex, octal, single integer, kredensial), serta pemblokiran alamat IP internal, loopback, cloud metadata, dan IPv4-mapped/compatible IPv6 (CVE-2026-106072).
  - Mengimplementasikan client HTTP aman `safeFetch` di `backend/src/lib/security/safeHttp.ts` dengan `TransformStream` byte limiter (maks 10MB) dan fallback `Accept-Encoding: gzip, deflate`.
- **Filesystem & Crypto Hardening**:
  - Membuat `validateSafePath` di `backend/src/lib/security/safePath.ts` dengan sanitasi NUL byte dan pemeriksaan kontainmen lintas platform via `path.relative()` (CVE-2026-106073).
  - Memperketat resolved credentials path di `backend/src/middleware/firebaseAdmin.ts`.
  - Mengimplementasikan `generateSecureEntropyToken` dan `generateSecureUUID` di `backend/src/utils/cryptoEntropy.ts` menggunakan CSPRNG `crypto.randomBytes()` untuk memitigasi CVE-2026-106074 (Crypto Entropy Cache).
- **Automated Security Verification**:
  - Menyusun 20 unit test keamanan di `backend/test/security-hardening.test.ts` yang terintegrasi langsung pada `npm test` (total 47 test suites lulus 100%).

### v1.7.0 — Adaptive Single-Page A4 PDF Engine, Blueprint v1.7.0 Sync & Documentation Consolidation (11 Desember 2026)
- **Adaptive Single-Page A4 PDF Engine (`quotationPagination.ts`, `A4QuotationSheet.tsx`, `pdfGenerator.ts`)**:
  - Menghapus batas statis `items.length > 3` yang memisahkan paragraf penutup & tanda tangan ke halaman kedua, menggantikannya dengan mesin paginasi adaptif 3-tier (`standard` → `compact` → `dense`) untuk memaksimalkan 1–15 item dalam **1 halaman A4 penuh** beserta `useLayoutEffect` real-DOM overflow guard (`scrollHeight > 1123`).
  - Menyediakan fallback multi-halaman terstruktur (`compact`) dengan header lanjutan, `<thead>` berulang, dan penyeimbangan ulang item akhir agar ringkasan & tanda tangan tidak berdiri terpisah.
  - Merombak desain dokumen A4 eksekutif: header strip brand, metadata berbingkai merah, blok penerima + ringkasan *Total Penawaran*, dukungan diskon per-item, footer halaman korporat, serta perbaikan bug rendering `html2canvas` (flex numbering S&K, jarak eSign tanpa margin negatif, `line-height` judul `QUOTATION`, penghapusan duplikasi kloning `<head>`, dan PNG 2× export via `buildQuotationPDF()`).
- **Data Contract & Blueprint Synchronization**:
  - Memutakhirkan `business-logic.md` hingga mencakup seluruh field riil produksi (`quotationNumber`, `quotationDate`, `signatoryName`, `signatoryRole`, `esignUrl`, `showEmailOnPdf`, `showPhoneOnPdf`, koleksi transaksional `counters`, serta §6.6 PDF Engine).
  - Mengompilasi ulang seluruh 5 diagram interaktif Archify (`architecture`, `workflow`, `sequence`, `dataflow`, `lifecycle`) dan menyelaraskan semua 5 tab `SystemArchitecture.tsx` (`v1.7.0 Living Spec`) dengan rule & logic terbaru (v1.6.0 DevSecOps + v1.7.0 PDF Engine).

### v1.7.1 — Customizable Keterangan / S&K (Settings Default + Per-Quotation Override) (11 Desember 2026)
- **Backend & Data Contract (`settings.ts`, `quotations.ts`, `verifyLink.ts`)**:
  - Menambahkan field `termsAndConditions` (`string[]`, maks 20 poin × 500 karakter) ke skema `settings/global` dan dokumen `quotations`, lengkap dengan sanitasi trim/filter dan fallback otomatis 3 poin default untuk data lama.
- **UI Settings & Form Transaksi (`Settings.tsx`, `QuotationForm.tsx`, `A4QuotationSheet.tsx`)**:
  - Menambahkan editor daftar *Keterangan / S&K Default (PDF)* pada **Pengaturan Branding** (`/internal/settings`) beserta tombol `+ Tambah Poin`, hapus baris, dan `Reset Default`.
  - Menambahkan editor *Keterangan / S&K (PDF — Transaksi Ini)* pada form buat/edit penawaran dengan tombol `Gunakan Default Setting`, serta integrasi kalkulasi tinggi dinamis pada `quotationPagination.ts` dan pratinjau A4 Admin/Customer.
