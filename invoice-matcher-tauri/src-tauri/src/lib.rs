use std::{collections::HashSet, fs};

use rfd::FileDialog;
use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct InvoiceInput {
    invoice_number: String,
    amount: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct MatchRequest {
    invoices: Vec<InvoiceInput>,
    target: f64,
    tolerance: f64,
    currency: String,
    max_results: usize,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaveRequest {
    default_file_name: String,
    extension: String,
    content: String,
}

#[derive(Debug, Serialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
struct InvoiceMatch {
    invoice_numbers: Vec<String>,
    invoice_amounts: Vec<f64>,
    total: f64,
}

#[derive(Debug, Serialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
struct MatchSummary {
    invoice_count: usize,
    invoice_total: f64,
    target: f64,
    tolerance: f64,
    currency: String,
    match_count: usize,
    max_results: usize,
    truncated: bool,
}

#[derive(Debug, Serialize, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
struct MatchResponse {
    summary: MatchSummary,
    matches: Vec<InvoiceMatch>,
}

#[derive(Debug, Clone)]
struct InvoiceEntry {
    original_order: usize,
    invoice_number: String,
    amount_cents: i64,
}

#[tauri::command]
fn calculate_matches(request: MatchRequest) -> Result<MatchResponse, String> {
    calculate_matches_inner(request)
}

#[tauri::command]
fn save_export(request: SaveRequest) -> Result<Option<String>, String> {
    let extension = request
        .extension
        .trim()
        .trim_start_matches('.')
        .to_ascii_lowercase();

    if extension.is_empty() {
        return Err("A file extension is required.".into());
    }

    let path = FileDialog::new()
        .set_file_name(&request.default_file_name)
        .add_filter(extension.to_ascii_uppercase(), &[extension.as_str()])
        .save_file();

    match path {
        Some(path) => {
            fs::write(&path, request.content).map_err(|error| error.to_string())?;
            Ok(Some(path.to_string_lossy().into_owned()))
        }
        None => Ok(None),
    }
}

fn calculate_matches_inner(request: MatchRequest) -> Result<MatchResponse, String> {
    if request.invoices.is_empty() {
        return Err("At least one invoice amount is required.".into());
    }
    if !request.target.is_finite() || request.target <= 0.0 {
        return Err("Target payment must be greater than zero.".into());
    }
    if !request.tolerance.is_finite() || request.tolerance < 0.0 {
        return Err("Tolerance must be zero or greater.".into());
    }
    if request.currency.trim().is_empty() {
        return Err("Currency code is required.".into());
    }

    let max_results = request.max_results.clamp(1, 5_000);
    let target_cents = amount_to_cents(request.target)?;
    let tolerance_cents = amount_to_cents(request.tolerance)?;
    let lower_bound = target_cents.saturating_sub(tolerance_cents);
    let upper_bound = target_cents.saturating_add(tolerance_cents);

    let mut entries = Vec::with_capacity(request.invoices.len());
    let mut invoice_total_cents = 0_i64;

    for (index, invoice) in request.invoices.iter().enumerate() {
        let invoice_number = invoice.invoice_number.trim();
        if invoice_number.is_empty() {
            return Err(format!("Invoice row #{} is missing an invoice number.", index + 1));
        }
        if !invoice.amount.is_finite() || invoice.amount <= 0.0 {
            return Err(format!("Invoice row #{} must be greater than zero.", index + 1));
        }

        let amount_cents = amount_to_cents(invoice.amount)?;
        invoice_total_cents += amount_cents;
        entries.push(InvoiceEntry {
            original_order: index,
            invoice_number: invoice_number.to_string(),
            amount_cents,
        });
    }

    entries.sort_by(|left, right| right.amount_cents.cmp(&left.amount_cents));

    let mut suffix_remaining = vec![0_i64; entries.len() + 1];
    for position in (0..entries.len()).rev() {
        suffix_remaining[position] = suffix_remaining[position + 1] + entries[position].amount_cents;
    }

    let mut current = Vec::new();
    let mut matches = Vec::new();
    let mut seen = HashSet::new();
    let truncated = search_matches(
        &entries,
        &suffix_remaining,
        0,
        0,
        lower_bound,
        upper_bound,
        &mut current,
        &mut matches,
        &mut seen,
        max_results,
    );

    let summary = MatchSummary {
        invoice_count: request.invoices.len(),
        invoice_total: cents_to_amount(invoice_total_cents),
        target: cents_to_amount(target_cents),
        tolerance: cents_to_amount(tolerance_cents),
        currency: request.currency.trim().to_ascii_uppercase(),
        match_count: matches.len(),
        max_results,
        truncated,
    };

    Ok(MatchResponse { summary, matches })
}

#[allow(clippy::too_many_arguments)]
fn search_matches(
    entries: &[InvoiceEntry],
    suffix_remaining: &[i64],
    position: usize,
    current_sum: i64,
    lower_bound: i64,
    upper_bound: i64,
    current: &mut Vec<usize>,
    matches: &mut Vec<InvoiceMatch>,
    seen: &mut HashSet<Vec<usize>>,
    max_results: usize,
) -> bool {
    if matches.len() >= max_results {
        return true;
    }
    if current_sum > upper_bound {
        return false;
    }
    if current_sum + suffix_remaining[position] < lower_bound {
        return false;
    }

    if !current.is_empty() && current_sum >= lower_bound && current_sum <= upper_bound {
        let match_key = build_match_key(entries, current);
        if seen.insert(match_key) {
            matches.push(materialize_match(entries, current, current_sum));
            if matches.len() >= max_results {
                return true;
            }
        }
    }

    if position >= entries.len() {
        return false;
    }

    current.push(position);
    if search_matches(
        entries,
        suffix_remaining,
        position + 1,
        current_sum + entries[position].amount_cents,
        lower_bound,
        upper_bound,
        current,
        matches,
        seen,
        max_results,
    ) {
        current.pop();
        return true;
    }
    current.pop();

    search_matches(
        entries,
        suffix_remaining,
        position + 1,
        current_sum,
        lower_bound,
        upper_bound,
        current,
        matches,
        seen,
        max_results,
    )
}

fn build_match_key(entries: &[InvoiceEntry], current: &[usize]) -> Vec<usize> {
    let mut selected: Vec<usize> = current
        .iter()
        .map(|index| entries[*index].original_order)
        .collect();
    selected.sort_unstable();
    selected
}

fn materialize_match(entries: &[InvoiceEntry], current: &[usize], current_sum: i64) -> InvoiceMatch {
    let mut selected: Vec<&InvoiceEntry> = current.iter().map(|index| &entries[*index]).collect();
    selected.sort_by_key(|entry| entry.original_order);

    InvoiceMatch {
        invoice_numbers: selected
            .iter()
            .map(|entry| entry.invoice_number.clone())
            .collect(),
        invoice_amounts: selected
            .iter()
            .map(|entry| cents_to_amount(entry.amount_cents))
            .collect(),
        total: cents_to_amount(current_sum),
    }
}

fn amount_to_cents(value: f64) -> Result<i64, String> {
    if !value.is_finite() {
        return Err("Only finite numbers are supported.".into());
    }

    let scaled = (value * 100.0).round();
    if scaled > i64::MAX as f64 || scaled < i64::MIN as f64 {
        return Err("The value is outside the supported range.".into());
    }

    Ok(scaled as i64)
}

fn cents_to_amount(value: i64) -> f64 {
    value as f64 / 100.0
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![calculate_matches, save_export])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::{calculate_matches_inner, InvoiceInput, MatchRequest};

    #[test]
    fn finds_multiple_legacy_matches() {
        let response = calculate_matches_inner(MatchRequest {
            invoices: vec![
                InvoiceInput {
                    invoice_number: "1".into(),
                    amount: 100.0,
                },
                InvoiceInput {
                    invoice_number: "2".into(),
                    amount: 200.0,
                },
                InvoiceInput {
                    invoice_number: "3".into(),
                    amount: 150.0,
                },
                InvoiceInput {
                    invoice_number: "4".into(),
                    amount: 300.0,
                },
                InvoiceInput {
                    invoice_number: "5".into(),
                    amount: 250.0,
                },
            ],
            target: 350.0,
            tolerance: 0.01,
            currency: "AUD".into(),
            max_results: 200,
        })
        .expect("legacy sample should return matches");

        assert_eq!(response.summary.match_count, 2);
        assert_eq!(response.matches[0].invoice_numbers, vec!["1", "5"]);
        assert_eq!(response.matches[1].invoice_numbers, vec!["2", "3"]);
    }

    #[test]
    fn respects_result_cap() {
        let response = calculate_matches_inner(MatchRequest {
            invoices: vec![
                InvoiceInput {
                    invoice_number: "A".into(),
                    amount: 50.0,
                },
                InvoiceInput {
                    invoice_number: "B".into(),
                    amount: 50.0,
                },
                InvoiceInput {
                    invoice_number: "C".into(),
                    amount: 50.0,
                },
                InvoiceInput {
                    invoice_number: "D".into(),
                    amount: 50.0,
                },
            ],
            target: 100.0,
            tolerance: 0.01,
            currency: "AUD".into(),
            max_results: 2,
        })
        .expect("capped results should still succeed");

        assert_eq!(response.summary.match_count, 2);
        assert!(response.summary.truncated);
    }
}
