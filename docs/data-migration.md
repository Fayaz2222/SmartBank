# Data ingestion
Generate synthetic CSV: python scripts/generate_synthetic.py --count 1000 > customers.csv. Import portal accepts JSON array or simple CSV with header externalId,name,status. Names begin Synthetic, IDs SYN-, status ACTIVE/PENDING_KYC. Dry run validates format, duplicates and existing IDs without database writes; commit repeats validation under tenant lock and inserts only if all valid. Persisted job includes counts and row errors on rejected commits. No account/ledger imports, no real identities. Excel, complex CSV mapping, historical transactions and rollback UI are outstanding.
```mermaid
flowchart TD
 F[CSV or JSON] --> V[Validate rows and IDs]
 V --> P[Dry-run summary]
 P --> C[Explicit commit]
 C --> L[Lock and revalidate]
 L --> S[Atomic insert or rejection]
```
