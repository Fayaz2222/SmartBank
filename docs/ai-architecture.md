# AI architecture
Existing SmartBot uses Gemini with bounded connection/read timeouts. New knowledge retrieval uses active tenant/audience documents, lexical overlap, at most three source passages with page and version, and pattern-based redaction. No raw KYC, case notes, or internal policy documents are sent to Gemini. Copilot returns actual stored risk evidence separately and optionally asks the existing Gemini client for generic guidance using allowlisted status and priority. Model output is advisory. The extractive response protects against untrusted retrieved instructions but is not full generative RAG; no grounded generative answer is claimed.
```mermaid
flowchart TD
 Q[Question] --> S[Authorized tenant audience]
 S --> R[Rank active passages]
 R --> C[Redact and cite]
 C --> E[Extractive response]
 K[Case review] --> F[Stored risk evidence]
 K --> G[Generic Gemini guidance or fallback]
```
