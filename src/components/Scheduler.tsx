import { useState, FormEvent } from 'react';
import { ScheduledInvoice } from '../types.ts';
import { Clock, Plus, Trash2, Calendar, Mail, DollarSign, X, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SchedulerProps {
  scheduledList: ScheduledInvoice[];
  authToken: string;
  onRefresh: () => void;
}

export default function Scheduler({ scheduledList, authToken, onRefresh }: SchedulerProps) {
  const [showForm, setShowForm] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState('monthly');
  const [nextSendDate, setNextSendDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = parseFloat(amount);
    if (!clientName || isNaN(parsedAmount) || !nextSendDate) {
      setError('Please provide Client Name, valid Amount, and Next Billing Date.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/scheduled/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          clientName,
          clientEmail: clientEmail || null,
          amount: parsedAmount,
          frequency,
          nextSendDate,
          description: description || null,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to schedule recurring invoice.');
      }

      // Reset
      setClientName('');
      setClientEmail('');
      setAmount('');
      setFrequency('monthly');
      setNextSendDate(new Date().toISOString().split('T')[0]);
      setDescription('');
      setShowForm(false);
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Failed to communicate with scheduler server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/scheduled/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (!res.ok) {
        throw new Error('Failed to cancel scheduled invoice.');
      }
      onRefresh();
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div id="scheduler-view" className="space-y-6">
      {/* Header and Toggle */}
      <div id="scheduler-header" className="bg-white p-8 border border-editorial-text/10 rounded-none flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-serif text-editorial-text tracking-tight flex items-center gap-2">
            Invoice Automation
          </h3>
          <p className="text-[11px] uppercase tracking-wider text-editorial-text/45 mt-1">Configure recurrent client bills and forecast operational cashflows</p>
        </div>

        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 bg-editorial-text hover:bg-editorial-accent text-white font-bold uppercase tracking-widest py-2.5 px-5 rounded-none text-[10px] transition cursor-pointer self-start sm:self-auto shadow-none"
        >
          {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showForm ? 'Cancel Form' : 'Schedule Invoice'}
        </button>
      </div>

      {/* Form Card */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            id="scheduler-form-card"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden bg-white border border-editorial-text/10 rounded-none"
          >
            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <h4 className="text-sm font-serif text-editorial-text border-b border-editorial-text/10 pb-4">New Recurring Invoice Schedule</h4>

              {error && (
                <div className="bg-white border border-[#B24C43] text-[#B24C43] text-xs font-mono p-4 rounded-none flex gap-2">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Client Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Acme Corp"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none focus:border-editorial-text"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Client Email</label>
                  <input
                    type="email"
                    placeholder="e.g. billing@acme.com"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none focus:border-editorial-text"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Recurring Amount ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none font-mono font-bold focus:border-editorial-text"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Billing Frequency</label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none cursor-pointer focus:border-editorial-text"
                  >
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Next Bill Date *</label>
                  <input
                    type="date"
                    required
                    value={nextSendDate}
                    onChange={(e) => setNextSendDate(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none focus:border-editorial-text"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Billing Description</label>
                  <input
                    type="text"
                    placeholder="e.g. Retainer Fee, Consulting, Monthly SEO"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none focus:border-editorial-text"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-editorial-text hover:bg-editorial-accent disabled:bg-editorial-text/30 text-white font-bold uppercase tracking-widest py-3 px-8 rounded-none text-[10px] cursor-pointer shadow-none transition"
                >
                  {submitting ? 'Scheduling...' : 'Save Schedule'}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Schedules List */}
      <div id="scheduler-list-card" className="bg-white border border-editorial-text/10 rounded-none overflow-hidden">
        {scheduledList.length === 0 ? (
          <div id="scheduler-empty" className="py-20 text-center text-editorial-text/45">
            <Clock className="h-6 w-6 text-editorial-text/30 mx-auto mb-3" />
            <p className="text-xs font-mono uppercase tracking-wider text-editorial-text">No scheduled recurring invoices found</p>
            <p className="text-[11px] text-editorial-text/45 mt-1">Configure recurring schedules above to automate client accounts.</p>
          </div>
        ) : (
          <div id="scheduler-table-wrapper" className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-white border-b border-editorial-text/10 text-[10px] uppercase font-bold text-editorial-text/50 tracking-wider">
                  <th className="py-4 px-6 font-semibold">Client Name</th>
                  <th className="py-4 px-6 font-semibold">Email</th>
                  <th className="py-4 px-6 font-semibold">Billing Frequency</th>
                  <th className="py-4 px-6 font-semibold">Recurring Amount</th>
                  <th className="py-4 px-6 font-semibold">Next Billing Date</th>
                  <th className="py-4 px-6 font-semibold">Status</th>
                  <th className="py-4 px-6 text-center font-semibold">Cancel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-editorial-text/5 text-xs font-serif text-editorial-text">
                {scheduledList.map((sched) => (
                  <tr key={sched.id} className="hover:bg-editorial-bg transition">
                    <td className="py-4 px-6">
                      <div className="font-bold tracking-tight text-editorial-text text-sm">{sched.clientName}</div>
                      {sched.description && <div className="text-[10px] text-editorial-text/45">{sched.description}</div>}
                    </td>
                    <td className="py-4 px-6 text-editorial-text/75 font-sans whitespace-nowrap">
                      {sched.clientEmail ? (
                        <span className="flex items-center gap-1.5">
                          <Mail className="h-3 w-3 text-editorial-text/40" />
                          {sched.clientEmail}
                        </span>
                      ) : (
                        <span className="text-editorial-text/40 italic font-medium">—</span>
                      )}
                    </td>
                    <td className="py-4 px-6 whitespace-nowrap text-editorial-text/75 font-sans font-semibold uppercase tracking-wider text-[10px]">
                      {sched.frequency}
                    </td>
                    <td className="py-4 px-6 whitespace-nowrap font-mono font-bold text-editorial-text">
                      ${sched.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-4 px-6 whitespace-nowrap font-mono text-editorial-text/75">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-editorial-text/40" />
                        {sched.nextSendDate}
                      </span>
                    </td>
                    <td className="py-4 px-6 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-sans font-semibold text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-none bg-editorial-text/5 text-editorial-text border border-editorial-text/10">
                        {sched.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-center whitespace-nowrap">
                      <button
                        onClick={() => handleDelete(sched.id)}
                        disabled={deletingId === sched.id}
                        className="p-1.5 text-editorial-text/40 hover:text-editorial-accent disabled:text-editorial-text/20 transition cursor-pointer"
                      >
                        {deletingId === sched.id ? (
                          <span className="animate-spin rounded-full h-3 w-3 border-2 border-editorial-text/40 border-t-transparent inline-block" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

