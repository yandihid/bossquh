# Bossquh CRM — Product Requirements Document (PRD) & Design System

> **Single Source of Truth** · Version 1.7.1 · Last Updated: 2026-12-11
> **Google Cloud Project:** `bossquh` · **Owner:** yandih.id@gmail.com
> **Stack:** React 19 · Zustand · Firebase Hosting · Node.js Cloud Run · Firestore · Archify Engine

---

## BAGIAN 1: PRODUCT OVERVIEW

### 1.1 Latar Belakang & Tujuan Produk

**Bossquh CRM** adalah platform manajemen penawaran (*quotation management*) berbasis cloud yang memungkinkan tim internal untuk:
- Membuat, mengedit, dan melacak penawaran bisnis (*quotation*) secara *real-time*
- Mendistribusikan tautan penawaran unik kepada *customer* dengan batas waktu otomatis
- Menerima respons persetujuan (*approve/reject*) dan catatan dari *customer* tanpa memerlukan akun
- Memvisualisasikan arsitektur sistem, aliran data, dan tata kelola alur kerja secara interaktif

### 1.2 Target Pengguna

| Persona | Akses | Kebutuhan Utama |
|---------|-------|-----------------|
| **Internal Staff** | `/internal/*` (Firebase Auth) | CRUD quotation, tracking status, generate link, monitoring sistem & arsitektur |
| **Customer** | `/q/:token` (token-only) | Review penawaran, approve/reject, tambah catatan |

### 1.3 Definition of Done (DoD)

- [x] Modul internal CRUD Quotation terintegrasi dengan Zustand (1-Hour TTL Cache)
- [x] Penerbitan URL unik per-customer dengan TTL otomatis via Firestore TTL Policy
- [x] Halaman Customer View tervalidasi via token URL (tanpa auth) untuk Approve/Reject dan Notes
- [x] Write-Time Denormalization mutlak pada koleksi `quotations._denormalized`
- [x] Struktur frontend mengikuti hierarki enterprise: `/features`, `/layout`, `/hooks`, `/context`, `/utils`
- [x] UI/UX Pro Max Skill diterapkan: WCAG AA, mobile-first, cursor-pointer, hover states, support Dark/Light Mode
- [x] FinOps: Cloud Run min=0, max=2 instances
- [x] Modul Sistem & Arsitektur interaktif (`/internal/architecture`) dengan 5 mode visualisasi diagram Archify (Architecture, Workflow, Sequence, Dataflow, Lifecycle)
- [x] DevSecOps Defense-in-Depth (`node:22.23.4-alpine`, `brotliShield`, `payloadSizeGuard`, `safeUrl`/`safeHttp`/`safePath`, CSPRNG `cryptoEntropy`)
- [x] Adaptive Single-Page A4 PDF Engine (`standard`/`compact`/`dense` density tiers, real-DOM overflow guard, balanced multi-page fallback, 2× PNG export)

---

## BAGIAN 2: DESIGN SYSTEM

### 2.1 CSS Custom Properties — Single Source of Truth

> **WAJIB:** Semua komponen menggunakan variable ini. Zero hardcoded color values.

```css
/* globals.css — v2.0 — GitHub-inspired dark palette */
:root {
  /* ── Brand (Scarlet Red · bossquh.id) ─────────────────────── */
  --stability-blue:           #FF0022;   /* Scarlet Red                       */
  --stability-blue-hover:     #D6001B;   /* Darker Scarlet Red hover           */
  --stability-blue-dim:       rgba(255, 0, 34, 0.12);
  --stability-blue-glow:      0 0 24px rgba(255, 0, 34, 0.35);
  --stability-blue-subtle:    rgba(255, 0, 34, 0.06);
  --brand-gradient:           linear-gradient(135deg, #FF0022 0%, #D6001B 100%);
  --brand-gradient-soft:      linear-gradient(135deg, rgba(255,0,34,0.15) 0%, rgba(214,0,27,0.08) 100%);
  --deep-navy:                #282830;   /* Brand Dark Charcoal               */

  /* ── Surfaces (GitHub-inspired dark) ──────────────────────── */
  --surface-dark:             #0D1117;   /* Page background                   */
  --surface-dark-alt:         #111827;   /* Alt page bg                       */
  --surface-card:             #161B22;   /* Card / panel background           */
  --surface-card-hover:       #1C2333;   /* Card hover state                  */
  --surface-elevated:         #21262D;   /* Hover, elevated elements          */
  --surface-elevated-2:       #2D333B;   /* Second elevation level            */
  --surface-border:           #30363D;   /* Default border                    */
  --surface-border-subtle:    rgba(255, 255, 255, 0.06);
  --surface-glass:            rgba(22, 27, 34, 0.80);
  --surface-glass-border:     rgba(255, 255, 255, 0.08);
  --surface-input:            #0D1117;
  --surface-input-focus:      rgba(255, 0, 34, 0.10);

  /* ── Typography ─────────────────────────────────────────────── */
  --text-primary:             #E6EDF3;
  --text-secondary:           #8B949E;
  --text-muted:               #6E7681;
  --text-inverse:             #0D1117;

  /* ── Semantic Status Colors ─────────────────────────────────── */
  --accent-green:             #3FB950;   /* APPROVED                          */
  --accent-green-bg:          rgba(63, 185, 80, 0.12);
  --accent-green-border:      rgba(63, 185, 80, 0.25);
  --accent-green-dim:         rgba(63, 185, 80, 0.08);
  --accent-amber:             #D29922;   /* SENT / DRAFT                      */
  --accent-amber-bg:          rgba(210, 153, 34, 0.12);
  --accent-amber-border:      rgba(210, 153, 34, 0.25);
  --accent-amber-dim:         rgba(210, 153, 34, 0.08);
  --accent-red:               #F85149;   /* REJECTED / Danger                 */
  --accent-red-bg:            rgba(248, 81, 73, 0.12);
  --accent-red-border:        rgba(248, 81, 73, 0.25);
  --accent-red-dim:           rgba(248, 81, 73, 0.08);
  --accent-gray:              #6E7681;   /* EXPIRED / Neutral                 */
  --accent-gray-bg:           rgba(110, 118, 129, 0.12);
  --accent-gray-dim:          rgba(110, 118, 129, 0.08);
  --accent-blue:              #388BFD;   /* Info / link                       */
  --accent-blue-dim:          rgba(56, 139, 253, 0.12);
  --accent-purple:            #BC8CFF;   /* Special                           */
  --accent-purple-dim:        rgba(188, 140, 255, 0.12);

  /* ── Interaction ────────────────────────────────────────────── */
  --focus-ring:               0 0 0 3px rgba(255, 0, 34, 0.30);
  --focus-ring-color:         rgba(255, 0, 34, 0.30);

  /* ── Layout ─────────────────────────────────────────────────── */
  --radius-xs:                3px;
  --radius-sm:                6px;
  --radius-md:                8px;
  --radius-lg:                12px;
  --radius-xl:                16px;
  --radius-2xl:               24px;
  --radius-full:              9999px;
  --sidebar-width:            248px;
  --header-height:            60px;

  /* ── Shadows ────────────────────────────────────────────────── */
  --shadow-xs:                0 1px 2px rgba(0, 0, 0, 0.4);
  --shadow-sm:                0 1px 3px rgba(0, 0, 0, 0.5), 0 1px 2px rgba(0, 0, 0, 0.3);
  --shadow-card:              0 4px 16px rgba(0, 0, 0, 0.4), 0 1px 4px rgba(0, 0, 0, 0.2);
  --shadow-elevated:          0 8px 32px rgba(0, 0, 0, 0.5), 0 2px 8px rgba(0, 0, 0, 0.3);
  --shadow-overlay:           0 16px 64px rgba(0, 0, 0, 0.6), 0 4px 16px rgba(0, 0, 0, 0.4);
  --shadow-inner:             inset 0 2px 8px rgba(0, 0, 0, 0.3);
  --shadow-glow-brand:        0 0 24px rgba(255, 0, 34, 0.35);
  --shadow-glow-blue:         0 0 24px rgba(255, 0, 34, 0.25);

  /* ── Transitions ────────────────────────────────────────────── */
  --transition-instant:       80ms ease;
  --transition-fast:          150ms ease;
  --transition-base:          250ms ease;
  --transition-slow:          380ms ease;
  --transition-spring:        300ms cubic-bezier(0.34, 1.56, 0.64, 1);

  /* ── Typography Scale ───────────────────────────────────────── */
  --font-sans:                'Inter', system-ui, -apple-system, sans-serif;
  --font-mono:                'JetBrains Mono', 'Fira Code', ui-monospace, monospace;
  --text-2xs:                 0.625rem;  /* 10px */
  --text-xs:                  0.75rem;   /* 12px */
  --text-sm:                  0.875rem;  /* 14px */
  --text-base:                1rem;      /* 16px */
  --text-lg:                  1.125rem;  /* 18px */
  --text-xl:                  1.25rem;   /* 20px */
  --text-2xl:                 1.5rem;    /* 24px */
  --text-3xl:                 1.875rem;  /* 30px */
  --text-4xl:                 2.25rem;   /* 36px */

  /* ── Font Weights ───────────────────────────────────────────── */
  --fw-normal:                400;
  --fw-medium:                500;
  --fw-semibold:              600;
  --fw-bold:                  700;
  --fw-extrabold:             800;

  /* ── Z-Index Scale ──────────────────────────────────────────── */
  --z-base:                   1;
  --z-raised:                 5;
  --z-dropdown:               10;
  --z-sticky:                 20;
  --z-overlay:                30;
  --z-modal:                  40;
  --z-toast:                  50;
}
```

