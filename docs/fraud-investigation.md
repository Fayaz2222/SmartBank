# Fraud investigation
Synthetic case creation associates only a same-tenant simulated transfer. Priority, assignment, deadline, status, internal note and resolution are persisted. Review exposes risk score, reason and policy version; copilot guidance has no execution authority. Resolved/closed cases must be reopened before investigating. The existing customer fraud reporting and officer replies remain separate in the default legacy bank. Synthetic case linkage to customer notifications, evidence attachments, SLA worker and PDF reports not implemented.
```mermaid
flowchart TD
 C[Open synthetic case] --> A[Assign investigator]
 A --> R[Review stored risk evidence]
 R --> N[Record notes and decision]
 N --> X[Resolve or escalate]
```
