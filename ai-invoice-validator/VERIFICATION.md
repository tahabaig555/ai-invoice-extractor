# Verification — v2.1.0

Node 22.16.0, existing global TypeScript, no external services used in the automated tests.

| Check | Result |
|---|---|
| Baseline v2.0 suite before changes | 65/65 passed |
| New reproduction tests on unchanged v2.0 | 0/14 passed (14 failures) |
| All tests on v2.1 | 87/87 passed |
| Strict helper TypeScript check | Passed with minimal React namespace shim for shared type |
| npm registry | EAI_AGAIN DNS failure |
| Full dependency-aware build / actual workbook / real HTTP / browser | Not verified |
| Gemini | Mocked controller tests pass; live not verified |

Run `npm ci` in each of backend and frontend on an internet-connected machine. At root run `npm test` and `npm run build`. Then use the synthetic Excel fixture generator, verify the browser UI, and test PDF/image extraction with a valid local Gemini key. Tests are not a guarantee of absence of defects. Credit notes, complex tax, first-worksheet-only import, active-batch duplicate detection and other limitations from README still apply. No real documents or credentials included.
