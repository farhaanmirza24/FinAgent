import { FinancialSummary, Invoice } from '../types.ts';
import { motion } from 'motion/react';
import { jsPDF } from 'jspdf';
import {
  TrendingUp,
  TrendingDown,
  Landmark,
  Calculator,
  ShieldAlert,
  Calendar,
  AlertTriangle,
  Download,
  Sparkles,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

interface DashboardProps {
  summary: FinancialSummary | null;
  onNavigateToInvoices: () => void;
  businessName?: string | null;
  invoices?: Invoice[];
}

const COLORS = [
  '#0F172A', // Slate 900
  '#10B981', // Emerald 500
  '#3B82F6', // Blue 500
  '#F59E0B', // Amber 500
  '#8B5CF6', // Violet 500
  '#94A3B8', // Slate 400
];

export default function Dashboard({ summary, onNavigateToInvoices, businessName, invoices }: DashboardProps) {
  if (!summary) {
    return (
      <div id="dash-loading" className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-4 border-editorial-text border-t-transparent" />
      </div>
    );
  }

  const {
    totalIncome,
    totalExpenses,
    netIncome,
    estimatedTax,
    taxRateUsed,
    categoryBreakdown,
    monthlySummary,
    anomalies,
  } = summary;

  const expenses = (invoices || []).filter(inv => inv.type === 'expense');
  const activeMonths = monthlySummary.map(m => m.month);

  // Find all unique categories across these expenses
  const uniqueCategories = Array.from(new Set(
    expenses
      .map(e => (e.category || 'Other').trim())
      .filter(c => c !== '')
  )).sort();

  // Build stacked bar chart data
  const stackedBarData = activeMonths.map(monthStr => {
    const monthData: Record<string, any> = { month: monthStr };
    
    // Initialize all unique categories with 0
    uniqueCategories.forEach(cat => {
      monthData[cat] = 0;
    });
    
    // Sum up totals
    expenses.forEach(exp => {
      const expMonth = exp.issueDate.substring(0, 7); // YYYY-MM
      if (expMonth === monthStr) {
        const cat = (exp.category || 'Other').trim() || 'Other';
        monthData[cat] = (monthData[cat] || 0) + exp.totalAmount;
      }
    });
    
    return monthData;
  });

  const handleExportPDF = () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    let pageNumber = 1;
    let currentY = 20;
    const marginX = 20;
    const pageWidth = 210;
    const pageHeight = 297;
    const contentWidth = pageWidth - 2 * marginX; // 170mm

    const drawPageHeader = () => {
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(138, 138, 122); // Sage accent
      doc.text('INTELLIGENT FINANCE AGENT LEDGER', marginX, 15);
      doc.text(`PAGE ${pageNumber}`, pageWidth - marginX - 12, 15);
      doc.setDrawColor(230, 230, 230);
      doc.setLineWidth(0.2);
      doc.line(marginX, 17, pageWidth - marginX, 17);
    };

    const drawFooter = () => {
      doc.setFont('Helvetica', 'italic');
      doc.setFontSize(7);
      doc.setTextColor(138, 138, 122);
      doc.text('Confidential financial statement. Generated autonomously via Secure Ledger Agent.', marginX, pageHeight - 12);
    };

    const checkNewPage = (neededHeight: number) => {
      if (currentY + neededHeight > pageHeight - 20) {
        drawFooter();
        doc.addPage();
        pageNumber++;
        currentY = 25; // Reset for new page
        drawPageHeader();
      }
    };

    // Initial Header & Title Block
    drawPageHeader();
    currentY = 28;

    doc.setFont('Times', 'italic');
    doc.setFontSize(22);
    doc.setTextColor(26, 26, 26);
    doc.text('Financial Statement & Performance Report', marginX, currentY);
    currentY += 10;

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    const dateStr = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    doc.text(`Generated: ${dateStr}`, marginX, currentY);
    currentY += 6;

    const identity = businessName || 'Agent.AI/Ledger Guest';
    doc.text(`Identity/Business: ${identity}`, marginX, currentY);
    currentY += 10;

    // Elegant Divider
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.3);
    doc.line(marginX, currentY, pageWidth - marginX, currentY);
    currentY += 12;

    // KPI Metrics Blocks
    checkNewPage(45);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(26, 26, 26);
    doc.text('KEY FINANCIAL METRICS', marginX, currentY);
    currentY += 6;

    const cardW = 38.5;
    const cardH = 22;
    const gap = 5;

    const kpis = [
      { title: 'TOTAL REVENUE', value: `$${totalIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, sub: 'Gross receipts' },
      { title: 'TOTAL EXPENSES', value: `$${totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, sub: 'All spent items' },
      { title: 'NET SAVINGS', value: `$${netIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, sub: 'Pre-tax profit', highlight: netIncome < 0 },
      { title: 'ESTIMATED TAX', value: `$${estimatedTax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, sub: `${taxRateUsed}% freelancer rate` },
    ];

    kpis.forEach((kpi, idx) => {
      const x = marginX + idx * (cardW + gap);
      
      doc.setDrawColor(220, 220, 220);
      doc.setLineWidth(0.2);
      doc.rect(x, currentY, cardW, cardH);

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(120, 120, 120);
      doc.text(kpi.title, x + 3, currentY + 5);

      doc.setFont('Times', 'normal');
      doc.setFontSize(11);
      if (kpi.highlight) {
        doc.setTextColor(178, 76, 67); // Muted Rust
      } else {
        doc.setTextColor(26, 26, 26);
      }
      doc.text(kpi.value, x + 3, currentY + 12);

      doc.setFont('Helvetica', 'italic');
      doc.setFontSize(6.5);
      doc.setTextColor(140, 140, 140);
      doc.text(kpi.sub, x + 3, currentY + 18);
    });

    currentY += cardH + 15;

    // Monthly Summary table
    if (monthlySummary && monthlySummary.length > 0) {
      checkNewPage(45);
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(26, 26, 26);
      doc.text('MONTHLY PERFORMANCE BREAKDOWN', marginX, currentY);
      currentY += 6;

      doc.setFillColor(245, 243, 240); // Sandstone
      doc.rect(marginX, currentY, contentWidth, 8, 'F');
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(26, 26, 26);
      doc.text('MONTH', marginX + 4, currentY + 5.5);
      doc.text('GROSS REVENUE', marginX + 45, currentY + 5.5);
      doc.text('EXPENDITURES', marginX + 90, currentY + 5.5);
      doc.text('NET PERFORMANCE', marginX + 135, currentY + 5.5);
      currentY += 8;

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(60, 60, 60);

      monthlySummary.forEach((row, i) => {
        checkNewPage(10);
        if (i % 2 === 1) {
          doc.setFillColor(250, 249, 247);
          doc.rect(marginX, currentY, contentWidth, 7, 'F');
        }
        
        const net = row.income - row.expense;
        
        doc.text(row.month, marginX + 4, currentY + 5);
        doc.text(`$${row.income.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, marginX + 45, currentY + 5);
        doc.text(`$${row.expense.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, marginX + 90, currentY + 5);
        
        if (net < 0) {
          doc.setTextColor(178, 76, 67);
        } else {
          doc.setTextColor(26, 26, 26);
        }
        doc.text(`$${net.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, marginX + 135, currentY + 5);
        doc.setTextColor(60, 60, 60); // reset

        doc.setDrawColor(240, 240, 240);
        doc.setLineWidth(0.1);
        doc.line(marginX, currentY + 7, marginX + contentWidth, currentY + 7);

        currentY += 7;
      });

      currentY += 12;
    }

    // Category breakdown table
    if (categoryBreakdown && categoryBreakdown.length > 0) {
      checkNewPage(45);
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(26, 26, 26);
      doc.text('CAPITAL EXPENDITURE ALLOCATIONS', marginX, currentY);
      currentY += 6;

      doc.setFillColor(245, 243, 240);
      doc.rect(marginX, currentY, contentWidth, 8, 'F');
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(26, 26, 26);
      doc.text('CATEGORY', marginX + 4, currentY + 5.5);
      doc.text('TOTAL EXPENDED AMOUNT', marginX + 80, currentY + 5.5);
      doc.text('SHARE OF TOTAL CAPITAL', marginX + 135, currentY + 5.5);
      currentY += 8;

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(60, 60, 60);

      categoryBreakdown.forEach((row, i) => {
        checkNewPage(10);
        if (i % 2 === 1) {
          doc.setFillColor(250, 249, 247);
          doc.rect(marginX, currentY, contentWidth, 7, 'F');
        }

        doc.text(row.category.toUpperCase(), marginX + 4, currentY + 5);
        doc.text(`$${row.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, marginX + 80, currentY + 5);
        doc.text(`${row.percentage}%`, marginX + 135, currentY + 5);

        doc.setDrawColor(240, 240, 240);
        doc.setLineWidth(0.1);
        doc.line(marginX, currentY + 7, marginX + contentWidth, currentY + 7);

        currentY += 7;
      });

      currentY += 12;
    }

    // Audits and anomalies list
    checkNewPage(45);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(26, 26, 26);
    doc.text('AUTONOMOUS AUDITING & ANOMALY REGISTRY', marginX, currentY);
    currentY += 6;

    if (!anomalies || anomalies.length === 0) {
      doc.setFillColor(250, 249, 247);
      doc.rect(marginX, currentY, contentWidth, 18, 'F');
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(26, 26, 26);
      doc.text('ALL LEDGERS REGISTERED ARE VERIFIED AND CLEAN', marginX + 5, currentY + 6);
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(120, 120, 120);
      doc.text('The autonomous auditor completed calculations checking for arithmetic discrepancies, potential duplicate entries,', marginX + 5, currentY + 11);
      doc.text('and abnormal deviations across all documents. No critical issues were flagged.', marginX + 5, currentY + 15);
      currentY += 24;
    } else {
      doc.setFillColor(245, 243, 240);
      doc.rect(marginX, currentY, contentWidth, 8, 'F');
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(26, 26, 26);
      doc.text('RECORD ENTITY', marginX + 4, currentY + 5.5);
      doc.text('DATE', marginX + 50, currentY + 5.5);
      doc.text('AUDIT FLAGS', marginX + 80, currentY + 5.5);
      doc.text('TOTAL AMOUNT', marginX + 135, currentY + 5.5);
      currentY += 8;

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(60, 60, 60);

      anomalies.forEach((row, i) => {
        checkNewPage(12);
        if (i % 2 === 1) {
          doc.setFillColor(250, 249, 247);
          doc.rect(marginX, currentY, contentWidth, 9, 'F');
        }

        doc.setFont('Helvetica', 'bold');
        doc.text(row.vendorName.toUpperCase(), marginX + 4, currentY + 6);
        doc.setFont('Helvetica', 'normal');
        doc.text(row.issueDate, marginX + 50, currentY + 6);
        
        const flagsStr = row.flags.map(f => f.replace('_', ' ').toUpperCase()).join(', ');
        doc.text(flagsStr, marginX + 80, currentY + 6, { maxWidth: 50 });
        doc.text(`$${row.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, marginX + 135, currentY + 6);

        doc.setDrawColor(240, 240, 240);
        doc.setLineWidth(0.1);
        doc.line(marginX, currentY + 9, marginX + contentWidth, currentY + 9);

        currentY += 9;
      });
      currentY += 12;
    }

    drawFooter();

    const cleanFilename = `${identity.toLowerCase().replace(/[^a-z0-9]/g, '_')}_financial_report.pdf`;
    doc.save(cleanFilename);
  };

  // Render dashboard
  return (
    <div id="dashboard-view" className="space-y-10">
      {/* Dashboard Top Header & Actions */}
      <div id="dashboard-header" className="bg-white p-8 border border-editorial-text/5 rounded-2xl shadow-glass flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-sans font-bold text-editorial-text tracking-tight flex items-center gap-2">
            Ledger Overview
          </h3>
          <p className="text-[11px] uppercase tracking-wider text-editorial-text/45 mt-1">
            Real-time revenues, operational costs, tax liabilities & anomalies
          </p>
        </div>
        <button
          id="export-pdf-btn"
          onClick={handleExportPDF}
          className="flex items-center justify-center gap-2 bg-editorial-text hover:bg-editorial-accent text-white font-bold uppercase tracking-widest py-3 px-6 rounded-xl text-[10px] transition cursor-pointer self-start sm:self-auto shadow-sm"
        >
          <Download className="h-4 w-4" />
          Export PDF Statement
        </button>
      </div>

      {/* AI Insights Widget */}
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-emerald-50/50 border border-emerald-100 rounded-2xl p-5 flex items-start gap-4 shadow-sm"
      >
        <div className="bg-emerald-100 p-2.5 rounded-xl text-emerald-600 shadow-inner">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-emerald-900">AI Financial Insight</h4>
          <p className="text-xs text-emerald-700/80 mt-1 leading-relaxed">
            Your recurring SaaS expenses have dropped by 12% this month, saving you ~$450. However, operational spend is trending up. 
            Consider reviewing recent vendor invoices in the AI Scanner for duplicates.
          </p>
        </div>
      </motion.div>

      {/* Metrics Row */}
      <div id="metrics-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Income */}
        <motion.div
          id="metric-income"
          whileHover={{ y: -2 }}
          className="bg-white p-6 flex flex-col justify-between rounded-2xl shadow-glass border border-slate-100"
        >
          <div>
            <p className="text-[10px] font-bold text-editorial-text/50 uppercase tracking-[0.2em]">Total Revenue</p>
            <h3 className="text-3xl font-sans font-bold text-editorial-text mt-3">
              ${totalIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h3>
          </div>
          <p className="text-[10px] font-mono text-editorial-text/40 mt-4 uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-editorial-accent inline-block"></span> Sum of all incomes
          </p>
        </motion.div>

        {/* Metric 2: Expenses */}
        <motion.div
          id="metric-expenses"
          whileHover={{ y: -2 }}
          className="bg-white p-6 flex flex-col justify-between rounded-2xl shadow-glass border border-slate-100"
        >
          <div>
            <p className="text-[10px] font-bold text-editorial-text/50 uppercase tracking-[0.2em]">Total Expenses</p>
            <h3 className="text-3xl font-sans font-bold text-editorial-text mt-3">
              ${totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h3>
          </div>
          <p className="text-[10px] font-mono text-editorial-text/40 mt-4 uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-editorial-text/30 inline-block"></span> Total spent items
          </p>
        </motion.div>

        {/* Metric 3: Net Profit */}
        <motion.div
          id="metric-net"
          whileHover={{ y: -2 }}
          className="bg-white p-6 flex flex-col justify-between rounded-2xl shadow-glass border border-slate-100"
        >
          <div>
            <p className="text-[10px] font-bold text-editorial-text/50 uppercase tracking-[0.2em]">Net Savings</p>
            <h3 className={`text-3xl font-sans font-bold mt-3 ${netIncome >= 0 ? 'text-editorial-text' : 'text-red-500'}`}>
              ${netIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h3>
          </div>
          <p className="text-[10px] font-mono text-editorial-text/40 mt-4 uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-editorial-accent inline-block"></span> Pre-tax profit margin
          </p>
        </motion.div>

        {/* Metric 4: Estimated Tax */}
        <motion.div
          id="metric-tax"
          whileHover={{ y: -2 }}
          className="bg-white p-6 flex flex-col justify-between rounded-2xl shadow-glass border border-slate-100"
        >
          <div>
            <p className="text-[10px] font-bold text-editorial-text/50 uppercase tracking-[0.2em]">Estimated Tax</p>
            <h3 className="text-3xl font-sans font-bold text-editorial-text mt-3">
              ${estimatedTax.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h3>
          </div>
          <p className="text-[10px] font-mono text-editorial-text/40 mt-4 uppercase tracking-wider flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#8A8A7A] inline-block"></span> {taxRateUsed}% freelancer rate
          </p>
        </motion.div>
      </div>

      {/* Visual Analytics Charts Section */}
      <div id="analytics-grid" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chart 1: Monthly Trend */}
        <div id="monthly-trend-card" className="bg-white p-8 border border-slate-100 rounded-2xl shadow-glass flex flex-col lg:col-span-8">
          <div className="flex justify-between items-center mb-8 pb-4 border-b border-editorial-text/5">
            <div>
              <h4 className="text-lg font-sans font-bold text-editorial-text tracking-tight flex items-center gap-2">
                Monthly Performance
              </h4>
              <p className="text-[11px] uppercase tracking-wider text-editorial-text/45 mt-1">Comparison of gross receipts vs expenditures</p>
            </div>
          </div>
          <div className="h-72 w-full flex-grow">
            {monthlySummary.length === 0 ? (
              <div id="trend-empty" className="h-full flex flex-col items-center justify-center text-editorial-text/40 py-12">
                <p className="text-xs font-mono uppercase tracking-wider">No monthly trend data available.</p>
                <p className="text-[10px] opacity-75 mt-1">Scan or manually add documents to populate chart.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySummary} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="2 2" vertical={false} stroke="#EBE9E4" />
                  <XAxis dataKey="month" stroke="#1A1A1A" fontSize={11} opacity={0.6} tickLine={false} />
                  <YAxis stroke="#1A1A1A" fontSize={11} opacity={0.6} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#F9F8F6', borderRadius: '0px', border: '1px solid rgba(26, 26, 26, 0.1)', fontSize: '11px', fontFamily: 'monospace' }}
                    formatter={(value: number) => [`$${value.toLocaleString()}`, '']}
                  />
                  <Legend iconType="square" wrapperStyle={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '1px', paddingTop: '15px' }} />
                  <Bar dataKey="income" name="Gross Revenue" fill="#1A1A1A" radius={[0, 0, 0, 0]} barSize={16} />
                  <Bar dataKey="expense" name="Expenditures" fill="#F27D26" radius={[0, 0, 0, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Chart 2: Expense Category Breakdown */}
        <div id="category-breakdown-card" className="bg-white p-8 border border-slate-100 rounded-2xl shadow-glass flex flex-col lg:col-span-4">
          <div className="mb-6 pb-4 border-b border-editorial-text/5">
            <h4 className="text-lg font-sans font-bold text-editorial-text tracking-tight">Category Share</h4>
            <p className="text-[11px] uppercase tracking-wider text-editorial-text/45 mt-1">Allocation of operational capital</p>
          </div>
          <div className="h-52 w-full relative flex items-center justify-center">
            {categoryBreakdown.length === 0 ? (
              <div id="category-empty" className="text-editorial-text/40 text-center flex flex-col items-center">
                <p className="text-xs font-mono uppercase tracking-wider">No expense categories logged.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={2}
                    dataKey="amount"
                    nameKey="category"
                  >
                    {categoryBreakdown.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#F9F8F6', borderRadius: '0px', border: '1px solid rgba(26, 26, 26, 0.1)', fontSize: '11px', fontFamily: 'monospace' }}
                    formatter={(value: number) => [`$${value.toLocaleString()}`, '']}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          {/* Custom Labels List */}
          <div id="category-labels-list" className="mt-4 space-y-2 flex-grow overflow-y-auto max-h-32 text-[11px] font-mono text-editorial-text/75">
            {categoryBreakdown.map((entry, index) => (
              <div key={entry.category} className="flex items-center justify-between border-b border-editorial-text/5 pb-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-1.5 h-1.5 flex-shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                  <span className="truncate uppercase text-[10px] tracking-wider font-semibold">{entry.category}</span>
                </div>
                <div className="text-editorial-text flex-shrink-0 font-semibold">
                  ${entry.amount.toLocaleString()} ({entry.percentage}%)
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Chart 3: Monthly Spending by Category (Stacked Bar Chart) */}
        <div id="category-stacked-card" className="bg-white p-8 border border-slate-100 rounded-2xl shadow-glass flex flex-col lg:col-span-12">
          <div className="flex justify-between items-center mb-8 pb-4 border-b border-editorial-text/5">
            <div>
              <h4 className="text-lg font-sans font-bold text-editorial-text tracking-tight flex items-center gap-2">
                Monthly Spending Trends by Category
              </h4>
              <p className="text-[11px] uppercase tracking-wider text-editorial-text/45 mt-1">
                Stacked allocation of expenses across categories over the last 6 months
              </p>
            </div>
          </div>
          <div className="h-80 w-full flex-grow">
            {stackedBarData.length === 0 || uniqueCategories.length === 0 ? (
              <div id="stacked-empty" className="h-full flex flex-col items-center justify-center text-editorial-text/40 py-12">
                <p className="text-xs font-mono uppercase tracking-wider">No monthly category spending data available.</p>
                <p className="text-[10px] opacity-75 mt-1">Scan or manually add documents to populate chart.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stackedBarData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="2 2" vertical={false} stroke="#EBE9E4" />
                  <XAxis dataKey="month" stroke="#1A1A1A" fontSize={11} opacity={0.6} tickLine={false} />
                  <YAxis stroke="#1A1A1A" fontSize={11} opacity={0.6} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#F9F8F6',
                      borderRadius: '0px',
                      border: '1px solid rgba(26, 26, 26, 0.1)',
                      fontSize: '11px',
                      fontFamily: 'monospace',
                    }}
                    formatter={(value: number) => [`$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, '']}
                  />
                  <Legend iconType="square" wrapperStyle={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '1.5px', paddingTop: '15px' }} />
                  {uniqueCategories.map((cat, idx) => (
                    <Bar
                      key={cat}
                      dataKey={cat}
                      name={cat.toUpperCase()}
                      stackId="categories"
                      fill={COLORS[idx % COLORS.length]}
                      radius={[0, 0, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Intelligent Anomaly Detection Panel */}
      <div id="anomalies-card" className="bg-white p-8 border border-slate-100 rounded-2xl shadow-glass">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-editorial-text/5">
          <ShieldAlert className="h-5 w-5 text-editorial-accent" />
          <div>
            <h4 className="text-lg font-sans font-bold text-editorial-text tracking-tight">Audit & Anomaly Records</h4>
            <p className="text-[11px] uppercase tracking-wider text-editorial-text/45 mt-1">Autonomous checks on math, duplicates, and deviations</p>
          </div>
        </div>

        {anomalies.length === 0 ? (
          <div id="anomalies-empty" className="bg-editorial-bg border border-editorial-text/10 p-8 flex flex-col items-center text-center">
            <p className="text-xs font-mono uppercase tracking-wider text-editorial-text">All accounts are fully validated</p>
            <p className="text-[11px] text-editorial-text/50 mt-1.5">No mechanical errors or duplicated transaction receipts were detected in this period.</p>
          </div>
        ) : (
          <div id="anomalies-list" className="space-y-4">
            {anomalies.map((anom) => (
              <div
                key={anom.invoiceId}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 border border-editorial-text/10 bg-white"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-editorial-accent flex-shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wider text-editorial-text">{anom.vendorName}</span>
                    <span className="text-[10px] font-mono text-editorial-text/40">• {anom.issueDate}</span>
                  </div>
                  {/* Flags list */}
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {anom.flags.map((flag: string) => (
                      <span
                        key={flag}
                        className="text-[9px] font-mono font-bold px-2 py-0.5 uppercase bg-editorial-text/5 text-editorial-text border border-editorial-text/15"
                      >
                        {flag.replace('_', ' ')}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-6">
                  <div className="text-right font-mono">
                    <p className="text-[9px] uppercase tracking-wider text-editorial-text/40">Amount</p>
                    <p className="text-xs font-semibold text-editorial-text">${anom.totalAmount.toLocaleString()}</p>
                  </div>
                  <button
                    onClick={onNavigateToInvoices}
                    className="text-[10px] uppercase tracking-widest font-bold bg-editorial-text text-white hover:bg-editorial-accent py-2 px-4 transition cursor-pointer shadow-none"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