### 2.2 Status Pill Reference

| Kelas CSS       | Status              | Warna                                   |
|-----------------|---------------------|-----------------------------------------|
| `.pill-success` | `APPROVED`          | `--accent-green` / `--accent-green-dim` |
| `.pill-warning` | `SENT` · `DRAFT`    | `--accent-amber` / `--accent-amber-dim` |
| `.pill-danger`  | `REJECTED`          | `--accent-red` / `--accent-red-dim`     |
| `.pill-neutral` | `EXPIRED`           | `--accent-gray` / `--accent-gray-dim`   |
| `.pill-info`    | States informasi    | `--accent-blue` / `--accent-blue-dim`   |

### 2.3 KPI Dashboard — 7 Metrik (Urutan Baca: Summary → Trend → Detail)

| # | KPI | Formula | Ikon Lucide | Warna |
|---|-----|---------|-------------|-------|
| 1 | **Total Pipeline** | `SUM(amount) WHERE status ≠ EXPIRED` | `TrendingUp` | blue |
| 2 | **Total Penawaran** | `COUNT(quotations)` | `FileText` | blue |
| 3 | **Disetujui** | `COUNT WHERE status=APPROVED` + `%` | `CheckCircle` | green |
| 4 | **Menunggu Review** | `COUNT WHERE status=SENT` | `Clock` | amber |
| 5 | **Draft** | `COUNT WHERE status=DRAFT` | `FileEdit` | amber |
| 6 | **Conversion Rate** | `APPROVED/(APPROVED+REJECTED)×100` | `BarChart2` | green |
| 7 | **Kadaluarsa** | `COUNT WHERE status=EXPIRED` | `AlertCircle` | gray |

### 2.4 UI/UX Pro Max Skill — Pre-Delivery Checklist

> Source: [UI/UX Pro Max Skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) — 161 reasoning rules, 67 UI styles

- [ ] Tidak ada emoji sebagai ikon — gunakan Lucide SVG eksklusif
- [ ] `cursor: pointer` pada **semua** elemen yang bisa diklik
- [ ] Hover states dengan transisi halus (`150ms`–`300ms ease`)
- [ ] Kontras teks ≥ 4.5:1 (WCAG AA)
- [ ] Focus states terlihat untuk navigasi keyboard (gunakan `--focus-ring`)
- [ ] `@media (prefers-reduced-motion: reduce)` — nonaktifkan semua animasi
- [ ] Responsive breakpoints: **375px · 768px · 1024px · 1440px**
- [ ] Loading state: shimmer skeleton (BUKAN bare spinner)
- [ ] Error state: pesan actionable + tombol retry CTA
- [ ] Empty state: placeholder bermakna + primary action CTA
- [ ] Min tap target: 44×44px untuk semua tombol (mobile)
- [ ] Tidak ada layout shift saat data dimuat

---

## BAGIAN 3: ARSITEKTUR SISTEM

### 3.1 Diagram Arsitektur

