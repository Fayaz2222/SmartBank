import { apiFetch } from "../lib/api";
const API = import.meta.env.VITE_API_URL || "http://localhost:8081";
export function deviceHeaders() {
  try { const value = localStorage.getItem("sb_release_device"); return value ? {"X-SmartBank-Device": value} : {}; } catch { return {}; }
}
async function call(path, token, method="POST", body) {
  const response = await apiFetch(API+path,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token,...deviceHeaders()}: {})},...(body?{body:JSON.stringify(body)}:{})});
  const result = await response.json().catch(()=>({}));
  if(response.status===401) throw new Error("SESSION_EXPIRED");
  if(!response.ok) throw new Error(result.message || "Unable to complete the request.");
  if(result.deviceCredential) {try {localStorage.setItem("sb_release_device",result.deviceCredential);} catch { /* browser storage unavailable */ }}
  return result;
}
const path=(ref,action)=>"/api/transactions/reference/"+encodeURIComponent(ref)+"/"+action;
export const requestRelease=(ref,token)=>call(path(ref,"otp"),token);
export const releaseHold=(ref,otp,token)=>call(path(ref,"confirm"),token,"POST",{otp});
export const cancelHold=(ref,token)=>call(path(ref,"cancel"),token);
export const cancelByLink=token=>call("/api/public/cancel-hold",null,"POST",{token});
export const listNotifications=token=>call("/api/notifications",token,"GET");
export const markNotification=(id,token)=>call("/api/notifications/"+id+"/read",token);
