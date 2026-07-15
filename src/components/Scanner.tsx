import { useState, useRef, DragEvent, ChangeEvent } from 'react';
import { Upload, Sparkles, FileCheck, RefreshCw, AlertCircle, TrendingDown, TrendingUp } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Invoice } from '../types.ts';

interface ScannerProps {
  authToken: string;
  onScanSuccess: (newInvoice: Invoice) => void;
}

export default function Scanner({ authToken, onScanSuccess }: ScannerProps) {
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [lastScanned, setLastScanned] = useState<Invoice | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Progressive scan loading indicators
  const loadingStages = [
    'Reading document layout with Gemini Vision...',
    'Performing pixel-perfect OCR and entity extraction...',
    'Categorizing items and estimating tax splits...',
    'Auditing math subtotals for anomaly flagging...',
    'Saving record to PostgreSQL secure vault...',
  ];

  const cycleStatusMessages = (index = 0) => {
    if (index < loadingStages.length) {
      setStatusMessage(loadingStages[index]);
      setTimeout(() => {
        cycleStatusMessages(index + 1);
      }, 1500);
    }
  };

  const handleDrag = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await processFile(e.target.files[0]);
    }
  };

  const processFile = async (file: File) => {
    setError(null);
    setLastScanned(null);

    // Validate MIME types
    const validMimes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!validMimes.includes(file.type)) {
      setError('Unsupported file type. Please upload an image (JPEG/PNG/WEBP) or a PDF.');
      return;
    }

    // Max 10MB limit
    if (file.size > 10 * 1024 * 1024) {
      setError('File is too large. Maximum supported size is 10MB.');
      return;
    }

    setLoading(true);
    cycleStatusMessages(0);

    try {
      // Convert to base64
      const base64Str = await fileToBase64(file);

      const res = await fetch('/api/invoices/scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          file: base64Str,
          mimeType: file.type,
          type: txType,
        }),
      });

      if (!res.ok) {
        const errPayload = await res.json();
        throw new Error(errPayload.error || 'Failed to scan and extract invoice.');
      }

      const scannedInvoice = await res.json() as Invoice;
      setLastScanned(scannedInvoice);
      onScanSuccess(scannedInvoice);
    } catch (err: any) {
      console.error('Scan Error:', err);
      setError(err.message || 'AI invoice parsing failed. Please try manually entering details.');
    } finally {
      setLoading(false);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        // Strip out metadata prefix (e.g., data:image/png;base64,)
        const base64Str = result.split(',')[1];
        resolve(base64Str);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  return (
    <div id="scanner-view" className="space-y-6">
      {/* Selector and Header */}
      <div id="scanner-header" className="bg-white p-8 border border-editorial-text/5 rounded-2xl shadow-glass flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-sans font-bold text-editorial-text tracking-tight flex items-center gap-2">
            AI Document Extraction
          </h3>
          <p className="text-[11px] uppercase tracking-wider text-editorial-text/45 mt-1">Convert bills, receipts, or client statements into ledger entries</p>
        </div>

        {/* Transaction Type Choice */}
        <div className="flex border border-editorial-text/5 p-1 bg-slate-50 rounded-xl self-start md:self-auto shadow-inner">
          <button
            onClick={() => setTxType('expense')}
            className={`flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold py-2 px-4 transition cursor-pointer rounded-lg ${
              txType === 'expense'
                ? 'bg-white text-editorial-text border border-editorial-text/5 shadow-sm'
                : 'text-editorial-text/45 hover:text-editorial-text'
            }`}
          >
            Expense / Bill
          </button>
          <button
            onClick={() => setTxType('income')}
            className={`flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold py-2 px-4 transition cursor-pointer rounded-lg ${
              txType === 'income'
                ? 'bg-white text-editorial-text border border-editorial-text/5 shadow-sm'
                : 'text-editorial-text/45 hover:text-editorial-text'
            }`}
          >
            Income / Invoice
          </button>
        </div>
      </div>

      {/* Main Drag & Drop / Loading area */}
      <div
        id="upload-dropzone"
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={!loading ? triggerFileSelect : undefined}
        className={`relative overflow-hidden border-2 border-dashed rounded-3xl p-12 flex flex-col items-center justify-center text-center transition-all min-h-[320px] cursor-pointer ${
          dragActive ? 'border-editorial-accent bg-emerald-50/50 shadow-inner' : 'border-slate-200 hover:border-editorial-accent hover:bg-slate-50 bg-white'
        } ${loading ? 'pointer-events-none' : ''}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept="image/*,application/pdf"
          onChange={handleFileChange}
        />

        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center max-w-md w-full relative z-10"
            >
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-emerald-400/20 to-transparent w-full h-[2px] animate-pulse z-0" style={{ top: '50%', boxShadow: '0 0 15px 2px rgba(16, 185, 129, 0.4)' }} />
              
              <Sparkles className="h-10 w-10 text-editorial-accent animate-pulse mb-6 z-10 bg-white rounded-full p-1 shadow-sm" />
              <p className="text-xs font-bold uppercase tracking-widest text-editorial-text z-10">Processing with AI Agent</p>
              <p className="text-sm font-sans font-medium text-editorial-text/60 mt-3 text-center h-8 leading-relaxed z-10">
                {statusMessage}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="idle"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center"
            >
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 mb-5 text-editorial-text/40 shadow-sm group-hover:scale-105 transition-transform">
                <Upload className="h-8 w-8" />
              </div>
              <p className="text-base font-bold text-editorial-text">
                Drag & drop document, or <span className="text-editorial-accent underline decoration-2 underline-offset-4">browse files</span>
              </p>
              <p className="text-[11px] font-mono font-medium text-editorial-text/40 mt-3 uppercase tracking-wider">Supports PDF, PNG, JPG, or WEBP up to 10MB</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Errors or Scanned Outputs panel */}
      {error && (
        <div id="scanner-error" className="bg-white border border-red-200 rounded-2xl p-5 flex gap-3 text-red-600 shadow-glass">
          <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
          <div className="text-xs font-mono">
            <p className="font-bold uppercase tracking-wider">Document Analysis Failed</p>
            <p className="mt-2 leading-relaxed opacity-95">{error}</p>
          </div>
        </div>
      )}

      {lastScanned && (
        <motion.div
          id="scan-result-card"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-editorial-text/10 rounded-2xl p-8 shadow-glass"
        >
          <div className="flex items-center gap-2 text-editorial-text font-sans font-bold text-base mb-6 pb-4 border-b border-editorial-text/5">
            <div className="bg-emerald-50 text-emerald-600 p-1.5 rounded-lg border border-emerald-100">
              <FileCheck className="h-4 w-4" />
            </div>
            Document extracted successfully
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-xs">
            <div>
              <p className="text-editorial-text/45 uppercase tracking-wider text-[10px] font-bold">Vendor / Entity</p>
              <p className="text-editorial-text font-sans font-bold text-sm mt-1">{lastScanned.vendorName}</p>
            </div>
            <div>
              <p className="text-editorial-text/45 uppercase tracking-wider text-[10px] font-bold">Document ID</p>
              <p className="text-editorial-text font-mono text-xs mt-1">{lastScanned.invoiceNumber || '—'}</p>
            </div>
            <div>
              <p className="text-editorial-text/45 uppercase tracking-wider text-[10px] font-bold">Date of Issue</p>
              <p className="text-editorial-text font-mono text-xs mt-1">{lastScanned.issueDate}</p>
            </div>
            <div>
              <p className="text-editorial-text/45 uppercase tracking-wider text-[10px] font-bold">Extracted Amount</p>
              <p className="text-editorial-text font-bold text-sm mt-1">
                {lastScanned.totalAmount.toLocaleString(undefined, { style: 'currency', currency: lastScanned.currency || 'USD' })}
              </p>
            </div>
          </div>

          {lastScanned.anomalyFlags && (
            <div className="mt-6 pt-6 border-t border-editorial-text/10">
              <p className="text-[10px] uppercase font-bold text-editorial-text/45 tracking-widest">Identified Anomalies</p>
              <div className="flex flex-wrap gap-2 mt-2.5">
                {lastScanned.anomalyFlags.split(',').map((flag) => (
                  <span
                    key={flag}
                    className="text-[9px] font-mono font-bold px-2.5 py-1 uppercase bg-editorial-text/5 text-editorial-text border border-editorial-text/10"
                  >
                    {flag.replace('_', ' ')}
                  </span>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}

