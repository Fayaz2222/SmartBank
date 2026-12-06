import { useEffect, useState } from "react";
import { apiFetch, setDisplayName } from "../lib/api";
import "../styles/profile-editor.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";
const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry"];
const OCCUPATIONS = ["Salaried", "Self-employed", "Business owner", "Student", "Homemaker", "Retired", "Other"];

export default function ProfileEditor({ token, onLogout, onSaved }) {
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const [form, setForm] = useState(null);
  const [meta, setMeta] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    let alive = true;
    apiFetch(`${API_URL}/api/customers/me/profile`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (r) => {
        if (r.status === 401) { onLogout(); return null; }
        return r.ok ? r.json() : null;
      })
      .then((d) => {
        if (!alive || !d) return;
        setMeta({ locked: d.identityLocked, phoneConfirmed: d.phoneConfirmed, complete: d.profileComplete, kyc: d.kycStatus });
        setForm({
          fullName: d.fullName || "", dateOfBirth: d.dateOfBirth || "", phone: d.phone || "",
          addressLine: d.addressLine || "", city: d.city || "", state: d.state || "", pincode: d.pincode || "",
          occupation: d.occupation || "", emergencyContactName: d.emergencyContactName || "", emergencyContactPhone: d.emergencyContactPhone || "",
        });
      })
      .catch(() => alive && setNotice({ type: "error", text: "Could not load your details." }));
    return () => { alive = false; };
     
  }, [token]);

  if (!form) return <section className="pe-card"><p className="pe-hint">Loading your details…</p></section>;

  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setNotice(null); };

  const submit = async (e) => {
    e.preventDefault();
    const digits = (v) => v.replace(/[\s-]/g, "").replace(/^\+91/, "");
    if (!/^[6-9]\d{9}$/.test(digits(form.phone))) return setNotice({ type: "error", text: "Enter a valid 10-digit mobile number." });
    if (form.pincode && !/^[1-9]\d{5}$/.test(form.pincode)) return setNotice({ type: "error", text: "PIN code must be 6 digits." });
    if (form.emergencyContactPhone && !/^[6-9]\d{9}$/.test(digits(form.emergencyContactPhone))) return setNotice({ type: "error", text: "Emergency contact phone must be a valid 10-digit number." });
    setSaving(true);
    try {
      const res = await apiFetch(`${API_URL}/api/customers/me/profile`, {
        method: "PUT", headers,
        body: JSON.stringify({ ...form, phone: digits(form.phone), emergencyContactPhone: form.emergencyContactPhone ? digits(form.emergencyContactPhone) : "" }),
      });
      if (res.status === 401) { onLogout(); return; }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Could not save your details.");
      setMeta({ locked: data.identityLocked, phoneConfirmed: data.phoneConfirmed, complete: data.profileComplete, kyc: data.kycStatus });
      setForm((f) => ({ ...f, phone: data.phone }));
      setDisplayName(data.fullName);
      setNotice({ type: "success", text: "Your details were saved." });
      onSaved?.();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const field = (id, label, props = {}) => (
    <div className={`pe-field ${props.wide ? "wide" : ""}`}>
      <label htmlFor={`pe-${id}`}>{label}</label>
      <input id={`pe-${id}`} value={form[id]} onChange={set(id)} {...props} />
    </div>
  );

  return (
    <section className="pe-card" id="edit-details">
      <h2>Your details</h2>
      <p className="pe-hint">Keep these up to date so the bank can reach you and verify it is really you.</p>

      {(!meta.phoneConfirmed || !meta.complete) && (
        <p className="pe-banner" role="status">
          {!meta.phoneConfirmed
            ? "Please confirm your own mobile number below. The one on file may not be yours."
            : "Please complete your address and occupation."}
        </p>
      )}

      <form onSubmit={submit} noValidate>
        <h3>Basic details</h3>
        <div className="pe-grid">
          {field("fullName", "Full name", { maxLength: 100, disabled: meta.locked, autoComplete: "name" })}
          {field("dateOfBirth", "Date of birth", { type: "date", disabled: meta.locked, max: new Date().toISOString().slice(0, 10) })}
          {field("phone", "Mobile number", { type: "tel", inputMode: "numeric", maxLength: 20, autoComplete: "tel-national" })}
        </div>
        {meta.locked && <p className="pe-hint">Your identity is verified, so name and date of birth can only be changed through support.</p>}

        <h3>Address</h3>
        <div className="pe-grid">
          {field("addressLine", "Address", { maxLength: 200, wide: true, autoComplete: "street-address" })}
          {field("city", "City", { maxLength: 60, autoComplete: "address-level2" })}
          <div className="pe-field">
            <label htmlFor="pe-state">State</label>
            <select id="pe-state" value={form.state} onChange={set("state")}>
              <option value="">Select state</option>
              {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          {field("pincode", "PIN code", { inputMode: "numeric", maxLength: 6, autoComplete: "postal-code" })}
        </div>

        <h3>More about you</h3>
        <div className="pe-grid">
          <div className="pe-field">
            <label htmlFor="pe-occupation">Occupation</label>
            <select id="pe-occupation" value={form.occupation} onChange={set("occupation")}>
              <option value="">Select occupation</option>
              {OCCUPATIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          {field("emergencyContactName", "Emergency contact name (optional)", { maxLength: 100 })}
          {field("emergencyContactPhone", "Emergency contact mobile (optional)", { type: "tel", inputMode: "numeric", maxLength: 20 })}
        </div>

        {notice && <p className={`pe-notice ${notice.type}`} role="status">{notice.text}</p>}
        <button type="submit" className="pe-save" disabled={saving}>{saving ? "Saving…" : "Save details"}</button>
      </form>
    </section>
  );
}
