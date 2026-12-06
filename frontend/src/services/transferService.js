import {deviceHeaders} from "./holdService";
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

export async function transferMoney(transferData, token) {
  const response = await fetch(
    `${API_URL}/api/transactions/transfer`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        ...deviceHeaders(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(transferData),
    }
  );

  if (response.status === 401 || response.status === 403) {
    throw new Error("SESSION_EXPIRED");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message ||
      data.error ||
      "Transfer failed"
    );
  }

  return data;
}

export async function confirmTransfer(reference, otp, token) {
  const response = await fetch(
    `${API_URL}/api/transactions/reference/${encodeURIComponent(reference)}/confirm`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        ...deviceHeaders(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ otp }),
    }
  );
  if (response.status === 401 || response.status === 403) throw new Error("SESSION_EXPIRED");
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || data.error || "Unable to confirm the transfer.");
  return data;
}

export async function requestTransferOtp(reference, token) {
  const response = await fetch(`${API_URL}/api/transactions/reference/${encodeURIComponent(reference)}/otp`, {method:"POST", headers:{Authorization:`Bearer ${token}`}});
  if (response.status === 401 || response.status === 403) throw new Error("SESSION_EXPIRED");
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to send verification code.");
  return data;
}
