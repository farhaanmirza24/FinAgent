export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  businessName: string | null;
  taxRate: number;
}

export interface Invoice {
  id: number;
  userId: number;
  type: 'expense' | 'income';
  invoiceNumber: string | null;
  vendorName: string;
  issueDate: string;
  dueDate: string | null;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  category: string;
  status: 'paid' | 'unpaid' | 'pending' | 'scheduled';
  ocrRawText: string | null;
  fileUrl: string | null;
  anomalyFlags: string | null; // Comma-separated flags
  createdAt: string;
}

export interface ScheduledInvoice {
  id: number;
  userId: number;
  clientName: string;
  clientEmail: string | null;
  amount: number;
  frequency: string; // 'weekly', 'monthly', 'quarterly', 'yearly'
  nextSendDate: string;
  lastSentDate: string | null;
  status: 'active' | 'paused' | 'completed';
  description: string | null;
  createdAt: string;
}

export interface CategoryBreakdown {
  category: string;
  amount: number;
  percentage: number;
}

export interface FinancialSummary {
  totalIncome: number;
  totalExpenses: number;
  netIncome: number;
  estimatedTax: number;
  taxRateUsed: number;
  categoryBreakdown: CategoryBreakdown[];
  monthlySummary: {
    month: string;
    income: number;
    expense: number;
  }[];
  anomalies: {
    invoiceId: number;
    vendorName: string;
    totalAmount: number;
    flags: string[];
    issueDate: string;
  }[];
}