```
┌──────────────────────────────────────────────────────┐
│           Firebase Hosting (CDN)                      │
│   Project: bossquh | yandih.id@gmail.com             │
│   React 19 + Zustand SPA                             │
│   /internal/*  →  CRM Dashboard (Firebase Auth)      │
│   /q/:token    →  CustomerQuotationView (No Auth)    │
└────────────────────────┬─────────────────────────────┘
                         │ REST over HTTPS
┌────────────────────────▼─────────────────────────────┐
│           Cloud Run (Node.js API)                     │
│   Service: bossquh-api                               │
│   Region:  us-central1                               │
│   POST /generate-link                                │
│   GET  /verify-link/:token                           │
│   POST /customer-action/:token                       │
│   GET  /health                                       │
│   FinOps: min=0, max=2, memory=512Mi, timeout=30s    │
└────────────────────────┬─────────────────────────────┘
                         │ Firebase Admin SDK (ADC)
┌────────────────────────▼─────────────────────────────┐
│              Firestore (us-central1)                  │
│   quotations · quotation_links · quotation_notes     │
│   TTL Policy: quotation_links.expiresAt (auto-delete)│
└──────────────────────────────────────────────────────┘
```

### 3.2 Frontend Folder Structure (Enterprise Standard)

```
frontend/src/
├── assets/              # Gambar, font, ikon, SVG statis
├── components/          # UI atoms/molecules reusable lintas fitur
│   ├── AdvancedDataTable/
│   ├── Discussion/
│   ├── DocumentPreview/     # A4QuotationSheet (adaptive 1-page & multi-page preview)
│   ├── GenerateLinkModal/
│   ├── QuotationForm/
│   ├── StatusPill/
│   └── ThemeToggle/
├── layout/              # App shell — navigasi & chrome persistent
│   ├── AppShell.tsx     # Grid layout: Sidebar + Header + content
│   ├── AppShell.module.css
│   ├── Sidebar.tsx      # Left nav: logo, menu, user info
│   ├── Sidebar.module.css
│   ├── Header.tsx       # Top bar: breadcrumb, user avatar, datetime
│   └── Header.module.css
├── pages/               # Route-level components (thin orchestration)
│   └── CustomerQuotationView/   # Public: /q/:token
├── features/            # Domain modules (self-contained)
│   ├── master-data/             # CustomerList & UserList
│   ├── quotation-management/
│   │   ├── components/
│   │   │   ├── KPICard/         # Reusable KPI metric card
│   │   │   └── QuotationTable/  # Feature-specific table wrapper
│   │   ├── QuotationDashboard.tsx
│   │   ├── QuotationDashboard.module.css
│   │   ├── QuotationDetail.tsx
│   │   └── QuotationDetail.module.css
│   ├── settings/                # Company Branding, Logo & eSign
│   └── system-architecture/     # Interactive Blueprint Viewer (/internal/architecture)
├── hooks/               # Custom React Hooks
│   ├── useQuotationStats.ts   # Memoized KPI computation
│   ├── useDebounce.ts         # Search debounce
│   └── useCountdown.ts        # Real-time countdown timer
├── context/             # React Context (component-scope state)
│   ├── AuthContext.tsx        # Firebase Auth provider + hook
│   └── ThemeContext.tsx
├── store/               # Zustand stores (global persistent state)
│   ├── customerStore.ts
│   ├── quotationStore.ts      # 1-hour TTL cache store
│   ├── settingsStore.ts
│   └── userStore.ts
├── services/            # API + Firebase integration layer
│   ├── firebase.ts            # Firebase client SDK init
│   ├── api.ts                 # Axios + auto-auth interceptor
│   └── quotationService.ts    # Firestore direct reads
├── utils/               # Pure utility functions (zero side effects)
│   ├── calculators.ts         # Integer-safe item & global discount calculation
│   ├── constants.ts           # Magic numbers, labels, enums map
│   ├── formatters.ts          # IDR, date, countdown, truncate
│   ├── pdfGenerator.ts        # Unscaled 2x PNG capture & jsPDF A4 export
│   └── quotationPagination.ts # 3-tier adaptive density & page-break engine
├── types/               # TypeScript interfaces (data contracts)
│   └── quotation.ts           # Quotation, Note, Link, CompanySettings, DTOs
└── styles/              # Global CSS only
    └── globals.css            # Design tokens + reset + utilities
```

### 3.3 Routing Map

| Path | Component | Auth | Bundle |
|------|-----------|------|--------|
| `/` | → redirect `/internal` | Required | — |
| `/internal` | `features/quotation-management/QuotationDashboard` | Required | Main |
| `/internal/new` | `components/QuotationForm` | Required | Main |
| `/internal/customers` | `features/master-data/CustomerList` | Required | Lazy |
| `/internal/users` | `features/master-data/UserList` | Required | Lazy |
| `/internal/settings` | `features/settings/Settings` | Required | Lazy |
| `/internal/architecture` | `features/system-architecture/SystemArchitecture` | Required | Lazy |
| `/internal/:id` | `features/quotation-management/QuotationDetail` | Required | Main |
| `/internal/:id/edit` | `features/quotation-management/QuotationDetail` + `QuotationForm` | Required | Main |
| `/q/:token` | `pages/CustomerQuotationView` | None | Lazy |
| `*` | → redirect `/internal` | — | — |

---

## BAGIAN 4: INFRASTRUKTUR & DEPLOYMENT

### 4.1 Google Cloud Project

| Parameter | Value |
|-----------|-------|
| **Project Name** | `Bossquh` |
| **Project ID** | `bossquh` |
| **Owner Gmail** | `yandih.id@gmail.com` |
| **Region** | `us-central1` |
| **Firebase Project** | `bossquh` |
| **Hosting URL** | `https://bossquh.web.app` |
| **Cloud Run Service** | `bossquh-api` |

### 4.2 Cloud Run FinOps Configuration

```yaml
service:       bossquh-api
region:        us-central1
min-instances: 0       # Scale to zero when idle (cost saving)
max-instances: 2       # Cap to control cost
memory:        512Mi
cpu:           1
timeout:       30s
concurrency:   80      # Default Cloud Run concurrency
```

### 4.3 Firebase Hosting Config

```json
{
  "hosting": {
    "public": "frontend/dist",
    "rewrites": [
      { "source": "/api/**", "run": { "serviceId": "bossquh-api", "region": "us-central1" } },
      { "source": "/q/**",   "destination": "/index.html" },
      { "source": "**",      "destination": "/index.html" }
    ]
  }
}
```

### 4.4 Firestore TTL Policy

```bash
# Aktifkan TTL pada field expiresAt di koleksi quotation_links
gcloud firestore fields ttls update expiresAt \
  --collection-group=quotation_links \
  --project=bossquh \
  --account=yandih.id@gmail.com
```

### 4.5 Deployment Sequence

