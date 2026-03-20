import { useEffect, useRef, useState, useTransition } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  buildDatedFileName,
  buildTextReport,
  formatMoney,
  normalizeCurrencyCode,
  parsePositiveAmount,
  parseTolerance,
} from "./reporting";
import { demoWorkspace } from "./sample-data";
import type { MatchRequest, MatchResponse, SaveRequest, StoredWorkspace } from "./types";

const STORAGE_KEY = "invoice-matcher-tauri:v1";

const defaultWorkspace: StoredWorkspace = {
  version: 1,
  invoices: [],
  target: "",
  tolerance: "0.01",
  currency: "AUD",
  maxResults: 200,
};

function loadWorkspace(): StoredWorkspace {
  if (typeof window === "undefined") {
    return defaultWorkspace;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return defaultWorkspace;
    }

    const parsed = JSON.parse(raw) as Partial<StoredWorkspace>;
    if (parsed.version !== 1 || !Array.isArray(parsed.invoices)) {
      return defaultWorkspace;
    }

    return {
      version: 1,
      invoices: parsed.invoices.filter((value) => Number.isFinite(value) && value > 0),
      target: typeof parsed.target === "string" ? parsed.target : "",
      tolerance: typeof parsed.tolerance === "string" ? parsed.tolerance : "0.01",
      currency: typeof parsed.currency === "string" ? parsed.currency : "AUD",
      maxResults:
        typeof parsed.maxResults === "number" && parsed.maxResults > 0
          ? parsed.maxResults
          : 200,
    };
  } catch {
    return defaultWorkspace;
  }
}

