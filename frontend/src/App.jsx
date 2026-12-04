import { useState } from "react";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import OfficerDashboard from "./pages/OfficerDashboard";
import Transfer from "./pages/Transfer";
import Beneficiaries from "./pages/Beneficiaries";
import Transactions from "./pages/Transactions";
import Profile from "./pages/Profile";
import Security from "./pages/Security";

import "./styles/dashboard.css";
import "./styles/theme.css";
import "./styles/neumorphism.css";

function App() {
  const [token, setToken] = useState(
    localStorage.getItem("smartbank_token")
  );

  const [role, setRole] = useState(
    localStorage.getItem("smartbank_role")
  );

  const [activePage, setActivePage] = useState("dashboard");

  const handleLogin = (loginToken, loginRole) => {
    localStorage.setItem("smartbank_token", loginToken);
    localStorage.setItem("smartbank_role", loginRole);

    setToken(loginToken);
    setRole(loginRole);
    setActivePage("dashboard");
  };

  const handleLogout = () => {
    localStorage.removeItem("smartbank_token");
    localStorage.removeItem("smartbank_role");

    setToken(null);
    setRole(null);
    setActivePage("dashboard");
  };

  const handleNavigate = (page) => {
    setActivePage(page);
  };

  // =========================================
  // LOGIN
  // =========================================

  if (!token) {
    return <Login onLogin={handleLogin} />;
  }

  // =========================================
  // BANK OFFICER
  // =========================================

  if (role === "BANK_OFFICER") {
    return (
      <OfficerDashboard
        token={token}
        onLogout={handleLogout}
        onNavigate={handleNavigate}
      />
    );
  }

  // =========================================
  // CUSTOMER DASHBOARD
  // =========================================

  if (activePage === "dashboard") {
    return (
      <Dashboard
        token={token}
        onLogout={handleLogout}
        onNavigate={handleNavigate}
      />
    );
  }

  if (activePage === "transfer") {
    return (
      <Transfer
        token={token}
        onLogout={handleLogout}
        onNavigate={handleNavigate}
      />
    );
  }

  if (activePage === "beneficiaries") {
    return (
      <Beneficiaries
        token={token}
        onLogout={handleLogout}
        onNavigate={handleNavigate}
      />
    );
  }

  if (activePage === "transactions") {
    return (
      <Transactions
        token={token}
        onLogout={handleLogout}
        onNavigate={handleNavigate}
      />
    );
  }

  if (activePage === "profile") {
    return (
      <Profile
        token={token}
        onLogout={handleLogout}
        onNavigate={handleNavigate}
      />
    );
  }

  if (activePage === "security") {
    return (
      <Security
        token={token}
        onLogout={handleLogout}
        onNavigate={handleNavigate}
      />
    );
  }

  return null;
}

export default App;