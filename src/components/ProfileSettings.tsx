import { useState, FormEvent } from 'react';
import { UserProfile } from '../types.ts';
import { Landmark, ShieldCheck, Calculator, Save, AlertCircle } from 'lucide-react';

interface ProfileSettingsProps {
  profile: UserProfile;
  authToken: string;
  onRefresh: () => void;
}

export default function ProfileSettings({ profile, authToken, onRefresh }: ProfileSettingsProps) {
  const [businessName, setBusinessName] = useState(profile.businessName || '');
  const [taxRate, setTaxRate] = useState(profile.taxRate.toString());
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    const parsedRate = parseFloat(taxRate);
    if (isNaN(parsedRate) || parsedRate < 0 || parsedRate > 100) {
      setError('Please provide a valid tax rate percentage between 0% and 100%.');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/profile/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          businessName,
          taxRate: parsedRate,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to update business profile.');
      }

      setSuccess(true);
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Failed to update business settings.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="settings-view" className="space-y-6 max-w-2xl">
      <div id="settings-card" className="bg-white p-8 border border-editorial-text/10 rounded-none">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-editorial-text/10">
          <div>
            <h3 className="text-lg font-serif text-editorial-text tracking-tight">Business Profile & Tax Settings</h3>
            <p className="text-[11px] uppercase tracking-wider text-editorial-text/45 mt-1">Configure tax rates and business identifiers for reporting</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="bg-white border border-[#B24C43] text-[#B24C43] text-xs font-mono p-4 rounded-none flex gap-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {success && (
            <div className="bg-white border border-editorial-text/40 text-editorial-text text-xs font-mono p-4 rounded-none flex gap-2">
              <ShieldCheck className="h-4 w-4 flex-shrink-0" />
              Settings updated successfully!
            </div>
          )}

          <div id="settings-form-group-name">
            <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Business Name / Freelancer ID</label>
            <input
              type="text"
              placeholder="e.g. Farhaan Consulting Services"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none focus:border-editorial-text"
            />
            <p className="text-[10px] text-editorial-text/45 mt-1.5 font-sans">This name will be displayed on reports and financial digests.</p>
          </div>

          <div id="settings-form-group-rate">
            <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Custom Tax Rate (%)</label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                placeholder="15.0"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none font-mono font-bold focus:border-editorial-text"
              />
              <span className="absolute right-3.5 top-3.5 text-xs text-editorial-text/45 font-semibold">%</span>
            </div>
            <p className="text-[10px] text-editorial-text/45 mt-1.5 font-sans">Used to automatically calculate your estimated taxes on net savings.</p>
          </div>

          <div className="flex items-start gap-3 bg-editorial-bg border border-editorial-text/10 p-5 rounded-none mt-6">
            <Calculator className="h-4 w-4 text-editorial-text/60 mt-0.5 flex-shrink-0" />
            <p className="text-[11px] text-editorial-text/60 leading-relaxed">
              <strong>How Tax Estimation Works:</strong> The app computes net savings (Revenues minus Expenses) and applies your designated rate. This serves as a quarterly or annual estimation guide and does not substitute for local certified tax declarations.
            </p>
          </div>

          <div className="flex justify-end pt-4">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 bg-editorial-text hover:bg-editorial-accent disabled:bg-editorial-text/30 text-white font-bold uppercase tracking-widest py-3 px-8 rounded-none text-[10px] cursor-pointer shadow-none transition"
            >
              <Save className="h-4 w-4" />
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