export default function App() {
  const [workspace, setWorkspace] = useState<StoredWorkspace>(loadWorkspace);
  const [invoiceInput, setInvoiceInput] = useState("");
  const [selectedInvoiceIndex, setSelectedInvoiceIndex] = useState<number | null>(null);
  const [result, setResult] = useState<MatchResponse | null>(null);
  const [generatedAt, setGeneratedAt] = useState("");
  const [status, setStatus] = useState("Nhập dữ liệu hóa đơn rồi bấm tìm kiếm tổ hợp khớp.");
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isPending, startTransition] = useTransition();
  const invoiceScrollRef = useRef<HTMLDivElement | null>(null);
  const previousInvoiceCountRef = useRef(workspace.invoices.length);

  const totalInvoices = workspace.invoices.reduce((sum, value) => sum + value, 0);
  const normalizedCurrency = normalizeCurrencyCode(workspace.currency);
  const reportPreview = result ? buildTextReport(result, generatedAt || new Date().toLocaleString()) : "";
  const resultStatus = error ?? (isSearching ? "Đang tính toán... vui lòng đợi..." : status);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
  }, [workspace]);

  useEffect(() => {
    if (selectedInvoiceIndex !== null && selectedInvoiceIndex >= workspace.invoices.length) {
      setSelectedInvoiceIndex(null);
    }
  }, [selectedInvoiceIndex, workspace.invoices.length]);

  useEffect(() => {
    const previousCount = previousInvoiceCountRef.current;
    previousInvoiceCountRef.current = workspace.invoices.length;

    if (workspace.invoices.length <= previousCount) {
      return;
    }

    const scrollElement = invoiceScrollRef.current;
    if (!scrollElement) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      scrollElement.scrollTop = scrollElement.scrollHeight;
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [workspace.invoices.length]);

  function formatInvoiceAmount(amount: number): string {
    return `${amount.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${normalizedCurrency}`;
  }

  function formatMatchInvoiceNumbers(invoiceNumbers: number[]): string {
    return invoiceNumbers.join(", ");
  }

  function addInvoice() {
    const amount = parsePositiveAmount(invoiceInput);
    if (amount === null) {
      setError("Vui lòng nhập số tiền hóa đơn hợp lệ, lớn hơn 0.");
      return;
    }

    setWorkspace((current) => ({
      ...current,
      invoices: [...current.invoices, amount],
    }));
    setSelectedInvoiceIndex(workspace.invoices.length);
    setInvoiceInput("");
    setError(null);
    setStatus(`Đã thêm hóa đơn ${formatInvoiceAmount(amount)}.`);
  }

  function deleteSelectedInvoice() {
    if (selectedInvoiceIndex === null) {
      setError("Hãy chọn một dòng hóa đơn để xóa.");
      return;
    }

    setWorkspace((current) => ({
      ...current,
      invoices: current.invoices.filter((_, index) => index !== selectedInvoiceIndex),
    }));
    setSelectedInvoiceIndex(null);
    setError(null);
    setStatus(`Đã xóa hóa đơn #${selectedInvoiceIndex + 1}.`);
  }

  function clearWorkspace() {
    setWorkspace(defaultWorkspace);
    setInvoiceInput("");
    setSelectedInvoiceIndex(null);
    setResult(null);
    setGeneratedAt("");
    setError(null);
    setStatus("Danh sách hóa đơn đã được làm trống.");
  }

  function loadDemo() {
    setWorkspace(demoWorkspace);
    setSelectedInvoiceIndex(null);
    setResult(null);
    setGeneratedAt("");
    setError(null);
    setStatus("Đã nạp dữ liệu mẫu từ ảnh legacy (#24-#44 hiển thị trong ảnh).");
  }

  async function handleSearch() {
    if (workspace.invoices.length === 0) {
      setError("Danh sách hóa đơn đang trống.");
      return;
    }

    const target = parsePositiveAmount(workspace.target);
    if (target === null) {
      setError("Số tiền thanh toán phải là số hợp lệ, lớn hơn 0.");
      return;
    }

    const tolerance = parseTolerance(workspace.tolerance);
    if (tolerance === null) {
      setError("Tolerance phải lớn hơn hoặc bằng 0.");
      return;
    }

    const request: MatchRequest = {
      invoices: workspace.invoices,
      target,
      tolerance,
      currency: normalizedCurrency,
      maxResults: workspace.maxResults,
    };

    setIsSearching(true);
    setError(null);
    setStatus("Đang tính toán... vui lòng đợi...");

    try {
      const response = await invoke<MatchResponse>("calculate_matches", { request });
      const timestamp = new Date().toLocaleString();

      startTransition(() => {
        setResult(response);
        setGeneratedAt(timestamp);
      });

      if (response.summary.matchCount === 0) {
        setStatus("Không tìm thấy tổ hợp nào khớp.");
      } else if (response.summary.truncated) {
        setStatus(
          `Tìm thấy ${response.summary.matchCount} tổ hợp và đã giới hạn tại ${response.summary.maxResults} kết quả.`,
        );
      } else {
        setStatus(`Tìm thấy ${response.summary.matchCount} tổ hợp khớp.`);
      }
    } catch (commandError) {
      setError(
        commandError instanceof Error ? commandError.message : "Lệnh Rust gặp lỗi ngoài dự kiến.",
      );
    } finally {
      setIsSearching(false);
    }
  }

  async function saveWorkspaceJson() {
    if (workspace.invoices.length === 0) {
      setError("Chưa có dữ liệu hóa đơn để lưu JSON.");
      return;
    }

    const request: SaveRequest = {
      defaultFileName: buildDatedFileName("invoice-workspace", "json"),
      extension: "json",
      content: JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          invoices: workspace.invoices,
          target: workspace.target,
          tolerance: workspace.tolerance,
          currency: normalizedCurrency,
          maxResults: workspace.maxResults,
        },
        null,
        2,
      ),
    };

    try {
      const savedPath = await invoke<string | null>("save_export", { request });
      setError(null);
      setStatus(savedPath ? `Đã lưu file JSON tại ${savedPath}.` : "Đã hủy lưu file JSON.");
    } catch (commandError) {
      setError(
        commandError instanceof Error ? commandError.message : "Không thể lưu file JSON.",
      );
    }
  }

  async function exportResultText() {
    if (!result) {
      setError("Chưa có kết quả đối soát để xuất file TXT.");
      return;
    }

    const request: SaveRequest = {
      defaultFileName: buildDatedFileName("invoice-match-results", "txt"),
      extension: "txt",
      content: reportPreview,
    };

    try {
      const savedPath = await invoke<string | null>("save_export", { request });
      setError(null);
      setStatus(savedPath ? `Đã xuất kết quả sang ${savedPath}.` : "Đã hủy xuất file TXT.");
    } catch (commandError) {
      setError(
        commandError instanceof Error ? commandError.message : "Không thể xuất file kết quả.",
      );
    }
  }

  return (
    <div className="app-shell legacy-theme">
      <header className="app-topbar">
        <div className="app-title">
          <span className="title-mark">◎</span>
          <span>INVOICE PAYMENT MATCHER</span>
        </div>
      </header>

      <main className="desktop-layout">
        <section className="tool-panel left-panel">
          <div className="panel-head">
            <h2>📋 Nhập dữ liệu hóa đơn</h2>
            <button className="text-link" type="button" onClick={loadDemo}>
              Nạp mẫu
            </button>
          </div>

          <div className="entry-row">
            <label htmlFor="invoice-amount">Số tiền:</label>
            <input
              id="invoice-amount"
              value={invoiceInput}
              onChange={(event) => setInvoiceInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  addInvoice();
                }
              }}
              placeholder="1500.50"
              inputMode="decimal"
            />
            <button className="btn btn-add" type="button" onClick={addInvoice}>
              + Thêm
            </button>
          </div>

          <div className="invoice-box">
            <div ref={invoiceScrollRef} className="invoice-scroll" role="listbox" aria-label="Danh sách hóa đơn">
              {workspace.invoices.length > 0 ? (
                workspace.invoices.map((invoice, index) => (
                  <button
                    className={`invoice-item${selectedInvoiceIndex === index ? " selected" : ""}`}
                    key={`${invoice}-${index}`}
                    type="button"
                    onClick={() => setSelectedInvoiceIndex(index)}
                  >
                    <span>#{String(index + 1).padStart(2, "0")} |</span>
                    <span>{formatInvoiceAmount(invoice)}</span>
                  </button>
                ))
              ) : (
                <div className="invoice-placeholder">Chưa có hóa đơn nào trong danh sách.</div>
              )}
            </div>
            <div className="invoice-footer">
              <div className="invoice-divider">--------------------------------</div>
              <div className="invoice-total">
                <span>TỔNG CỘNG:</span>
                <strong>{formatInvoiceAmount(totalInvoices)}</strong>
              </div>
            </div>
          </div>

          <div className="button-row triple">
            <button className="btn btn-danger" type="button" onClick={deleteSelectedInvoice}>
              Xóa Dòng
            </button>
            <button className="btn btn-muted" type="button" onClick={clearWorkspace}>
              Reset
            </button>
            <button className="btn btn-purple" type="button" onClick={saveWorkspaceJson}>
              Lưu Json
            </button>
          </div>

          <div className="payment-box">
            <div className="payment-label">SỐ TIỀN THANH TOÁN (PAYMENT NEEDED):</div>
            <input
              className="payment-input"
              value={workspace.target}
              onChange={(event) =>
                setWorkspace((current) => ({ ...current, target: event.target.value }))
              }
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  handleSearch();
                }
              }}
              placeholder="30503.70"
              inputMode="decimal"
            />
          </div>

          <details className="advanced-panel">
            <summary>Tùy chọn nâng cao</summary>
            <div className="advanced-grid">
              <label>
                <span>Tiền tệ</span>
                <input
                  value={workspace.currency}
                  onChange={(event) =>
                    setWorkspace((current) => ({ ...current, currency: event.target.value }))
                  }
                  maxLength={3}
                />
              </label>
              <label>
                <span>Sai số</span>
                <input
                  value={workspace.tolerance}
                  onChange={(event) =>
                    setWorkspace((current) => ({ ...current, tolerance: event.target.value }))
                  }
                  inputMode="decimal"
                />
              </label>
              <label>
                <span>KQ Tối Đa</span>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  step={1}
                  value={workspace.maxResults}
                  onChange={(event) => {
                    const next = Number.parseInt(event.target.value, 10);
                    setWorkspace((current) => ({
                      ...current,
                      maxResults: Number.isFinite(next) && next > 0 ? next : 1,
                    }));
                  }}
                />
              </label>
            </div>
          </details>

          <button className="btn btn-search" type="button" disabled={isSearching} onClick={handleSearch}>
            {isSearching ? "ĐANG TÌM KIẾM..." : "TÌM KIẾM TỔ HỢP KHỚP"}
          </button>
        </section>

        <section className="tool-panel right-panel">
          <div className="panel-head">
            <h2>☑ Kết quả đối soát</h2>
            <div className="panel-meta">
              <div className="invoice-count">
                <span>Tổng HĐ:</span>
                <strong>{workspace.invoices.length}</strong>
              </div>
              {result ? (
                <div className="result-summary">
                  <span>{result.summary.matchCount} tổ hợp</span>
                  <strong>{formatMoney(result.summary.target, result.summary.currency)}</strong>
                </div>
              ) : null}
            </div>
          </div>

          <div className="result-box">
            <div className={`result-status${error ? " error" : ""}`}>{resultStatus}</div>
            {result && result.matches.length > 0 ? (
              <div className="result-grid" role="list" aria-label="Danh sách tổ hợp khớp">
                {result.matches.map((match, index) => (
                  <article
                    className="result-card"
                    key={`${match.invoiceNumbers.join("-")}-${index}`}
                    role="listitem"
                  >
                    <div className="result-card-head">
                      <span className="result-card-title">Tổ hợp {index + 1}</span>
                      <span className="result-card-head-label">Số HĐ:</span>
                      <span className="result-card-value result-card-invoices">
                        {formatMatchInvoiceNumbers(match.invoiceNumbers)}
                      </span>
                    </div>
                    <div className="result-card-row">
                      <span className="result-card-label">Chi tiết tổ hợp:</span>
                      <div className="result-ledger-grid" role="list" aria-label={`Chi tiết tổ hợp ${index + 1}`}>
                        {match.invoiceNumbers.map((invoiceNumber, entryIndex) => (
                          <div
                            className="result-ledger-item"
                            key={`${invoiceNumber}-${match.invoiceAmounts[entryIndex]}-${entryIndex}`}
                            role="listitem"
                          >
                            <span className="result-ledger-number">
                              #{String(invoiceNumber).padStart(2, "0")}
                            </span>
                            <span className="result-ledger-separator">|</span>
                            <span className="result-ledger-amount">
                              {formatMoney(match.invoiceAmounts[entryIndex], result.summary.currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="result-card-total">
                      <span>Tổng cộng:</span>
                      <strong>{formatMoney(match.total, result.summary.currency)}</strong>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="result-empty">
                {result
                  ? "Không có tổ hợp khớp để hiển thị."
                  : "Kết quả chi tiết sẽ hiển thị tại đây sau khi chạy đối soát."}
              </div>
            )}
          </div>

          <button className="btn btn-export" type="button" onClick={exportResultText}>
            Xuất kết quả sang File (.txt)
          </button>

          {isPending ? <div className="pending-note">Đang làm mới khung kết quả...</div> : null}
        </section>
      </main>
    </div>
  );
}










