import { signInWithPopup } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { motion } from 'motion/react';
import { Shield, Sparkles, FileText, Landmark, Clock } from 'lucide-react';
import { useState } from 'react';

interface AuthScreenProps {
  onSignInStart: () => void;
  onSignInSuccess: (token: string, mockUser?: any) => void;
}

export default function AuthScreen({ onSignInStart, onSignInSuccess }: AuthScreenProps) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignIn = async () => {
    setLoading(true);
    onSignInStart();
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const token = await result.user.getIdToken();
      onSignInSuccess(token);
    } catch (err: any) {
      console.error('Google Sign-In Error:', err);
      if (err.code === 'auth/popup-closed-by-user' || err.message?.includes('popup-closed-by-user')) {
        setError('The sign-in window was closed before completion. If your browser is blocking popups, please use the "Explore in Demo Mode" fallback below to access the application immediately.');
      } else {
        setError(err.message || 'Authentication failed. Please try again or use Demo Mode.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = () => {
    setLoading(true);
    onSignInStart();
    setTimeout(() => {
      const mockToken = 'sandbox-demo-token-12345';
      const mockUser = {
        uid: 'sandbox-demo-user-uid',
        email: 'guest-ledger@example.com',
        displayName: 'Guest Ledger',
        photoURL: null,
      };
      
      localStorage.setItem('demo_token', mockToken);
      localStorage.setItem('demo_user', JSON.stringify(mockUser));
      
      onSignInSuccess(mockToken, mockUser);
      setLoading(false);
    }, 400);
  };

  return (
    <div id="auth-container" className="min-h-screen bg-editorial-bg flex flex-col justify-center items-center p-6">
      <motion.div
        id="auth-card"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="bg-white border border-editorial-text/10 rounded-none max-w-md w-full p-10 flex flex-col items-center"
      >
        <div id="auth-logo-bg" className="border border-editorial-text/10 p-4 rounded-none mb-6">
          <Landmark id="auth-logo" className="h-6 w-6 text-editorial-text" />
        </div>

        <h1 id="auth-title" className="text-2xl font-serif tracking-tight text-editorial-text text-center mb-2">
          Finance & Invoice Agent
        </h1>
        <p id="auth-subtitle" className="text-[10px] uppercase tracking-wider text-editorial-text/50 text-center mb-8 max-w-[280px]">
          Smart document scanner, automatic tax estimation & automated invoicing.
        </p>

        {error && (
          <div id="auth-error" className="bg-white text-[#B24C43] text-xs font-mono p-4 mb-5 w-full border border-[#B24C43]">
            {error}
          </div>
        )}

        <button
          id="google-signin-btn"
          onClick={handleSignIn}
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 bg-editorial-text hover:bg-editorial-accent disabled:bg-editorial-text/30 text-white font-bold uppercase tracking-widest py-3.5 px-4 rounded-none transition duration-150 cursor-pointer shadow-none text-[10px]"
        >
          {loading ? (
            <span id="signin-loading" className="animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent" />
          ) : (
            <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
          )}
          <span>{loading ? 'Connecting...' : 'Continue with Google'}</span>
        </button>

        <button
          id="demo-signin-btn"
          type="button"
          onClick={handleDemoSignIn}
          disabled={loading}
          className="w-full mt-3 flex items-center justify-center gap-3 bg-white border border-editorial-text/15 hover:bg-editorial-text/5 disabled:opacity-50 text-editorial-text font-bold uppercase tracking-widest py-3 px-4 rounded-none transition duration-150 cursor-pointer shadow-none text-[10px]"
        >
          <span>Explore in Demo Mode</span>
        </button>

        <div id="auth-features-divider" className="relative flex py-6 items-center w-full">
          <div className="flex-grow border-t border-editorial-text/10"></div>
          <span className="flex-shrink mx-4 text-editorial-text/40 text-[9px] uppercase font-bold tracking-widest">Capabilities</span>
          <div className="flex-grow border-t border-editorial-text/10"></div>
        </div>

        <div id="auth-features-list" className="space-y-4 w-full">
          <div id="feat-ocr" className="flex items-start gap-3">
            <div className="p-1 border border-editorial-text/10 rounded-none text-editorial-text mt-0.5">
              <Sparkles className="h-3.5 w-3.5 text-editorial-text/70" />
            </div>
            <div>
              <p className="text-xs font-bold text-editorial-text uppercase tracking-wider font-sans">Gemini OCR Scanning</p>
              <p className="text-[11px] font-serif text-editorial-text/60 mt-0.5">Process receipts & invoices with automatic fields mapping.</p>
            </div>
          </div>

          <div id="feat-anomalies" className="flex items-start gap-3">
            <div className="p-1 border border-editorial-text/10 rounded-none text-editorial-text mt-0.5">
              <Shield className="h-3.5 w-3.5 text-editorial-text/70" />
            </div>
            <div>
              <p className="text-xs font-bold text-editorial-text uppercase tracking-wider font-sans">Audit and Flag Anomaly</p>
              <p className="text-[11px] font-serif text-editorial-text/60 mt-0.5">Automated detection of math errors and tax mismatch.</p>
            </div>
          </div>

          <div id="feat-tax" className="flex items-start gap-3">
            <div className="p-1 border border-editorial-text/10 rounded-none text-editorial-text mt-0.5">
              <Landmark className="h-3.5 w-3.5 text-editorial-text/70" />
            </div>
            <div>
              <p className="text-xs font-bold text-editorial-text uppercase tracking-wider font-sans">Automated Tax Estimator</p>
              <p className="text-[11px] font-serif text-editorial-text/60 mt-0.5">Custom localized rates directly calculated on net earnings.</p>
            </div>
          </div>

          <div id="feat-schedule" className="flex items-start gap-3">
            <div className="p-1 border border-editorial-text/10 rounded-none text-editorial-text mt-0.5">
              <Clock className="h-3.5 w-3.5 text-editorial-text/70" />
            </div>
            <div>
              <p className="text-xs font-bold text-editorial-text uppercase tracking-wider font-sans">Invoice Automation</p>
              <p className="text-[11px] font-serif text-editorial-text/60 mt-0.5">Design recurring incomes and dispatch notification alerts.</p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

