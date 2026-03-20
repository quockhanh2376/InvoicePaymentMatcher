import { type ChangeEvent, useEffect, useRef, useState, useTransition } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  buildDatedFileName,
  buildTextReport,
  formatMoney,
  normalizeCurrencyCode,
  parsePositiveAmount,
  parseTolerance,
} from "./reporting";
import { buildNextManualInvoiceNumber, parseInvoiceCsv } from "./csv-import";
import { demoWorkspace } from "./sample-data";
import type {
  InvoiceRecord,
  MatchRequest,
  MatchResponse,
  SaveRequest,
  StoredWorkspace,
} from "./types";

const STORAGE_KEY = "invoice-matcher-tauri:v1";

const defaultWorkspace: StoredWorkspace = {
  version: 2,
  invoices: [],
  target: "",
  tolerance: "",
  currency: "AUD",
  maxResults: 100,
};

type RawWorkspace = {
  version?: number;
  invoices?: unknown;
  target?: unknown;
  tolerance?: unknown;
  currency?: unknown;
  maxResults?: unknown;
};

function normalizeInvoiceRecord(value: unknown): InvoiceRecord | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as Partial<InvoiceRecord>;
  if (typeof candidate.invoiceNumber !== "string" || !candidate.invoiceNumber.trim()) {
    return null;
  }
  if (
    typeof candidate.amount !== "number" ||
    !Number.isFinite(candidate.amount) ||
    candidate.amount <= 0
  ) {
    return null;
  }

  return {
    invoiceNumber: candidate.invoiceNumber.trim(),
    amount: candidate.amount,
  };
}

function migrateLegacyInvoices(value: unknown): InvoiceRecord[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((amount): amount is number => typeof amount === "number" && Number.isFinite(amount) && amount > 0)
    .map((amount, index) => ({
      invoiceNumber: String(index + 1),
      amount,
    }));
}

function loadWorkspace(): StoredWorkspace {
  if (typeof window === "undefined") {
    return defaultWorkspace;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return defaultWorkspace;
    }

    const parsed = JSON.parse(raw) as RawWorkspace;
    const target = typeof parsed.target === "string" ? parsed.target : "";
    const hasSavedInvoices = Array.isArray(parsed.invoices) && parsed.invoices.length > 0;
    const currency = typeof parsed.currency === "string" ? parsed.currency : "AUD";
    const legacyDefaultSettings =
      !hasSavedInvoices &&
      !target &&
      currency === "AUD" &&
      parsed.tolerance === "0.01" &&
      parsed.maxResults === 200;
    const tolerance = legacyDefaultSettings
      ? ""
      : typeof parsed.tolerance === "string"
        ? parsed.tolerance
        : "";
    const maxResults = legacyDefaultSettings
      ? 100
      : typeof parsed.maxResults === "number" && parsed.maxResults > 0
        ? parsed.maxResults
        : 100;

    if (parsed.version === 2) {
      const invoices = Array.isArray(parsed.invoices)
        ? parsed.invoices
            .map(normalizeInvoiceRecord)
            .filter((invoice): invoice is InvoiceRecord => invoice !== null)
        : [];

      return {
        version: 2,
        invoices,
        target,
        tolerance,
        currency,
        maxResults,
      };
    }

    return {
      version: 2,
      invoices: migrateLegacyInvoices(parsed.invoices),
      target,
      tolerance,
      currency,
      maxResults,
    };
  } catch {
    return defaultWorkspace;
  }
}

function formatDisplayInvoiceNumber(invoiceNumber: string): string {
  const normalized = invoiceNumber.trim();
  if (!normalized) {
    return "N/A";
  }
  if (normalized.startsWith("#")) {
    return normalized;
  }
  return /^\d+$/.test(normalized) ? `#${normalized}` : normalized;
}

