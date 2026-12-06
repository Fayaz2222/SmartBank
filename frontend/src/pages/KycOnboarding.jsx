import BankIcon from "../components/BankIcon";
import BankArt from "../components/BankArt";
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
function CameraCapture({selfie,onCapture,onError}) {
  const video=useRef(null),stream=useRef(null),generation=useRef(0);
  const [camera,setCamera]=useState("idle");
  function stop(){
    generation.current++;
    stream.current?.getTracks().forEach(track=>track.stop());
    stream.current=null;
    if(video.current)video.current.srcObject=null;
  }
  useEffect(()=>()=>{generation.current++;stream.current?.getTracks().forEach(track=>track.stop());},[]);
  async function start(){
    stop();onCapture(null);onError("");setCamera("starting");
    const attempt=generation.current;
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error("Live camera is unavailable. Open SmartBank over HTTPS in a supported browser with a camera.");
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:"user",width:{ideal:960},height:{ideal:720}}});
      if(generation.current!==attempt){media.getTracks().forEach(track=>track.stop());return;}
      stream.current=media;
      video.current.srcObject=media;
      await video.current.play();
      if(generation.current===attempt)setCamera("ready");
    }catch(e){
      if(generation.current!==attempt)return;
      stop();setCamera("idle");
      onError(e.name==="NotAllowedError"?"Camera permission denied. Allow camera access in your browser and try again.":e.name==="NotFoundError"?"No camera detected. Connect a webcam or use a camera-equipped device.":e.name==="NotReadableError"?"Camera is unavailable or in use by another app. Close that app and try again.":e.message||"Unable to open camera.");
    }
  }
  function capture(){
    const frame=video.current;
    if(!frame?.videoWidth||!frame.videoHeight||!stream.current?.getVideoTracks().some(t=>t.readyState==="live")){onError("Camera is not ready. Please try again.");return;}
    const attempt=generation.current;
    const canvas=document.createElement("canvas"),scale=Math.min(1,960/Math.max(frame.videoWidth,frame.videoHeight));
    canvas.width=Math.round(frame.videoWidth*scale);canvas.height=Math.round(frame.videoHeight*scale);
    canvas.getContext("2d").drawImage(frame,0,0,canvas.width,canvas.height);
    canvas.toBlob(blob=>{
      if(generation.current!==attempt)return;
      if(!blob){onError("Unable to capture selfie. Try again.");return;}
      onCapture(new File([blob],"live-selfie.jpg",{type:"image/jpeg"}));stop();setCamera("idle");onError("");
    },"image/jpeg",0.82);
  }
  return <div className="kyc-camera">
    <video ref={video} playsInline muted autoPlay className="kyc-image" aria-label="Live camera preview" hidden={camera==="idle"}/>
    {selfie&&<Preview file={selfie} alt="Captured live selfie"/>}
    {camera==="ready"?<button type="button" className="primary-action-button" onClick={capture}><BankIcon name="camera"/> Capture selfie</button>:<button type="button" className="primary-action-button" disabled={camera==="starting"} onClick={start}>{camera==="starting"?"Opening camera…":selfie?"Retake selfie":"Open live camera"}</button>}
    {camera!=="idle"&&<button type="button" className="back-dashboard-button" onClick={()=>{stop();setCamera("idle");}}>Close camera</button>}
  </div>;
}
const PDF_LIMIT=50000;
async function fetchKyc(path,token,options={}){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),90000);
  try{
    const r=await fetch(API+path,{...options,headers:{Authorization:`Bearer ${token}`},signal:controller.signal,cache:"no-store"});
    const data=await r.json().catch(()=>null);
    if(!r.ok)throw new Error(data?.message||(r.status===413?"Upload is too large. Choose a PDF under 50 KB.":r.status===401||r.status===403?"Session expired or access denied. Sign in again.":`Request failed (HTTP ${r.status}). Please try again.`));
    if(!data?.kycStatus)throw new Error("The server returned an unexpected response. Use Refresh status before retrying.");
    return data;
  }catch(e){
    if(e.name==="AbortError"||e instanceof TypeError)throw new Error("Could not reach SmartBank. Check your connection, then check your KYC status before resubmitting.",{cause:e});
    throw e;
  }finally{clearTimeout(timeout);}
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
    try {const data=await fetchKyc("/api/kyc/status",token);setLastStatus(data);onStatus(data);}
    catch(e){setError(e.message);}finally{setBusy(false);}
  };
  async function choosePdf(file){
    setError("");setIdDocument(null);
    if(!file)return;
    if(file.size>=PDF_LIMIT||file.size<8){setError("Choose a PDF smaller than 50 KB (50,000 bytes).");return;}
    try{
      if(await file.slice(0,5).text()!=="%PDF-"){setError("Upload a valid PDF file, not a renamed image.");return;}
      setIdDocument(file);
    }catch{setError("Unable to read the selected PDF. Please choose it again.");}
  }
  const submit=async()=>{
    if(!consent||!idDocument||!selfie||busy)return;
    setBusy(true);setError("");
    try{
      const form=new FormData();Object.entries(details).forEach(([k,v])=>form.set(k,v));
      form.set("documentType",documentType);form.set("consent","true");form.set("idDocument",idDocument,"identity.pdf");form.set("selfie",selfie);
      const data=await fetchKyc("/api/kyc/submit",token,{method:"POST",body:form});
      setIdDocument(null);setSelfie(null);setLastStatus(data);onStatus(data);
    }catch(e){
      // A response may have been lost after the server committed the submission.
      try{
        const data=await fetchKyc("/api/kyc/status",token);
        if(["SUBMITTED","VERIFIED"].includes(data.kycStatus)){setLastStatus(data);onStatus(data);return;}
      }catch{/* Preserve the original actionable error. */}
      setError(e.message);
    }finally{setBusy(false);}
  };
  return <main className="kyc-shell">
    <div className="kyc-brand"><strong>SmartBank</strong><button type="button" className="back-dashboard-button" onClick={onLogout}><BankIcon name="logout"/> Sign out</button></div>
    <section className="kyc-card">
      <div className="kyc-intro illustrated-heading"><div><span className="eyebrow">IDENTITY VERIFICATION</span>
      <h1>{submitted?"Your KYC is under review":locked?"Banking access restricted":"Complete your KYC"}</h1>
      <p>{submitted?"A bank officer will review your submitted identity and selfie. Your account will be available after approval.":locked?"Contact bank support to resolve your account status.":"Verify your identity before your savings account and banking features are enabled."}</p></div><BankArt kind="identity"/></div>
      {error&&<p className="dashboard-error" role="alert">{error}</p>}
      {(submitted||locked)?<div className="kyc-stack"><span className="status-pill">{locked?lastStatus.customerStatus:"Submitted · awaiting review"}</span>{lastStatus.submittedAt&&<p>Submitted: {new Date(lastStatus.submittedAt).toLocaleString()}</p>}<button className="primary-action-button" type="button" onClick={refresh} disabled={busy}>{busy?"Checking…":"Refresh status"}</button></div>:<>
        {lastStatus.kycStatus==="REJECTED"&&<div className="dashboard-error"><strong>Changes required</strong><p>{lastStatus.rejectionReason}</p><p>Correct the details and submit a new PDF and live selfie.</p></div>}
        <ol className="kyc-steps" aria-label="Verification steps">{["Personal details","ID document","Selfie","Review"].map((label,i)=><li key={label} aria-current={i===step?"step":undefined} className={step>=i?"done":""}><BankIcon name={["profile","file","camera","check"][i]}/> {i+1}. {label}</li>)}</ol>
        {step===0&&<form className="kyc-stack" onSubmit={e=>{e.preventDefault();setStep(1);setError("");}}>
          <div className="kyc-grid">{fields.map(([key,label,type,auto,max])=><label key={key}>{label}<input type={type} autoComplete={auto} value={details[key]} maxLength={max} required pattern={key==="pincode"?"[1-9][0-9]{5}":key==="phone"?"(?:\\+91[ ]?)?[6-9][0-9]{9}":undefined} max={key==="dateOfBirth"?new Date(new Date().setFullYear(new Date().getFullYear()-18)).toISOString().slice(0,10):undefined} inputMode={key==="pincode"?"numeric":undefined} onChange={e=>setDetails(v=>({...v,[key]:e.target.value}))}/></label>)}</div>
          <button className="primary-action-button" type="submit"><BankIcon name="upload"/> Continue to ID upload</button>
        </form>}
        {step===1&&<div className="kyc-stack"><div className="visual-card-heading"><h2>Identity document</h2><BankArt kind="identity" className="card-art"/></div><label>Government ID type<select value={documentType} onChange={e=>setDocumentType(e.target.value)}>{docTypes.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><p>Upload a readable, unlocked PDF of your ID, smaller than 50 KB (up to two pages). This is a demonstration platform; use synthetic or redacted sample documents rather than real identity documents. If using Aadhaar, use a masked copy only. Do not enter identity numbers or passwords here.</p><label>ID document (PDF only, under 50 KB)<input type="file" accept="application/pdf,.pdf" onChange={e=>choosePdf(e.target.files[0])}/></label>{idDocument&&<p className="kyc-file-summary">Selected: {idDocument.name} · {(idDocument.size/1000).toFixed(1)} KB</p>}<div className="kyc-actions"><button className="back-dashboard-button" onClick={()=>setStep(0)}>Back</button><button className="primary-action-button" disabled={!idDocument} onClick={()=>setStep(2)}>Continue</button></div></div>}
        {step===2&&<div className="kyc-stack"><div className="visual-card-heading"><h2>Live camera capture</h2><BankArt kind="identity" className="card-art"/></div><p>Take a clear, well-lit selfie using your device’s front camera or webcam. Gallery uploads are not accepted. Allow camera access when prompted.</p><CameraCapture selfie={selfie} onCapture={setSelfie} onError={setError}/><div className="kyc-actions"><button className="back-dashboard-button" onClick={()=>setStep(1)}>Back</button><button className="primary-action-button" disabled={!selfie} onClick={()=>setStep(3)}>Review details</button></div></div>}
        {step===3&&<div className="kyc-stack"><div className="kyc-grid">{fields.map(([key,label])=><div key={key}><small>{label}</small><p><strong>{details[key]}</strong></p></div>)}</div><div className="kyc-grid"><div><strong>{docTypes.find(x=>x[0]===documentType)?.[1]}</strong><p className="kyc-file-summary">{idDocument?.name} · {idDocument?(idDocument.size/1000).toFixed(1):""} KB</p></div><div><strong>Selfie</strong><Preview file={selfie} alt="Selfie preview"/></div></div><label className="kyc-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I confirm these details are accurate and consent to manual review of my ID and live selfie by a bank officer.</label><div className="kyc-actions"><button className="back-dashboard-button" disabled={busy} onClick={()=>setStep(2)}>Back</button><button className="primary-action-button" disabled={!consent||!idDocument||!selfie||busy} onClick={submit}>{busy?"Submitting…":"Submit KYC for review"}</button></div>{error&&<button type="button" className="back-dashboard-button" disabled={busy} onClick={refresh}><BankIcon name="refresh"/> Check submission status</button>}</div>}
      </>}
    </section>
  </main>;
}