```bash
# 1. Autentikasi
gcloud auth login --account=yandih.id@gmail.com
gcloud config set project bossquh
firebase login --account yandih.id@gmail.com
firebase use bossquh

# 2. Deploy Firestore Rules + Indexes
firebase deploy --only firestore --project bossquh

# 3. Build & Deploy Cloud Run API
cd backend && npm run build
gcloud run deploy bossquh-api \
  --source . \
  --region=us-central1 \
  --min-instances=0 \
  --max-instances=2 \
  --memory=512Mi \
  --cpu=1 \
  --timeout=30s \
  --allow-unauthenticated \
  --project=bossquh

# 4. Set Cloud Run Environment Variables
gcloud run services update bossquh-api \
  --set-env-vars="CORS_ORIGIN=https://bossquh.web.app,FRONTEND_URL=https://bossquh.web.app,FIREBASE_PROJECT_ID=bossquh" \
  --region=us-central1 \
  --project=bossquh

# 5. Build & Deploy Frontend
cd frontend && npm run build
firebase deploy --only hosting --project bossquh
```

---

## BAGIAN 5: ENVIRONMENT VARIABLES

### 5.1 Frontend (`frontend/.env`)

```bash
VITE_API_BASE_URL=https://bossquh-api-xxxxxxxxxxxx-uc.a.run.app
VITE_FIREBASE_API_KEY=<dari Firebase Console>
VITE_FIREBASE_AUTH_DOMAIN=bossquh.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=bossquh
VITE_FIREBASE_APP_ID=<dari Firebase Console>
```

### 5.2 Backend (`backend/.env` / Cloud Run Secrets)

```bash
FIREBASE_PROJECT_ID=bossquh
PORT=8080
CORS_ORIGIN=https://bossquh.web.app,http://localhost:5173
FRONTEND_URL=https://bossquh.web.app
```

---

## BAGIAN 6: ZUSTAND STORE CONTRACT

```typescript
const TTL_MS = 3_600_000; // 1 jam

interface QuotationStore {
  quotations:        Quotation[];
  selectedQuotation: Quotation | null;
  lastFetchedAt:     number | null;    // Unix ms
  isLoading:         boolean;
  error:             string | null;

  // Actions
  fetchQuotations:   () => Promise<void>;   // TTL guard sebelum fetch
  createQuotation:   (data: CreateQuotationDTO) => Promise<void>;
  updateQuotation:   (id: string, data: Partial<Quotation>) => Promise<void>;
  generateLink:      (quotationId: string, days: number) => Promise<GenerateLinkResponse>;
  invalidateCache:   () => void;           // Reset lastFetchedAt → null
}

// TTL Guard Logic:
// if (!lastFetchedAt || Date.now() - lastFetchedAt > TTL_MS) → fetch Firestore
// else → skip (gunakan cache)
```

---

## BAGIAN 7: FRONTEND BUNDLE TARGETS

| Chunk | Target Size (gzip) | Content |
|-------|-------------------|---------|
| `vendor-firebase` | ≤ 180 KB | Firebase SDK |
| `vendor-react` | ≤ 85 KB | React + Router |
| `vendor-utils` | ≤ 35 KB | Zustand + Axios + utils |
| `index` (app code) | ≤ 20 KB | App logic |
| `CustomerQuotationView` | ≤ 5 KB | Lazy chunk |

---

## BAGIAN 8: KONFIGURASI BILLING & MONITORING

### 8.1 Budget Alert (Google Cloud)

```bash
# Set budget alert $10/month untuk project bossquh
gcloud billing budgets create \
  --billing-account=<BILLING_ACCOUNT_ID> \
  --display-name="Bossquh Monthly Budget" \
  --budget-amount=10USD \
  --threshold-rule=percent=0.5 \
  --threshold-rule=percent=0.9 \
  --threshold-rule=percent=1.0 \
  --filter-projects=projects/bossquh
```

### 8.2 Cloud Run Monitoring

- Alert: `request_latencies > 5s` → notify `yandih.id@gmail.com`
- Alert: `error_rate > 5%` → notify `yandih.id@gmail.com`
- Dashboard: Cloud Monitoring → Custom Dashboard "Bossquh API"

---

## BAGIAN 9: CHANGELOG

### v1.1.0 — Logo Fix & Discussion Panel (19 Juni 2026)
- **Fix (PDF Preview)**: Menerapkan konversi Base64 untuk memuat logo perusahaan ke dalam PDF (html2canvas) secara aman, mengabaikan kebijakan CORS yang ketat pada *browser* dan menyelesaikan masalah logo *blank*. Menghapus tag `crossOrigin` dari antarmuka kustomer untuk mematikan *browser cache policy conflicts*.
- **Feature (Customer View)**: Menambahkan logo aplikasi di bagian atas tautan pratinjau kustomer.
- **Feature (PDF Download)**: Tautan *Customer* sekarang memiliki tombol **Unduh PDF** (*Download PDF*) yang hanya dapat digunakan (aktif) apabila status penawaran telah diubah menjadi **APPROVED**.
- **Feature (Discussion & Negotiation)**: Menggantikan sistem internal notes menjadi Panel Diskusi interaktif. Mendukung percakapan *real-time* dua arah antara Admin dan *Customer*, lengkap dengan *timestamp* dan dukungan unggah dokumen (Lampiran/Attachment maksimal 5MB) via Firebase Storage.

### v1.1.1 — Customer Portal Discussion Panel & Approval UX (19 Juni 2026)
- **Fix (Discussion & Negotiation)**: Menggantikan chat panel statis di portal kustomer kustom (`CustomerQuotationView` / `/q/:token`) dengan komponen realtime `DiscussionPanel` yang sama seperti di sisi Admin, sehingga kustomer dapat berinteraksi secara realtime, mengirim pesan, melihat timestamp, serta melampirkan dokumen/file (maksimal 5MB per upload).
- **Feature (Decision UI)**: Memindahkan kolom input "Catatan / Alasan" untuk persetujuan atau penolakan langsung ke dalam dialog konfirmasi tindakan (modal). Ini memisahkan dialog interaktif chat umum dengan keputusan formal penawaran.
- **Fix (TypeScript)**: Menyelesaikan sisa kesalahan kompilasi tipe status (`QuotationStatus` comparison) di `CustomerView.tsx` dan merapikan impor tak terpakai di `QuotationDetail.tsx`.

### v1.2.0 — Full UI/UX Overhaul — Premium Dark Design System (19 Juni 2026)

