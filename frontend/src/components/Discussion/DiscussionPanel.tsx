import React, { useEffect, useState, useRef } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../../services/firebase';
import { Send, Paperclip, FileText, Loader2, MessageCircle, X, Trash2 } from 'lucide-react';
import { deleteQuotationMessages } from '../../services/api';

export interface FirestoreTimestamp {
  toDate?: () => Date;
  seconds?: number;
  nanoseconds?: number;
}

export interface Message {
  id: string;
  text: string;
  sender: 'ADMIN' | 'CUSTOMER';
  timestamp: FirestoreTimestamp | Date | string | null;
  attachmentUrl?: string;
  attachmentName?: string;
}

interface DiscussionPanelProps {
  quotationId: string;
  userRole: 'ADMIN' | 'CUSTOMER';
}

export function DiscussionPanel({ quotationId, userRole }: DiscussionPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleClearChat = async () => {
    if (!window.confirm('Apakah Anda yakin ingin menghapus semua riwayat chat dan file lampiran untuk penawaran ini? Tindakan ini tidak dapat dibatalkan.')) {
      return;
    }
    try {
      setUploading(true);
      await deleteQuotationMessages(quotationId);
    } catch (error) {
      console.error('Failed to delete chat history', error);
      alert('Gagal menghapus riwayat chat.');
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    if (!quotationId) return;
    const q = query(
      collection(db, 'quotations', quotationId, 'messages'),
      orderBy('timestamp', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Message[];
      setMessages(msgs);
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    });

    return () => unsubscribe();
  }, [quotationId]);

  // Auto-resize textarea
  const handleTextareaInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(e.target.value);
    const ta = e.target;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 120) + 'px';
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      if (selected.size > 5 * 1024 * 1024) {
        alert('Ukuran file melebihi batas 5MB.');
        return;
      }
      setFile(selected);
    }
  };

  const handleSend = async () => {
    if (!inputText.trim() && !file) return;

    let attachmentUrl = '';
    let attachmentName = '';

    if (file) {
      setUploading(true);
      const storageRef = ref(storage, `quotations/${quotationId}/attachments/${Date.now()}_${file.name}`);
      const uploadTask = uploadBytesResumable(storageRef, file);

      try {
        await new Promise((resolve, reject) => {
          uploadTask.on(
            'state_changed',
            (snapshot) => {
              setUploadProgress((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
            },
            (error) => reject(error),
            () => {
              getDownloadURL(uploadTask.snapshot.ref).then((downloadURL) => {
                attachmentUrl = downloadURL;
                attachmentName = file.name;
                resolve(null);
              });
            }
          );
        });
      } catch (error) {
        console.error('File upload failed', error);
        alert('Gagal mengunggah file. Coba lagi.');
        setUploading(false);
        return;
      }
    }

    try {
      await addDoc(collection(db, 'quotations', quotationId, 'messages'), {
        text: inputText.trim(),
        sender: userRole,
        timestamp: serverTimestamp(),
        ...(attachmentUrl && { attachmentUrl, attachmentName }),
      });
      setInputText('');
      setFile(null);
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    } catch (error) {
      console.error('Failed to send message', error);
      alert('Gagal mengirim pesan.');
      setUploading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const canSend = (inputText.trim().length > 0 || file !== null) && !uploading;

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      background: 'var(--surface-card)',
      border: '1px solid var(--surface-border)',
      borderRadius: 'var(--radius-xl)',
      overflow: 'hidden',
      fontFamily: 'var(--font-sans)',
      boxShadow: 'var(--shadow-card)',
      flexShrink: 0,
    }}>

      {/* ── Header ── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '13px 18px',
        background: 'linear-gradient(to right, var(--surface-card), var(--surface-elevated))',
        borderBottom: '1px solid var(--surface-border)',
      }}>
        <MessageCircle size={16} style={{ color: 'var(--stability-blue)', flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{
            margin: 0, fontSize: 'var(--text-xs)', fontWeight: 700,
            color: 'var(--text-secondary)', textTransform: 'uppercase',
            letterSpacing: '0.06em',
          }}>
            Diskusi &amp; Negosiasi
          </p>
        </div>
        {userRole === 'ADMIN' && messages.length > 0 && (
          <button
            onClick={handleClearChat}
            disabled={uploading}
            style={{
              background: 'rgba(255, 59, 48, 0.08)',
              border: '1px solid rgba(255, 59, 48, 0.2)',
              color: 'var(--accent-red, #ff3b30)',
              cursor: uploading ? 'not-allowed' : 'pointer',
              fontSize: '10px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              padding: '2px 8px',
              borderRadius: 'var(--radius-full)',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              transition: 'all 0.15s',
              marginRight: 4,
              outline: 'none',
            }}
            onMouseEnter={(e) => {
              if (!uploading) {
                e.currentTarget.style.backgroundColor = 'rgba(255, 59, 48, 0.16)';
                e.currentTarget.style.borderColor = 'rgba(255, 59, 48, 0.35)';
              }
            }}
            onMouseLeave={(e) => {
              if (!uploading) {
                e.currentTarget.style.backgroundColor = 'rgba(255, 59, 48, 0.08)';
                e.currentTarget.style.borderColor = 'rgba(255, 59, 48, 0.2)';
              }
            }}
            title="Hapus semua riwayat chat dan file lampiran"
          >
            <Trash2 size={11} />
            <span>Hapus Chat</span>
          </button>
        )}
        <span style={{
          fontSize: 'var(--text-2xs)', fontWeight: 700,
          color: 'var(--accent-green)', background: 'var(--accent-green-bg)',
          padding: '2px 8px', borderRadius: 'var(--radius-full)',
          border: '1px solid var(--accent-green-border)',
          textTransform: 'uppercase', letterSpacing: '0.05em',
        }}>
          Live
        </span>
      </div>

      {/* ── Message Thread ── */}
      <div style={{
        flex: 1, padding: '16px', overflowY: 'auto',
        display: 'flex', flexDirection: 'column', gap: 12,
        background: 'var(--surface-dark)',
        minHeight: 220, maxHeight: 360,
      }}>
        {messages.length === 0 ? (
          <div style={{
            margin: 'auto', display: 'flex', flexDirection: 'column',
            alignItems: 'center', gap: 8, color: 'var(--text-muted)',
          }}>
            <MessageCircle size={28} style={{ opacity: 0.35 }} />
            <p style={{ margin: 0, fontSize: 'var(--text-xs)', textAlign: 'center' }}>
              Belum ada diskusi.<br />Mulai percakapan sekarang.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMe = msg.sender === userRole;
            const isAdmin = msg.sender === 'ADMIN';
            const timeStr = typeof msg.timestamp === 'object' && msg.timestamp !== null && 'toDate' in msg.timestamp && typeof msg.timestamp.toDate === 'function'
              ? msg.timestamp.toDate().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
              : typeof msg.timestamp === 'string'
              ? new Date(msg.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
              : '...';

            return (
              <div key={msg.id} style={{
                display: 'flex', flexDirection: 'column',
                alignItems: isMe ? 'flex-end' : 'flex-start',
                animation: 'fadeInUp 180ms ease both',
              }}>
                <div style={{
                  maxWidth: '82%',
                  padding: '10px 13px',
                  borderRadius: isMe
                    ? '12px 3px 12px 12px'
                    : '3px 12px 12px 12px',
                  background: isMe
                    ? (isAdmin ? 'var(--stability-blue-dim)' : 'rgba(63, 185, 80, 0.12)')
                    : 'var(--surface-elevated)',
                  border: isMe
                    ? (isAdmin
                      ? '1px solid rgba(255, 0, 34, 0.2)'
                      : '1px solid rgba(63, 185, 80, 0.2)')
                    : '1px solid var(--surface-border)',
                  boxShadow: 'var(--shadow-xs)',
                }}>
                  {/* Sender label */}
                  <div style={{
                    fontSize: 'var(--text-2xs)', fontWeight: 700,
                    color: isAdmin ? 'var(--stability-blue)' : 'var(--accent-green)',
                    textTransform: 'uppercase', letterSpacing: '0.06em',
                    marginBottom: 4,
                  }}>
                    {msg.sender === 'ADMIN' ? '⚡ Admin' : '👤 Customer'}
                  </div>

                  {msg.text && (
                    <p style={{
                      margin: 0, fontSize: 'var(--text-sm)',
                      color: 'var(--text-primary)',
                      whiteSpace: 'pre-wrap', lineHeight: 1.5,
                      wordBreak: 'break-word',
                      overflowWrap: 'break-word',
                      marginBottom: msg.attachmentUrl ? 8 : 0,
                    }}>
                      {msg.text}
                    </p>
                  )}

                  {msg.attachmentUrl && (
                    <a
                      href={msg.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        padding: '7px 10px',
                        background: 'var(--surface-card)',
                        borderRadius: 'var(--radius-md)',
                        textDecoration: 'none',
                        color: 'var(--stability-blue)',
                        fontSize: 'var(--text-xs)',
                        fontWeight: 600,
                        border: '1px solid var(--surface-border)',
                        transition: 'all 0.15s',
                        marginTop: msg.text ? 6 : 0,
                      }}
                    >
                      <FileText size={14} style={{ flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 160 }}>
                        {msg.attachmentName || 'Lihat Lampiran'}
                      </span>
                    </a>
                  )}
                </div>
                <span style={{
                  fontSize: '10px', color: 'var(--text-muted)',
                  marginTop: 3, padding: '0 2px',
                }}>
                  {timeStr}
                </span>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* ── File Preview ── */}
      {file && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '8px 16px',
          background: 'var(--surface-elevated)',
          borderTop: '1px solid var(--surface-border)',
          fontSize: 'var(--text-xs)', color: 'var(--text-secondary)',
        }}>
          <FileText size={14} style={{ flexShrink: 0, color: 'var(--stability-blue)' }} />
          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {file.name}
          </span>
          <span style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
            ({(file.size / 1024 / 1024).toFixed(2)} MB)
          </span>
          <button
            onClick={() => setFile(null)}
            style={{
              background: 'none', border: 'none', color: 'var(--accent-red)',
              cursor: 'pointer', display: 'flex', alignItems: 'center', padding: 4,
            }}
            aria-label="Hapus lampiran"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ── Upload Progress Bar ── */}
      {uploading && (
        <div style={{
          height: 3, background: 'var(--surface-border)',
          overflow: 'hidden', flexShrink: 0,
        }}>
          <div style={{
            height: '100%', background: 'var(--brand-gradient)',
            width: `${uploadProgress}%`, transition: 'width 0.2s ease',
          }} />
        </div>
      )}

      {/* ── Input Area ── */}
      <div style={{
        padding: '12px 14px',
        background: 'var(--surface-card)',
        borderTop: '1px solid var(--surface-border)',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
          {/* Attach file button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            title="Lampirkan file (Maks. 5MB)"
            style={{
              width: 40, height: 40, flexShrink: 0,
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--surface-border)',
              background: file ? 'var(--stability-blue-dim)' : 'var(--surface-elevated)',
              color: file ? 'var(--stability-blue)' : 'var(--text-muted)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: uploading ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s',
            }}
          >
            <Paperclip size={17} />
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            style={{ display: 'none' }}
            accept="*/*"
          />

          {/* Textarea */}
          <textarea
            ref={textareaRef}
            value={inputText}
            onChange={handleTextareaInput}
            onKeyDown={handleKeyDown}
            disabled={uploading}
            placeholder="Ketik pesan..."
            rows={1}
            style={{
              flex: 1,
              height: 'auto',
              minHeight: '44px',
              maxHeight: '120px',
              padding: '11px 13px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--surface-border)',
              background: 'var(--surface-input)',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-sans)',
              fontSize: 'var(--text-sm)',
              lineHeight: '1.4',
              resize: 'none',
              outline: 'none',
              transition: 'border-color 0.15s, box-shadow 0.15s',
              boxSizing: 'border-box',
              overflowY: 'auto',
            }}
            onFocus={e => {
              e.target.style.borderColor = 'var(--stability-blue)';
              e.target.style.boxShadow = 'var(--focus-ring)';
            }}
            onBlur={e => {
              e.target.style.borderColor = 'var(--surface-border)';
              e.target.style.boxShadow = 'none';
            }}
          />

          {/* Send button */}
          <button
            onClick={handleSend}
            disabled={!canSend}
            title="Kirim pesan"
            style={{
              width: 40, height: 40, flexShrink: 0,
              borderRadius: 'var(--radius-md)',
              border: 'none',
              background: canSend ? 'var(--brand-gradient)' : 'var(--surface-elevated)',
              color: canSend ? '#fff' : 'var(--text-muted)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: canSend ? 'pointer' : 'not-allowed',
              transition: 'all 0.15s',
              boxShadow: canSend ? '0 2px 8px rgba(255,0,34,0.25)' : 'none',
            }}
          >
            {uploading
              ? <Loader2 size={18} style={{ animation: 'spin 0.7s linear infinite' }} />
              : <Send size={17} />
            }
          </button>
        </div>

        {/* Footer hint */}
        <div style={{
          display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', marginTop: 6,
        }}>
          <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
            Enter kirim · Shift+Enter baris baru · Maks. lampiran 5MB
          </span>
          {inputText.length > 0 && (
            <span style={{
              fontSize: '10px',
              color: inputText.length > 900 ? 'var(--accent-red)' : 'var(--text-muted)',
            }}>
              {inputText.length}/1000
            </span>
          )}
        </div>
      </div>

      {/* Global spin keyframe */}
      <style>{`
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
