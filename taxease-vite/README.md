# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

## Form 16 upload prototype

The upload page accepts one text-based Form 16 PDF at a time (up to 20 MB).
The backend stores the original PDF under `backend/uploads/`, saves extracted
page text in `document_page`, and saves supported labeled values in
`extracted_field`. The document is linked to the signed-in demo email's latest
`tax_return` row. The schema must already be initialized and the taxpayer must
have a tax return.

Extraction is rule-based and currently recognizes employee PAN, financial year,
gross salary, Chapter VI-A deductions, and tax deducted when their labels match.
Scanned/image-only and password-protected PDFs are not supported. The demo
email is not secure authentication; do not use this flow with real taxpayer
documents outside a trusted local development environment.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
