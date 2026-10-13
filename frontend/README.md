# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

---

# Changelog

All notable changes to the Bossquh CRM application will be documented here.

## [2026-06-23]

### Added
- **Electronic Signature (eSign) Integration**: Added branding-level default eSign upload in the *Settings* tab (converted to WebP and saved in Firebase Storage) and individual quotation-level eSign overrides in the *Create/Edit Quotation* form. Active eSign images are loaded and rendered above the signatory name in both single-page and multi-page preview and PDF layouts with CORS-free base64 pre-rendering.
- **Custom Signatory Fields**: Added optional `signatoryName` and `signatoryRole` editable input fields in the *Create/Edit Quotation* form under "Surat Penawaran Details (Opsional)".
- **Customer Email/Phone PDF Toggle**: Added checkbox options in the *Customer Form* to control whether to show the customer's email and/or phone number on the PDF quotation.
- **Chat History Deletion (Admin)**: Added a "Hapus Chat" button in the admin discussion panel which hits a new backend `DELETE /api/quotations/:id/messages` endpoint to purge Firestore message documents and delete Storage files under `quotations/{id}/attachments/*`.
- **Quotation Status Reset**: Added a "Reset ke Terkirim (SENT)" button in the quotation details page, allowing admins to reset terminal status back to `SENT` for revision/discussion.

### Fixed
- **A4 PDF Distortion & Font Stretching**: Fixed layout viewport constraints and typography proportions in downloaded PDF by forcing standard `794px` viewport width calculations and removing grandparent layout constraints.
- **Quotation Signature Orphans**: Implemented automatic page splitting for quotations with more than 3 items, moving closing remarks and the signature section cleanly to Page 2 in both the preview and PDF.
- **Customer Profile PDF Sync**: Added a Firestore update trigger that denormalizes customer profiles in existing quotations when a customer profile is updated (e.g. changing PT name to contact name).
- **Firestore Permission Error**: Fixed `Missing or insufficient permissions` error on the Data User screen by correcting `/users` collection read permission rules.
- **Chat Input Overlapping & Responsiveness**: Simplified input placeholder to "Ketik pesan..." and set dynamic auto-height on the textarea inside both Admin and Customer views, preventing text and layout overlapping on mobile viewports.
