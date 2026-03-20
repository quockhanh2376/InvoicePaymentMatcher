import { parsePositiveAmount } from "./reporting";
import type { InvoiceRecord } from "./types";

export type CsvImportResult = {
  invoices: InvoiceRecord[];
  skippedRows: number;
};

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [[]];
  let currentValue = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (character === '"') {
      if (inQuotes && text[index + 1] === '"') {
        currentValue += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (character === "," && !inQuotes) {
      rows[rows.length - 1].push(currentValue);
      currentValue = "";
      continue;
    }

    if ((character === "\n" || character === "\r") && !inQuotes) {
      if (character === "\r" && text[index + 1] === "\n") {
        index += 1;
      }
      rows[rows.length - 1].push(currentValue);
      currentValue = "";
      rows.push([]);
      continue;
    }

    currentValue += character;
  }

  rows[rows.length - 1].push(currentValue);

  return rows.filter(
    (row, index) => !(index === rows.length - 1 && row.length === 1 && row[0] === ""),
  );
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function parseAmountValue(value: string): number | null {
  let normalized = value.replace(/[^\d,().-]/g, "").trim();
  if (!normalized) {
    return null;
  }

  if (normalized.includes("(") && normalized.includes(")")) {
    normalized = `-${normalized.replace(/[()]/g, "")}`;
  }

  const lastComma = normalized.lastIndexOf(",");
  const lastDot = normalized.lastIndexOf(".");

  if (lastComma !== -1 && lastDot !== -1) {
    normalized =
      lastComma > lastDot
        ? normalized.replace(/\./g, "").replace(",", ".")
        : normalized.replace(/,/g, "");
  } else if (lastComma !== -1 && lastDot === -1) {
    const commaOccurrences = normalized.match(/,/g)?.length ?? 0;
    const fractionalDigits = normalized.split(",")[1]?.length ?? 0;
    normalized =
      commaOccurrences === 1 && fractionalDigits > 0 && fractionalDigits <= 2
        ? normalized.replace(",", ".")
        : normalized.replace(/,/g, "");
  }

  return parsePositiveAmount(normalized);
}

export function parseInvoiceCsv(text: string): CsvImportResult {
  const rows = parseCsvRows(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) {
    throw new Error("The CSV file is empty or does not contain data rows.");
  }

  const headers = rows[0].map(normalizeHeader);
  const invoiceNumberIndex = headers.findIndex((header) => header === "invoicenumber");
  const amountIndex = headers.findIndex((header) => header === "invoiceamountdue");

  if (invoiceNumberIndex < 0 || amountIndex < 0) {
    throw new Error('The CSV file must contain "invoice number" and "InvoiceAmountDue" columns.');
  }

  const invoices: InvoiceRecord[] = [];
  let skippedRows = 0;

  rows.slice(1).forEach((row) => {
    if (row.every((value) => !value.trim())) {
      return;
    }

    const invoiceNumber = row[invoiceNumberIndex]?.trim() ?? "";
    const amount = parseAmountValue(row[amountIndex] ?? "");

    if (!invoiceNumber || amount === null) {
      skippedRows += 1;
      return;
    }

    invoices.push({ invoiceNumber, amount });
  });

  if (invoices.length === 0) {
    throw new Error("No valid invoice rows were found for import.");
  }

  return { invoices, skippedRows };
}

export function buildNextManualInvoiceNumber(invoices: InvoiceRecord[]): string {
  const numericInvoiceNumbers = invoices
    .map((invoice) => invoice.invoiceNumber.trim())
    .filter((invoiceNumber) => /^\d+$/.test(invoiceNumber))
    .map((invoiceNumber) => Number(invoiceNumber));

  if (numericInvoiceNumbers.length === 0) {
    return `MANUAL-${invoices.length + 1}`;
  }

  return String(Math.max(...numericInvoiceNumbers) + 1);
}
