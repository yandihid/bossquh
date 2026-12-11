import React, { useState } from 'react';
import {
  Layers,
  GitMerge,
  Workflow,
  Cpu,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Database,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Activity,
  Server,
  Zap,
  FileText,
  ShieldAlert,
} from 'lucide-react';
import styles from './SystemArchitecture.module.css';

type DiagramMode = 'architecture' | 'workflow' | 'sequence' | 'dataflow' | 'lifecycle';

interface TabConfig {
  id: DiagramMode;
  label: string;
  icon: React.ReactNode;
  heading: string;
  subheading: string;
  diagramPath: string;
}

const TABS: TabConfig[] = [
  {
    id: 'architecture',
    label: 'Arsitektur Sistem',
    icon: <Cpu size={16} />,
    heading: 'Arsitektur Tingkat Tinggi, DevSecOps & Infrastruktur Serverless',
    subheading: 'Cloud Run (Node 22 LTS), Defense-in-Depth Shield, Firestore Counters & Adaptive A4 PDF Engine',
    diagramPath: '/diagrams/architecture.html',
  },
  {
    id: 'workflow',
    label: 'Alur Kerja & Tata Kelola',
    icon: <Workflow size={16} />,
    heading: 'Alur Kerja Lintas Peran & Kebijakan Keputusan',
    subheading: 'Swimlanes: Sales Internal, Cloud Run API + Shield, Portal Pelanggan (1-Page PDF) & State Guard',
    diagramPath: '/diagrams/workflow.html',
  },
  {
    id: 'sequence',
    label: 'Urutan Interaksi',
    icon: <GitMerge size={16} />,
    heading: 'Defense-in-Depth Guard, Verifikasi 7-Langkah & Eksekusi Atomik',
    subheading: 'Trace: Security Middleware, /verify-link/:token, Adaptive A4 Render & /customer-action/:token',
    diagramPath: '/diagrams/sequence.html',
  },
  {
    id: 'dataflow',
    label: 'Aliran & Perjalanan Data',
    icon: <Layers size={16} />,
    heading: 'Perjalanan Data: Dari Input Form Hingga Konsumsi PDF',
    subheading: '6-Field Denormalization, Transactional Counters (Q-YYMMNNN), 400-Op Chunking & 3-Tier A4 PDF Engine',
    diagramPath: '/diagrams/dataflow.html',
  },
  {
    id: 'lifecycle',
    label: 'Mesin Status & Siklus Hidup',
    icon: <RefreshCw size={16} />,
    heading: 'Mesin Status Penawaran, Integritas Master & Garansi Immutabilitas',
    subheading: 'Transisi Status: DRAFT → SENT → REVIEWING ↔ NEGOTIATING → APPROVED / REJECTED / EXPIRED',
    diagramPath: '/diagrams/lifecycle.html',
  },
];