function formatTimestamp(date: Date): string {
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function App() {
  const [workspace, setWorkspace] = useState<StoredWorkspace>(loadWorkspace);
  const [invoiceInput, setInvoiceInput] = useState("");
  const [selectedInvoiceIndexes, setSelectedInvoiceIndexes] = useState<number[]>([]);
  const [result, setResult] = useState<MatchResponse | null>(null);
  const [generatedAt, setGeneratedAt] = useState("");
  const [status, setStatus] = useState("Enter invoice data, then click Search Matches.");
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isPending, startTransition] = useTransition();
  const invoiceScrollRef = useRef<HTMLDivElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const previousInvoiceCountRef = useRef(workspace.invoices.length);

  const totalInvoices = workspace.invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
  const normalizedCurrency = normalizeCurrencyCode(workspace.currency);
  const reportPreview = result ? buildTextReport(result, generatedAt || formatTimestamp(new Date())) : "";
  const resultStatus = error ?? (isSearching ? "Calculating... please wait..." : status);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
  }, [workspace]);

  useEffect(() => {
    setSelectedInvoiceIndexes((current) =>
      current.filter((index) => index >= 0 && index < workspace.invoices.length),
    );
  }, [workspace.invoices.length]);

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
    return formatMoney(amount, normalizedCurrency);
  }

  function formatMatchInvoiceNumbers(invoiceNumbers: string[]): string {
    return invoiceNumbers.map(formatDisplayInvoiceNumber).join(", ");
  }

  function toggleInvoiceSelection(index: number) {
    setSelectedInvoiceIndexes((current) =>
      current.includes(index)
        ? current.filter((value) => value !== index)
        : [...current, index].sort((left, right) => left - right),
    );
    setError(null);
  }

  function addInvoice() {
    const amount = parsePositiveAmount(invoiceInput);
    if (amount === null) {
      setError("Please enter a valid invoice amount greater than 0.");
      return;
    }

    const invoiceNumber = buildNextManualInvoiceNumber(workspace.invoices);

    setWorkspace((current) => ({
      ...current,
      invoices: [...current.invoices, { invoiceNumber, amount }],
    }));
    setSelectedInvoiceIndexes([workspace.invoices.length]);
    setInvoiceInput("");
    setError(null);
    setStatus(`Added invoice ${formatDisplayInvoiceNumber(invoiceNumber)} - ${formatInvoiceAmount(amount)}.`);
  }

  async function handleImportCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const content = await file.text();
      const imported = parseInvoiceCsv(content);

      setWorkspace((current) => ({
        ...current,
        invoices: [...current.invoices, ...imported.invoices],
      }));
      setSelectedInvoiceIndexes([]);
      setResult(null);
      setGeneratedAt("");
      setError(null);
      setStatus(
        imported.skippedRows > 0
          ? `Imported ${imported.invoices.length} invoices from ${file.name}; skipped ${imported.skippedRows} invalid row(s).`
          : `Imported ${imported.invoices.length} invoices from ${file.name}.`,
      );
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Could not import the CSV file.");
    } finally {
      event.target.value = "";
    }
  }

  function openImportDialog() {
    importInputRef.current?.click();
  }

  function deleteSelectedInvoice() {
    if (selectedInvoiceIndexes.length === 0) {
      setError("Select at least one invoice row to delete.");
      return;
    }

    const indexesToDelete = new Set(selectedInvoiceIndexes);
    const deletedCount = selectedInvoiceIndexes.length;

    setWorkspace((current) => ({
      ...current,
      invoices: current.invoices.filter((_, index) => !indexesToDelete.has(index)),
    }));
    setSelectedInvoiceIndexes([]);
    setError(null);
    setStatus(
      deletedCount === 1
        ? "Deleted 1 selected invoice."
        : `Deleted ${deletedCount} selected invoices.`,
    );
  }

  function clearWorkspace() {
    setWorkspace(defaultWorkspace);
    setInvoiceInput("");
    setSelectedInvoiceIndexes([]);
    setResult(null);
    setGeneratedAt("");
    setError(null);
    setStatus("The invoice list has been cleared.");
  }

  function loadDemo() {
    setWorkspace(demoWorkspace);
    setSelectedInvoiceIndexes([]);
    setResult(null);
    setGeneratedAt("");
    setError(null);
    setStatus("Loaded sample data from the legacy screenshot (#24-#44 visible in the image).");
  }

  async function handleSearch() {
    if (workspace.invoices.length === 0) {
      setError("The invoice list is empty.");
      return;
    }

    const target = parsePositiveAmount(workspace.target);
    if (target === null) {
      setError("Payment amount must be a valid number greater than 0.");
      return;
    }

    const tolerance = parseTolerance(workspace.tolerance);
    if (tolerance === null) {
      setError("Tolerance must be a valid number greater than or equal to 0.");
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
    setStatus("Calculating... please wait...");

    try {
      const response = await invoke<MatchResponse>("calculate_matches", { request });
      const timestamp = formatTimestamp(new Date());

      startTransition(() => {
        setResult(response);
        setGeneratedAt(timestamp);
      });

      if (response.summary.matchCount === 0) {
        setStatus("No matching combinations were found.");
      } else if (response.summary.truncated) {
        setStatus(
          `Found ${response.summary.matchCount} matching combinations, limited to ${response.summary.maxResults} results.`,
        );
      } else {
        setStatus(`Found ${response.summary.matchCount} matching combinations.`);
      }
    } catch (commandError) {
      setError(
        commandError instanceof Error ? commandError.message : "The Rust command failed unexpectedly.",
      );
    } finally {
      setIsSearching(false);
    }
  }

  async function exportResultText() {
    if (!result) {
      setError("No match results are available for TXT export.");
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
      setStatus(savedPath ? `Exported results to ${savedPath}.` : "TXT export was cancelled.");
    } catch (commandError) {
      setError(
        commandError instanceof Error ? commandError.message : "Could not export the results file.",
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
            <h2>📋 Invoice Input</h2>
            <button className="text-link" type="button" onClick={loadDemo}>
              Load Sample
            </button>
          </div>

          <div className="entry-row">
            <label htmlFor="invoice-amount">Amount:</label>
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
              + Add
            </button>
          </div>

          <div className="invoice-box">
            <div
              ref={invoiceScrollRef}
              className="invoice-scroll"
              role="listbox"
              aria-label="Invoice list"
              aria-multiselectable="true"
            >
              {workspace.invoices.length > 0 ? (
                workspace.invoices.map((invoice, index) => {
                  const isSelected = selectedInvoiceIndexes.includes(index);

                  return (
                    <button
                      className={`invoice-item${isSelected ? " selected" : ""}`}
                      key={`${invoice.invoiceNumber}-${invoice.amount}-${index}`}
                      type="button"
                      aria-selected={isSelected}
                      onClick={() => toggleInvoiceSelection(index)}
                    >
                      <span>{`${formatDisplayInvoiceNumber(invoice.invoiceNumber)} |`}</span>
                      <span>{formatInvoiceAmount(invoice.amount)}</span>
                    </button>
                  );
                })
              ) : (
                <div className="invoice-placeholder">No invoices in the list yet.</div>
              )}
            </div>
            <div className="invoice-footer">
              <div className="invoice-divider">--------------------------------</div>
              <div className="invoice-total">
                <span>TOTAL:</span>
                <strong>{formatInvoiceAmount(totalInvoices)}</strong>
              </div>
            </div>
          </div>

          <input
            ref={importInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            hidden
          />

          <div className="button-row triple">
            <button className="btn btn-danger" type="button" onClick={deleteSelectedInvoice}>
              Delete Rows
            </button>
            <button className="btn btn-muted" type="button" onClick={clearWorkspace}>
              Reset
            </button>
            <button className="btn btn-purple" type="button" onClick={openImportDialog}>
              Import CSV
            </button>
          </div>

          <div className="payment-box">
            <div className="payment-label">PAYMENT NEEDED:</div>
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
              inputMode="decimal"
            />
          </div>

          <details className="advanced-panel">
            <summary>Advanced Options</summary>
            <div className="advanced-grid">
              <label>
                <span>Currency</span>
                <input
                  value={workspace.currency}
                  onChange={(event) =>
                    setWorkspace((current) => ({ ...current, currency: event.target.value }))
                  }
                  maxLength={3}
                />
              </label>
              <label>
                <span>Tolerance</span>
                <input
                  value={workspace.tolerance}
                  onChange={(event) =>
                    setWorkspace((current) => ({ ...current, tolerance: event.target.value }))
                  }
                  inputMode="decimal"
                />
              </label>
              <label>
                <span>Max Results</span>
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
            {isSearching ? "SEARCHING..." : "SEARCH MATCHES"}
          </button>
        </section>

        <section className="tool-panel right-panel">
          <div className="panel-head">
            <h2>☑ Match Results</h2>
            <div className="panel-meta">
              <div className="invoice-count">
                <span>Invoices:</span>
                <strong>{workspace.invoices.length}</strong>
              </div>
              {result ? (
                <div className="result-summary">
                  <span>{result.summary.matchCount} matches</span>
                  <strong>{formatMoney(result.summary.target, result.summary.currency)}</strong>
                </div>
              ) : null}
            </div>
          </div>

          <div className="result-box">
            <div className={`result-status${error ? " error" : ""}`}>{resultStatus}</div>
            {result && result.matches.length > 0 ? (
              <div className="result-grid" role="list" aria-label="Matching combinations list">
                {result.matches.map((match, index) => (
                  <article
                    className="result-card"
                    key={`${match.invoiceNumbers.join("-")}-${index}`}
                    role="listitem"
                  >
                    <div className="result-card-head">
                      <span className="result-card-title">Match {index + 1}</span>
                      <span className="result-card-head-label">Invoice IDs:</span>
                      <span className="result-card-value result-card-invoices">
                        {formatMatchInvoiceNumbers(match.invoiceNumbers)}
                      </span>
                    </div>
                    <div className="result-card-row">
                      <span className="result-card-label">Match Details:</span>
                      <div className="result-ledger-grid" role="list" aria-label={`Match ${index + 1} details`}>
                        {match.invoiceNumbers.map((invoiceNumber, entryIndex) => (
                          <div
                            className="result-ledger-item"
                            key={`${invoiceNumber}-${match.invoiceAmounts[entryIndex]}-${entryIndex}`}
                            role="listitem"
                          >
                            <span className="result-ledger-number">
                              {formatDisplayInvoiceNumber(invoiceNumber)}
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
                      <span>Total:</span>
                      <strong>{formatMoney(match.total, result.summary.currency)}</strong>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="result-empty">
                {result
                  ? "No matching combinations are available to display."
                  : "Detailed results will appear here after the match search runs."}
              </div>
            )}
          </div>

          <button className="btn btn-export" type="button" onClick={exportResultText}>
            Export Results (.txt)
          </button>

          {isPending ? <div className="pending-note">Refreshing results...</div> : null}
        </section>
      </main>
    </div>
  );
}