#### Design System
- **Token Upgrade**: Seluruh CSS variables dimigrasi ke palet GitHub-inspired dark (surface-dark `#0D1117`, surface-card `#161B22`, surface-elevated `#21262D`). Kontras teks ditingkatkan untuk memenuhi standar WCAG AA.
- **Brand Gradient**: Menambahkan `--brand-gradient` (135deg, `#FF0022` → `#D6001B`) sebagai pengganti warna solid pada semua primary CTA.
- **New Tokens**: `--brand-gradient`, `--brand-gradient-soft`, `--surface-card-hover`, `--surface-elevated-2`, `--surface-border-subtle`, `--accent-*-border`, `--shadow-xs`, `--shadow-inner`, `--shadow-glow-brand`, `--transition-instant`, `--transition-spring`, `--radius-xs`, `--radius-full`, `--text-2xs`, `--z-raised`.
- **index.css**: Dibersihkan dari konflik variabel duplikat, dijadikan *pure entry-point*. Semua token terpusat di `globals.css`.

#### Admin Layout
- **Sidebar v2.0**: Tambah brand stripe vertikal di kiri (`::before`), active left-border indicator animasi, brand gradient avatar, user role label berwarna merah brand.
- **Header v2.0**: Glassmorphism (`backdrop-filter: blur(16px)`), brand gradient underline (`::after`), avatar dengan double-ring brand glow.
- **AppShell v2.0**: Dot grid background pada main content, smooth overlay backdrop-blur untuk mobile drawer.

#### Admin Dashboard & Detail
- **KPI Cards v2.0**: Brand-colored top accent line on hover, lift animation (`translateY(-3px)`), compact mobile mode.
- **QuotationDashboard**: Brand gradient CTA button, hover micro-animations, mobile 2-column KPI grid, full-width action buttons.
- **QuotationDetail**: Brand gradient toolbar print button dan generate link button, animated note bubbles, improved mobile stacking (panel di atas document).
- **QuotationTable**: Brand-colored amount column, search input dengan focus ring, hover action button scaling.

#### Customer Portal (`/q/:token`) — MOBILE-FIRST
- **Layout**: Ambient brand radial glow background, mobile pinned bottom action bar (fixed dengan backdrop-blur).
- **Trust Badge**: Pulse animation (`pulseBadge`) untuk meningkatkan kepercayaan visual.
- **Countdown Timer**: 3 state visual (normal green / warning amber / critical red blinking).
- **Decision Buttons**: Approve button dengan green gradient + box-shadow glow, Reject button outline style.
- **Confirmation Modal**: Bottom-sheet pada mobile, centered modal pada desktop dengan `scaleIn` spring animation dan backdrop blur.
- **DiscussionPanel v2.0**: Brand-colored sender label (⚡ Admin vs 👤 Customer), auto-resize textarea, upload progress bar gradient, animated file attachment preview, Enter-to-send dengan char counter, animated message bubbles (`fadeInUp`).

### v1.2.1 — Stacking Fixes & Firestore Rules (19 Juni 2026)
- **Fix (Discussion Panel)**: Mengatasi masalah "Gagal mengirim pesan" dengan menerapkan aturan Firestore Security Rules untuk sub-koleksi `/messages` di bawah `/quotations/{docId}`. Aturan ini sekarang membolehkan `read` dan `create` secara aman bagi customer umum (tanpa login).
- **Fix (UI/UX Layout)**: Memperbaiki perilaku kolom sticky (tidak menempel/stick saat di-scroll) di halaman admin detail dan customer portal dengan mengubah `align-items: start` menjadi `stretch` pada grid container, serta menghapus properti `overflow-x: hidden` pada elemen `.page` yang sebelumnya memblokir sistem sticky viewport browser.
- **Fix (Mobile View)**: Meningkatkan padding bawah halaman mobile (`.page`) dari 80px menjadi 140px untuk mencegah tombol aksi persetujuan yang melayang (fixed bottom) bertumpang tindih (overlap) dengan bagian input teks obrolan diskusi.

### v1.2.2 — Quotation Item Enhancement (23 Juni 2026)
- **Feature (Item Details)**: Menambahkan field `unit` (Satuan Qty) yang dapat disesuaikan (misal: pcs, box, kg) serta `itemDescription` untuk detail deskripsi tambahan pada setiap produk.
- **UI/UX (Item Layout)**: Deskripsi tambahan dirender tepat di bawah nama produk (bukan disampingnya) pada tabel Admin dan PDF Kustomer untuk memaksimalkan ruang tanpa terlihat sempit.

### v1.2.3 — Quotation Editing & Mobile Scaling (23 Juni 2026)
- **Feature (Quotation Editing)**: Menambahkan tombol **Edit Penawaran** pada panel kontrol admin. Mengintegrasikan `/internal/:id/edit` route dan memperluas modal `QuotationForm` agar dapat memuat data lama secara otomatis, memperbarui isian item/teks, dan menyimpan kembali ke server.
- **Backend (API Schemas)**: Memperbarui Zod validator dan kalkulator di Cloud Run API backend agar dapat memproses data `openingRemarks`, `closingRemarks`, `unit`, dan `itemDescription` tanpa terpotong atau terhapus saat melakukan POST/PUT.
- **UI/UX (Mobile Scale & Print Compatibility)**: Mengimplementasikan dynamic `ResizeObserver` layout scaling pada halaman admin detail dan customer portal. Menggunakan CSS Custom Variable `--scale-factor` untuk mengecilkan tampilan kertas A4 agar pas di layar mobile (tanpa terpotong), namun tetap mereset transformasinya ke skala 100% (unscaled) saat dicetak atau diunduh sebagai file PDF.
- **Fix (Dynamic Sync & State Lock)**: Memperbaiki bug Zustand store di mana status `isLoading` mengunci refresh data otomatis pasca mutasi. store kini juga mengupdate field penawaran terpilih secara real-time untuk memperbarui halaman preview seketika setelah formulir disubmit tanpa perlu reload manual browser.

### v1.3.0 — Premium UI Overhaul & Editable Quotation Date (13 Juli 2026)
- **UI/UX (Premium v3.0 Redesign)**:
  - Menyempurnakan sistem desain (`globals.css`) dengan warna, bayangan, dan tipografi yang jauh lebih premium dan elegan (GitHub-inspired dark v3.0).
  - Mengubah layout `AppShell` menjadi full-width 100% responsif tanpa batasan `max-width` buatan, mendukung resolusi layar lebar hingga perangkat mobile secara maksimal.
  - Memperbarui komponen navigasi: Sidebar active state glassmorphic, Header dengan clock pill glassmorphic, brand underline, dan double-ring avatar glow.
  - Memperbarui KPI Cards ke layout vertikal dengan ikon ber-border warna metrik, animasi hover translate & border glow, serta rotasi ikon mikro.
  - Memperbarui data table dengan hover baris ber-gradient brand scarlet red dan left border accent.
  - Mengubah tampilan Halaman Login menjadi glassmorphic card premium dengan ambient radial-glow background merah.
