# Tenant boundaries
Default SMARTBANK legacy records remain unchanged. COOP, REGIONAL and DIGITAL are synthetic institutions, seeded through additive V1. Tenant staff authenticate via global unique username and a persisted sb_membership row. EnterpriseAccess rejects platform administrators on tenant APIs; it resolves tenant server-side and checks active status. Every workspace query includes tenant or derives chunks through a tenant-owned document. JWT filter denies non-default employees all legacy APIs. Legacy officer mail lookup excludes demo employees.
Limitations: legacy customer registration, accounts, KYC, transaction and fraud records are still in one default bank, not partitioned across organizations; new synthetic customers are imported operational records rather than authenticated customers. Institution branding is metadata only in this implementation.
```mermaid
flowchart TD
 A[Verified JWT] --> B[Load user and membership]
 B --> C{Platform role?}
 C -- yes --> D[Organization administration only]
 C -- no --> E[Check organization active]
 E --> F[Scoped enterprise queries]
 E --> G{Default legacy role?}
 G -- yes --> H[Existing APIs]
 G -- no --> I[403]
```
