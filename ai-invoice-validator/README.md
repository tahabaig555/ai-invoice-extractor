# AI Invoice Validator v2.1 — AI-Powered Invoice Processing & Financial Data Validation System

A financial-validation and reliability revision of the supplied Swipe Invoice Manager project. The original React/Redux frontend and Express/TypeScript backend are retained, including the Invoices, Products and Customers tabs, inline editing, mixed-file uploads and the two extraction endpoints.

Original project attribution: [kanugurajesh/invoice](https://github.com/kanugurajesh/invoice) (as identified in the supplied README). This revision retains that attribution; check any upstream license or assignment attribution requirements before distributing or submitting it.

## Run locally (Windows / macOS / Linux)

Prerequisites: Node.js 22 LTS (or a compatible recent version), npm, and a Google Gemini API key for PDF/image extraction. Excel imports do not require an API key. The app uses the original pinned dependencies; installation requires access to the npm registry.

1. Open a terminal in `backend`:

   ```sh
   npm ci
   ```

   Copy `.env.example` to `.env` (Windows PowerShell: `Copy-Item .env.example .env`; macOS/Linux: `cp .env.example .env`). Set `GEMINI_API_KEY` in that local file. Leave `GEMINI_MODEL` configurable; `gemini-flash-latest` is the default. Never put this key in the frontend or Git. If you only need Excel imports, leave it blank.

   ```sh
   npm run dev
   ```

   The server listens on `http://localhost:3000`. Check `http://localhost:3000/api/test` for a simple health response.

2. Open a **second** terminal in `frontend`:

   ```sh
   npm ci
   npm run dev
   ```

   Open the Vite URL (normally `http://localhost:5173`). The frontend defaults to local endpoints; copy `frontend/.env.example` to `.env` only if you need to customize them. If you choose another frontend port, add its origin to `FRONTEND_ORIGINS` in backend `.env`.

3. Upload one or more Excel, PDF or image files. The validation panel shows missing, invalid and inconsistent values. Edit cells to correct errors; Enter saves and Escape cancels. Successful files in a batch are displayed even if another file fails. A new successful batch replaces the previous dashboard contents, as in the original app.

## Build / test

In `backend`, run `npm run build`, then `npm start`. The TypeScript source compiles to `backend/public`; the pre-generated JavaScript is included for consistency. In `frontend`, run `npm run build` to type-check and build Vite, then `npm run preview` to preview. For automated regression tests, from the project root run:

```sh
node --test tests/*.test.cjs
```

These tests exercise pure data functions and compiled controller logic with mocked external calls. They do not authenticate with Gemini or launch the actual web UI.

For a synthetic Excel test file, after installing frontend dependencies, from the root run `node tests/create-excel-fixture.cjs` and upload `tests/sample-invoices.xlsx`. Expected: 2 invoice lines, 2 products, 1 USD customer, total customer purchases USD 31.50, no warnings. The release excludes the original uploaded invoice/image samples and private environment files for privacy. Use only documents you have permission to process; PDF text or document/image bytes are sent to Google's API. API charges, quotas and model availability depend on your account.

## Data conventions / limitations

- Excel: reads the first worksheet (original behavior). Recognizes common invoice column aliases and case/spacing variations. Dates are strict ISO, day/month/year, named calendar dates, or Excel date cells/serials. Invalid calendar dates are rejected. Numeric strings must use a decimal point and valid three-digit comma grouping; comma-decimal strings are rejected rather than guessed. Include a `Currency` column with an ISO currency code (e.g. USD, CHF). Unknown currencies are warned and excluded from customer aggregation. `Net Amount` is treated as the line's pre-tax amount, `Unit Price` as per-unit price, and `Tax Amount` as currency; `Tax`, `GST`, `VAT` or `Tax Rate` are treated as percentages. Missing or unparseable numbers show as missing/invalid rather than silently becoming zero. For spreadsheets using a different convention, rename headers or adapt `excelRows.ts`.
- Each Excel row is one invoice line. A repeated product can have a different transaction price or tax, so distinct line items retain distinct product records. Customers are grouped within each workbook by name/company, contact details and currency. Separate imported files get unique IDs. Repeated identical business lines are retained but flagged for review, not silently deleted. Re-import corrected source data to remove duplicates or correct currency. A new upload batch replaces the previous one; duplicate detection is within the active batch, not across historical sessions.
- For PDF/images, the same three JSON arrays and endpoints are retained. Name matching is case/whitespace-insensitive; ambiguous or missing associations are flagged rather than fabricated. AI outputs are not guaranteed accurate. Verify extracted totals and fields against the original invoice.
- Tax is a percentage (0–100 in this educational invoice model), and product `priceWithTax` is a per-unit value. Explicit net/VAT amounts are retained independently and compared with quantity × unit price, net × tax rate, and gross = net + VAT. Customer totals are checked against linked invoices and product quantities against linked line quantities. Monetary discrepancies exceeding one currency minor unit are flagged; the aggregation uses integer minor units with half-up rounding. No cross-currency or unknown-currency totals are calculated. Totals are not silently overwritten based on derived amounts; discounts, freight, credit notes and rounding may require manual review. The validation panel flags discrepancies for review. Customer total edits are manual; updating invoice totals recalculates their linked customer's total only when the linked rows share one known currency. Mixed or invalid linked amounts are withheld. When a product is linked to multiple invoice lines, adjust quantities through the Invoices tab rather than applying an aggregate to every line.
- Images: JPEG, PNG, WebP up to 4 MB. PDFs and Excel: up to 10 MB. Scanned PDFs without useful text are sent as document input. No persistent database or authentication was added; use locally or behind trusted access controls. The Vercel configuration was adjusted but not deployed or verified; its own request-size/time limits may be lower.

## Verification in the v2.1 revision environment

- 87 automated tests passed, including all 65 prior tests, 14 new reproductions of failures and 8 compatibility checks. Before changes, all 14 new failure reproductions failed on v2.0.
- Monetary parsing rejects percent suffixes on money and inconsistent currency symbols; quantity and rate fields reject currency symbols. Conflicting Excel aliases and duplicate normalized headers are rejected. Serial/date outputs are calendar-validated. Customer totals have separate reported and checked displays. Record identity comparisons preserve NaN/null distinctions and ignore property order. AI error envelopes are rejected.
- Run `npm test` from the project root after installing backend dependencies (the test runner requires TypeScript). Run `npm run build` from the root after installing both dependency sets.
- Strict TypeScript checking of the dependency-independent financial and parser modules passed. The npm registry remains unreachable (EAI_AGAIN). Full dependency-aware builds, actual SheetJS workbook decoding, real HTTP integration, browser interaction and live Gemini extraction remain unverified.
- This is an educational portfolio project, not an audited accounting or production payment system. No dependency upgrade/security audit was conducted. Always compare extracted values to the source documents.

See `TEST_RESULTS.txt`, `VERIFICATION.md` and `CHANGELOG.md` for evidence and limitations.