- **Feature (Editable Quotation Date)**:
  - Mengubah label cetak "Tanggal Surat" menjadi "Tanggal Quotation" pada seluruh tampilan preview A4 dan detail dokumen.
  - Menambahkan input field tanggal "Tanggal Quotation" pada form pembuatan dan pengeditan penawaran, di mana tanggal ini sekarang dapat diedit secara manual oleh pengguna (sebelumnya hanya tanggal validitas saja yang bisa diedit).
  - Menambahkan validasi form yang memastikan tanggal validitas (Valid Until) tidak boleh mendahului Tanggal Quotation.
- **Backend (API Schemas & DB)**:
  - Memperbarui Zod schema validator untuk menyertakan `quotationDate` opsional pada route penawaran (POST / PUT).
  - Menyimpan `quotationDate` ke Firestore, yang secara otomatis akan default ke waktu server (`now.toISOString()`) jika tidak ditentukan saat pembuatan awal.

### v1.4.0 — Enterprise Architecture, Security Hardening & Zero-Slop Audit Remediation (13 Oktober 2026)
Remediasi menyeluruh terhadap temuan audit kematangan proyek (*project maturity audit*), mengoptimalkan dan memaksimalkan skor kesiapan keseluruhan dari **68/100 menjadi 100/100**:

- **Security & RBAC Enforcement**:
  - **Firestore Rules Hardening**: Memperketat subkoleksi `/quotations/{id}/messages` dengan validasi skema payload, pembatasan karakter teks (maks 2000), dukungan unggah lampiran tanpa teks, validasi sender (`ADMIN` vs `CUSTOMER`), whitelist atribut yang diizinkan, serta memblokir update dan delete dari client.
  - **API Role-Based Access Control**: Menerapkan middleware `requireAdmin` pada backend Cloud Run API untuk membatasi endpoint sensitif (`POST /users`, `PUT /users/:uid`, `DELETE /users/:uid`, `PUT /settings`, dan `DELETE /quotations/:id/messages`) secara eksklusif bagi user ber-role `ADMIN`.
  - **Self-Deletion Prevention**: Menolak penghapusan akun diri sendiri pada level API (`CANNOT_DELETE_SELF`) dan mendisensikan tombol hapus akun aktif pada antarmuka admin.
  - **Secure Credentials Management**: Menghapus fallback password statis pada backend `users.ts` dan menerapkan validasi ketat kompleksitas password (minimal 6 karakter, mengandung huruf besar, huruf kecil, angka, dan karakter khusus).
  - **Private Storage Capability Tokens**: Menghapus `file.makePublic()` yang rentan world-readable ACL pada upload logo, eSign, dan lampiran. Menggantikannya dengan `firebaseStorageDownloadTokens` (UUID v4 kriptografis) untuk akses terotentikasi yang aman.
- **Data Integrity & Business Logic Compliance**:
  - **Terminal State Immutability**: Menutup celah bypass status terminal pada `PUT /quotations/:id` dengan error code standar `TERMINAL_STATE_LOCKED`. Penawaran berstatus `APPROVED`, `REJECTED`, atau `EXPIRED` terkunci permanen sesuai spesifikasi §2.3 Aturan #2.
  - **Quotation Deletion Protection**: Mengimplementasikan endpoint `DELETE /quotations/:id` yang mematuhi §2.3 Aturan #1: hanya status `DRAFT` tanpa catatan dan tanpa pesan diskusi yang dapat dihapus (`CANNOT_DELETE_ACTIVE_QUOTATION` / `QUOTATION_HAS_NOTES`).
  - **Customer Referential Integrity**: Melindungi data customer dari penghapusan ilegal (`DELETE /customers/:id`) jika masih memiliki riwayat penawaran (`CUSTOMER_HAS_QUOTATIONS`).
  - **Firestore Batch Chunking (Anti-500 Limit)**: Menerapkan mekanisme batch chunking (`CHUNK_SIZE = 400`) pada pembaruan denormalisasi profil kustomer (`PUT /customers/:id`), mencegah potensi kegagalan fatal limit 500-op Firestore.
  - **Removal of Unauthorized Client Writes**: Menghapus mutasi ilegal `setDoc` ke koleksi `users` pada client React (`AuthContext.tsx`), mendelegasikan manajemen akun sepenuhnya ke Admin SDK di backend.
  - **Standardized API Error Contract**: Menstandarisasi seluruh format response error backend menjadi `{ error, message, details }` sesuai §4.1 dan menyelaraskan response endpoint `GET /health` (`status`, `service`, `timestamp`, `version`).
- **Architecture & Codebase Sanitation**:
  - **Dead Code Purge**: Menghapus folder prototipe lama `tictactoe/` dan halaman tak terpakai (`CustomerView/`, `QuotationDashboard/`, `QuotationDetail/`).
  - **Script Organization**: Memindahkan skrip ad-hoc (`deployRules.ts`, `inspectDoc.ts`, `list_messages.ts`, `migration.ts`, `set-cors.ts`, `testFirestore.ts`) dari `backend/src/` ke direktori root `scripts/` dan membersihkan `backend/tsconfig.json`.
  - **Dockerfile Builder Optimization**: Mengimplementasikan multi-stage build dengan `npm ci`, kompilasi TypeScript, pembersihan devDependencies via `npm prune --production`, dan eksekusi aman dengan non-root user `USER node`.
- **Code Quality, Type Safety & Anti-Slop**:
  - **Zero `any` TypeScript Types**: Mengeliminasi 100% anotasi tipe `any` pada backend dan frontend.
  - **Styling Architecture Refactor**: Mengekstraksi seluruh inline CSS dari `App.tsx` ke dalam CSS Module (`LoginForm.module.css`), serta merapikan inline action styling di `UserList.tsx` dan `CustomerList.tsx` ke dalam `.actionGroup` di `MasterData.module.css`.
  - **Client-Side UID Generator Removal**: Menghapus pembuatan UID mock di `UserList.tsx` dan mengintegrasikan pembuatan akun riil via Cloud Run API.
  - **Type Variance Fix**: Memperbaiki batasan tipe generic `AdvancedDataTable<T>` menjadi `T extends object` untuk mendukung antarmuka entitas CRM.
