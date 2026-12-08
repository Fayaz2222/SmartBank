# SmartBank transfer fixes

- Internal transfers now resolve the beneficiary account by account number and credit the destination account when it belongs to another SmartBank customer.
- Pending and blocked transactions can both be confirmed by the originating customer using their existing password.
- Officer approval/rejection remains available.
- The legacy `/confirm-high-risk` endpoint remains as a compatibility alias.
