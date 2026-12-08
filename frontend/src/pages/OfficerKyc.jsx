import BankIcon from "../components/BankIcon";
import BankArt from "../components/BankArt";
import { useEffect, useState, useCallback } from "react";
const API=import.meta.env.VITE_API_URL || "http://localhost:8081";
const api=async(token,path,options={})=>{
  const r=await fetch(API+path,{...options,headers:{Authorization:`Bearer ${token}`,...options.headers},cache:"no-store"});
  if(!r.ok){const data=await r.json().catch(()=>({}));throw new Error(data.message||"KYC request failed.");}return r;
};
function Review({item,token,onDone,onClose}){
  const [urls,setUrls]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [checks,setChecks]=useState({identityMatches:false,documentValid:false,selfieMatches:false});
  const [reason,setReason]=useState("");
  useEffect(()=>{
    let active=true;const created=[];const controller=new AbortController();
    Promise.all(["ID","SELFIE"].map(async kind=>{
      const r=await api(token,`/api/admin/kyc/submissions/${item.id}/files/${kind}`,{signal:controller.signal});
      const blob=await r.blob();const url=URL.createObjectURL(blob);
      if(!active){URL.revokeObjectURL(url);return null;}created.push(url);return url;
    })).then(result=>{if(active)setUrls(result);}).catch(e=>{if(active)setError(e.message);});
    return ()=>{active=false;controller.abort();created.forEach(URL.revokeObjectURL);};
  },[token,item.id]);
  async function decide(action){
    setBusy(true);setError("");
    try{await api(token,`/api/admin/kyc/${item.customerId}/${action}`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({submissionId:item.id,...checks,reason:reason.trim()})});onDone();}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <section className="kyc-card kyc-review">
    <div className="section-header"><h2>Review {item.fullName}</h2><button disabled={busy} className="back-dashboard-button" onClick={onClose}><BankIcon name="arrowLeft"/> Back to queue</button></div>
    <p>Submission #{item.id} · Customer #{item.customerId} · {item.documentType?.replaceAll("_"," ")}</p>
    <div className="kyc-grid">{[["Full name",item.fullName],["Date of birth",item.dateOfBirth],["Phone",item.phone],["Address",[item.addressLine,item.city,item.state,item.pincode].join(", ")]].map(([label,value])=><div key={label}><small>{label}</small><p><strong>{value}</strong></p></div>)}</div>
    {error&&<p className="dashboard-error" role="alert">{error}</p>}
    <div className="kyc-grid">{["Identity document","Selfie"].map((label,i)=><div key={label}><h3>{label}</h3>{urls?<><img className="kyc-image" src={urls[i]} alt={label}/><a href={urls[i]} target="_blank" rel="noopener noreferrer">View full-size {label.toLowerCase()}</a></>:<p>Loading private image…</p>}</div>)}</div>
    <h3>Manual review checklist</h3>
    {Object.entries({identityMatches:"Name and date of birth match the identity document",documentValid:"Document is legible and appears valid",selfieMatches:"Selfie appears to match the ID portrait"}).map(([key,label])=><label key={key} className="kyc-check"><input type="checkbox" disabled={!urls||busy} checked={checks[key]} onChange={e=>setChecks(v=>({...v,[key]:e.target.checked}))}/>{label}</label>)}
    <label>Rejection reason<textarea maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Required when rejecting. Explain what the customer should correct."/></label>
    <div className="kyc-actions"><button className="primary-action-button" disabled={busy||!urls||!Object.values(checks).every(Boolean)} onClick={()=>decide("verify")}>Approve and activate account</button><button className="back-dashboard-button" disabled={busy||!reason.trim()} onClick={()=>decide("reject")}>Reject submission</button></div>
  </section>;
}
export default function OfficerKyc({token}){
  const [items,setItems]=useState(null),[error,setError]=useState(""),[selected,setSelected]=useState(null);
  const load=useCallback(async()=>{
    setError("");
    try{const r=await api(token,"/api/admin/kyc/queue");setItems(await r.json());}catch(e){setError(e.message);}
  },[token]);
  useEffect(()=>{let active=true;api(token,"/api/admin/kyc/queue").then(r=>r.json()).then(data=>{if(active)setItems(data);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[token]);
  return <><div className="page-heading illustrated-heading"><div><span className="eyebrow">COMPLIANCE</span><h1>KYC Verification</h1><p>Review submitted identity documents and selfies.</p></div><button className="back-dashboard-button" onClick={()=>{setSelected(null);load();}}><BankIcon name="refresh"/> Refresh queue</button><BankArt kind="identity"/>
        </div>
    {error&&<p className="dashboard-error" role="alert">{error}</p>}
    {selected?<Review key={selected.id} item={selected} token={token} onClose={()=>setSelected(null)} onDone={()=>{setSelected(null);load();}}/>:<section className="transactions-card"><h2>Awaiting review</h2>{!items?<p>Loading submissions…</p>:items.length===0?<div className="visual-note"><BankArt kind="empty" className="compact-art"/><p>No pending KYC submissions.</p></div>:items.map(item=><article className="kyc-queue-row" key={item.id}><div><strong>{item.fullName}</strong><p>Customer #{item.customerId} · {item.documentType?.replaceAll("_"," ")}</p><small>{new Date(item.submittedAt).toLocaleString()}</small></div><button className="primary-action-button" onClick={()=>setSelected(item)}>Review documents</button></article>)}</section>}
  </>;
}