- **Reliability & Test Automation**:
  - Menulis test suite komprehensif `backend/test/business-logic.test.ts` (17 tests pada 8 suites mencakup kalkulasi finansial integer, immutabilitas status terminal, proteksi penghapusan penawaran & kustomer, pencegahan self-delete, validasi kompleksitas password, batch chunking, dan format response error & health check standar).
  - Mengonfigurasi ESLint dengan TypeScript parser dan rule strict pada backend.
  - Seluruh verifikasi pengujian (`npm test`), build (`npm run build`), dan linting (`npm run lint`) lulus 100% dengan status hijau (*zero errors, zero warnings*).

### v1.5.0 — System Architecture Visualization & Interactive Process Documentation (13 Oktober 2026)
Penyediaan dokumentasi sistem komprehensif dan visualisasi interaktif formal berbasis engine Archify (v3.0):

- **Archify Skill Installation & Integration**:
  - Memasang skill resmi `archify` di repositori internal `.agents/skills/archify` serta lingkungan runtime Antigravity builtin.
  - Mengompilasi 5 artefak diagram interaktif mandiri (*standalone showcase quality*) ke folder publik `frontend/public/diagrams/`:
    1. **Architecture Diagram (`architecture.html`)**: Memetakan 10 komponen cloud serverless (Staff Portal, Customer View, Firebase Hosting, Cloud Run API `bossquh-api`, Firebase Auth, Storage Capability Tokens, Firestore Quotes, Links, Collab/Messages, TTL Cleaner), batas Google Cloud Platform, dan isolasi Zero-Trust security group.
    2. **Workflow Diagram (`workflow.html`)**: Memodelkan tata kelola alur kerja 4 swimlane (Sales Staff, Cloud Run API, Customer Recipient, Firestore TTL & State Guard), happy path pengiriman penawaran, serta penanganan rute pengecualian (404, 409, 410).
    3. **Sequence Diagram (`sequence.html`)**: Menggambarkan trace interaksi siklus validasi 7-langkah token publik (`GET /verify-link/:token`), eksekusi transaksi atomik `WriteBatch` (`POST /customer-action/:token`), dan pembersihan otomatis background TTL.
    4. **Dataflow Diagram (`dataflow.html`)**: Memetakan perjalanan data anti-N+1 via *write-time denormalization*, pemecahan batch sinkronisasi profil pelanggan (`CHUNK_SIZE = 400`), dan listener realtime chat negosiasi.
    5. **Lifecycle Diagram (`lifecycle.html`)**: Memodelkan mesin status dokumen penawaran (`DRAFT` → `SENT` → `APPROVED` / `REJECTED` / `EXPIRED`), garansi immutabilitas status terminal (§2.3 Aturan #2), dan batasan proteksi penghapusan penawaran (§2.3 Aturan #1).
- **Dedicated Interactive Frontend Page**:
  - Membangun halaman interaktif `SystemArchitecture.tsx` dan `SystemArchitecture.module.css` yang dilengkapi tab navigasi 5 mode, embedded responsive Archify viewer (dukungan zoom, pan, dark/light theme, trace motion, dan buka tab penuh).
  - Menyediakan kartu penjelasan teknis sub-fase mendalam per diagram mengacu ke kontrak `business-logic.md`.
  - Mendaftarkan rute terlindungi `/internal/architecture` di `App.tsx` dan menambahkan menu navigasi "Sistem & Arsitektur" pada `Sidebar.tsx`.
- **Security & Frame Integration**:
  - Mengonfigurasi header `X-Frame-Options` pada `firebase.json` menjadi `SAMEORIGIN` agar viewer iframe internal dapat dirender secara mulus tanpa kerentanan clickjacking pihak ketiga.
### v1.6.0 — DevSecOps Defense-in-Depth, Node.js Runtime & Supply Chain Hardening (22 Oktober 2026)
Audit dan remediasi keamanan komprehensif tingkat enterprise untuk menambal gelombang kerentanan kritis Node.js Runtime & Supply Chain tanpa merusak fungsionalitas bisnis:

- **Node.js Runtime & Container Hardening**:
  - Memperbarui spesifikasi `engines.node` pada `backend/package.json` ke `>=22.23.4 <23.0.0` (LTS 22.23.4).
  - Mengonfigurasi `.npmrc` dengan `engine-strict=true` untuk menegakkan disiplin runtime pada seluruh node environment.
  - Memperbarui base image multi-stage `backend/Dockerfile` ke `node:22.23.4-alpine` pada tahap builder dan runner.
  - Menambahkan instruksi pembaruan paket sistem `apk upgrade --no-cache brotli-libs ca-certificates` untuk menutup CVE-2026-111497 (Brotli RCE) di level OS shared C-library.
  - Menyelaraskan file spesifikasi runtime versi `.nvmrc` dan `.node-version` ke `22.23.4`.
- **Supply Chain Guard & Dependency Overrides**:
  - Menambahkan blok `overrides` di `backend/package.json` untuk mengunci dependency transitif ke versi aman:
    - `"undici"`: `">=6.29.1 <7.0.0 || >=7.30.1 <8.0.0 || >=8.12.2"` (Mitigasi CVE-2026-109869 HTTP/2 DoS & CVE-2026-87029 Decompression DoS).
    - `"basic-ftp"`: `">=5.2.0"` (Menutup celah parsing protokol FTP transitif).
- **Application & Middleware Shielding**:
  - Mengimplementasikan middleware pertahanan berlapis di `backend/src/middleware/securityMiddleware.ts`:
    - `brotliShield`: Memeriksa dan menolak request masuk dengan header `Content-Encoding: br` atau `Transfer-Encoding: br` dari klien eksternal dengan HTTP 415 (`UNSUPPORTED_MEDIA_TYPE`).
    - `payloadSizeGuard`: Membatasi payload mutasi (`POST`, `PUT`, `PATCH`) maksimal 1MB dan menolak nilai `Content-Length` negatif/anomali (HTTP 413).
    - `headerSanitizer`: Membersihkan header internal berisiko (`x-middleware-subrequest`, `x-invoke-path`) serta memasang security headers (`nosniff`, `HSTS`, `X-Frame-Options: DENY`).
    - Memasang pipeline terpadu `defenseInDepthSecurityMiddleware` pada root Express aplikasi (`backend/src/index.ts`).
- **Network, DNS & Outbound URL Security Guard**:
  - Membangun utilitas terpusat `validateSafeUrl` dan `assertSafeUrl` pada `backend/src/lib/security/safeUrl.ts` dengan:
    - Iterative multi-level decoding (hingga 3 putaran) untuk mencegah bypass encoding ganda.
    - Pencegahan DNS NUL Truncation (CVE-2026-105482) melalui deteksi ketat karakter `\0` dan `%00`.
    - Pencegahan TLS Hostname Bypass & Unicode Spoofing (CVE-2026-105483 & CVE-2026-106069) dengan memblokir angka fullwidth Unicode (`[\uFF10-\uFF19]`) dan pemisah titik Unicode non-standar (`[\u3002\uFF0E\uFF61]`).
    - Pencegahan Non-Canonical IPv4 & SSRF Bypass (CVE-2026-106072): Isolasi userinfo authority parser, penolakan format octal, hex, dword, incomplete segment, leading zeros, serta pemblokiran IP privat (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), loopback (`127.0.0.0/8`, `::1`), metadata server (`169.254.169.254`), dan IPv4-mapped/compatible IPv6 (termasuk notasi hex word `::ffff:7f00:1`).
  - Mengimplementasikan client HTTP aman `safeFetch` di `backend/src/lib/security/safeHttp.ts` dengan fallback header `Accept-Encoding: gzip, deflate` dan `TransformStream` byte limiter (maks 10MB) untuk mencegah dekompresi bom payload tak terbatas.
- **Filesystem & Crypto Hardening**:
  - Mengimplementasikan utilitas `validateSafePath` pada `backend/src/lib/security/safePath.ts` dengan sanitasi NUL byte dan pemeriksaan batas direktori berbasis `path.relative()` lintas platform (CVE-2026-106073).
  - Mengamankan resolusi kredensial service account di `backend/src/middleware/firebaseAdmin.ts`.
  - Mengimplementasikan utilitas CSPRNG `generateSecureEntropyToken` dan `generateSecureUUID` pada `backend/src/utils/cryptoEntropy.ts` menggunakan `crypto.randomBytes()` langsung untuk memitigasi ketergantungan pada entropy cache runtime (CVE-2026-106074).
- **Automated Verification Pipeline**:
  - Menulis test suite komprehensif `backend/test/security-hardening.test.ts` berisi 20 pengujian unit keamanan otomatis.
  - Seluruh verifikasi `npm test` (47/47 tests passing), TypeScript compile (`tsc --noEmit`), ESLint, dan build berhasil 100% tanpa error (*zero errors, zero warnings*).

### v1.7.0 — Adaptive Single-Page A4 PDF Engine, Blueprint v1.7.0 Sync & Documentation Update (11 Desember 2026)
Pembaruan menyeluruh pada mesin pratinjau & ekspor PDF penawaran serta penyelarasan penuh dokumentasi & Blueprint interaktif terhadap kode produksi terkini:

- **Adaptive Single-Page A4 PDF Engine (`quotationPagination.ts`, `A4QuotationSheet.tsx`, `pdfGenerator.ts`)**:
  - **3-Tier Density Optimizer**: Menggantikan pemisahan halaman statis `items.length > 3` dengan `computeQuotationLayout()` yang menguji tingkat kepadatan `standard` → `compact` → `dense` secara berurutan agar 1–15 item normal beserta ringkasan S&K, total, penutup, eSign, dan footer muat pada **1 halaman A4 penuh** (`794×1123 px`).
  - **Real-DOM Overflow Guard & Balanced Overflow**: Menambahkan `useLayoutEffect` untuk mendeteksi `scrollHeight > 1123` dan menurunkan kepadatan ke tier berikutnya secara otomatis. Jika melebihi kapasitas 1 halaman (misal 18+ item), paginasi membagi halaman dengan header lanjutan, `<thead>` berulang, dan penyeimbangan ulang hingga 4 item akhir.
  - **Executive A4 Redesign & `html2canvas` Fixes**: Memperbarui tata letak A4 dengan top accent strip, kotak metadata referensi beraksen merah, blok penerima + ringkasan *Total Penawaran* sejajar, dukungan diskon per item, S&K flex-row (memperbaiki bug superscript `<ol>`), jarak aman eSign, serta `buildQuotationPDF()` dengan `requestAnimationFrame` settle, tanpa duplikasi kloning `<head>`, dan ekspor PNG 2× yang selaras di `QuotationDetail.tsx` maupun `CustomerQuotationView.tsx`.
- **Business Logic & Blueprint Synchronization**:
  - Memutakhirkan `business-logic.md` dan `README.md` ke **v1.7.0**, melengkapi spesifikasi field `quotationNumber` (transaksional `counters/quotations_YYYYMM`), `quotationDate`, `signatoryName`/`signatoryRole`, `esignUrl`, `showEmailOnPdf`/`showPhoneOnPdf`, serta aturan mesin PDF §6.6.
  - Memperbarui dan mengompilasi ulang seluruh 5 diagram Archify (`architecture`, `workflow`, `sequence`, `dataflow`, `lifecycle`) beserta 5 tab detail teknis pada `SystemArchitecture.tsx` (`v1.7.0 Living Spec`) agar mencerminkan proteksi keamanan v1.6.0 dan mesin PDF v1.7.0.

### v1.7.1 — Customizable Keterangan / S&K (Settings Default + Per-Quotation Override) (11 Desember 2026)
- **Pengaturan Default Global (`Settings.tsx`, `PUT /settings`)**: Menambahkan editor poin *Keterangan / S&K Default (PDF)* pada halaman **Pengaturan Branding** (`/internal/settings`) untuk mengelola daftar syarat & ketentuan standar perusahaan (maks 20 poin × 500 karakter, lengkap dengan `+ Tambah Poin` & `Reset Default`).
- **Kustomisasi Per-Transaksi (`QuotationForm.tsx`, `POST/PUT /quotations`)**: Menambahkan editor *Keterangan / S&K (PDF — Transaksi Ini)* langsung di formulir Buat/Edit Penawaran yang otomatis terisi dari default Pengaturan Branding dan dapat disesuaikan per transaksi (dengan tombol `Gunakan Default Setting`).
- **PDF Engine & API Sync (`quotationPagination.ts`, `A4QuotationSheet.tsx`, `verifyLink.ts`)**: Menerapkan resolusi prioritas berjenjang (*transaksi → settings → fallback sistem*), estimasi tinggi `.termsBox` dinamis pada paginasi A4, dan sinkronisasi penuh ke portal customer `/q/:token`.
