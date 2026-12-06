# SmartBank

A secure full-stack digital banking platform with JWT authentication, customer and officer management, risk-aware money transfers, KYC, OTP email verification and a digital ledger.

SmartBank is a full-stack digital banking demonstration built with Java 21, Spring Boot, Spring Security/JWT, JPA/Hibernate, MySQL, React and Vite.

## Included functionality

- Customer registration and JWT login
- Password hashing and password change
- Automatic customer number and savings account creation
- Customer dashboard and account balance
- Beneficiary add/block/activate with backend validation
- Device identification and trusted-device controls
- Risk assessment with LOW/MEDIUM/HIGH levels
- Completed, pending and blocked transfer flows
- Officer approval/rejection of pending/high-risk transfers
- Rejection reasons and audit-friendly risk history
- Digital ledger entries for completed financial changes
- Internal SmartBank beneficiary credit when the beneficiary account exists locally
- Officer dashboard, customer management, account controls and KYC management
- High-risk transaction monitoring
- Backend ownership checks for customer financial data
- Loading, success and error states in the React UI

## Run locally

### 1. Requirements

- Java 21 LTS
- MySQL 8.x (or compatible MySQL server)
- Node.js 20.19+ or Node.js 22+
- npm

### 2. Database

Create/use a MySQL server. The configured JDBC URL contains `createDatabaseIfNotExist=true`, so `smartbank_db` can be created automatically when the MySQL user has permission to create databases.

Default configuration in `src/main/resources/application.properties`:

- database: `smartbank_db`
- username: `root`
- password: empty
- backend: `http://localhost:8081`

If your MySQL root account has a password, update `spring.datasource.password` before starting the backend.

### 3. Backend

From the project root on Windows PowerShell:

```powershell
.\mvnw.cmd clean spring-boot:run
```

The first run creates/updates the JPA tables automatically.

A bank officer is created automatically if one does not already exist:

```text
username: officer
password: Officer@123
role: BANK_OFFICER
```

Change this demonstration password if this is ever used outside a local demo.

### 4. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal, normally:

```text
http://localhost:5173
```

The frontend calls the backend at `http://localhost:8081`.

## Recommended test sequence

1. Register a new customer from the SmartBank login screen.
2. Log in and open the dashboard.
3. Add a beneficiary using a valid IFSC such as `SBIN0000001`.
4. Log in as `officer / Officer@123` in another browser/profile when needed.
5. Use Officer > Accounts > Deposit to add demo funds to the customer's account.
6. Return to the customer and perform a normal transfer.
7. Create a medium/high-risk scenario with a new device/beneficiary and large amount to observe PENDING/BLOCKED behavior.
8. Use Officer > Transactions/Risk Alerts to approve or reject a pending/blocked transaction.
9. Check the customer transaction history and officer dashboard counters.
10. Test KYC verification/rejection and account freeze/unfreeze.

## Important security behavior

Customer IDs, account IDs, beneficiary IDs and transaction IDs supplied by the browser are not trusted by themselves. Customer-facing operations resolve the authenticated user from the JWT and verify ownership on the backend.

Financial operations are transactional. Completed transfers create ledger records and update balances atomically. Pending/blocked transfers do not deduct the customer's balance until an officer approves them.

## Notes

The UI uses a Neumorphism style: one soft surface color, raised cards and buttons, pressed-in form fields, a petrol-and-teal palette and a gold accent. A light/dark toggle (bottom-right) remembers your choice. The dashboard also shows a six-month money in/out chart built from completed transactions.

The theme is split across `frontend/src/styles/theme.css` (font, focus, mobile nav) and `frontend/src/styles/global.css` (shadows, surfaces and the dark-mode variables). Manrope is the typeface.

| Role | Color |
| --- | --- |
| Ink (sidebar, hero) | `#0d2b30` |
| Primary | `#0f766e` |
| Accent | `#d9a441` |
| Background | `#f3f7f6` |
| Text | `#10222a` |

## Configuration

Everything has a local-demo default. For anything else, copy `.env.example` (backend) and `frontend/.env.example` and set:

- `SMARTBANK_DB_URL`, `SMARTBANK_DB_USERNAME`, `SMARTBANK_DB_PASSWORD`
- `SMARTBANK_JWT_SECRET` (32+ characters), `SMARTBANK_JWT_EXPIRATION_MS`
- `SMARTBANK_OFFICER_PASSWORD` for the seeded officer account
- `VITE_API_URL` for the frontend

Extra notes and API samples are in `docs/`.

## Recent banking workflow updates

