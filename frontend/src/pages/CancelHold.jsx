import BankArt from "../components/BankArt";
import {useEffect,useState} from "react";
import {cancelByLink} from "../services/holdService";
export default function CancelHold({onNavigate}) {
  const [token]=useState(()=>new URLSearchParams(window.location.search).get("token"));
  useEffect(()=>{window.history.replaceState({}, "", "/cancel-hold");},[]);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const submit=async()=>{setBusy(true);try{setMessage((await cancelByLink(token)).message);window.history.replaceState({}, "", "/cancel-hold");}catch(e){setMessage(e.message);}finally{setBusy(false);}};
  return <main className="information-card cancel-hold-card"><BankArt kind="safety" className="public-card-art"/><h1>Cancel a held transfer</h1><p>Confirm cancellation. If the link is still valid, the transfer will be stopped before money moves.</p><button className="back-dashboard-button" disabled={busy||!!message} onClick={submit}>Cancel held transfer</button>{message&&<p role="status">{message}</p>}<button className="back-dashboard-button" onClick={()=>onNavigate("/")}>Return to SmartBank</button></main>;
}
