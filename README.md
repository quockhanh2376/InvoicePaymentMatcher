# InvoicePaymentMatcher

Windows desktop invoice matching tool built with Tauri v2, Rust, React, and TypeScript.

## Main app

The active desktop project lives in [invoice-matcher-tauri](./invoice-matcher-tauri).

## Release target

`v1.0.0` is prepared as a Windows NSIS installer release with an embedded WebView2 offline installer.

Expected behavior:

- The installed app runs as a normal desktop app and does not require administrator rights.
- The default installer is configured for `currentUser`, so it also avoids admin prompts in the normal case.
- Machines without WebView2 can still install from the release bundle because the runtime installer is embedded.

## Legacy code

The original Python implementation remains in the repository for reference:

- `invoice_matcher_gui.py`
- `invoice_payment_matcher.py`
- `Invoice_Payment_Matcher_Complete/`
