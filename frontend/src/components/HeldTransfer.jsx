import {useEffect,useState} from "react";
import HoldReleaseModal from "./HoldReleaseModal";
import {cancelHold} from "../services/holdService";
export default function HeldTransfer({reference,status,releaseAfter,holdUntil,holdMode,amount,payee,reason,token,onComplete,onLogout}) {
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [now,setNow]=useState(() => Date.now());
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  const end=holdUntil||releaseAfter;
  // Backend dates without an offset are server UTC.
  const endTime=end?Date.parse(/[Zz]|[+-]\d\d:\d\d$/.test(end)?end:end+"Z"):null;
  const remaining=endTime?Math.max(0,Math.ceil((endTime-now)/1000)):null;
  const cancel=async()=>{
    if(!window.confirm("Cancel this held transfer? No money will move."))return;
    setBusy(true);setError("");
    try{await cancelHold(reference,token);onComplete({transactionReference:reference,status:"FAILED",riskReason:"Cancelled by customer"});}
    catch(e){if(e.message==="SESSION_EXPIRED")onLogout();else setError(e.message);}
    finally{setBusy(false);}
  };
  return <div className="held-transfer" style={{marginTop:12,display:"grid",gap:8}}>
    {amount!=null && <strong>₹{Number(amount).toLocaleString("en-IN")} {payee?"to "+payee:""}</strong>}
    {reason&&<p>{reason}</p>}
    <strong>{status==="BLOCKED"?"High-risk hold — verification required":"Transfer on hold"}</strong>
    {endTime&&<p>On hold until {new Date(endTime).toLocaleString()} ({remaining?Math.floor(remaining/3600)+"h "+Math.floor(remaining%3600/60)+"m "+remaining%60+"s":"awaiting final status"})</p>}
    <p>{holdMode==="AUTO_RELEASE"?"Automatically releases at expiry if all checks pass.":"Expires without verification."} No funds have moved.</p>
    {remaining!==0&&<><button className="back-dashboard-button" disabled={busy} onClick={()=>setOpen(true)}>Release now</button><button className="back-dashboard-button" disabled={busy} onClick={cancel}>Cancel transfer</button></>}
    {remaining===0&&<button className="back-dashboard-button" onClick={()=>window.location.reload()}>Refresh status</button>}
    {open&&<HoldReleaseModal reference={reference} token={token} onComplete={r=>{setOpen(false);onComplete(r);}} onClose={()=>setOpen(false)} onLogout={onLogout}/>}
    {error&&<p role="alert" className="dashboard-error">{error}</p>}
    <button type="button" className="back-dashboard-button" onClick={()=>window.dispatchEvent(new CustomEvent("smartbot:held",{detail:reference}))}>Ask SmartBot why it was held</button>
  </div>;
}