- Every SmartBank account now exposes the SmartBank IFSC code: `SBNK0000001`.
- Internal SmartBank transfers credit the recipient account and create an incoming ledger entry.
- Customer transaction history includes incoming transfers and marks them as `RECEIVED`.
- HIGH-risk transfers (score >= 70) are officer-review only. Customer password and OTP cannot release them. Other held transfers request a one-time email code (5-minute expiry, five failed attempts, five sends, 60-second resend delay). The code is hashed, tied to one transfer and invalidated on completion or rejection.
- Customers can use **Forgot password** on the login screen; reset links are delivered to registered email, not displayed in the UI.


## Password reset email

Forgot Password now sends the reset link to the registered email address. The token is never returned in the HTTP response or displayed by the frontend.

For local Gmail testing, create a Google App Password and set these PowerShell environment variables before starting Spring Boot:

```powershell
$env:SMARTBANK_MAIL_USERNAME="yourbanktest@gmail.com"
$env:SMARTBANK_MAIL_PASSWORD="your-16-character-app-password"
$env:SMARTBANK_FRONTEND_URL="http://localhost:5173"
```

For deployment, set the same variables in the hosting platform's environment/secrets settings. Never commit the SMTP password to Git.

## Creating another bank officer

A logged-in `BANK_OFFICER` can create another officer through:

```http
POST http://localhost:8081/api/officer/officers
Authorization: Bearer <current-officer-jwt>
Content-Type: application/json

{
  "username": "officer2",
  "email": "officer2@example.com",
  "password": "Officer@456"
}
```

The new user is automatically created with `BANK_OFFICER` + `ACTIVE`. A normal customer cannot call this endpoint.


## Registration Email Verification
New customer registration now requires Gmail ownership verification. The application accepts only Gmail-format addresses, checks duplicate username/email, sends a 6-digit OTP by email, expires the OTP after 5 minutes, and allows at most 5 incorrect attempts. The customer and savings account are created only after successful OTP verification.

Configure `SMARTBANK_MAIL_USERNAME` and `SMARTBANK_MAIL_PASSWORD` with a Gmail App Password. The Spring Boot Admin Server dependency is not required for SmartBank and has been removed so it does not interfere with the mail sender.


## Deploying (Vercel + separate backend)

Vercel hosts the **frontend** (`frontend/`). The Spring Boot API needs a long-running JVM and MySQL, which Vercel does not provide, so deploy it on a container host (Render, Railway, Fly.io, ...) using the included `Dockerfile`, with a managed MySQL.

1. **Backend**: deploy this folder's `Dockerfile`. Set `SMARTBANK_DB_URL` (e.g. `jdbc:mysql://host:3306/db`), `SMARTBANK_DB_USERNAME`, `SMARTBANK_DB_PASSWORD`, `SMARTBANK_JWT_SECRET`, `SMARTBANK_OFFICER_PASSWORD`, `SMARTBANK_MAIL_USERNAME`, `SMARTBANK_MAIL_PASSWORD`, `SMARTBANK_FRONTEND_URL` (your Vercel URL) and `SMARTBANK_ALLOWED_ORIGINS` (your Vercel URL).
2. **Frontend**: import the repo in Vercel, set **Root Directory = `frontend`**, and add `VITE_API_URL` = the backend's public HTTPS URL. Redeploy after changing it (Vite bakes it in at build time).

## Transfer safeguards

- Risk thresholds: LOW below 40, MEDIUM 40–69, HIGH 70 and above. HIGH always blocks; other transfers are held whenever the assessment requires verification. Possible scam wording (urgent, KYC update, refund, lottery, job fee) triggers a warning and verification even at a LOW score; combined with a new beneficiary it increases the score further.
- A first qualifying transfer to a beneficiary added within 24 hours is held for two hours by default (INR 10,000 or more). Neither officer approval nor OTP can complete it before the deadline. The customer can return to Transactions when cooling-off ends. No automatic debit occurs.
- Daily limit: INR 100,000 per source account per Indian calendar day by default. Only actual transfer debits count; the limit is checked again under an account write lock at completion, including officer releases.
- Configure `SMARTBANK_DAILY_TRANSFER_LIMIT`, `SMARTBANK_COOLING_THRESHOLD`, and `SMARTBANK_COOLING_HOURS` on the backend. Notification emails and OTP use the existing configured mail relay/SMTP; email failures prevent OTP issuance but never reverse a completed debit. Notifications are saved with the transfer, then email delivery retries up to five times.
- Transactions includes CSV/PDF exports of the current filtered view. SmartBot explains held transfers using allowlisted stored reason codes locally; no balances or account data are passed to Gemini. Legacy holds without reason codes get a generic explanation.
- Transfer audit records are separate from risk reasons; officer-only GET /api/transactions/reference/{reference}/audit shows actor, action, timestamp and request IP (as seen by the server). Existing holds retain their original risk text.
- This demo records external transfers internally; it does not integrate an actual banking settlement network. Email OTP is step-up verification, not phishing-resistant authentication.
