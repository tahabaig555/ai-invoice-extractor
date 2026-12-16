# Security notes

This is a local educational invoice-processing application, not a production service. It has no authentication, database isolation, rate-limiting middleware or completed dependency security audit.

Keep `backend/.env` private. Use only invoices you have permission to upload; the extraction service sends invoice data to Gemini. Do not expose this server publicly without additional authentication, abuse prevention and a dependency review. Report issues through the relevant project maintainer or assignment supervisor, without attaching confidential invoices or keys.
