import { GoogleGenAI, Type } from '@google/genai';

// Initialize the Google Gen AI Client on the server side
// with mandatory telemetry headers.
export const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is required');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

export interface ExtractedInvoice {
  vendorName: string;
  invoiceNumber: string | null;
  issueDate: string;
  dueDate: string | null;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  category: string;
  anomalyFlags: string[];
}

export async function parseInvoiceWithAI(
  base64Data: string,
  mimeType: string
): Promise<ExtractedInvoice> {
  const ai = getGeminiClient();

  const imagePart = {
    inlineData: {
      data: base64Data,
      mimeType: mimeType,
    },
  };

  const prompt = `Analyze this receipt, bill, or invoice. Perform high-accuracy OCR to extract all transaction details. 
Assess the document for anomalies (e.g. issues with date formats, mismatches in calculations where subtotal + tax != total, future-dated documents, or unusually high amounts) and flag them.
Provide the output in structured JSON matching the requested schema.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash',
    contents: [imagePart, prompt],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          vendorName: {
            type: Type.STRING,
            description: 'The name of the vendor, merchant, or supplier.',
          },
          invoiceNumber: {
            type: Type.STRING,
            description: 'The invoice or receipt number. Null if not found.',
          },
          issueDate: {
            type: Type.STRING,
            description: 'The issue or purchase date in YYYY-MM-DD format.',
          },
          dueDate: {
            type: Type.STRING,
            description: 'The due date in YYYY-MM-DD format. Null if not specified.',
          },
          subtotal: {
            type: Type.NUMBER,
            description: 'The subtotal before taxes and fees.',
          },
          taxAmount: {
            type: Type.NUMBER,
            description: 'The tax amount. Use 0 if not specified.',
          },
          totalAmount: {
            type: Type.NUMBER,
            description: 'The final total amount after taxes and fees.',
          },
          currency: {
            type: Type.STRING,
            description: 'The currency code (e.g., USD, EUR, GBP).',
          },
          category: {
            type: Type.STRING,
            description: 'Classify into: "Travel", "Meals", "Office Supplies", "Software", "Rent", "Consulting", "Sales", or "Other".',
          },
          anomalyFlags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Any anomalies identified. Allowed flags: "FUTURE_DATE", "PAST_DUE", "TAX_MISMATCH", "MISSING_MANDATORY_INFO", "HIGH_EXPENSE". Empty list if normal.',
          },
        },
        required: [
          'vendorName',
          'issueDate',
          'subtotal',
          'taxAmount',
          'totalAmount',
          'currency',
          'category',
          'anomalyFlags',
        ],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini failed to return text content.');
  }

  try {
    return JSON.parse(text) as ExtractedInvoice;
  } catch (err) {
    console.error('Error parsing Gemini JSON response:', text);
    throw new Error('Failed to parse invoice structure from AI response.', { cause: err });
  }
}
