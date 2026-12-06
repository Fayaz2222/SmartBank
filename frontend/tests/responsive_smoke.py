"""Layout smoke check using synthetic API responses (no real banking data).
Run with Vite on localhost:5173 and Playwright for Python installed.
Set SMARTBANK_BROWSER to use a custom Chromium executable.
"""
from playwright.sync_api import sync_playwright
from datetime import datetime,timedelta,timezone
import json, re, os
now=datetime.now(timezone.utc)
date=now.isoformat()
hold=(now+timedelta(hours=2)).isoformat()
name="Alexandria Very Long Customer Test Name"
customer=dict(id=1,fullName=name,customerNumber="CUST-000000000123456789",email="long.customer.address.for.layout.testing@example.test",phone="+91 9876543210",status="ACTIVE",kycStatus="VERIFIED",dateOfBirth="1999-01-01",address="Very long address for checking wrapping without clipping 123",occupation="Software engineer",emergencyContact="1234567890",createdAt=date)
account=dict(id=1,accountNumber="123456789012345678",accountType="SAVINGS",balance=98765432.99,status="ACTIVE",customerId=1,customerName=name,createdAt=date)
beneficiary=dict(id=1,beneficiaryName="A very long beneficiary name for adaptive layout",accountNumber="123456789012345678",bankName="Example Bank with a long bank name",ifscCode="EXAM0001234",status="ACTIVE",createdAt=date)
tx=dict(id=1,transactionReference="TXN-20261206-VERY-LONG-REFERENCE123456",transactionType="TRANSFER",direction="SENT",amount=25000.50,status="PENDING",riskLevel="MEDIUM",riskScore=45,description="Urgent payment description with a long explanation",beneficiaryName=beneficiary["beneficiaryName"],holdUntil=hold,holdMode="AUTO_RELEASE",riskReason="New payee, unusually long reference and scam wording detected",createdAt=date,sourceAccountNumber=account["accountNumber"],destinationAccountNumber="987654321098765",customerName=name,accountNumber=account["accountNumber"])
tx2=dict(tx,id=2,status="COMPLETED",transactionReference="TXN-COMPLETED-LONG-EXAMPLE",amount=1234567.89)
device=dict(id=1,deviceName="Android long device model name",deviceIdentifier="device-"+("abcdefghijklmnop"*5),ipAddress="2001:db8:85a3:0000:0000:8a2e:0370:7334",lastSeenAt=date,createdAt=date,trusted=True,status="TRUSTED")
notice=dict(id=1,title="Transfer held for additional verification",message="A long notification message for a held transfer: "+tx["transactionReference"],createdAt=date,readAt=None)
report=dict(id=1,category="UNAUTHORIZED_TRANSACTION",description="A long report description and notification about a suspicious transfer",status="OPEN",createdAt=date,transactionReference=tx["transactionReference"],customerName=name,messages=[])
def route(r):
 path=r.request.url.split("/api/",1)[1].split("?")[0]
 if path=="kyc/status":data={"kycStatus":"VERIFIED","customerStatus":"ACTIVE"}
 elif path=="customers/me":data=customer
 elif path.startswith("accounts/customer"):data=[account]
 elif path.startswith("beneficiaries/customer"):data=[beneficiary]
 elif path.startswith("transactions/account"):data=[tx,tx2]
 elif path.startswith("devices/customer"):data=[device]
 elif path.startswith("notifications"):data=[notice] if r.request.method=="GET" else {}
 elif path=="assistant/status":data={"available":True}
 elif path=="assistant/chat" or path.startswith("assistant/held-transfer"):data={"reply":"A mocked safety response."}
 elif path.startswith("fraud-reports"):data=[report] if r.request.method=="GET" else {}
 elif path.startswith("admin/dashboard"):data=dict(totalCustomers=123456,activeCustomers=12345,totalAccounts=123456,activeAccounts=12345,totalTransactions=1234567,completedTransactions=222333,highRiskTransactions=90,pendingTransactions=50,pendingKyc=10)
 elif path.startswith("admin/customers"):data=[customer]
 elif path.startswith("admin/accounts"):data=[account]
 elif path.startswith("admin/transactions") or path.startswith("admin/risk-alerts"):data=[tx,tx2]
 elif path.startswith("admin/kyc"):data=[dict(id=1,customerId=1,fullName=name,documentType="PASSPORT",submittedAt=date)]
 elif path.endswith("/audit"):data=[dict(id=1,action="RISK_BLOCKED",actorRole="SYSTEM",details="Long audit detail",occurredAt=date)]
 elif path.endswith("/otp"):data={"method":"OTP"}
 else:data={}
 r.fulfill(status=200,content_type="application/json",body=json.dumps(data),headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"*"})
