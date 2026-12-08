const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

export async function getAccountTransactions(accountId, token) {
  const response = await fetch(
    `${API_URL}/api/transactions/account/${accountId}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  if (response.status === 401 || response.status === 403) {
    throw new Error("SESSION_EXPIRED");
  }

  if (!response.ok) {
    throw new Error("Unable to load transactions");
  }

  return response.json();
}

export async function getTransaction(transactionId, token) {
  const response = await fetch(
    `${API_URL}/api/transactions/${transactionId}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );

  if (response.status === 401 || response.status === 403) {
    throw new Error("SESSION_EXPIRED");
  }

  if (!response.ok) {
    throw new Error("Unable to load transaction details");
  }

  return response.json();
}