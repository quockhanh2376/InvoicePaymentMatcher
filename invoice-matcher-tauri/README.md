# Invoice Matcher Studio

This workspace prepares the legacy `invoice_matcher_gui.py` tool for a Tauri v2 migration.

## What is ready

- Tauri v2 desktop shell with a Vite + React + TypeScript frontend
- Rust command layer for invoice matching and native file export
- React desktop UI that preserves the old add/delete/reset/search/export workflow
- Integer-cent matching logic to avoid float drift from the old Python loops
- Local workspace persistence for invoices and search settings
- Rust unit tests for the matching engine

## Project structure

```text
invoice-matcher-tauri/
|-- package.json
|-- src/
|   |-- App.tsx
|   |-- reporting.ts
|   |-- sample-data.ts
|   `-- types.ts
`-- src-tauri/
    |-- Cargo.toml
    |-- capabilities/default.json
    |-- tauri.conf.json
    `-- src/lib.rs
```

## Legacy to Tauri mapping

- `invoice_matcher_gui.py` invoice input panel -> React control panel
- `find_invoice_combinations()` -> Rust `calculate_matches` command
- text export in Tkinter -> Tauri `save_export` command with native save dialog
- JSON save/export concept -> JSON export from the React result payload

## Suggested local setup

1. Install Node dependencies:
   `npm install`
2. Start the desktop app in development:
   `npm run tauri dev`
3. Run a frontend build:
   `npm run build`
4. Check the Rust backend:
   `cargo check --manifest-path src-tauri/Cargo.toml`

## Windows prerequisites

Tauri v2 requires:

- Microsoft C++ Build Tools with `Desktop development with C++`
- Microsoft Edge WebView2
- Rust stable with an MSVC host toolchain
- Node.js for the Vite frontend

## Recommended next steps

1. Add CSV/XLSX import so the app can process real invoice batches.
2. Add invoice identifiers and customer references, not only raw amounts.
3. Add background progress and cancellation if users search very large batches.
4. Add signing and installer packaging once branding assets are finalized.
