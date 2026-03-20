export type InvoiceMatch = {
  invoiceNumbers: number[];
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
  invoices: number[];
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
  version: 1;
  invoices: number[];
  target: string;
  tolerance: string;
  currency: string;
  maxResults: number;
};
