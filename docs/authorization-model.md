# Authorization matrix
| Operation | Platform admin | Bank admin | Officer | Risk analyst | Customer |
|---|---|---|---|---|---|
| Organization management | Yes | No | No | No | No |
| Tenant staff creation | Bank admin only | Yes | No | No | No |
| Policy draft/check | No | Yes | No | No | No |
| Simulated transaction initiation | No | Yes | Yes | No | No |
| Transaction approval | No | Yes | Yes | No | No |
| Investigations, risk, audit | No | Yes | Yes | Yes | No |
| Document management / import | No | Yes | No | No | No |
| Policy retrieval | No | Yes | Yes | Yes | Public-audience only |
Legacy permissions remain unchanged. New privileged users require email MFA with a 5-minute expiry and 5 attempts. No self-approval. Platform bootstrap requires explicit credentials and preserves preexisting user identities. Granular dynamic permission assignment and existing officer MFA are not implemented.
