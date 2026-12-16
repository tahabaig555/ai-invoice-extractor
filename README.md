# AI Invoice Extractor & Excel Validator

**Intelligent document processing and financial workflow automation.**

This project extends an existing full-stack application to convert PDF and image invoices into structured, editable financial records using the Gemini AI API. It brings document extraction, data validation and spreadsheet integration together to reduce repetitive manual transcription.

## Features

- AI-assisted invoice extraction from PDFs and images.
- Multi-file document processing and Excel imports.
- Editable, linked invoice, product and customer records.
- Numeric and date validation, record synchronisation and error handling.
- Structured financial information for downstream review and reporting.

## Technology stack

React · TypeScript · Redux · Node.js · Express · Gemini API · REST APIs · Excel

## Workflow

```mermaid
flowchart LR
    A[PDF / image invoice] --> B[Gemini AI extraction]
    B --> C[Structured records]
    C --> D[Validation and record linking]
    D --> E[Editable interface]
    E --> F[Spreadsheet workflow]
```

## Running the project

Use the installation instructions and scripts in the existing source project's README and `package.json`. A Node.js environment and authorised Gemini API credentials are needed for live extraction. Check the project's configuration for the exact environment-variable names. Never commit credentials or confidential invoices.

## Engineering focus

The project demonstrates AI API integration, asynchronous document processing, data validation, state management and maintaining an existing full-stack architecture. The documented extension includes offline regression checks for core logic and mocked extraction; these do not establish live AI extraction accuracy.

## Scope
