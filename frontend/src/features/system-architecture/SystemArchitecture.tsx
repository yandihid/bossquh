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
    heading: 'Arsitektur Tingkat Tinggi & Infrastruktur Serverless',
    subheading: 'Google Cloud Run, Firestore NoSQL, Firebase Hosting & Zero-Trust Boundary',
    diagramPath: '/diagrams/architecture.html',
  },
  {
    id: 'workflow',
    label: 'Alur Kerja & Tata Kelola',
    icon: <Workflow size={16} />,
    heading: 'Alur Kerja Lintas Peran & Kebijakan Keputusan',
    subheading: 'Swimlanes: Sales Internal, Cloud Run API, Portal Pelanggan & Firestore TTL Engine',
    diagramPath: '/diagrams/workflow.html',
  },
  {
    id: 'sequence',
    label: 'Urutan Interaksi',
    icon: <GitMerge size={16} />,
    heading: 'Siklus Validasi 7-Langkah & Eksekusi Atomik',
    subheading: 'Trace Permintaan: /verify-link/:token, /customer-action/:token & Diskusi Real-time',
    diagramPath: '/diagrams/sequence.html',
  },
  {
    id: 'dataflow',
    label: 'Aliran & Perjalanan Data',
    icon: <Layers size={16} />,
    heading: 'Perjalanan Data: Dari Input Form Hingga Konsumsi',
    subheading: 'Write-Time Denormalization, Batch Chunking (400 ops), Capability Token & Real-time Streams',
    diagramPath: '/diagrams/dataflow.html',
  },
  {
    id: 'lifecycle',
    label: 'Mesin Status & Siklus Hidup',
    icon: <RefreshCw size={16} />,
    heading: 'Mesin Status Penawaran & Garansi Immutabilitas',
    subheading: 'Transisi Status: DRAFT → SENT → APPROVED / REJECTED / EXPIRED & Proteksi Integritas',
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
            <h1 className={styles.title}>Dokumentasi Arsitektur & Logika Program</h1>
            <span className={styles.badge}>v1.4.0 Living Spec</span>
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
          <code>business-logic.md</code>. Menampilkan topologi komponen, alur swimlane tata kelola,
          urutan trace interaksi, aliran data bebas N+1, serta integritas mesin status penawaran.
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
// Sub-components: Deep Technical Breakdowns derived strictly from business-logic.md
// -----------------------------------------------------------------------------

function ArchitectureDetails() {
  return (
    <div className={styles.specSection}>
      <div className={styles.sectionHeader}>
        <h3 className={styles.sectionTitle}>Spesifikasi Topologi & Batas Keamanan Zero-Trust</h3>
        <p className={styles.sectionSubtitle}>
          Daftar 10 komponen inti, batas wilayah cloud, dan prinsip Scale-to-Zero GCP.
        </p>
      </div>

      <div className={styles.gridCards}>
        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <Server size={18} />
            </div>
            <h4 className={styles.cardTitle}>Cloud Run API (bossquh-api)</h4>
            <span className={styles.cardTag}>Backend Service</span>
          </div>
          <ul className={styles.stepList}>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>1</span>
              <span>
                Kontainer Express/Node.js non-root (<code>USER node</code>) dengan arsitektur
                Scale-to-Zero untuk efisiensi biaya mutlak.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>2</span>
              <span>
                Seluruh mutasi database dieksekusi secara eksklusif oleh API via Firebase Admin SDK.
                Koleksi master dilindungi dari penulisan client SDK langsung.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>3</span>
              <span>
                Dilengkapi middleware <code>requireAdmin</code> yang memverifikasi token ID pengguna
                dan memeriksa role <code>ADMIN</code> untuk endpoint sensitif.
              </span>
            </li>
          </ul>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <Database size={18} />
            </div>
            <h4 className={styles.cardTitle}>Cloud Firestore & Data Contract</h4>
            <span className={styles.cardTag}>Primary Database</span>
          </div>
          <ul className={styles.stepList}>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>1</span>
              <span>
                Koleksi Operasional: <code>quotations</code>, <code>quotation_links</code>,{' '}
                <code>quotation_notes</code>, <code>customers</code>, <code>users</code>,{' '}
                <code>settings</code>, dan subkoleksi <code>messages</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>2</span>
              <span>
                Menerapkan <em>Write-Time Denormalization</em> untuk mencegah masalah performa N+1
                Query pada pembacaan daftar penawaran.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>3</span>
              <span>
                Mekanisme <em>Batch Chunking</em> (<code>CHUNK_SIZE = 400</code>) menjamin mutasi
                massal profil pelanggan aman dari batasan 500-op Firestore.
              </span>
            </li>
          </ul>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <Lock size={18} />
            </div>
            <h4 className={styles.cardTitle}>Security & Tokenized Capability Storage</h4>
            <span className={styles.cardTag}>Security Layer</span>
          </div>
          <ul className={styles.stepList}>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>1</span>
              <span>
                <strong>Larangan Bucket Publik:</strong> Dilarang keras memanggil{' '}
                <code>file.makePublic()</code>. Seluruh aset dilindungi capability UUID download
                token.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>2</span>
              <span>
                Tautan pelanggan publik menggunakan token kriptografis 256-bit (64 karakter hex)
                dengan verifikasi status 7-langkah.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>3</span>
              <span>
                Firestore TTL Policy otomatis membersihkan tautan kedaluwarsa pada kolom{' '}
                <code>expiresAt</code> tanpa biaya compute tambahan.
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
        <h3 className={styles.sectionTitle}>Tata Kelola & Jalur Keputusan Pelanggan</h3>
        <p className={styles.sectionSubtitle}>
          Analisis alur swimlane: Fase Pembuatan, Fase Distribusi, dan Fase Keputusan Terminal.
        </p>
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Fase / Jalur</th>
              <th>Pemilik (Lane)</th>
              <th>Operasi Utama</th>
              <th>Kondisi Keberhasilan & Pengecualian</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>Fase 1: Draft & Denormalisasi</strong>
              </td>
              <td>Staff Internal & Cloud Run API</td>
              <td>
                <span className={styles.tableCode}>POST /quotations</span>
              </td>
              <td>
                API memvalidasi Zod schema, mengambil data pelanggan, dan menuliskan{' '}
                <code>_denormalized</code> ke dokumen quotation berstatus <code>DRAFT</code>.
              </td>
            </tr>
            <tr>
              <td>
                <strong>Fase 2: Pembuatan Tautan</strong>
              </td>
              <td>Staff Internal & Cloud Run API</td>
              <td>
                <span className={styles.tableCode}>POST /generate-link</span>
              </td>
              <td>
                Validasi durasi tautan (1–90 hari). Membuat token 64-hex, menghitung{' '}
                <code>expiresAt</code>, dan memperbarui status penawaran menjadi <code>SENT</code>{' '}
                secara atomik.
              </td>
            </tr>
            <tr>
              <td>
                <strong>Fase 3: Verifikasi 7-Langkah</strong>
              </td>
              <td>Customer & Cloud Run API</td>
              <td>
                <span className={styles.tableCode}>GET /verify-link/:token</span>
              </td>
              <td>
                Memeriksa keberadaan token (404), status pencabutan (410), kedaluwarsa waktu server
                (410), keberadaan quotation (404), dan status terminal (409). Menaikkan counter{' '}
                <code>accessCount</code>.
              </td>
            </tr>
            <tr>
              <td>
                <strong>Fase 4: Aksi Pelanggan</strong>
              </td>
              <td>Customer & Cloud Run API</td>
              <td>
                <span className={styles.tableCode}>POST /customer-action/:token</span>
              </td>
              <td>
                Mengeksekusi <code>APPROVE</code> atau <code>REJECT</code> dengan catatan opsional
                menggunakan Firestore <code>WriteBatch</code> atomik. Status langsung terkunci
                permanen.
              </td>
            </tr>
            <tr>
              <td>
                <strong>Fase 5: Garansi Immutabilitas</strong>
              </td>
              <td>Firestore & Guard Layer</td>
              <td>
                <span className={styles.tableCode}>PUT /quotations/:id</span>
              </td>
              <td>
                Setiap percobaan modifikasi pada penawaran yang sudah berstatus terminal ditolak
                mutlak dengan kode error <code>TERMINAL_STATE_LOCKED</code> (HTTP 409).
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
        <h3 className={styles.sectionTitle}>Protokol Verifikasi 7-Langkah & Eksekusi Atomik</h3>
        <p className={styles.sectionSubtitle}>
          Urutan validasi absolut pada endpoint publik untuk mencegah akses tidak sah atau modifikasi ganda.
        </p>
      </div>

      <div className={styles.gridCards}>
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
                <strong>Fetch quotation_links:</strong> Cari dokumen berdasarkan token. Jika tidak ada
                → return <code>404 LINK_NOT_FOUND</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>2</span>
              <span>
                <strong>Cek Status Dicabut:</strong> Jika <code>isRevoked === true</code> → return{' '}
                <code>410 LINK_REVOKED</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>3</span>
              <span>
                <strong>Cek Kedaluwarsa Waktu Server:</strong> Jika{' '}
                <code>expiresAt.toDate() &lt; new Date()</code> → return{' '}
                <code>410 LINK_EXPIRED</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>4</span>
              <span>
                <strong>Fetch Dokumen Quotation:</strong> Cari dokumen penawaran induk. Jika tidak ada
                → return <code>404 QUOTATION_NOT_FOUND</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>5</span>
              <span>
                <strong>Cek Status Expired:</strong> Jika <code>quotation.status === 'EXPIRED'</code>{' '}
                → return <code>410 QUOTATION_EXPIRED</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>6</span>
              <span>
                <strong>Cek Status Selesai:</strong> Jika status <code>APPROVED</code> atau{' '}
                <code>REJECTED</code> → return <code>409 ALREADY_ACTIONED</code>.
              </span>
            </li>
            <li className={styles.stepItem}>
              <span className={styles.stepNumber}>7</span>
              <span>
                <strong>Increment & Respon:</strong> Atomic{' '}
                <code>accessCount = FieldValue.increment(1)</code> dan kembalikan data penawaran (HTTP
                200).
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
            Implementasi backend saat pelanggan menekan tombol Setuju atau Tolak:
          </p>
          <pre className={styles.codeBlock}>
{`const batch = db.batch();

// 1. Mutasi status quotation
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
    quotationId: quotationId,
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
        <h3 className={styles.sectionTitle}>Arsitektur Data: Anti N+1 & Batch Chunking</h3>
        <p className={styles.sectionSubtitle}>
          Prinsip denormalisasi saat penulisan dan strategi pemecahan batch update hingga 400 dokumen per commit.
        </p>
      </div>

      <div className={styles.gridCards}>
        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <Database size={18} />
            </div>
            <h4 className={styles.cardTitle}>Write-Time Denormalization Pattern</h4>
            <span className={styles.cardTag}>Performance Guarantee</span>
          </div>
          <p className={styles.sectionSubtitle}>
            Struktur denormalisasi yang disematkan langsung di dalam setiap dokumen{' '}
            <code>quotations</code>:
          </p>
          <pre className={styles.codeBlock}>
{`{
  "docId": "QT-2026-001",
  "customerId": "CUST-987",
  "amount": 15000000,
  "status": "SENT",
  "_denormalized": {
    "customerName": "PT Maju Bersama",
    "contactEmail": "finance@majubersama.co.id",
    "company": "Maju Bersama Group"
  }
}`}
          </pre>
          <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', margin: 0 }}>
            Menghilangkan kebutuhan query join atau N+1 fetch ke koleksi <code>customers</code> saat
            menampilkan tabel dasbor, mempersingkat TTFB hingga 80%.
          </p>
        </div>

        <div className={styles.detailCard}>
          <div className={styles.cardTop}>
            <div className={styles.cardIconWrap}>
              <Activity size={18} />
            </div>
            <h4 className={styles.cardTitle}>Batch Chunking 400 Dokumen</h4>
            <span className={styles.cardTag}>Firestore Limit Protection</span>
          </div>
          <p className={styles.sectionSubtitle}>
            Ketika profil pelanggan diperbarui, API menyinkronkan seluruh quotation terkait secara
            berkelompok:
          </p>
          <pre className={styles.codeBlock}>
{`const CHUNK_SIZE = 400; // Dibawah limit 500 Firestore
for (let i = 0; i < quotesSnapshot.docs.length; i += CHUNK_SIZE) {
  const chunk = quotesSnapshot.docs.slice(i, i + CHUNK_SIZE);
  const batch = db.batch();
  for (const doc of chunk) {
    batch.update(doc.ref, {
      '_denormalized.customerName': updatedName,
      '_denormalized.contactEmail': updatedEmail,
      '_denormalized.company': updatedCompany,
      updatedAt: new Date().toISOString(),
    });
  }
  await batch.commit(); // Aman dari crash batasan batch
}`}
          </pre>
        </div>
      </div>
    </div>
  );
}

function LifecycleDetails() {
  return (
    <div className={styles.specSection}>
      <div className={styles.sectionHeader}>
        <h3 className={styles.sectionTitle}>Aturan Immutabilitas & Proteksi Integritas Dokumen</h3>
        <p className={styles.sectionSubtitle}>
          Kondisi pembekuan dokumen penawaran dan batasan ketat penghapusan data.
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
                Status penawaran bukan <code>DRAFT</code> (misal: <code>SENT</code>,{' '}
                <code>APPROVED</code>, <code>REJECTED</code>, atau <code>EXPIRED</code>).
              </span>
            </li>
            <li className={styles.stepItem}>
              <AlertTriangle size={16} style={{ color: 'var(--accent-amber)', marginTop: 2 }} />
              <span>
                Memiliki riwayat catatan di <code>quotation_notes</code> dengan ID terkait.
              </span>
            </li>
            <li className={styles.stepItem}>
              <AlertTriangle size={16} style={{ color: 'var(--accent-amber)', marginTop: 2 }} />
              <span>
                Memiliki riwayat pesan diskusi di subkoleksi <code>messages</code>.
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
            409 Conflict dengan error code <code>TERMINAL_STATE_LOCKED</code>. Tidak ada celah
            bypass status dalam payload request.
          </p>
        </div>
      </div>
    </div>
  );
}

export default SystemArchitecture;
