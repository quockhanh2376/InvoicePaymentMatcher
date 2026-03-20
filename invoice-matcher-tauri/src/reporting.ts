import type { MatchResponse } from "./types";

export function normalizeCurrencyCode(value: string): string {
  const code = value.trim().toUpperCase();
  return code.length >= 3 ? code.slice(0, 3) : "AUD";
}

export function parsePositiveAmount(value: string): number | null {
  const normalized = value.replace(/,/g, "").trim();
  if (!normalized) {
    return null;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function parseTolerance(value: string): number | null {
  const normalized = value.replace(/,/g, "").trim();
  if (!normalized) {
    return 0;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function formatMoney(amount: number, currency: string): string {
  return `${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${normalizeCurrencyCode(currency)}`;
}

export function buildTextReport(result: MatchResponse, generatedAt: string): string {
  const { summary, matches } = result;
  const lines: string[] = [
    "INVOICE PAYMENT MATCHER",
    "============================================================",
    `Generated At: ${generatedAt}`,
    `Invoice Count: ${summary.invoiceCount}`,
    `Invoice Total: ${formatMoney(summary.invoiceTotal, summary.currency)}`,
    `Target Amount: ${formatMoney(summary.target, summary.currency)}`,
    `Tolerance: ${summary.tolerance.toFixed(2)}`,
    `Matches Found: ${summary.matchCount}`,
    "============================================================",
    "",
  ];

  if (summary.truncated) {
    lines.push(
      `The result list has been limited to ${summary.maxResults} matches to keep the app stable.`,
      "",
    );
  }

  if (matches.length === 0) {
    lines.push("No matching combinations were found.");
    return lines.join("\n");
  }

  matches.forEach((match, index) => {
    lines.push(`Match ${index + 1}`);
    lines.push(`Invoice Numbers: ${match.invoiceNumbers.join(", ")}`);
    lines.push(
      `Amount Details: ${match.invoiceAmounts
        .map((amount) => formatMoney(amount, summary.currency))
        .join(" + ")}`,
    );
    lines.push(`Total: ${formatMoney(match.total, summary.currency)}`);
    lines.push("----------------------------------------");
  });

  return lines.join("\n");
}

export function buildDatedFileName(prefix: string, extension: string): string {
  const date = new Date().toISOString().slice(0, 10);
  return `${prefix}-${date}.${extension}`;
}