export function SystemArchitecture() {
  const [activeTab, setActiveTab] = useState<DiagramMode>('architecture');

  const currentTab = TABS.find((t) => t.id === activeTab) || TABS[0];

  return (
    <div className={styles.container}>
      {/* ── Page Header ── */}
      <header className={styles.header}>
        <div className={styles.headerTop}>
          <div className={styles.titleArea}>
            <h1 className={styles.title}>Dokumentasi Arsitektur &amp; Logika Program</h1>
            <span className={styles.badge}>v1.7.0 Living Spec</span>
          </div>
          <div className={styles.diagramActions}>
            <a
              href={currentTab.diagramPath}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.actionBtn}
              title="Buka diagram Archify dalam tab penuh"
            >
              <ExternalLink size={14} />
              <span>Buka Diagram Penuh</span>
            </a>
          </div>
        </div>
        <p className={styles.description}>
          Spesifikasi resmi sistem Bossquh CRM yang diturunkan langsung dari{' '}
          <code>business-logic.md</code> (v1.7.0). Menampilkan topologi cloud Zero-Trust &amp;
          DevSecOps Defense-in-Depth, alur swimlane tata kelola, trace verifikasi 7-langkah, aliran
          data bebas N+1 + Adaptive Single-Page A4 PDF Engine, serta aturan integritas siklus hidup.
        </p>
      </header>

      {/* ── Tabs Navigation ── */}
      <div className={styles.tabsContainer} role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`${styles.tabBtn} ${activeTab === tab.id ? styles.tabBtnActive : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* ── Embedded Archify Interactive Diagram ── */}
      <div className={styles.diagramCard}>
        <div className={styles.diagramToolbar}>
          <div className={styles.diagramMeta}>
            <h2 className={styles.diagramHeading}>{currentTab.heading}</h2>
            <span className={styles.diagramSubheading}>({currentTab.subheading})</span>
          </div>
          <div className={styles.diagramActions}>
            <span className={styles.pillSuccess}>Archify Interactive</span>
            <span className={styles.pillWarning}>Trace Motion Ready</span>
          </div>
        </div>
        <div className={styles.iframeWrapper}>
          <iframe
            src={currentTab.diagramPath}
            title={currentTab.heading}
            className={styles.iframe}
            loading="lazy"
          />
        </div>
      </div>

      {/* ── Deep Technical Documentation & Subphase Breakdown ── */}
      {activeTab === 'architecture' && <ArchitectureDetails />}
      {activeTab === 'workflow' && <WorkflowDetails />}
      {activeTab === 'sequence' && <SequenceDetails />}
      {activeTab === 'dataflow' && <DataflowDetails />}
      {activeTab === 'lifecycle' && <LifecycleDetails />}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Sub-components: Deep Technical Breakdowns derived strictly from business-logic.md v1.7.0
// -----------------------------------------------------------------------------

function ArchitectureDetails() {
  return (
    <div className={styles.specSection}>
      <div className={styles.sectionHeader}>
        <h3 className={styles.sectionTitle}>Spesifikasi Topologi, DevSecOps &amp; Batas Zero-Trust</h3>
        <p className={styles.sectionSubtitle}>
          10 komponen inti GCP, hardening runtime v1.6.0, kontrak Firestore v1.7.0, dan Adaptive A4 PDF Engine.
        </p>
      </div>

      <div className={styles.gridCards}>
        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <Server size={18} />
            </div>
            <h4 className={styles.cardTitle}>Cloud Run API (bossquh-api)</h4>
            <span className={styles.cardTag}>Node 22 LTS · Scale-0</span>
          </div>
          <ul className={styles.stepList}>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>1</span>
              <span>
                Kontainer multi-stage <code>node:22.23.4-alpine</code> non-root (<code>USER node</code>)
                dengan OS upgrade <code>brotli-libs</code> dan FinOps Scale-to-Zero (min=0, max=2).
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>2</span>
              <span>
                Pipeline root <code>defenseInDepthSecurityMiddleware</code> menyaring Brotli{' '}
                <code>br</code> (HTTP 415), payload &gt; 1MB (HTTP 413), serta header internal berisiko.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>3</span>
              <span>
                Seluruh mutasi koleksi utama dieksekusi via Firebase Admin SDK dengan middleware RBAC{' '}
                <code>requireAdmin</code> untuk endpoint sensitif (<code>/users</code>,{' '}
                <code>PUT /settings</code>, <code>DELETE /messages</code>).
              </span>
            </li>
          </ul>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <Database size={18} />
            </div>
            <h4 className={styles.cardTitle}>Cloud Firestore &amp; Data Contract</h4>
            <span className={styles.cardTag}>8 Collections</span>
          </div>
          <ul className={styles.stepList}>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>1</span>
              <span>
                Koleksi Operasional: <code>quotations</code>, <code>quotation_links</code>,{' '}
                <code>quotation_notes</code>, <code>customers</code>, <code>users</code>,{' '}
                <code>settings</code>, <code>counters</code>, dan subkoleksi <code>messages</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>2</span>
              <span>
                Penomoran sekuensial bebas balap <code>Q-YYMMNNN</code> dihasilkan via transaksi{' '}
                <code>db.runTransaction()</code> pada <code>counters/quotations_YYYYMM</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>3</span>
              <span>
                <em>Write-Time Denormalization</em> 6-field (termasuk <code>showEmailOnPdf</code> &amp;{' '}
                <code>showPhoneOnPdf</code>) serta <em>Batch Chunking</em> <code>CHUNK_SIZE = 400</code>.
              </span>
            </li>
          </ul>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <Lock size={18} />
            </div>
            <h4 className={styles.cardTitle}>Security, Storage &amp; SSRF Guard</h4>
            <span className={styles.cardTag}>Defense-in-Depth</span>
          </div>
          <ul className={styles.stepList}>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>1</span>
              <span>
                <strong>No Public ACL:</strong> Dilarang memanggil <code>file.makePublic()</code>; logo,
                eSign, dan lampiran chat memakai <code>firebaseStorageDownloadTokens</code> UUID v4.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>2</span>
              <span>
                <strong>Network &amp; Path Guard:</strong> <code>safeUrl.ts</code> &amp;{' '}
                <code>safeHttp.ts</code> (batas stream 10MB) memblokir SSRF, Unicode spoofing, dan
                NUL bytes; <code>safePath.ts</code> menjaga containment path lintas platform.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>3</span>
              <span>
                <strong>CSPRNG &amp; TTL:</strong> Token 256-bit dan UUID via{' '}
                <code>crypto.randomBytes()</code> langsung; Firestore TTL otomatis menghapus{' '}
                <code>quotation_links</code> berdasarkan <code>expiresAt</code>.
              </span>
            </li>
          </ul>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <FileText size={18} />
            </div>
            <h4 className={styles.cardTitle}>Adaptive Single-Page A4 PDF Engine</h4>
            <span className={styles.cardTag}>v1.7.0 Frontend</span>
          </div>
          <ul className={styles.stepList}>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>1</span>
              <span>
                <code>quotationPagination.ts</code> mengoptimalkan 1–15 item agar muat di{' '}
                <strong>1 halaman A4</strong> (<code>794×1123px</code>) via 3 tier kepadatan:{' '}
                <code>standard</code> → <code>compact</code> → <code>dense</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>2</span>
              <span>
                <code>A4QuotationSheet.tsx</code> menjalankan <code>useLayoutEffect</code> real-DOM
                overflow guard (<code>scrollHeight &gt; 1123</code>) dan fallback multi-halaman
                seimbang untuk penawaran panjang.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>3</span>
              <span>
                <code>buildQuotationPDF()</code> merender skala 100% unscaled PNG 2× tanpa duplikasi
                kloning <code>&lt;head&gt;</code> atau taint CORS.
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function WorkflowDetails() {
  return (
    <div className={styles.specSection}>
      <div className={styles.sectionHeader}>
        <h3 className={styles.sectionTitle}>Tata Kelola &amp; Jalur Keputusan Lintas Peran</h3>
        <p className={styles.sectionSubtitle}>
          Analisis alur swimlane: Pembuatan &amp; Penomoran, Distribusi Token, Security Shield + Verifikasi 7-Langkah, Review A4 PDF, dan Kunci Terminal.
        </p>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Fase / Jalur</th>
              <th>Pemilik (Lane)</th>
              <th>Operasi Utama</th>
              <th>Kondisi Keberhasilan &amp; Pengecualian</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Fase 1: Draft, Tx Number &amp; Denorm</strong>
              </td>
              <td>Staff Internal &amp; Cloud Run API</td>
              <td>
                <span className={styles.tableCode}>POST /quotations</span>
              </td>
              <td>
                Validasi Zod (termasuk <code>quotationDate</code>, diskon item/global, custom eSign),
                generasi nomor transaksi <code>Q-YYMMNNN</code>, dan tulis 6-field{' '}
                <code>_denormalized</code> ke status <code>DRAFT</code>.
              </td>
            </tr>
            <tr>
              <td>
                <strong>Fase 2: Pembuatan Tautan</strong>
              </td>
              <td>Staff Internal &amp; Cloud Run API</td>
              <td>
                <span className={styles.tableCode}>POST /generate-link</span>
              </td>
              <td>
                Validasi durasi 1–90 hari. Membuat token kriptografis 64-hex (256-bit), menghitung{' '}
                <code>expiresAt</code>, dan menaikkan status <code>DRAFT</code> → <code>SENT</code>{' '}
                secara atomik dalam <code>WriteBatch</code>.
              </td>
            </tr>
            <tr>
              <td>
                <strong>Fase 3: Shield &amp; Verifikasi 7-Langkah</strong>
              </td>
              <td>Customer &amp; Cloud Run API</td>
              <td>
                <span className={styles.tableCode}>GET /verify-link/:token</span>
              </td>
              <td>
                Melewati <code>brotliShield</code> (415) &amp; <code>headerSanitizer</code>, lalu cek
                keberadaan token (404), dicabut (410), waktu server (410), dokumen quotation (404),
                status terminal (410/409), dan increment <code>accessCount</code>.
              </td>
            </tr>
            <tr>
              <td>
                <strong>Fase 4: Pratinjau 1-Page PDF &amp; Aksi</strong>
              </td>
              <td>Customer &amp; Portal A4 Engine</td>
              <td>
                <span className={styles.tableCode}>POST /customer-action/:token</span>
              </td>
              <td>
                Customer meninjau sheet A4 adaptif (1 halaman optimal), mengunduh PDF 2× PNG bila
                diinginkan, lalu mengeksekusi <code>APPROVE</code> / <code>REJECT</code> + catatan
                opsional via <code>WriteBatch</code> atomik.
              </td>
            </tr>
            <tr>
              <td>
                <strong>Fase 5: Garansi Immutabilitas &amp; RBAC</strong>
              </td>
              <td>Firestore &amp; Guard Layer</td>
              <td>
                <span className={styles.tableCode}>PUT /quotations/:id</span>
              </td>
              <td>
                Setiap modifikasi pada penawaran berstatus terminal (<code>APPROVED</code>,{' '}
                <code>REJECTED</code>, <code>EXPIRED</code>) ditolak mutlak dengan HTTP 409{' '}
                <code>TERMINAL_STATE_LOCKED</code>.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SequenceDetails() {
  return (
    <div className={styles.specSection}>
      <div className={styles.sectionHeader}>
        <h3 className={styles.sectionTitle}>Protokol Defense-in-Depth, Verifikasi 7-Langkah &amp; Atomik</h3>
        <p className={styles.sectionSubtitle}>
          Urutan guard middleware, validasi publik anti-manipulasi, render A4 unscaled, dan transaksi WriteBatch.
        </p>
      </div>

      <div className={styles.gridCards}>
        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <ShieldAlert size={18} />
            </div>
            <h4 className={styles.cardTitle}>Defense-in-Depth Guard (Root Pipeline)</h4>
            <span className={styles.cardTag}>Middleware Layer</span>
          </div>
          <ul className={styles.stepList}>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>1</span>
              <span>
                <strong>Brotli Shield:</strong> Menolak request dengan header{' '}
                <code>Content-Encoding: br</code> atau <code>Transfer-Encoding: br</code> dengan
                HTTP <code>415 UNSUPPORTED_MEDIA_TYPE</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>2</span>
              <span>
                <strong>Payload Size Guard:</strong> Membatasi body mutasi (<code>POST/PUT/PATCH</code>)
                maksimal 1MB dan menolak <code>Content-Length</code> negatif dengan HTTP{' '}
                <code>413 PAYLOAD_TOO_LARGE</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>3</span>
              <span>
                <strong>Header Sanitizer:</strong> Menghapus <code>x-middleware-subrequest</code> &amp;{' '}
                <code>x-invoke-path</code>, serta menyuntikkan HSTS, <code>nosniff</code>, dan{' '}
                <code>X-Frame-Options: DENY</code> pada API.
              </span>
            </li>
          </ul>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <ShieldCheck size={18} />
            </div>
            <h4 className={styles.cardTitle}>Urutan Validasi 7-Langkah (/verify-link)</h4>
            <span className={styles.cardTag}>Wajib Berurutan</span>
          </div>
          <ul className={styles.stepList}>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>1</span>
              <span>
                <strong>Fetch quotation_links:</strong> Cari dokumen token 64-hex. Tidak ditemukan →{' '}
                <code>404 LINK_NOT_FOUND</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>2</span>
              <span>
                <strong>Cek Dicabut:</strong> Jika <code>isRevoked === true</code> →{' '}
                <code>410 LINK_REVOKED</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>3</span>
              <span>
                <strong>Cek Waktu Server:</strong> Jika <code>expiresAt &lt; NOW</code> →{' '}
                <code>410 LINK_EXPIRED</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>4</span>
              <span>
                <strong>Fetch Quotation Induk:</strong> Tidak ditemukan →{' '}
                <code>404 QUOTATION_NOT_FOUND</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>5</span>
              <span>
                <strong>Cek Kedaluwarsa Dokumen:</strong> Jika status <code>EXPIRED</code> →{' '}
                <code>410 QUOTATION_EXPIRED</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>6</span>
              <span>
                <strong>Cek Sudah Diproses:</strong> Jika <code>APPROVED</code> /{' '}
                <code>REJECTED</code> → <code>409 ALREADY_ACTIONED</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>7</span>
              <span>
                <strong>Increment &amp; Respon:</strong> Atomic{' '}
                <code>FieldValue.increment(1)</code> lalu kirim quotation, <code>notes</code>, dan{' '}
                <code>settings</code> (HTTP 200).
              </span>
            </li>
          </ul>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <Zap size={18} />
            </div>
            <h4 className={styles.cardTitle}>Pola Mutasi Atomik WriteBatch</h4>
            <span className={styles.cardTag}>All-or-Nothing</span>
          </div>
          <p className={styles.sectionSubtitle}>
            Eksekusi backend saat pelanggan mengirim keputusan via{' '}
            <code>POST /customer-action/:token</code>:
          </p>
          <pre className={styles.codeBlock}>
{`const batch = db.batch();

// 1. Mutasi status quotation ke terminal state
batch.update(quotationRef, {
  status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
  updatedAt: new Date().toISOString(),
});

// 2. Increment access count
batch.update(linkRef, {
  accessCount: FieldValue.increment(1),
});

// 3. Catat audit note (jika ada pesan)
if (note && note.trim().length > 0) {
  const noteRef = db.collection('quotation_notes').doc();
  batch.set(noteRef, {
    docId: noteRef.id,
    quotationId,
    author: 'CUSTOMER',
    message: note.trim(),
    timestamp: new Date().toISOString(),
  });
}

await batch.commit(); // Eksekusi Atomik!`}
          </pre>
        </div>
      </div>
    </div>
  );
}

