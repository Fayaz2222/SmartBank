const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

export async function getBeneficiaries(customerId, token) {
  const response = await fetch(
    `${API_URL}/api/beneficiaries/customer/${customerId}`,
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

  const data = await response.json().catch(() => []);

  if (!response.ok) {
    throw new Error(
      data.message ||
      data.error ||
      "Unable to load beneficiaries."
    );
  }

  return data;
}

export async function addBeneficiary(
  customerId,
  beneficiaryData,
  token
) {
  const response = await fetch(
    `${API_URL}/api/beneficiaries/customer/${customerId}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(beneficiaryData),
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
      "Unable to add beneficiary."
    );
  }

  return data;
}

export async function blockBeneficiary(
  beneficiaryId,
  token
) {
  const response = await fetch(
    `${API_URL}/api/beneficiaries/${beneficiaryId}/block`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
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
      "Unable to block beneficiary."
    );
  }

  return data;
}

export async function activateBeneficiary(
  beneficiaryId,
  token
) {
  const response = await fetch(
    `${API_URL}/api/beneficiaries/${beneficiaryId}/activate`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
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
      "Unable to activate beneficiary."
    );
  }

  return data;
}