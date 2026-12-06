import BankIcon from "./BankIcon";
import ResponsiveDialog from "./ResponsiveDialog";
import { useEffect, useState } from "react";
import { requestRelease, releaseHold } from "../services/holdService";
export default function HoldReleaseModal({reference,token,onComplete,onClose,onLogout}) {
  const [method,setMethod]=useState("");
  const [otp,setOtp]=useState("");
  const [busy,setBusy]=useState(false);
  const [retryAt,setRetryAt]=useState(0);
  const [now,setNow]=useState(() => Date.now());
  const [error,setError]=useState("");
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  const act=async (verify)=>{
    setBusy(true);setError("");
    try {
      if(verify) onComplete(await releaseHold(reference,method==="OTP"?otp:null,token));
      else {const result=await requestRelease(reference,token);setMethod(result.method);setRetryAt(Date.now()+60000);setOtp("");}
    } catch(e){if(e.message==="SESSION_EXPIRED")onLogout();else setError(e.message);}
    finally{setBusy(false);}
  };
  const seconds=Math.max(0,Math.ceil((retryAt-now)/1000));
  return <ResponsiveDialog className="hold-release-dialog" label="Verify held transfer" onClose={onClose}>
    <div className="dialog-content">
    <strong>Release held transfer</strong>
    {!method && <button className="back-dashboard-button" disabled={busy} onClick={()=>act(false)}>Request secure release</button>}
    {method==="DEVICE" && <p>This browser was verified by email OTP. Confirm to release the transfer.</p>}
    {method==="OTP" && <><p>Enter the six-digit code sent to your registered email. Never share your code.</p><input aria-label="Verification code" value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,"").slice(0,6))} inputMode="numeric" autoComplete="one-time-code" maxLength={6}/><button className="back-dashboard-button" disabled={busy||seconds>0} onClick={()=>act(false)}>{seconds? "Resend in "+seconds+"s":"Resend code"}</button></>}
    {method && <button className="back-dashboard-button" disabled={busy||(method==="OTP"&&otp.length!==6)} onClick={()=>act(true)}>Confirm release</button>}
    {error && <p role="alert" className="dashboard-error">{error}</p>}
    <button className="back-dashboard-button" disabled={busy} onClick={onClose}><BankIcon name="close"/> Close</button>
  </div></ResponsiveDialog>;
}