function DataflowDetails() {
  return (
    <div className={styles.specSection}>
      <div className={styles.sectionHeader}>
        <h3 className={styles.sectionTitle}>Arsitektur Data: Anti N+1, Transaksi &amp; Pipeline PDF A4</h3>
        <p className={styles.sectionSubtitle}>
          Denormalisasi 6-field saat penulisan, batch chunking 400 dokumen, penomoran transaksional, dan mesin PDF 1-halaman adaptif.
        </p>
      </div>

      <div className={styles.gridCards}>
        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <Database size={18} />
            </div>
            <h4 className={styles.cardTitle}>6-Field Write-Time Denormalization</h4>
            <span className={styles.cardTag}>Zero N+1 Query</span>
          </div>
          <p className={styles.sectionSubtitle}>
            Struktur terkini pada setiap dokumen <code>quotations</code> (termasuk kontrol visibilitas PDF):
          </p>
          <pre className={styles.codeBlock}>
{`{
  "docId": "abc123",
  "quotationNumber": "Q-2612001",
  "customerId": "CUST-987",
  "amount": 137177500,
  "status": "SENT",
  "_denormalized": {
    "customerName": "Bpk. NURMARTA",
    "contactEmail": "nurmarta@bumiindustri.co.id",
    "company": "PT BUMI INDUSTRI",
    "phone": "+62811-903-973",
    "showEmailOnPdf": false,
    "showPhoneOnPdf": true
  }
}`}
          </pre>
          <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', margin: 0 }}>
            Menghilangkan N+1 query ke <code>customers</code> sekaligus menjaga preferensi tampilan
            email/telepon pada cetakan PDF A4 tanpa fetch tambahan.
          </p>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <Activity size={18} />
            </div>
            <h4 className={styles.cardTitle}>Batch Chunking 400 Dokumen &amp; Counters</h4>
            <span className={styles.cardTag}>Firestore Limit Safe</span>
          </div>
          <p className={styles.sectionSubtitle}>
            Saat profil pelanggan diperbarui (<code>PUT /customers/:id</code>), seluruh 6 field{' '}
            <code>_denormalized</code> disinkronkan dalam batch maks 400 dokumen:
          </p>
          <pre className={styles.codeBlock}>
{`const CHUNK_SIZE = 400; // Dibawah batas 500-op Firestore
for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
  const chunk = docs.slice(i, i + CHUNK_SIZE);
  const batch = db.batch();
  for (const qDoc of chunk) {
    batch.update(qDoc.ref, {
      '_denormalized.customerName': name,
      '_denormalized.contactEmail': email,
      '_denormalized.company': company,
      '_denormalized.phone': phone,
      '_denormalized.showEmailOnPdf': showEmail,
      '_denormalized.showPhoneOnPdf': showPhone,
    });
  }
  await batch.commit();
}`}
          </pre>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <FileText size={18} />
            </div>
            <h4 className={styles.cardTitle}>Adaptive Single-Page A4 PDF Pipeline</h4>
            <span className={styles.cardTag}>v1.7.0 PDF Engine</span>
          </div>
          <ul className={styles.stepList}>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>1</span>
              <span>
                <strong>3-Tier Density Planner:</strong> <code>computeQuotationLayout()</code> menguji{' '}
                <code>standard</code> → <code>compact</code> → <code>dense</code> di kanvas{' '}
                <code>794×1123px</code> (buffer 24px) agar hingga ~15 item muat di 1 halaman.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>2</span>
              <span>
                <strong>Overflow &amp; Rebalance Guard:</strong> <code>useLayoutEffect</code> turun ke
                tier lebih padat jika DOM <code>scrollHeight &gt; 1123</code>; overflow multi-halaman
                menyeimbangkan ulang hingga 4 item terakhir.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>3</span>
              <span>
                <strong>Unscaled Capture:</strong> <code>buildQuotationPDF()</code> mereset{' '}
                <code>--scale-factor: 1</code>, menunggu font &amp; 2× <code>rAF</code>, lalu
                mengekspor 2× PNG tanpa duplikasi klon <code>&lt;head&gt;</code>.
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function LifecycleDetails() {
  return (
    <div className={styles.specSection}>
      <div className={styles.sectionHeader}>
        <h3 className={styles.sectionTitle}>Aturan Immutabilitas, Integritas Referensi &amp; Keamanan Chat</h3>
        <p className={styles.sectionSubtitle}>
          Pembekuan status terminal, pembatasan penghapusan penawaran/pelanggan/user, serta kontrak aturan subkoleksi live chat.
        </p>
      </div>

      <div className={styles.gridCards}>
        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <Lock size={18} />
            </div>
            <h4 className={styles.cardTitle}>Aturan #1: Proteksi Penghapusan Penawaran</h4>
            <span className={styles.cardTag}>Data Integrity</span>
          </div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            Dokumen <code>quotations</code> <strong>DILARANG KERAS</strong> dihapus jika memenuhi
            salah satu kriteria berikut:
          </p>
          <ul className={styles.stepList}>
            <li className={styles.stepItem}>
              <AlertTriangle size={16} style={{ color: 'var(--accent-amber)', marginTop: 2 }} />
              <span>
                Status penawaran bukan <code>DRAFT</code> (<code>SENT</code>, <code>APPROVED</code>,{' '}
                <code>REJECTED</code>, atau <code>EXPIRED</code>).
              </span>
            </li>
            <li className={styles.stepItem}>
              <AlertTriangle size={16} style={{ color: 'var(--accent-amber)', marginTop: 2 }} />
              <span>
                Memiliki catatan di <code>quotation_notes</code> atau pesan di subkoleksi{' '}
                <code>messages</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <AlertTriangle size={16} style={{ color: 'var(--accent-amber)', marginTop: 2 }} />
              <span>
                Jika syarat <code>DRAFT</code> bersih terpenuhi, API juga membersihkan prefix file
                Storage <code>quotations/&#123;id&#125;/</code>.
              </span>
            </li>
          </ul>
          <p style={{ fontSize: '0.8rem', color: 'var(--accent-red)', margin: 0 }}>
            Pelanggaran mengembalikan HTTP 409 Conflict (<code>CANNOT_DELETE_ACTIVE_QUOTATION</code>{' '}
            / <code>QUOTATION_HAS_NOTES</code>).
          </p>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <CheckCircle2 size={18} />
            </div>
            <h4 className={styles.cardTitle}>Aturan #2: Immutabilitas Status Terminal</h4>
            <span className={styles.cardTag}>Immutable States</span>
          </div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            Setelah status mencapai salah satu dari 3 kondisi terminal berikut:
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span className={styles.pillSuccess}>APPROVED</span>
            <span className={styles.pillDanger}>REJECTED</span>
            <span className={styles.pillWarning}>EXPIRED</span>
          </div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Dokumen penawaran <strong>TERKUNCI SECARA PERMANEN</strong>. Operasi pengeditan (
            <code>PUT /quotations/:id</code>) diblokir mutlak pada lapisan API dan mengembalikan HTTP
            409 Conflict dengan error code <code>TERMINAL_STATE_LOCKED</code>.
          </p>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <ShieldCheck size={18} />
            </div>
            <h4 className={styles.cardTitle}>Aturan #3: Integritas Master, RBAC &amp; Live Chat</h4>
            <span className={styles.cardTag}>Master &amp; Rules Guard</span>
          </div>
          <ul className={styles.stepList}>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>1</span>
              <span>
                <strong>Integritas Customer:</strong> <code>DELETE /customers/:id</code> ditolak HTTP
                409 (<code>CUSTOMER_HAS_QUOTATIONS</code>) bila masih memiliki riwayat penawaran.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>2</span>
              <span>
                <strong>RBAC &amp; Akun:</strong> <code>ADMIN</code> dilarang menghapus akun sendiri (
                <code>400 CANNOT_DELETE_SELF</code>); password wajib &ge; 6 char (huruf besar, kecil,
                angka, simbol).
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>3</span>
              <span>
                <strong>Firestore <code>/messages</code>:</strong> Whitelist 5 keys (
                <code>text</code> &le; 2000 atau <code>attachmentUrl</code> maks 5MB);{' '}
                <code>update</code>/<code>delete</code> diblokir di client, purge khusus via API{' '}
                <code>requireAdmin</code>.
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default SystemArchitecture;
