export type InvoiceRecord = {
  invoiceNumber: string;
  amount: number;
};

export type InvoiceMatch = {
  invoiceNumbers: string[];
  invoiceAmounts: number[];
  total: number;
};

export type MatchSummary = {
  invoiceCount: number;
  invoiceTotal: number;
  target: number;
  tolerance: number;
  currency: string;
  matchCount: number;
  maxResults: number;
  truncated: boolean;
};

export type MatchRequest = {
  invoices: InvoiceRecord[];
  target: number;
  tolerance: number;
  currency: string;
  maxResults: number;
};

export type MatchResponse = {
  summary: MatchSummary;
  matches: InvoiceMatch[];
};

export type SaveRequest = {
  defaultFileName: string;
  extension: string;
  content: string;
};

export type StoredWorkspace = {
  version: 2;
  invoices: InvoiceRecord[];
  target: string;
  tolerance: string;
  currency: string;
  maxResults: number;
};
