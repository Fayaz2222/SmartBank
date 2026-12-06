import { useEffect, useRef, useState } from "react";

const API=import.meta.env.VITE_API_URL || "http://localhost:8081";
const fields=[
  ["fullName","Full legal name","text","name",100],["phone","Mobile number","tel","tel-national",15],
  ["dateOfBirth","Date of birth","date","bday"],["addressLine","Address","text","street-address",200],
  ["city","City","text","address-level2",60],["state","State","text","address-level1",60],
  ["pincode","PIN code","text","postal-code",6],
];
const docTypes=[["PASSPORT","Passport"],["DRIVING_LICENCE","Driving licence"],["VOTER_ID","Voter ID"],["MASKED_AADHAAR","Masked Aadhaar only"]];
function Preview({file,alt}) {
  const image=useRef(null);
  useEffect(()=>{if(!file||!image.current)return;const value=URL.createObjectURL(file);image.current.src=value;return ()=>URL.revokeObjectURL(value);},[file]);
  return file ? <img ref={image} className="kyc-image" alt={alt}/> : null;
}
export default function KycOnboarding({token,status,onStatus,onLogout}) {
  const [details,setDetails]=useState(()=>Object.fromEntries(fields.map(([key])=>[key,status[key]||""])));
  const [step,setStep]=useState(0);
  const [idDocument,setIdDocument]=useState(null);
  const [selfie,setSelfie]=useState(null);
  const [documentType,setDocumentType]=useState("PASSPORT");
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [lastStatus,setLastStatus]=useState(status);
  const submitted=lastStatus.kycStatus==="SUBMITTED";
  const locked=["BLOCKED","CLOSED"].includes(lastStatus.customerStatus);
  const refresh=async()=>{
    setBusy(true);setError("");
    try {const r=await fetch(API+"/api/kyc/status",{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});
      const data=await r.json();if(!r.ok)throw new Error(data.message||"Unable to check status.");
      setLastStatus(data);onStatus(data);
    }catch(e){setError(e.message);}finally{setBusy(false);}
  };
  function choose(file,setter){
    setError("");if(!file)return;
    if(file.size>5*1024*1024||!["image/jpeg","image/png"].includes(file.type)){setter(null);setError("Choose a JPEG or PNG image up to 5 MB.");return;}
    setter(file);
  }
  const submit=async()=>{
    if(!consent||!idDocument||!selfie)return;
    setBusy(true);setError("");
    try{
      const form=new FormData();Object.entries(details).forEach(([k,v])=>form.set(k,v));
      form.set("documentType",documentType);form.set("consent","true");form.set("idDocument",idDocument);form.set("selfie",selfie);
      const r=await fetch(API+"/api/kyc/submit",{method:"POST",headers:{Authorization:`Bearer ${token}`},body:form});const data=await r.json();
      if(!r.ok)throw new Error(data.message||"Unable to submit identity verification.");
      setIdDocument(null);setSelfie(null);setLastStatus(data);onStatus(data);
    }catch(e){setError(e.message);}finally{setBusy(false);}
  };
  return <main className="kyc-shell">
    <div className="kyc-brand"><strong>SmartBank</strong><button type="button" className="back-dashboard-button" onClick={onLogout}>Sign out</button></div>
    <section className="kyc-card">
      <span className="eyebrow">IDENTITY VERIFICATION</span>
      <h1>{submitted?"Your KYC is under review":locked?"Banking access restricted":"Complete your KYC"}</h1>
      <p>{submitted?"A bank officer will review your submitted identity and selfie. Your account will be available after approval.":locked?"Contact bank support to resolve your account status.":"Verify your identity before your savings account and banking features are enabled."}</p>
      {error&&<p className="dashboard-error" role="alert">{error}</p>}
      {(submitted||locked)?<div className="kyc-stack"><span className="status-pill">{locked?lastStatus.customerStatus:"Submitted · awaiting review"}</span>{lastStatus.submittedAt&&<p>Submitted: {new Date(lastStatus.submittedAt).toLocaleString()}</p>}<button className="primary-action-button" type="button" onClick={refresh} disabled={busy}>{busy?"Checking…":"Refresh status"}</button></div>:<>
        {lastStatus.kycStatus==="REJECTED"&&<div className="dashboard-error"><strong>Changes required</strong><p>{lastStatus.rejectionReason}</p><p>Correct the details and submit new images.</p></div>}
        <ol className="kyc-steps" aria-label="Verification steps">{["Personal details","ID document","Selfie","Review"].map((label,i)=><li key={label} aria-current={i===step?"step":undefined} className={step>=i?"done":""}>{i+1}. {label}</li>)}</ol>
        {step===0&&<form className="kyc-stack" onSubmit={e=>{e.preventDefault();setStep(1);setError("");}}>
          <div className="kyc-grid">{fields.map(([key,label,type,auto,max])=><label key={key}>{label}<input type={type} autoComplete={auto} value={details[key]} maxLength={max} required pattern={key==="pincode"?"[0-9]{6}":undefined} max={key==="dateOfBirth"?new Date().toISOString().slice(0,10):undefined} inputMode={key==="pincode"?"numeric":undefined} onChange={e=>setDetails(v=>({...v,[key]:e.target.value}))}/></label>)}</div>
          <button className="primary-action-button" type="submit">Continue to ID upload</button>
        </form>}
        {step===1&&<div className="kyc-stack"><label>Government ID type<select value={documentType} onChange={e=>setDocumentType(e.target.value)}>{docTypes.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><p>Upload a readable JPEG or PNG of your ID (5 MB maximum). This is a demonstration platform; use synthetic or redacted sample documents rather than real identity documents. If using Aadhaar, use a masked copy only. Do not enter identity numbers or passwords here.</p><label>Photo of ID<input type="file" accept="image/jpeg,image/png" onChange={e=>choose(e.target.files[0],setIdDocument)}/></label><Preview file={idDocument} alt="Selected identity document"/><div className="kyc-actions"><button className="back-dashboard-button" onClick={()=>setStep(0)}>Back</button><button className="primary-action-button" disabled={!idDocument} onClick={()=>setStep(2)}>Continue</button></div></div>}
        {step===2&&<div className="kyc-stack"><p>Take a clear, well-lit photo of your face. Use the front camera on supported phones, or choose an existing selfie on desktop.</p><label>Capture or upload selfie<input type="file" accept="image/jpeg,image/png" capture="user" onChange={e=>choose(e.target.files[0],setSelfie)}/></label><Preview file={selfie} alt="Selected selfie"/><div className="kyc-actions"><button className="back-dashboard-button" onClick={()=>setStep(1)}>Back</button><button className="primary-action-button" disabled={!selfie} onClick={()=>setStep(3)}>Review details</button></div></div>}
        {step===3&&<div className="kyc-stack"><div className="kyc-grid">{fields.map(([key,label])=><div key={key}><small>{label}</small><p><strong>{details[key]}</strong></p></div>)}</div><div className="kyc-grid"><div><strong>{docTypes.find(x=>x[0]===documentType)?.[1]}</strong><Preview file={idDocument} alt="ID preview"/></div><div><strong>Selfie</strong><Preview file={selfie} alt="Selfie preview"/></div></div><label className="kyc-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I confirm these details are accurate and consent to manual review of my images by a bank officer.</label><div className="kyc-actions"><button className="back-dashboard-button" disabled={busy} onClick={()=>setStep(2)}>Back</button><button className="primary-action-button" disabled={!consent||busy} onClick={submit}>{busy?"Submitting…":"Submit KYC for review"}</button></div></div>}
      </>}
    </section>
  </main>;
}