JS="""() => {
 const w=document.documentElement.clientWidth;
 const out=[];
 for(const e of document.querySelectorAll('main *, .shared-topbar *, .cookie-banner *, .login-container *, dialog *')){
  if(e.closest('.sidebar')&&!document.body.classList.contains('nav-open')&&w<=1000)continue;
  const r=e.getBoundingClientRect(),s=getComputedStyle(e);
  if(r.width<=0||r.height<=0||s.visibility==='hidden'||s.display==='none'||e.closest('.hp-field,.sr-only,thead,.drawer-overlay'))continue;
  if(e.closest('dialog:not([open])'))continue;
  if(r.right>w+2||r.left< -2){
   if(e.closest('.transaction-table-wrapper')&&getComputedStyle(e.closest('.transaction-table-wrapper')).overflowX==='auto')continue;
   out.push([e.tagName,e.className?.baseVal||String(e.className),Math.round(r.left),Math.round(r.right),e.textContent.trim().slice(0,45)]);
  }
 }
 const buttons=[...document.querySelectorAll('.shared-topbar button')].filter(e=>e.getBoundingClientRect().width&&getComputedStyle(e).visibility!=='hidden'&& !e.closest('dialog'));
 const overlaps=[];
 for(let i=0;i<buttons.length;i++)for(let j=i+1;j<buttons.length;j++){const a=buttons[i].getBoundingClientRect(),b=buttons[j].getBoundingClientRect();if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)overlaps.push([buttons[i].ariaLabel,buttons[j].ariaLabel]);}
 const fab=document.querySelector('.smartbot-fab');
 const nav=document.querySelector('.bottom-nav');
 const fabIssues=[];
 if(fab){
  const r=fab.getBoundingClientRect(),st=getComputedStyle(fab);
  if(Math.abs(r.width-r.height)>1||st.borderRadius!=='50%')fabIssues.push('not circular');
  if(r.right>w||r.left<0||r.bottom>innerHeight||r.top<0)fabIssues.push('outside viewport');
  if(nav&&nav.getBoundingClientRect().height&&r.bottom>nav.getBoundingClientRect().top)fabIssues.push('overlaps navigation');
 }
 return {viewport:w,scroll:document.documentElement.scrollWidth,out:out.slice(0,12),overlaps,fabIssues};
}"""
def check(p,label,w,h):
 p.wait_for_timeout(75)
 d=p.evaluate(JS)
 fails=d["scroll"]>w+2 or d["out"] or d["overlaps"] or d["fabIssues"]
 print(("FAIL " if fails else "PASS ")+f"{w}x{h} {label} "+(json.dumps(d,ensure_ascii=False) if fails else ""),flush=True)
 return bool(fails)
def navigate(p,label,w):
 if w<=1000:
  p.get_by_role("button",name="Open menu",exact=True).click()
 nav=p.locator(".sidebar .nav-link").filter(has_text=label).first
 nav.click()
 p.wait_for_timeout(150)
 p.locator(".page-heading").first.wait_for(timeout=6000)
def context(browser,w,h,role=None,consent=True):
 c=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=1,is_mobile=False)
 c.route("**/api/**",route)
 init=("localStorage.setItem('smartbank_cookie_consent','declined');" if consent else "") + ("localStorage.setItem('smartbank_token','testing-only');localStorage.setItem('smartbank_role',"+json.dumps(role)+");" if role else "")
 c.add_init_script(init)
 return c
widths=[(320,568),(360,640),(390,844),(540,720),(768,1024),(820,1180),(932,430),(1024,768),(1280,800),(1440,900),(1920,1080),(2560,1440)]
failures=0
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("SMARTBANK_BROWSER"),headless=True,args=["--no-sandbox"])
 for w,h in widths:
  c=context(b,w,h,consent=False);p=c.new_page();p.goto("http://127.0.0.1:5173/");p.locator(".login-container").wait_for()
  failures+=check(p,"login + consent",w,h);p.get_by_role("button",name="Essential only").click()
  p.locator(".switch-mode").click();failures+=check(p,"registration",w,h)
  p.goto("http://127.0.0.1:5173/cancel-hold");p.locator(".cancel-hold-card").wait_for();failures+=check(p,"cancel hold",w,h)
  c.close()
  c=context(b,w,h,"CUSTOMER");p=c.new_page();p.on("pageerror",lambda e:print("PAGEERROR",e,flush=True));p.goto("http://127.0.0.1:5173/");p.locator(".page-heading").first.wait_for(timeout=10000)
  failures+=check(p,"dashboard",w,h)
  if w in (320,768,1440):
   p.get_by_role("button",name=re.compile("Notifications")).click();p.locator("dialog[open]").wait_for();failures+=check(p,"notifications dialog",w,h);p.keyboard.press("Escape")
   p.get_by_role("button",name="Open SmartBot chat").click();p.locator("dialog[open]").wait_for();failures+=check(p,"SmartBot dialog",w,h);p.keyboard.press("Escape")
   p.get_by_role("button",name="Release now",exact=True).first.click();p.locator("dialog[open]").wait_for();p.get_by_role("button",name="Request secure release").click();failures+=check(p,"OTP dialog",w,h);p.keyboard.press("Escape")
  for label in ["Transfer Money","Beneficiaries","Transactions","Security","Safety Center","My Profile"]:
   try:
    navigate(p,label,w);failures+=check(p,label,w,h)
   except Exception as e: print("ERROR",w,label,str(e)[:300],flush=True);failures+=1
  c.close()
  c=context(b,w,h,"BANK_OFFICER");p=c.new_page();p.goto("http://127.0.0.1:5173/");p.locator(".page-heading").first.wait_for(timeout=10000)
  failures+=check(p,"officer dashboard",w,h)
  for label in ["Customers","Accounts","Transactions","Risk Alerts","Fraud Cases","KYC Verification","Settings"]:
   try:
    navigate(p,label,w);failures+=check(p,"officer "+label,w,h)
   except Exception as e: print("ERROR",w,label,str(e)[:300],flush=True);failures+=1
  c.close()
 b.close()
 print("TOTAL FAILURES",failures,flush=True)
 raise SystemExit(1 if failures else 0)
