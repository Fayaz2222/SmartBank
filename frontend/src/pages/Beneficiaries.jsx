import BankIcon from "../components/BankIcon";
import BankArt from "../components/BankArt";
import DrawerClose from "../components/DrawerClose";
import CustomerTopbar from "../components/CustomerTopbar";
import { useEffect, useState } from "react";
import { apiFetch, displayName } from "../lib/api";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

function Beneficiaries({
  token,
  onLogout,
  onNavigate,
}) {
  const [beneficiaries, setBeneficiaries] =
    useState([]);

  const [customerId, setCustomerId] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [actionId, setActionId] =
    useState(null);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [showAddForm, setShowAddForm] =
    useState(false);

  const [formData, setFormData] = useState({
    beneficiaryName: "",
    accountNumber: "",
    bankName: "",
    ifscCode: "",
  });

  // =========================================================
  // AUTH HEADERS
  // =========================================================

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  // =========================================================
  // LOAD BENEFICIARIES
  // =========================================================

  useEffect(() => {
    loadBeneficiaries();
  }, []);

  const loadBeneficiaries = async () => {
    try {
      setLoading(true);
      setError("");

      // -------------------------------------------------------
      // 1. GET LOGGED-IN CUSTOMER
      // -------------------------------------------------------

      const customerResponse = await apiFetch(
        `${API_URL}/api/customers/me`,
        {
          headers: authHeaders,
        }
      );

      if (
        customerResponse.status === 401 ||
        customerResponse.status === 403
      ) {
        onLogout();
        return;
      }

      if (!customerResponse.ok) {
        throw new Error(
          "Unable to load customer details."
        );
      }

      const customerData =
        await customerResponse.json();

      const loggedInCustomerId =
        customerData.id;

      if (!loggedInCustomerId) {
        throw new Error(
          "Customer ID not found."
        );
      }

      setCustomerId(loggedInCustomerId);

      // -------------------------------------------------------
      // 2. GET BENEFICIARIES
      // -------------------------------------------------------

      const response = await apiFetch(
        `${API_URL}/api/beneficiaries/customer/${loggedInCustomerId}`,
        {
          method: "GET",
          headers: authHeaders,
        }
      );

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        onLogout();
        return;
      }

      if (!response.ok) {
        throw new Error(
          "Unable to load beneficiaries."
        );
      }

      const data =
        await response.json();

      setBeneficiaries(
        Array.isArray(data)
          ? data
          : []
      );

    } catch (err) {
      console.error(
        "Beneficiary loading error:",
        err
      );

      setError(
        err.message ||
          "Unable to load beneficiaries."
      );

    } finally {
      setLoading(false);
    }
  };

  // =========================================================
  // FORM INPUT
  // =========================================================

  const handleInputChange = (event) => {
    const { name, value } =
      event.target;

    setFormData((previous) => ({
      ...previous,
      [name]:
        name === "ifscCode"
          ? value.toUpperCase()
          : value,
    }));
  };

  // =========================================================
  // ADD BENEFICIARY
  // =========================================================

  const handleAddBeneficiary =
    async (event) => {
      event.preventDefault();

      setError("");
      setSuccess("");

      if (!customerId) {
        setError(
          "Unable to identify customer."
        );
        return;
      }

      const beneficiaryName =
        formData.beneficiaryName.trim();

      const accountNumber =
        formData.accountNumber.trim();

      const bankName =
        formData.bankName.trim();

      const ifscCode =
        formData.ifscCode
          .trim()
          .toUpperCase();

      if (!beneficiaryName) {
        setError(
          "Please enter the beneficiary name."
        );
        return;
      }

      if (!accountNumber) {
        setError(
          "Please enter the account number."
        );
        return;
      }

      if (
        accountNumber.length < 8 ||
        accountNumber.length > 20
      ) {
        setError(
          "Account number must be between 8 and 20 characters."
        );
        return;
      }

      if (!bankName) {
        setError(
          "Please enter the bank name."
        );
        return;
      }

      if (!ifscCode) {
        setError(
          "Please enter the IFSC code."
        );
        return;
      }

      const ifscPattern =
        /^[A-Z]{4}0[A-Z0-9]{6}$/;

      if (!ifscPattern.test(ifscCode)) {
        setError(
          "Invalid IFSC code. Example: SBIN0000001"
        );
        return;
      }

      try {
        setSaving(true);

        const requestData = {
          beneficiaryName,
          accountNumber,
          bankName,
          ifscCode,
        };

        console.log(
          "Adding beneficiary:",
          requestData
        );

        const response =
          await apiFetch(
            `${API_URL}/api/beneficiaries/customer/${customerId}`,
            {
              method: "POST",
              headers: authHeaders,
              body: JSON.stringify(
                requestData
              ),
            }
          );

        if (
          response.status === 401 ||
          response.status === 403
        ) {
          onLogout();
          return;
        }

        const responseText =
          await response.text();

        if (!response.ok) {
          let message =
            "Unable to add beneficiary.";

          try {
            const errorData =
              JSON.parse(
                responseText
              );

            message =
              errorData.message ||
              errorData.error ||
              message;

          } catch {
            if (responseText) {
              message =
                responseText;
            }
          }

          throw new Error(message);
        }

        const newBeneficiary =
          responseText
            ? JSON.parse(
                responseText
              )
            : null;

        if (newBeneficiary) {
          setBeneficiaries(
            (previous) => [
              ...previous,
              newBeneficiary,
            ]
          );
        } else {
          await loadBeneficiaries();
        }

        setFormData({
          beneficiaryName: "",
          accountNumber: "",
          bankName: "",
          ifscCode: "",
        });

        setShowAddForm(false);

        setSuccess(
          "Beneficiary added successfully."
        );

      } catch (err) {
        console.error(
          "Add beneficiary error:",
          err
        );

        setError(
          err.message ||
            "Unable to add beneficiary."
        );

      } finally {
        setSaving(false);
      }
    };

  // =========================================================
  // BLOCK BENEFICIARY
  // =========================================================

  const handleBlock =
    async (beneficiaryId) => {
      setError("");
      setSuccess("");
      setActionId(beneficiaryId);

      try {
        const response =
          await apiFetch(
            `${API_URL}/api/beneficiaries/${beneficiaryId}/block`,
            {
              method: "PUT",
              headers: authHeaders,
            }
          );

        if (
          response.status === 401 ||
          response.status === 403
        ) {
          onLogout();
          return;
        }

        if (!response.ok) {
          throw new Error(
            "Unable to block beneficiary."
          );
        }

        const updated =
          await response.json();

        setBeneficiaries(
          (previous) =>
            previous.map(
              (beneficiary) =>
                beneficiary.id ===
                beneficiaryId
                  ? updated
                  : beneficiary
            )
        );

        setSuccess(
          "Beneficiary blocked successfully."
        );

      } catch (err) {
        console.error(
          "Block beneficiary error:",
          err
        );

        setError(
          err.message ||
            "Unable to block beneficiary."
        );

      } finally {
        setActionId(null);
      }
    };

  // =========================================================
  // ACTIVATE BENEFICIARY
  // =========================================================

  const handleActivate =
    async (beneficiaryId) => {
      setError("");
      setSuccess("");
      setActionId(beneficiaryId);

      try {
        const response =
          await apiFetch(
            `${API_URL}/api/beneficiaries/${beneficiaryId}/activate`,
            {
              method: "PUT",
              headers: authHeaders,
            }
          );

        if (
          response.status === 401 ||
          response.status === 403
        ) {
          onLogout();
          return;
        }

        if (!response.ok) {
          throw new Error(
            "Unable to activate beneficiary."
          );
        }

        const updated =
          await response.json();

        setBeneficiaries(
          (previous) =>
            previous.map(
              (beneficiary) =>
                beneficiary.id ===
                beneficiaryId
                  ? updated
                  : beneficiary
            )
        );

        setSuccess(
          "Beneficiary activated successfully."
        );

      } catch (err) {
        console.error(
          "Activate beneficiary error:",
          err
        );

        setError(
          err.message ||
            "Unable to activate beneficiary."
        );

      } finally {
        setActionId(null);
      }
    };

  // =========================================================
  // CANCEL FORM
  // =========================================================

  const handleCancel = () => {
    setShowAddForm(false);

    setFormData({
      beneficiaryName: "",
      accountNumber: "",
      bankName: "",
      ifscCode: "",
    });

    setError("");
  };

  // =========================================================
  // LOADING
  // =========================================================

  if (loading) {
    return (
      <main className="loading-screen">

        <div className="loading-logo">
          ₹
        </div>

        <div className="loading-spinner" />

        <h2>
          Loading SmartBank
        </h2>

        <p>
          Loading your beneficiaries...
        </p>

      </main>
    );
  }

  // =========================================================
  // PAGE
  // =========================================================

  return (
    <div className="banking-layout">

      {/* SIDEBAR */}

      <aside className="sidebar" id="banking-navigation" aria-label="Banking navigation">
        <DrawerClose />

        <div className="sidebar-brand">

          <div className="sidebar-logo">
            ₹
          </div>

          <div>
            <strong>
              SmartBank
            </strong>

            <span>
              Digital Banking
            </span>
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
            <span><BankIcon name="home"/></span>
            Dashboard
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("transfer")
            }
          >
            <span><BankIcon name="transfer"/></span>
            Transfer Money
          </button>

          <button
            className="nav-link active"
            onClick={() =>
              onNavigate("beneficiaries")
            }
          >
            <span><BankIcon name="users"/></span>
            Beneficiaries
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("transactions")
            }
          >
            <span><BankIcon name="activity"/></span>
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
            <span><BankIcon name="lock"/></span>
            Security
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("safety")
            }
          >
            <span><BankIcon name="shield"/></span>
            Safety Center
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("profile")
            }
          >
            <span><BankIcon name="profile"/></span>
            My Profile
          </button>

        </nav>

        <div className="sidebar-bottom">

          <div className="support-card">

            <BankArt kind="assistant" className="support-art"/>

            <div>
              <strong>
                Need help?
              </strong>

              <span>
                Contact SmartBank support
              </span>
            </div>

          </div>

          <button
            className="logout-button"
            onClick={onLogout}
          >
            <span><BankIcon name="logout"/></span>
            Logout
          </button>

        </div>

      </aside>

      {/* MAIN */}

      <main className="main-area">

        <CustomerTopbar token={token} onLogout={onLogout} name={displayName()}/>

        <div className="page-content">

          <div className="page-heading illustrated-heading">

            <div>

              <span className="eyebrow">
                SMARTBANK
              </span>

              <h1>
                Beneficiaries
              </h1>

              <p>
                Manage your registered
                beneficiaries securely.
              </p>

            </div>

            <button
              className="back-dashboard-button"
              onClick={() =>
                onNavigate("dashboard")
              }
            >
              <BankIcon name="arrowLeft"/> Back to Dashboard
            </button>

          <BankArt kind="identity"/>
        </div>

          {error && (
            <div
              className="dashboard-error"
              style={{
                marginBottom: "20px",
              }}
            >
              <span>
                !
              </span>

              {error}
            </div>
          )}

          {success && (
            <div
              style={{
                background: "#ecfdf3",
                color: "#087443",
                border: "1px solid #b7ebcd",
                padding: "14px 18px",
                borderRadius: "10px",
                marginBottom: "20px",
                fontWeight: "600",
              }}
            >
              ✓ {success}
            </div>
          )}

          {/* ADD BENEFICIARY */}

          <section className="transactions-card">

            <div className="section-header">

              <div>

                <h2 className="visual-section-title"><BankIcon name="users"/> <span>Add Beneficiary</span></h2>

                <p>
                  Register a new beneficiary
                  for secure transfers.
                </p>

              </div>

              {!showAddForm && (
                <button
                  className="back-dashboard-button"
                  onClick={() => {
                    setShowAddForm(true);
                    setError("");
                    setSuccess("");
                  }}
                >
                  <BankIcon name="plus"/> Add Beneficiary
                </button>
              )}

            </div>

            {showAddForm && (
              <form
                onSubmit={
                  handleAddBeneficiary
                }
                style={{
                  padding: "10px 0 10px",
                }}
              >

                <div className="adaptive-form-grid">

                  <div>

                    <label
                      style={{
                        display: "block",
                        marginBottom: "8px",
                        fontWeight: "600",
                      }}
                    >
                      Beneficiary Name
                    </label>

                    <input
                      type="text"
                      name="beneficiaryName"
                      value={
                        formData.beneficiaryName
                      }
                      onChange={
                        handleInputChange
                      }
                      placeholder="Enter beneficiary name"
                      maxLength={100}
                      disabled={saving}
                      style={{
                        width: "100%",
                        padding: "13px 14px",
                        border:
                          "1px solid #d8dee9",
                        borderRadius: "8px",
                        fontSize: "15px",
                        boxSizing:
                          "border-box",
                      }}
                    />

                  </div>

                  <div>

                    <label
                      style={{
                        display: "block",
                        marginBottom: "8px",
                        fontWeight: "600",
                      }}
                    >
                      Account Number
                    </label>

                    <input
                      type="text"
                      name="accountNumber"
                      value={
                        formData.accountNumber
                      }
                      onChange={
                        handleInputChange
                      }
                      placeholder="Enter account number"
                      minLength={8}
                      maxLength={20}
                      disabled={saving}
                      style={{
                        width: "100%",
                        padding: "13px 14px",
                        border:
                          "1px solid #d8dee9",
                        borderRadius: "8px",
                        fontSize: "15px",
                        boxSizing:
                          "border-box",
                      }}
                    />

                  </div>

                  <div>

                    <label
                      style={{
                        display: "block",
                        marginBottom: "8px",
                        fontWeight: "600",
                      }}
                    >
                      Bank Name
                    </label>

                    <input
                      type="text"
                      name="bankName"
                      value={
                        formData.bankName
                      }
                      onChange={
                        handleInputChange
                      }
                      placeholder="Enter bank name"
                      maxLength={100}
                      disabled={saving}
                      style={{
                        width: "100%",
                        padding: "13px 14px",
                        border:
                          "1px solid #d8dee9",
                        borderRadius: "8px",
                        fontSize: "15px",
                        boxSizing:
                          "border-box",
                      }}
                    />

                  </div>

                  <div>

                    <label
                      style={{
                        display: "block",
                        marginBottom: "8px",
                        fontWeight: "600",
                      }}
                    >
                      IFSC Code
                    </label>

                    <input
                      type="text"
                      name="ifscCode"
                      value={
                        formData.ifscCode
                      }
                      onChange={
                        handleInputChange
                      }
                      placeholder="Example: SBIN0000001"
                      maxLength={11}
                      disabled={saving}
                      style={{
                        width: "100%",
                        padding: "13px 14px",
                        border:
                          "1px solid #d8dee9",
                        borderRadius: "8px",
                        fontSize: "15px",
                        textTransform:
                          "uppercase",
                        boxSizing:
                          "border-box",
                      }}
                    />

                  </div>

                </div>

                <div
                  style={{
                    display: "flex",
                    gap: "12px",
                    marginTop: "22px",
                  }}
                >

                  <button
                    type="submit"
                    className="back-dashboard-button"
                    disabled={saving}
                  >
                    {saving
                      ? "Adding..."
                      : "✓ Add Beneficiary"}
                  </button>

                  <button
                    type="button"
                    className="back-dashboard-button"
                    onClick={handleCancel}
                    disabled={saving}
                  ><BankIcon name="close"/> Cancel</button>

                </div>

              </form>
            )}

          </section>

          {/* BENEFICIARY LIST */}

          <section
            className="transactions-card"
            style={{
              marginTop: "24px",
            }}
          >

            <div className="section-header">

              <div>

                <div className="visual-card-heading"><h2 className="visual-section-title"><BankIcon name="users"/> <span>Your Beneficiaries</span></h2><BankArt kind="identity" className="card-art"/></div>

                <p>
                  {beneficiaries.length}{" "}
                  registered beneficiary
                  {beneficiaries.length !== 1
                    ? "ies"
                    : ""}
                </p>

              </div>

              <button
                className="view-all-button"
                onClick={
                  loadBeneficiaries
                }
              >
                <BankIcon name="refresh"/> Refresh
              </button>

            </div>

            {beneficiaries.length === 0 ? (

              <div
                className="empty-state"
                style={{
                  padding: "50px 20px",
                }}
              >
<BankArt kind="empty" className="empty-art"/>


                <h3>
                  No beneficiaries
                </h3>

                <p>
                  Add a beneficiary to start
                  making transfers.
                </p>

                <button
                  className="back-dashboard-button"
                  style={{
                    marginTop: "20px",
                  }}
                  onClick={() => {
                    setShowAddForm(true);
                    setError("");
                    setSuccess("");
                  }}
                >
                  <BankIcon name="plus"/> Add Beneficiary
                </button>

              </div>

            ) : (

              <div className="transaction-list">

                {beneficiaries.map(
                  (beneficiary) => {

                    const isActive =
                      beneficiary.status ===
                      "ACTIVE";

                    const isProcessing =
                      actionId ===
                      beneficiary.id;

                    return (
                      <div
                        className="transaction-row detail-row"
                        key={
                          beneficiary.id
                        }
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "minmax(200px, 1.5fr) minmax(150px, 1fr) minmax(120px, .8fr) auto",
                          gap: "20px",
                          alignItems:
                            "center",
                        }}
                      >

                        <div
                          className="transaction-main"
                        >

                          <div
                            className="transaction-icon"
                          ><BankIcon name="users"/></div>

                          <div>

                            <strong>
                              {
                                beneficiary.beneficiaryName
                              }
                            </strong>

                            <span>
                              A/C:{" "}
                              {
                                beneficiary.accountNumber
                              }
                            </span>

                          </div>

                        </div>

                        <div
                          className="transaction-reference"
                        >

                          <span>
                            Bank
                          </span>

                          <strong>
                            {
                              beneficiary.bankName
                            }
                          </strong>

                          <span>
                            IFSC:{" "}
                            {
                              beneficiary.ifscCode
                            }
                          </span>

                        </div>

                        <div
                          className="transaction-status"
                        >

                          <span
                            className={`status-pill ${
                              isActive
                                ? "completed"
                                : "blocked"
                            }`}
                          >
                            {
                              beneficiary.status
                            }
                          </span>

                        </div>

                        <div
                          style={{
                            display: "flex",
                            gap: "8px",
                          }}
                        >

                          {isActive ? (

                            <button
                              className="back-dashboard-button"
                              disabled={
                                isProcessing
                              }
                              onClick={() =>
                                handleBlock(
                                  beneficiary.id
                                )
                              }
                              style={{
                                whiteSpace:
                                  "nowrap",
                              }}
                            >
                              {isProcessing
                                ? "..."
                                : "Block"}
                            </button>

                          ) : (

                            <button
                              className="back-dashboard-button"
                              disabled={
                                isProcessing
                              }
                              onClick={() =>
                                handleActivate(
                                  beneficiary.id
                                )
                              }
                              style={{
                                whiteSpace:
                                  "nowrap",
                              }}
                            >
                              {isProcessing
                                ? "..."
                                : "Activate"}
                            </button>

                          )}

                        </div>

                      </div>
                    );
                  }
                )}

              </div>

            )}

          </section>

          {/* SECURITY NOTE */}

          <section
            className="information-card"
            style={{
              marginTop: "24px",
            }}
          >

            <div className="section-header">

              <div>

                <h2 className="visual-section-title"><BankIcon name="shield"/> <span>Transfer Security</span></h2>

                <p>
                  Keep your beneficiary
                  information secure.
                </p>

              </div>

              <span className="verified-badge">
                ✓ Secure
              </span>

            </div>

            <div className="information-grid">

              <div>

                <span>
                  Beneficiaries
                </span>

                <strong>
                  {beneficiaries.length}
                </strong>

              </div>

              <div>

                <span>
                  Active
                </span>

                <strong>
                  {
                    beneficiaries.filter(
                      (item) =>
                        item.status ===
                        "ACTIVE"
                    ).length
                  }
                </strong>

              </div>

              <div>

                <span>
                  Blocked
                </span>

                <strong>
                  {
                    beneficiaries.filter(
                      (item) =>
                        item.status ===
                        "BLOCKED"
                    ).length
                  }
                </strong>

              </div>

              <div>

                <span>
                  Customer ID
                </span>

                <strong>
                  {customerId || "-"}
                </strong>

              </div>

            </div>

          </section>

        </div>

      </main>

    </div>
  );
}

export default Beneficiaries;