import { useState, FormEvent } from 'react';
import { Invoice } from '../types.ts';
import { Trash2, AlertTriangle, Filter, Plus, X, ChevronDown, CheckCircle, Info, Landmark } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface InvoiceListProps {
  invoices: Invoice[];
  authToken: string;
  onRefresh: () => void;
}

export default function InvoiceList({ invoices, authToken, onRefresh }: InvoiceListProps) {
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [showManualForm, setShowManualForm] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Form states
  const [vendorName, setVendorName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [subtotal, setSubtotal] = useState('');
  const [taxAmount, setTaxAmount] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [category, setCategory] = useState('Office Supplies');
  const [status, setStatus] = useState('paid');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [formError, setFormError] = useState<string | null>(null);

  const categories = [
    'Office Supplies',
    'Travel',
    'Meals',
    'Software',
    'Rent',
    'Consulting',
    'Sales',
    'Other',
  ];

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedTotal = parseFloat(totalAmount);
    if (!vendorName || !issueDate || isNaN(parsedTotal)) {
      setFormError('Please fill in Vendor, Issue Date, and a valid Total Amount.');
      return;
    }

    try {
      const res = await fetch('/api/invoices/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          type,
          invoiceNumber: invoiceNumber || null,
          vendorName,
          issueDate,
          dueDate: dueDate || null,
          subtotal: parseFloat(subtotal) || parsedTotal,
          taxAmount: parseFloat(taxAmount) || 0,
          totalAmount: parsedTotal,
          currency: 'USD',
          category,
          status,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to create manual entry.');
      }

      // Reset form
      setVendorName('');
      setInvoiceNumber('');
      setDueDate('');
      setSubtotal('');
      setTaxAmount('');
      setTotalAmount('');
      setShowManualForm(false);
      onRefresh();
    } catch (err: any) {
      setFormError(err.message || 'Server error creating transaction.');
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/invoices/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (!res.ok) {
        throw new Error('Failed to delete transaction.');
      }
      onRefresh();
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingId(null);
    }
  };

  const filteredInvoices = invoices.filter((item) => {
    const typeMatch = filterType === 'all' || item.type === filterType;
    const categoryMatch = filterCategory === 'All' || item.category === filterCategory;
    return typeMatch && categoryMatch;
  });

  return (
    <div id="invoice-list-view" className="space-y-6">
      {/* Search & Action Bar */}
      <div id="action-bar" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-4">
          {/* Type Filters */}
          <div className="flex border border-editorial-text/10 p-1 bg-editorial-bg rounded-none">
            <button
              onClick={() => setFilterType('all')}
              className={`text-[10px] uppercase tracking-wider font-bold py-1.5 px-4 rounded-none transition cursor-pointer ${
                filterType === 'all' ? 'bg-white text-editorial-text border border-editorial-text/10' : 'text-editorial-text/45'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilterType('expense')}
              className={`text-[10px] uppercase tracking-wider font-bold py-1.5 px-4 rounded-none transition cursor-pointer ${
                filterType === 'expense' ? 'bg-white text-editorial-text border border-editorial-text/10' : 'text-editorial-text/45'
              }`}
            >
              Expenses
            </button>
            <button
              onClick={() => setFilterType('income')}
              className={`text-[10px] uppercase tracking-wider font-bold py-1.5 px-4 rounded-none transition cursor-pointer ${
                filterType === 'income' ? 'bg-white text-editorial-text border border-editorial-text/10' : 'text-editorial-text/45'
              }`}
            >
              Income
            </button>
          </div>

          {/* Category Dropdown Filter */}
          <div className="relative">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="appearance-none bg-white border border-editorial-text/10 rounded-none py-2 pl-3 pr-8 text-[11px] font-bold uppercase tracking-wider text-editorial-text focus:outline-none cursor-pointer hover:bg-editorial-bg"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2.5 top-3.5 h-3.5 w-3.5 text-editorial-text/40 pointer-events-none" />
          </div>
        </div>

        {/* Add Button */}
        <button
          onClick={() => setShowManualForm(!showManualForm)}
          className="flex items-center gap-2 bg-editorial-text hover:bg-editorial-accent text-white font-bold uppercase tracking-widest py-2.5 px-5 rounded-none text-[10px] transition cursor-pointer self-start sm:self-auto"
        >
          {showManualForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showManualForm ? 'Cancel Form' : 'Log Manually'}
        </button>
      </div>

      {/* Manual Entry Form */}
      <AnimatePresence>
        {showManualForm && (
          <motion.div
            id="manual-form-card"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden bg-white border border-editorial-text/10 rounded-none"
          >
            <form onSubmit={handleManualSubmit} className="p-8 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-editorial-text/10">
                <h4 className="text-sm font-serif text-editorial-text">Log Manual Transaction</h4>
                {/* Type Selection */}
                <div className="flex border border-editorial-text/10 p-1 bg-editorial-bg rounded-none">
                  <button
                    type="button"
                    onClick={() => setType('expense')}
                    className={`text-[9px] font-bold uppercase tracking-wider py-1 px-3 transition cursor-pointer ${
                      type === 'expense' ? 'bg-white text-editorial-text border border-editorial-text/10' : 'text-editorial-text/45'
                    }`}
                  >
                    Expense
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('income')}
                    className={`text-[9px] font-bold uppercase tracking-wider py-1 px-3 transition cursor-pointer ${
                      type === 'income' ? 'bg-white text-editorial-text border border-editorial-text/10' : 'text-editorial-text/45'
                    }`}
                  >
                    Income
                  </button>
                </div>
              </div>

              {formError && (
                <div className="bg-white border border-[#B24C43] text-[#B24C43] text-xs font-mono p-4 rounded-none">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Vendor / Client *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Google Cloud, ACME Corp"
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none focus:border-editorial-text"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Invoice / Receipt #</label>
                  <input
                    type="text"
                    placeholder="e.g. INV-2026-001"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none focus:border-editorial-text"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none cursor-pointer focus:border-editorial-text"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Issue Date *</label>
                  <input
                    type="date"
                    required
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none cursor-pointer focus:border-editorial-text"
                  >
                    <option value="paid">Paid</option>
                    <option value="unpaid">Unpaid</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Subtotal ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={subtotal}
                    onChange={(e) => setSubtotal(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Tax Amount ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={taxAmount}
                    onChange={(e) => setTaxAmount(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-editorial-text/50 mb-1.5">Total Amount ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                    className="w-full bg-white border border-editorial-text/15 rounded-none p-3 text-xs focus:outline-none font-mono font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <button
                  type="submit"
                  className="bg-editorial-text hover:bg-editorial-accent text-white font-bold uppercase tracking-widest py-3 px-8 rounded-none text-[10px] cursor-pointer shadow-none transition"
                >
                  Save Transaction
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* List Container */}
      <div id="list-card" className="bg-white border border-editorial-text/10 rounded-none overflow-hidden">
        {filteredInvoices.length === 0 ? (
          <div id="list-empty" className="py-20 text-center">
            <Info className="h-6 w-6 text-editorial-text/30 mx-auto mb-3" />
            <p className="text-xs font-mono uppercase tracking-wider text-editorial-text">No active records registered</p>
            <p className="text-[11px] text-editorial-text/45 mt-1">Change the filters or extract a new document to begin.</p>
          </div>
        ) : (
          <div id="table-wrapper" className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-white border-b border-editorial-text/10 text-[10px] uppercase font-bold text-editorial-text/50 tracking-wider">
                  <th className="py-4 px-6 font-semibold">Date</th>
                  <th className="py-4 px-6 font-semibold">Vendor / Client</th>
                  <th className="py-4 px-6 font-semibold">Type</th>
                  <th className="py-4 px-6 font-semibold">Category</th>
                  <th className="py-4 px-6 font-semibold">Amount</th>
                  <th className="py-4 px-6 font-semibold">Status</th>
                  <th className="py-4 px-6 font-semibold">Audit status</th>
                  <th className="py-4 px-6 text-center font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-editorial-text/5 text-xs font-serif text-editorial-text">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-editorial-bg transition">
                    <td className="py-4 px-6 font-mono text-xs opacity-60 whitespace-nowrap">{inv.issueDate}</td>
                    <td className="py-4 px-6">
                      <div className="font-bold tracking-tight text-editorial-text text-sm">{inv.vendorName}</div>
                      {inv.invoiceNumber && <div className="text-[10px] text-editorial-text/45 font-mono">#{inv.invoiceNumber}</div>}
                    </td>
                    <td className="py-4 px-6 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-mono font-bold text-[9px] uppercase px-2 py-0.5 rounded-none border ${
                          inv.type === 'income'
                            ? 'bg-editorial-text/5 text-editorial-text border-editorial-text/10'
                            : 'bg-editorial-accent/5 text-editorial-accent border-editorial-accent/15'
                        }`}
                      >
                        {inv.type}
                      </span>
                    </td>
                    <td className="py-4 px-6 whitespace-nowrap text-editorial-text/75 font-sans font-medium">{inv.category}</td>
                    <td className="py-4 px-6 whitespace-nowrap font-sans font-bold text-editorial-text">
                      ${inv.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-4 px-6 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-sans font-semibold text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-none ${
                          inv.status === 'paid'
                            ? 'bg-editorial-text/5 text-editorial-text'
                            : inv.status === 'pending'
                            ? 'bg-[#8A8A7A]/10 text-[#8A8A7A]'
                            : 'bg-[#B24C43]/10 text-[#B24C43]'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      {inv.anomalyFlags ? (
                        <div className="flex flex-wrap gap-1.5 max-w-xs">
                          {inv.anomalyFlags.split(',').map((flag) => (
                            <span
                              key={flag}
                              title={flag.replace('_', ' ')}
                              className="inline-flex items-center gap-0.5 text-[9px] font-mono font-bold uppercase tracking-wider bg-editorial-accent/5 text-editorial-accent border border-editorial-accent/15 px-2 py-0.5"
                            >
                              <AlertTriangle className="h-2.5 w-2.5" />
                              {flag.split('_')[0]}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-editorial-text/60">
                          <CheckCircle className="h-3 w-3 text-editorial-text/40" /> Verified
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-center whitespace-nowrap">
                      <button
                        onClick={() => handleDelete(inv.id)}
                        disabled={deletingId === inv.id}
                        className="p-1.5 text-editorial-text/40 hover:text-editorial-accent disabled:text-editorial-text/20 transition cursor-pointer"
                      >
                        {deletingId === inv.id ? (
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

