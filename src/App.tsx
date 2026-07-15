import { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth } from './lib/firebase.ts';
import { Invoice, ScheduledInvoice, FinancialSummary, UserProfile } from './types.ts';
import AuthScreen from './components/AuthScreen.tsx';
import Dashboard from './components/Dashboard.tsx';
import Scanner from './components/Scanner.tsx';
import InvoiceList from './components/InvoiceList.tsx';
import Scheduler from './components/Scheduler.tsx';
import ProfileSettings from './components/ProfileSettings.tsx';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard,
  Sparkles,
  FileText,
  Clock,
  Settings,
  LogOut,
  Landmark,
  User,
  Activity,
} from 'lucide-react';

export default function App() {
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [dbUser, setDbUser] = useState<UserProfile | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [scheduledList, setScheduledList] = useState<ScheduledInvoice[]>([]);
  const [summary, setSummary] = useState<FinancialSummary | null>(null);

  const [activeTab, setActiveTab] = useState<'dashboard' | 'scanner' | 'invoices'>('dashboard');
  const [appLoading, setAppLoading] = useState(true);
  const [syncLoading, setSyncLoading] = useState(false);

  // Auth Hook
  useEffect(() => {
    // Check for saved guest/demo session first to bypass iframe popup constraints
    const savedDemoToken = localStorage.getItem('demo_token');
    const savedDemoUser = localStorage.getItem('demo_user');
    
    if (savedDemoToken && savedDemoUser) {
      try {
        const parsedUser = JSON.parse(savedDemoUser);
        setFbUser(parsedUser);
        setAuthToken(savedDemoToken);
        syncAndFetchData(savedDemoToken);
        setAppLoading(false);
        return;
      } catch (err) {
        console.error('Error recovering sandbox session:', err);
      }
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setAppLoading(true);
      if (currentUser) {
        try {
          const token = await currentUser.getIdToken();
          setFbUser(currentUser);
          setAuthToken(token);
          await syncAndFetchData(token);
        } catch (err) {
          console.error('Error establishing session:', err);
        }
      } else {
        // Only clear if not in demo mode
        if (!localStorage.getItem('demo_token')) {
          setFbUser(null);
          setAuthToken(null);
          setDbUser(null);
          setInvoices([]);
          setScheduledList([]);
          setSummary(null);
        }
      }
      setAppLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const syncAndFetchData = async (token: string) => {
    setSyncLoading(true);
    try {
      // 1. Sync User with Postgres
      const syncRes = await fetch('/api/auth/sync', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!syncRes.ok) throw new Error('User synchronization failed');
      const profile = await syncRes.json() as UserProfile;
      setDbUser(profile);

      // 2. Fetch Invoices, Scheduled items, and Summary Report
      await Promise.all([
        fetchInvoices(token),
        fetchScheduled(token),
        fetchSummary(token),
      ]);
    } catch (err) {
      console.error('Data load error:', err);
    } finally {
      setSyncLoading(false);
    }
  };

  const fetchInvoices = async (token: string) => {
    try {
      const res = await fetch('/api/invoices', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const list = await res.json() as Invoice[];
        setInvoices(list);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchScheduled = async (token: string) => {
    try {
      const res = await fetch('/api/scheduled', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const list = await res.json() as ScheduledInvoice[];
        setScheduledList(list);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSummary = async (token: string) => {
    try {
      const res = await fetch('/api/reports/summary', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as FinancialSummary;
        setSummary(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogout = async () => {
    try {
      localStorage.removeItem('demo_token');
      localStorage.removeItem('demo_user');
      await signOut(auth);
      setFbUser(null);
      setAuthToken(null);
      setDbUser(null);
      setInvoices([]);
      setScheduledList([]);
      setSummary(null);
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  const refreshAllData = () => {
    if (authToken) {
      syncAndFetchData(authToken);
    }
  };

  const handleScanSuccess = (newInvoice: Invoice) => {
    // Add to local invoices and recalculate metrics
    setInvoices((prev) => [newInvoice, ...prev]);
    if (authToken) {
      fetchSummary(authToken);
    }
    // Automatically jump to invoice browse
    setActiveTab('invoices');
  };

  if (appLoading) {
    return (
      <div id="app-loading-screen" className="min-h-screen bg-slate-50 flex flex-col justify-center items-center">
        <Activity className="h-8 w-8 text-blue-600 animate-pulse mb-3" />
        <p className="text-xs font-semibold text-slate-500">Establishing Secure Session...</p>
      </div>
    );
  }

  if (!fbUser || !authToken) {
    return (
      <AuthScreen
        onSignInStart={() => setAppLoading(true)}
        onSignInSuccess={(token, mockUser) => {
          if (mockUser) {
            setFbUser(mockUser);
          }
          setAuthToken(token);
          setAppLoading(false);
        }}
      />
    );
  }

  return (
    <div id="main-layout" className="min-h-screen bg-editorial-bg text-editorial-text flex flex-col font-sans">
      {/* Top Professional Header */}
      <header id="header-navbar" className="bg-white border-b border-editorial-text/10 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 h-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-editorial-text text-white rounded-xl flex items-center justify-center shadow-glass">
              <Landmark className="w-6 h-6" />
            </div>
            <div className="flex flex-col">
              <h1 className="text-[10px] uppercase tracking-widest font-bold text-editorial-accent">Agentic Finance</h1>
              <p className="text-xl font-sans font-bold tracking-tight text-editorial-text">{dbUser?.businessName || 'Corporate Ledger'}</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              {fbUser.photoURL ? (
                <img
                  id="user-avatar"
                  referrerPolicy="no-referrer"
                  src={fbUser.photoURL}
                  alt={fbUser.displayName || 'User'}
                  className="w-8 h-8 rounded-full border border-editorial-text/10"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center border border-editorial-text/10">
                  <User className="h-4 w-4 text-editorial-text/60" />
                </div>
              )}
            </div>
            <button
              onClick={handleLogout}
              className="text-editorial-text/40 hover:text-editorial-text transition p-1.5 rounded cursor-pointer hover:bg-editorial-text/5"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main id="main-content" className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
        {/* Navigation Rail / Selector Tab bar */}
        <div id="nav-tab-bar" className="flex overflow-x-auto gap-3 pb-1 w-full self-start mt-2">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`text-xs font-semibold px-4 py-2 rounded-full transition-all cursor-pointer whitespace-nowrap shadow-sm ${
              activeTab === 'dashboard' ? 'bg-editorial-text text-white' : 'bg-white text-editorial-text border border-editorial-text/10 hover:bg-editorial-text/5'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab('scanner')}
            className={`text-xs font-semibold px-4 py-2 rounded-full transition-all cursor-pointer whitespace-nowrap shadow-sm ${
              activeTab === 'scanner' ? 'bg-editorial-text text-white' : 'bg-white text-editorial-text border border-editorial-text/10 hover:bg-editorial-text/5'
            }`}
          >
            AI Scanner
          </button>
          <button
            onClick={() => setActiveTab('invoices')}
            className={`text-xs font-semibold px-4 py-2 rounded-full transition-all cursor-pointer whitespace-nowrap shadow-sm ${
              activeTab === 'invoices' ? 'bg-editorial-text text-white' : 'bg-white text-editorial-text border border-editorial-text/10 hover:bg-editorial-text/5'
            }`}
          >
            Documents
          </button>
        </div>

        {/* Sync Loader */}
        {syncLoading && (
          <div className="flex items-center gap-2 bg-editorial-text/5 border border-editorial-text/10 rounded-none p-3.5 text-xs text-editorial-text font-medium">
            <span className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-editorial-text border-t-transparent" />
            Updating business ledgers and statistics...
          </div>
        )}

        {/* Render Active View tab */}
        <div id="tab-content-container" className="flex-grow">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {activeTab === 'dashboard' && (
                <Dashboard
                  summary={summary}
                  onNavigateToInvoices={() => setActiveTab('invoices')}
                  businessName={dbUser?.businessName}
                />
              )}
              {activeTab === 'scanner' && (
                <Scanner authToken={authToken} onScanSuccess={handleScanSuccess} />
              )}
              {activeTab === 'invoices' && (
                <InvoiceList invoices={invoices} authToken={authToken} onRefresh={refreshAllData} />
              )}
              {/* Scheduler and Settings removed for MVP pitch */}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <footer id="main-footer" className="bg-white border-t border-editorial-text/10 mt-auto py-6">
        <div className="max-w-7xl mx-auto px-4 text-center text-[11px] text-editorial-text/40 font-medium uppercase tracking-widest">
          © 2026 AI Invoice & Finance Agent. Secured with Cloud SQL PostgreSQL & Firebase.
        </div>
      </footer>
    </div>
  );
}
