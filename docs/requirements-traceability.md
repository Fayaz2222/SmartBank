# Requirements traceability
| Requirement | Implementation evidence | Verification |
|---|---|---|
| Tenant isolation and roles | EnterpriseAccess, JWT filter, membership queries, tenant predicates | EnterpriseWorkflowTest |
| Configurable policies | sb_policy, draft/submit/decision, immutable simulated decision version | EnterpriseWorkflowTest, EnterpriseRulesTest |
| Maker-checker | sb_approval; separate actor and row lock | EnterpriseWorkflowTest |
| Data migration | JSON/CSV synthetic customer validation and atomic import | EnterpriseWorkflowTest |
| Integrations | CORE/PAYMENT/IDENTITY/CRM simulator, signed callback | EnterpriseWorkflowTest, signature unit test |
| Investigation | Case association, assignment, notes, state, deadlines | EnterpriseWorkflowTest |
| Retrieval | PDF/TXT passages, version/audience, source references | EnterpriseWorkflowTest |
| AI | Existing Gemini, allowlisted copilot guidance; source retrieval locally | Rules test; provider verification pending |
| Classic customer workflow | Existing auth, KYC, balance, OTP and transfer tests | Existing CI suite |
| UI | EnterprisePortal, PlatformLanding, MFA | lint/build; browser smoke pending |
| Observability | Health, audit hash chain, integration and AI events | CI tests; production not verified |
| Full legacy multi-tenancy, real-time external integrations, full legacy policy migration, complete analytics, Excel imports, RAG generation | Not implemented | Do not claim complete |
