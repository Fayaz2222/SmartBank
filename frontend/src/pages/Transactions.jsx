import HeldTransfer from "../components/HeldTransfer";
import { downloadStatementPdf } from "../lib/statementPdf";
import Notifications from "../components/Notifications";
import { apiFetch } from "../lib/api";
import { useEffect, useState } from "react";
import { getAccountTransactions } from "../services/transactionService";
import "../styles/transactions.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

function Transactions({ token, onNavigate, onLogout }) {
  const [account, setAccount] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [transactions, setTransactions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [filterType, setFilterType] = useState("ALL");

  // ================= LOAD ACCOUNT =================

  useEffect(() => {
    loadData();
  }, [token]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      };

      // Load logged-in customer
      const meResponse = await apiFetch(
        `${API_URL}/api/customers/me`,
        {
          headers,
        }
      );

      if (
        meResponse.status === 401 ||
        meResponse.status === 403
      ) {
        onLogout();
        return;
      }

      if (!meResponse.ok) {
        throw new Error("Unable to load your profile.");
      }

      const me = await meResponse.json();

      setCustomer(me);

      const customerId = me.id;

      // Load account
      const accountResponse = await apiFetch(
        `${API_URL}/api/accounts/customer/${customerId}`,
        {
          headers,
        }
      );

      if (
        accountResponse.status === 401 ||
        accountResponse.status === 403
      ) {
        onLogout();
        return;
      }

      if (!accountResponse.ok) {
        throw new Error("Unable to load account details.");
      }

      const accountData = await accountResponse.json();

      const selectedAccount = Array.isArray(accountData)
        ? accountData[0]
        : accountData;

      setAccount(selectedAccount || null);

      // Load transactions
      if (selectedAccount?.id) {
        const transactionData =
          await getAccountTransactions(
            selectedAccount.id,
            token
          );

        setTransactions(
          Array.isArray(transactionData)
            ? transactionData
            : []
        );
      }
    } catch (err) {
      console.error("Transactions error:", err);

      if (err.message === "SESSION_EXPIRED") {
        onLogout();
        return;
      }

      setError(
        err.message ||
          "Unable to load transaction history."
      );
    } finally {
      setLoading(false);
    }
  };

  // ================= FORMATTERS =================

  const formatCurrency = (value) => {
    return `₹${Number(value || 0).toLocaleString(
      "en-IN",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    )}`;
  };

  const formatDate = (value) => {
    if (!value) return "-";

    return new Date(value).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const displayName =
    customer?.fullName ||
    account?.customer?.fullName ||
    "Fayaz";

  // ================= FILTER =================

  const filteredTransactions = transactions.filter(
    (transaction) => {
      const reference =
        transaction.transactionReference || "";

      const type =
        transaction.transactionType || "";

      const status =
        transaction.status || "";

      const matchesSearch =
        reference
          .toLowerCase()
          .includes(search.toLowerCase()) ||
        type
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesStatus =
        filterStatus === "ALL" ||
        status === filterStatus;

      const matchesType =
        filterType === "ALL" ||
        type === filterType;

      const when = transaction.createdAt ? new Date(transaction.createdAt) : null;
      const amount = Number(transaction.amount);
      const matchesFrom = !fromDate || (when && when >= new Date(`${fromDate}T00:00:00`));
      const matchesTo = !toDate || (when && when <= new Date(`${toDate}T23:59:59`));
      const matchesMin = minAmount === "" || amount >= Number(minAmount);
      const matchesMax = maxAmount === "" || amount <= Number(maxAmount);

      return (
        matchesSearch &&
        matchesStatus &&
        matchesType &&
        matchesFrom && matchesTo && matchesMin && matchesMax
      );
    }
  );

  const exportCsv = () => {
    const esc = (v) => {
      let t = String(v ?? "");
      if (/^[\s\uFEFF]*[=+\-@]/.test(t)) t = `'${t}`; // block spreadsheet formula injection
      return `"${t.replace(/"/g, '""')}"`;
    };
    const rows = [["Reference", "Type", "Direction", "Amount (INR)", "Status", "Date", "Description"]].concat(
      filteredTransactions.map((t) => [t.transactionReference, t.transactionType, t.direction, t.amount, t.status, t.createdAt, t.description])
    );
    const blob = new Blob(["\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `smartbank-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // ================= STATISTICS =================

  const completedCount = transactions.filter(
    (transaction) =>
      transaction.status === "COMPLETED"
  ).length;

  const pendingCount = transactions.filter(
    (transaction) =>
      transaction.status === "PENDING" ||
      transaction.status === "PROCESSING"
  ).length;

  const failedCount = transactions.filter(
    (transaction) =>
      transaction.status === "FAILED" ||
      transaction.status === "BLOCKED"
  ).length;

  // ================= LOADING =================

  if (loading) {
    return (
      <main className="loading-screen">
        <div className="loading-logo">₹</div>

        <div className="loading-spinner" />

        <h2>Loading SmartBank</h2>

        <p>
          Preparing your transaction history...
        </p>
      </main>
    );
  }

  // ================= PAGE =================

  return (
    <div className="banking-layout">

      {/* ================= SIDEBAR ================= */}

      <aside className="sidebar">

        <div className="sidebar-brand">

          <div className="sidebar-logo">
            ₹
          </div>

          <div>
            <strong>SmartBank</strong>
            <span>Digital Banking</span>
          </div>

        </div>

        <div className="sidebar-section-title">
          MAIN MENU
        </div>

        <nav className="sidebar-nav">

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("dashboard")
            }
          >
            <span>⌂</span>
            Dashboard
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("transfer")
            }
          >
            <span>↗</span>
            Transfer Money
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("beneficiaries")
            }
          >
            <span>♙</span>
            Beneficiaries
          </button>

          <button
            className="nav-link active"
            onClick={() =>
              onNavigate("transactions")
            }
          >
            <span>▤</span>
            Transactions
          </button>

        </nav>

        <div className="sidebar-section-title">
          SECURITY
        </div>

        <nav className="sidebar-nav">

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("security")
            }
          >
            <span>◇</span>
            Security
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("safety")
            }
          >
            <span>🛡</span>
            Safety Center
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("profile")
            }
          >
            <span>◯</span>
            My Profile
          </button>

        </nav>

        <div className="sidebar-bottom">

          <div className="support-card">

            <div className="support-icon">
              ?
            </div>

            <div>
              <strong>Need help?</strong>
              <span>
                Contact SmartBank support
              </span>
            </div>

          </div>

          <button
            className="logout-button"
            onClick={onLogout}
          >
            <span>↪</span>
            Logout
          </button>

        </div>

      </aside>

      {/* ================= MAIN ================= */}

      <main className="main-area">

        {/* TOPBAR */}

        <header className="topbar">

          <div className="mobile-brand">

            <div className="sidebar-logo">
              ₹
            </div>

            <strong>SmartBank</strong>

          </div>

          <div className="topbar-actions">

            <button type="button" className="topbar-signout" onClick={onLogout} aria-label="Sign out">
              <span aria-hidden="true">↪</span> Sign out
            </button>

            <Notifications token={token}/>

            <div className="topbar-divider" />

            <div className="user-profile">

              <div className="avatar">
                {displayName
                  .charAt(0)
                  .toUpperCase()}
              </div>

              <div className="user-info">

                <strong>
                  {displayName}
                </strong>

                <span>
                  Customer
                </span>

              </div>

            </div>

          </div>

        </header>

        {/* PAGE CONTENT */}

        <div className="page-content">

          {error && (
            <div className="dashboard-error">
              <span>!</span>
              {error}
            </div>
          )}

          {/* PAGE HEADING */}

          <div className="page-heading">

            <div>

              <span className="eyebrow">
                ACCOUNT ACTIVITY
              </span>

              <h1>
                Transaction History
              </h1>

              <p>
                Review and track all activity
                associated with your account.
              </p>

            </div>

            <button
              className="refresh-button"
              onClick={loadData}
            >
              ↻ Refresh
            </button>

          </div>

          {/* ACCOUNT SUMMARY */}

          <section className="transaction-account-card">

            <div className="transaction-account-icon">
              ₹
            </div>

            <div className="transaction-account-info">

              <span>
                PRIMARY ACCOUNT
              </span>

              <strong>
                {account?.accountNumber ||
                  "----"}
              </strong>

              <small>
                {account?.accountType ||
                  "Savings"}{" "}
                Account
              </small>

            </div>

            <div className="transaction-account-balance">

              <span>
                AVAILABLE BALANCE
              </span>

              <strong>
                {formatCurrency(
                  account?.balance
                )}
              </strong>

            </div>

          </section>

          {/* STATISTICS */}

          <section className="transaction-stats">

            <article className="transaction-stat-card">

              <div className="transaction-stat-icon total">
                ▤
              </div>

              <div>
                <span>
                  Total Transactions
                </span>

                <strong>
                  {transactions.length}
                </strong>
              </div>

            </article>

            <article className="transaction-stat-card">

              <div className="transaction-stat-icon completed">
                ✓
              </div>

              <div>
                <span>
                  Completed
                </span>

                <strong>
                  {completedCount}
                </strong>
              </div>

            </article>

            <article className="transaction-stat-card">

              <div className="transaction-stat-icon pending">
                ◷
              </div>

              <div>
                <span>
                  Pending
                </span>

                <strong>
                  {pendingCount}
                </strong>
              </div>

            </article>

            <article className="transaction-stat-card">

              <div className="transaction-stat-icon failed">
                !
              </div>

              <div>
                <span>
                  Failed / Blocked
                </span>

                <strong>
                  {failedCount}
                </strong>
              </div>

            </article>

          </section>

          {/* TRANSACTION TABLE CARD */}

          <section className="transactions-card full-transactions-card">

            <div className="section-header">

              <div>

                <h2>
                  All Transactions
                </h2>

                <p>
                  Complete history of your
                  account activity
                </p>

              </div>

              <span className="transaction-count">
                {filteredTransactions.length}{" "}
                records
              </span>

            </div>

            {/* FILTERS */}

            <div className="transaction-filters">

              <div className="transaction-search">

                <span>⌕</span>

                <input
                  type="text"
                  placeholder="Search reference or type..."
                  value={search}
                  onChange={(event) =>
                    setSearch(
                      event.target.value
                    )
                  }
                />

              </div>

              <select
                value={filterType}
                onChange={(event) =>
                  setFilterType(
                    event.target.value
                  )
                }
              >
                <option value="ALL">
                  All Types
                </option>

                <option value="TRANSFER">
                  Transfer
                </option>

                <option value="DEPOSIT">
                  Deposit
                </option>

                <option value="WITHDRAWAL">
                  Withdrawal
                </option>
              </select>

              <select
                value={filterStatus}
                onChange={(event) =>
                  setFilterStatus(
                    event.target.value
                  )
                }
              >
                <option value="ALL">
                  All Status
                </option>

                <option value="COMPLETED">
                  Completed
                </option>

                <option value="PENDING">
                  Pending
                </option>

                <option value="PROCESSING">
                  Processing
                </option>

                <option value="FAILED">
                  Failed
                </option>

                <option value="BLOCKED">
                  Blocked
                </option>
              </select>

            </div>

            <div className="transaction-filters transaction-filters-extra">
              <label>From
                <input type="date" value={fromDate} max={toDate || undefined} onChange={(e) => setFromDate(e.target.value)} />
              </label>
              <label>To
                <input type="date" value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)} />
              </label>
              <label>Min ₹
                <input type="number" inputMode="decimal" min="0" value={minAmount} onChange={(e) => setMinAmount(e.target.value)} />
              </label>
              <label>Max ₹
                <input type="number" inputMode="decimal" min="0" value={maxAmount} onChange={(e) => setMaxAmount(e.target.value)} />
              </label>
              <button type="button" className="csv-button" onClick={exportCsv} disabled={filteredTransactions.length === 0}>
                ⬇ Export CSV
              </button>
              <button type="button" className="csv-button" disabled={!filteredTransactions.length} onClick={() => downloadStatementPdf(filteredTransactions)}>⬇ Export PDF</button>
            </div>

            {/* EMPTY */}

            {filteredTransactions.length === 0 && (
              <div className="empty-state">

                <div>
                  ▤
                </div>

                <h3>
                  No transactions found
                </h3>

                <p>
                  {transactions.length === 0
                    ? "Your banking activity will appear here."
                    : "Try changing your search or filters."}
                </p>

              </div>
            )}

            {/* TABLE */}

            {filteredTransactions.length > 0 && (
              <div className="transaction-table-wrapper">

                <table className="transaction-table">

                  <thead>

                    <tr>

                      <th>
                        Transaction
                      </th>

                      <th>
                        Reference
                      </th>

                      <th>
                        Amount
                      </th>

                      <th>
                        Status
                      </th>

                      <th>
                        Risk
                      </th>

                      <th>
                        Date
                      </th>

                    </tr>

                  </thead>

                  <tbody>

                    {filteredTransactions.map(
                      (transaction) => {

                        const type =
                          transaction.transactionType ||
                          "TRANSACTION";

                        const status =
                          transaction.status ||
                          "UNKNOWN";

                        return (
                          <tr
                            key={
                              transaction.id
                            }
                          >

                            <td data-label="Transaction">

                              <div className="transaction-main">

                                <div className="transaction-icon">
                                  {type ===
                                  "TRANSFER"
                                    ? "↗"
                                    : type ===
                                      "DEPOSIT"
                                    ? "↓"
                                    : type ===
                                      "WITHDRAWAL"
                                    ? "↑"
                                    : "₹"}
                                </div>

                                <div>

                                  <strong>
                                    {transaction.beneficiaryName || type}
                                  </strong>

                                  <span>
                                    {transaction.direction || "SENT"}{transaction.counterpartyAccountNumber ? ` • A/C ${transaction.counterpartyAccountNumber}` : ""}
                                  </span>

                                </div>

                              </div>

                            </td>

                            <td data-label="Reference">

                              <div className="reference-cell">

                                <strong>
                                  {transaction
                                    .transactionReference ||
                                    `TXN-${transaction.id}`}
                                </strong>

                              </div>

                            </td>

                            <td data-label="Amount">

                              <strong className="transaction-amount">
                                {formatCurrency(
                                  transaction.amount
                                )}
                              </strong>

                            </td>

                            <td data-label="Status">

                              <span
                                className={`status-pill ${status.toLowerCase()}`}
                              >
                                {status}
                              </span>
                              {transaction.direction !== "RECEIVED" && ["PENDING","BLOCKED"].includes(status) &&
                                <HeldTransfer reference={transaction.transactionReference} status={status} releaseAfter={transaction.releaseAfter}
                                  token={token} onLogout={onLogout} onComplete={loadData}/>}

                            </td>

                            <td data-label="Risk">

                              <span
                                className={`risk-score ${
                                  Number(
                                    transaction.riskScore ||
                                      0
                                  ) >= 70
                                    ? "high"
                                    : Number(
                                        transaction.riskScore ||
                                          0
                                      ) >= 40
                                    ? "medium"
                                    : "low"
                                }`}
                              >
                                {transaction.riskScore ??
                                  "-"}
                              </span>

                            </td>

                            <td data-label="Date">

                              <span className="transaction-date">
                                {formatDate(
                                  transaction.createdAt
                                )}
                              </span>

                            </td>

                          </tr>
                        );
                      }
                    )}

                  </tbody>

                </table>

              </div>
            )}

          </section>

        </div>

      </main>

    </div>
  );
}

export default Transactions;