import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp, doublePrecision } from 'drizzle-orm/pg-core';

// Users Table
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  businessName: text('business_name'),
  taxRate: doublePrecision('tax_rate').default(15.0), // default estimated tax rate % for freelancer/small business
  createdAt: timestamp('created_at').defaultNow(),
});

// Invoices / Scanned Receipts Table
export const invoices = pgTable('invoices', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  type: text('type').notNull(), // 'expense' or 'income'
  invoiceNumber: text('invoice_number'),
  vendorName: text('vendor_name').notNull(), // Vendor for expenses, Client for income
  issueDate: text('issue_date').notNull(), // Format: YYYY-MM-DD
  dueDate: text('due_date'), // Format: YYYY-MM-DD
  subtotal: doublePrecision('subtotal').notNull(),
  taxAmount: doublePrecision('tax_amount').notNull(),
  totalAmount: doublePrecision('total_amount').notNull(),
  currency: text('currency').default('USD').notNull(),
  category: text('category').notNull(), // 'Travel', 'Meals', 'Office Supplies', 'Software', 'Rent', 'Consulting', 'Sales', 'Other'
  status: text('status').notNull(), // 'paid', 'unpaid', 'pending', 'scheduled'
  ocrRawText: text('ocr_raw_text'), // Raw text or parsing metadata from Gemini
  fileUrl: text('file_url'), // base64 payload or thumbnail URL representation
  anomalyFlags: text('anomaly_flags'), // Comma-separated list of flags: e.g. "DUPLICATE_NUMBER, HIGH_EXPENSE, PAST_DUE_DATE"
  createdAt: timestamp('created_at').defaultNow(),
});

// Scheduled / Recurring Invoices Table
export const scheduledInvoices = pgTable('scheduled_invoices', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  clientName: text('client_name').notNull(),
  clientEmail: text('client_email'),
  amount: doublePrecision('amount').notNull(),
  frequency: text('frequency').notNull(), // 'weekly', 'monthly', 'quarterly', 'yearly'
  nextSendDate: text('next_send_date').notNull(), // Format: YYYY-MM-DD
  lastSentDate: text('last_sent_date'), // Format: YYYY-MM-DD
  status: text('status').default('active').notNull(), // 'active', 'paused', 'completed'
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Relationships
export const usersRelations = relations(users, ({ many }) => ({
  invoices: many(invoices),
  scheduledInvoices: many(scheduledInvoices),
}));

export const invoicesRelations = relations(invoices, ({ one }) => ({
  user: one(users, {
    fields: [invoices.userId],
    references: [users.id],
  }),
}));

export const scheduledInvoicesRelations = relations(scheduledInvoices, ({ one }) => ({
  user: one(users, {
    fields: [scheduledInvoices.userId],
    references: [users.id],
  }),
}));
