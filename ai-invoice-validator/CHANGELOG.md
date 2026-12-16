# v2.1.0 — independent reliability audit

- Fixed 14 additional reproducible failures: stale/negative checked customer totals, percent symbols in money, incompatible monetary symbols, currency symbols in quantity/rate fields, AI percent-as-money, conflicting aliases, duplicate later-row headers, invalid serial-decoded dates, out-of-range Date objects, AI error envelopes, and two record merge identity cases.
- Added 22 tests (14 reproductions and 8 compatibility checks); 87 total passed.
- Added root npm test/build scripts and separate reported/checked customer totals in the UI. No dependency upgrades or live service claims.

---

# AI Invoice Validator — changelog

## v2.0.0 — financial validation and reliability

- Retain explicit source net and VAT amounts, check them independently against line quantity, unit price, tax rate and gross amount; malformed explicitly provided values cannot be silently replaced with computed values.
- Flag potential identical business lines across an active batch without discarding records. Reject conflicting internal IDs while retaining idempotency for an identical internal record.
- Validate currency codes, use currency-specific minor units and integer half-up aggregation, separate Excel customer groups by currency, withhold mixed/unknown/invalid AI customer totals. Display currencies in all three tabs.
- Validate customer totals and aggregate product quantities against linked invoice lines. Verify linked names, tax rates and currency consistency.
- Reject malformed comma grouping, impossible named dates, invalid timestamps, oversized amounts and empty/nonidentifying AI invoice objects.
- Preserve source filename and worksheet row or AI extraction line number for review. Reject duplicate normalized workbook headers. Show and permit edits to net and VAT amounts; prevent mixed-currency totals during edits.
- Update the extraction prompt for explicit financial fields and ISO currencies, and regenerate the matching compiled helper JavaScript.
- Exclude original uploaded invoices/images and environment files from distribution. Retain the original attribution, existing architecture, dependency lockfiles and upload endpoints.
- Expand the suite to 65 tests; original valid fixtures now include currency and duplicate warnings are expected. No production-build or live API claims are made.

## Previous revision

# Revision changelog

## Backend
- Corrected the build directory (`pubilc` → `public`), startup script, Nodemon entry point and compiled controller folder (`controller` → `controllers`).
- Configured local frontend origins and customizable deployment origins; kept original extraction endpoint URLs.
- Retained Gemini SDK and PDF parser; moved model name and key into environment configuration, removed startup failure when no key is provided, added JSON response parsing, file size and signature validation, request timeout and guaranteed cleanup attempts on every exit path.
- Added scanned-PDF fallback and removed raw invoice/AI response logging.
- Corrected Vercel handler path (deployment unverified).

## Frontend
- Kept existing React/Redux store, tabs and editable tables. Added live validation results and per-file progress, partial batch success, keyboard editing and clearer invalid-number display.
- Consolidated duplicate type definitions by re-exporting the original canonical `types.ts`.
- Refactored only the data-processing utilities: shared extraction normalization, Excel row mapping and validation, consistent numeric/date handling, unique import IDs and referential checks.
- Fixed customer/product rename propagation; limited updates to genuine invoice fields; avoided replacing an aggregate product quantity across every linked line. Price-with-tax edits derive unit price, keeping the original computed-price invariant.
- Kept line totals user-editable and flag discrepancies instead of silently recalculating them. Optional email/address are no longer falsely treated as mandatory.
- Fixed frontend build script to use project references. Replaced incompatible ESLint flat config with an ESLint 8 configuration using existing dependencies. Removed machine-generated Yarn PnP files because npm and its lockfile are the chosen installation path. No dependencies changed.

## Manual acceptance checklist (not run here)
1. `npm ci` in both folders, then `npm run build` in both.
2. Start backend and frontend. Verify `/api/test` and dashboard loading.
3. Generate the sample workbook; upload it and check expected rows, linked customer total and no warnings.
4. Edit product/customer names and verify related invoice rows reflect the changes; edit invoice totals and confirm linked customer totals update.
5. Import two distinct workbooks with the same invoice number and verify neither is overwritten; mix a valid workbook and invalid file and confirm successful rows remain.
6. With a locally configured Gemini key, upload synthetic or permissioned PDF and image files separately, then in a mixed batch. Compare extracted details with the documents manually; check temporary files are removed.
7. Verify invalid PDF/image contents, invalid API credentials, timeout or unavailable service display understandable errors. Try zero values, missing dates, malformed numbers and empty workbooks.
8. Verify browser layout, keyboard editing and responsive tables.
