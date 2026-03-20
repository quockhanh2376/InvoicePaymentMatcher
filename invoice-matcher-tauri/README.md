# Invoice Matcher Studio

Invoice Matcher Studio is the Tauri v2 desktop rebuild of the legacy `invoice_matcher_gui.py` tool.

## Release 1.0.0 status

Version `1.0.0` is prepared for Windows release with these packaging rules:

- NSIS installer bundle only, so the release has one primary Windows setup file.
- Embedded WebView2 offline installer, so installation does not depend on an existing WebView2 runtime or an internet connection.
- `currentUser` install mode, so the default installer path does not require administrator rights.
- Normal app runtime, with no custom elevation hooks or admin-only startup behavior.

## Current feature set

- Manual invoice entry with compact desktop UI
- CSV import using `invoice number` and `InvoiceAmountDue` columns
- Multi-select invoice deletion
- Rust matching engine using integer cents to avoid float drift
- TXT export with English report formatting
- Local workspace persistence for invoice batches and search settings

## Project structure

```text
invoice-matcher-tauri/
|-- package.json
|-- src/
|   |-- App.tsx
|   |-- csv-import.ts
|   |-- reporting.ts
|   |-- sample-data.ts
|   `-- types.ts
`-- src-tauri/
    |-- Cargo.toml
    |-- capabilities/default.json
    |-- tauri.conf.json
    `-- src/lib.rs
```

## Local commands

1. Install frontend dependencies:
   `npm ci`
2. Run the desktop app in development:
   `npm run tauri -- dev`
3. Build the frontend:
   `npm run build`
4. Build the Windows release bundle:
   `npm run tauri -- build`
5. Run Rust tests:
   `cargo test --manifest-path src-tauri/Cargo.toml`

## Windows prerequisites for local development

- Microsoft C++ Build Tools with `Desktop development with C++`
- Rust stable with the MSVC toolchain
- Node.js

The release installer itself is configured to carry the WebView2 offline installer, so end users do not need to install WebView2 separately.
