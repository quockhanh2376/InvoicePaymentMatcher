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
    return 0.01;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency,
      currencyDisplay: "code",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("vi-VN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${currency}`;
  }
}

export function buildTextReport(result: MatchResponse, generatedAt: string): string {
  const { summary, matches } = result;
  const lines: string[] = [
    "INVOICE PAYMENT MATCHER",
    "============================================================",
    `Thời điểm tạo báo cáo: ${generatedAt}`,
    `Số lượng hóa đơn: ${summary.invoiceCount}`,
    `Tổng tiền hóa đơn: ${formatMoney(summary.invoiceTotal, summary.currency)}`,
    `Số tiền cần khớp: ${formatMoney(summary.target, summary.currency)}`,
    `Sai số cho phép: ${summary.tolerance.toFixed(2)}`,
    `Số tổ hợp tìm thấy: ${summary.matchCount}`,
    "============================================================",
    "",
  ];

  if (summary.truncated) {
    lines.push(
      `Danh sách kết quả đã được giới hạn ở ${summary.maxResults} tổ hợp để giữ ứng dụng ổn định.`,
      "",
    );
  }

  if (matches.length === 0) {
    lines.push("Không tìm thấy tổ hợp nào khớp.");
    return lines.join("\n");
  }

  matches.forEach((match, index) => {
    lines.push(`Tổ hợp ${index + 1}`);
    lines.push(`Số hóa đơn: ${match.invoiceNumbers.join(", ")}`);
    lines.push(
      `Chi tiết số tiền: ${match.invoiceAmounts
        .map((amount) => formatMoney(amount, summary.currency))
        .join(" + ")}`,
    );
    lines.push(`Tổng cộng: ${formatMoney(match.total, summary.currency)}`);
    lines.push("----------------------------------------");
  });

  return lines.join("\n");
}

export function buildDatedFileName(prefix: string, extension: string): string {
  const date = new Date().toISOString().slice(0, 10);
  return `${prefix}-${date}.${extension}`;
}
