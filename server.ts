import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import { users, invoices, scheduledInvoices } from './src/db/schema.ts';
import { eq, and, desc, sql } from 'drizzle-orm';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';
import { parseInvoiceWithAI } from './src/lib/gemini.ts';
import net from 'net';

function getAvailablePort(startPort: number): Promise<number> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.on('error', () => {
      resolve(getAvailablePort(startPort + 1));
    });
    server.listen(startPort, () => {
      server.close(() => {
        resolve(startPort);
      });
    });
  });
}

async function startServer() {
  const app = express();
  const PORT = await getAvailablePort(process.env.PORT ? parseInt(process.env.PORT, 10) : 3022);

  // Middleware for large payloads (essential for base64 file uploads)
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // Helper function to resolve the database user for an authenticated request
  const resolveDbUser = async (req: AuthRequest) => {
    if (!req.user) return null;
    const existing = await db.select()
      .from(users)
      .where(eq(users.uid, req.user.uid))
      .limit(1);

    if (existing.length > 0) {
      return existing[0];
    }

    // Upsert fallback if not synced yet
    const result = await db.insert(users)
      .values({
        uid: req.user.uid,
        email: req.user.email || 'unknown@example.com',
        businessName: '',
        taxRate: 15.0,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: req.user.email || 'unknown@example.com',
        },
      })
      .returning();

    return result[0];
  };

  // --- API ROUTES ---

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Auth sync: matches Firebase profile and registers user in DB
  app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!dbUser) {
        return res.status(500).json({ error: 'Failed to synchronize user.' });
      }
      res.json(dbUser);
    } catch (error: any) {
      console.error('Error in auth sync:', error);
      res.status(500).json({ error: 'Auth sync failed', details: error.message });
    }
  });

  // Profile management
  app.get('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!dbUser) {
        return res.status(404).json({ error: 'User profile not found.' });
      }
      res.json(dbUser);
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to retrieve profile' });
    }
  });

  app.post('/api/profile/update', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!dbUser) {
        return res.status(404).json({ error: 'User not found.' });
      }

      const { businessName, taxRate } = req.body;
      const parsedTaxRate = typeof taxRate === 'number' ? taxRate : parseFloat(taxRate) || 15.0;

      const result = await db.update(users)
        .set({
          businessName: businessName !== undefined ? businessName : dbUser.businessName,
          taxRate: isNaN(parsedTaxRate) ? dbUser.taxRate : parsedTaxRate,
        })
        .where(eq(users.id, dbUser.id))
        .returning();

      res.json(result[0]);
    } catch (error: any) {
      console.error('Profile update failed:', error);
      res.status(500).json({ error: 'Profile update failed' });
    }
  });

  // Invoices & Receipts Management
  app.get('/api/invoices', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!dbUser) return res.status(401).json({ error: 'Unauthorized' });

      const { type, category } = req.query;
      let conditions = [eq(invoices.userId, dbUser.id)];

      if (type && typeof type === 'string') {
        conditions.push(eq(invoices.type, type));
      }
      if (category && typeof category === 'string' && category !== 'All') {
        conditions.push(eq(invoices.category, category));
      }

      const list = await db.select()
        .from(invoices)
        .where(and(...conditions))
        .orderBy(desc(invoices.issueDate));

      res.json(list);
    } catch (error: any) {
      console.error('Retrieve invoices failed:', error);
      res.status(500).json({ error: 'Failed to fetch invoices' });
    }
  });

  // Manual Creation of Invoice or Expense
  app.post('/api/invoices/create', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!dbUser) return res.status(401).json({ error: 'Unauthorized' });

      const {
        type,
        invoiceNumber,
        vendorName,
        issueDate,
        dueDate,
        subtotal,
        taxAmount,
        totalAmount,
        currency,
        category,
        status,
        fileUrl,
      } = req.body;

      if (!vendorName || !issueDate || totalAmount === undefined) {
        return res.status(400).json({ error: 'Vendor, issue date, and total amount are required.' });
      }

      // Perform local rule-based anomaly detection as a baseline
      const anomalies: string[] = [];
      const sub = parseFloat(subtotal) || 0;
      const tax = parseFloat(taxAmount) || 0;
      const tot = parseFloat(totalAmount) || 0;

      if (Math.abs(sub + tax - tot) > 0.05) {
        anomalies.push('TAX_MISMATCH');
      }
      if (dueDate && new Date(dueDate) < new Date(issueDate)) {
        anomalies.push('PAST_DUE');
      }
      if (new Date(issueDate) > new Date()) {
        anomalies.push('FUTURE_DATE');
      }
      if (tot > 10000) {
        anomalies.push('HIGH_EXPENSE');
      }

      const result = await db.insert(invoices)
        .values({
          userId: dbUser.id,
          type: type || 'expense',
          invoiceNumber: invoiceNumber || null,
          vendorName,
          issueDate,
          dueDate: dueDate || issueDate,
          subtotal: isNaN(sub) ? tot : sub,
          taxAmount: isNaN(tax) ? 0 : tax,
          totalAmount: tot,
          currency: currency || 'USD',
          category: category || 'Other',
          status: status || 'paid',
          fileUrl: fileUrl || null,
          anomalyFlags: anomalies.length > 0 ? anomalies.join(',') : null,
        })
        .returning();

      res.json(result[0]);
    } catch (error: any) {
      console.error('Invoice creation failed:', error);
      res.status(500).json({ error: 'Failed to create invoice' });
    }
  });

  // AI Invoice / Receipt OCR Scanning & Extraction
  app.post('/api/invoices/scan', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!dbUser) return res.status(401).json({ error: 'Unauthorized' });

      const { file, mimeType, type } = req.body; // file is base64
      if (!file || !mimeType) {
        return res.status(400).json({ error: 'File data and MIME type are required for scanning.' });
      }

      // Process with Gemini OCR & Intelligent Analysis
      const parsedData = await parseInvoiceWithAI(file, mimeType);

      // Perform cross-checks to ensure high accuracy and flag further anomalies
      const anomalies = [...parsedData.anomalyFlags];

      // Check if this invoice number from the same vendor already exists to flag duplicates
      if (parsedData.invoiceNumber) {
        const duplicateCheck = await db.select()
          .from(invoices)
          .where(and(
            eq(invoices.userId, dbUser.id),
            eq(invoices.vendorName, parsedData.vendorName),
            eq(invoices.invoiceNumber, parsedData.invoiceNumber)
          ))
          .limit(1);

        if (duplicateCheck.length > 0) {
          anomalies.push('DUPLICATE_NUMBER');
        }
      }

      // Fallback calculations
      const sub = parsedData.subtotal ?? parsedData.totalAmount;
      const tax = parsedData.taxAmount ?? 0;
      const tot = parsedData.totalAmount;

      const result = await db.insert(invoices)
        .values({
          userId: dbUser.id,
          type: type || 'expense', // default as scanned invoices/receipts are typically expenses
          invoiceNumber: parsedData.invoiceNumber,
          vendorName: parsedData.vendorName,
          issueDate: parsedData.issueDate || new Date().toISOString().split('T')[0],
          dueDate: parsedData.dueDate || parsedData.issueDate || new Date().toISOString().split('T')[0],
          subtotal: sub,
          taxAmount: tax,
          totalAmount: tot,
          currency: parsedData.currency || 'USD',
          category: parsedData.category || 'Other',
          status: type === 'income' ? 'pending' : 'paid',
          fileUrl: `data:${mimeType};base64,${file}`, // Save preview inline for ease of visualization
          ocrRawText: `Scanned by Gemini. Vendor: ${parsedData.vendorName}. Total: ${tot}`,
          anomalyFlags: anomalies.length > 0 ? anomalies.join(',') : null,
        })
        .returning();

      res.json(result[0]);
    } catch (error: any) {
      console.error('Invoice scanning failed:', error);
      res.status(500).json({ error: 'AI receipt scanning failed', details: error.message });
    }
  });

  // Delete Invoice
  app.delete('/api/invoices/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!dbUser) return res.status(401).json({ error: 'Unauthorized' });

      const invoiceId = parseInt(req.params.id);
      if (isNaN(invoiceId)) {
        return res.status(400).json({ error: 'Invalid ID' });
      }

      await db.delete(invoices)
        .where(and(
          eq(invoices.id, invoiceId),
          eq(invoices.userId, dbUser.id)
        ));

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to delete invoice' });
    }
  });

  // Scheduled / Recurring Invoices
  app.get('/api/scheduled', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!dbUser) return res.status(401).json({ error: 'Unauthorized' });

      const list = await db.select()
        .from(scheduledInvoices)
        .where(eq(scheduledInvoices.userId, dbUser.id))
        .orderBy(desc(scheduledInvoices.createdAt));

      res.json(list);
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch scheduled invoices' });
    }
  });

  app.post('/api/scheduled/create', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!dbUser) return res.status(401).json({ error: 'Unauthorized' });

      const { clientName, clientEmail, amount, frequency, nextSendDate, description } = req.body;

      if (!clientName || !amount || !frequency || !nextSendDate) {
        return res.status(400).json({ error: 'Missing required scheduling information.' });
      }

      const result = await db.insert(scheduledInvoices)
        .values({
          userId: dbUser.id,
          clientName,
          clientEmail: clientEmail || null,
          amount: parseFloat(amount),
          frequency,
          nextSendDate,
          status: 'active',
          description: description || null,
        })
        .returning();

      res.json(result[0]);
    } catch (error: any) {
      console.error('Invoice scheduling failed:', error);
      res.status(500).json({ error: 'Failed to schedule invoice' });
    }
  });

  app.delete('/api/scheduled/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!dbUser) return res.status(401).json({ error: 'Unauthorized' });

      const scheduledId = parseInt(req.params.id);
      if (isNaN(scheduledId)) return res.status(400).json({ error: 'Invalid ID' });

      await db.delete(scheduledInvoices)
        .where(and(
          eq(scheduledInvoices.id, scheduledId),
          eq(scheduledInvoices.userId, dbUser.id)
        ));

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to delete scheduled invoice' });
    }
  });

  // Reports and Financial Summary with Tax Estimation & Anomalies
  app.get('/api/reports/summary', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!dbUser) return res.status(401).json({ error: 'Unauthorized' });

      // Retrieve all user invoices
      const userInvoices = await db.select()
        .from(invoices)
        .where(eq(invoices.userId, dbUser.id));

      let totalIncome = 0;
      let totalExpenses = 0;

      // Expense category aggregates
      const categoryMap: Record<string, number> = {};
      const monthlyDataMap: Record<string, { income: number; expense: number }> = {};
      const anomalyList: any[] = [];

      for (const inv of userInvoices) {
        const amt = inv.totalAmount;
        const month = inv.issueDate.substring(0, 7); // YYYY-MM

        if (!monthlyDataMap[month]) {
          monthlyDataMap[month] = { income: 0, expense: 0 };
        }

        if (inv.type === 'income') {
          totalIncome += amt;
          monthlyDataMap[month].income += amt;
        } else {
          totalExpenses += amt;
          monthlyDataMap[month].expense += amt;
          categoryMap[inv.category] = (categoryMap[inv.category] || 0) + amt;
        }

        if (inv.anomalyFlags) {
          anomalyList.push({
            invoiceId: inv.id,
            vendorName: inv.vendorName,
            totalAmount: inv.totalAmount,
            flags: inv.anomalyFlags.split(','),
            issueDate: inv.issueDate,
          });
        }
      }

      // Net Income
      const netIncome = totalIncome - totalExpenses;

      // Tax Estimation (using user profile custom rate)
      const taxRateUsed = dbUser.taxRate || 15.0;
      const estimatedTax = netIncome > 0 ? netIncome * (taxRateUsed / 100) : 0;

      // Prepare Category Breakdown
      const categoryBreakdown = Object.entries(categoryMap).map(([category, amount]) => ({
        category,
        amount,
        percentage: totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0,
      }));

      // Sort category breakdown descending
      categoryBreakdown.sort((a, b) => b.amount - a.amount);

      // Prepare Monthly Trends (past 6 months / sorted)
      const monthlySummary = Object.entries(monthlyDataMap)
        .map(([month, data]) => ({
          month,
          income: data.income,
          expense: data.expense,
        }))
        .sort((a, b) => a.month.localeCompare(b.month))
        .slice(-6); // last 6 months

      res.json({
        totalIncome,
        totalExpenses,
        netIncome,
        estimatedTax,
        taxRateUsed,
        categoryBreakdown,
        monthlySummary,
        anomalies: anomalyList,
      });
    } catch (error: any) {
      console.error('Financial reports failed:', error);
      res.status(500).json({ error: 'Failed to compile financial reports' });
    }
  });

  // --- VITE MIDDLEWARE CONFIGURATION ---

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { port: 0 } // Auto-select available port for HMR to avoid conflicts
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // Serve client-side index.html for all other routes (SPA fallback)
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Invoice & Finance Agent server running on http://localhost:${PORT}`);
  });
}

startServer();
