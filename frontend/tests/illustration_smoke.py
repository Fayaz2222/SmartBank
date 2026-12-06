"""Responsive artwork checks using a synthetic customer session; no external banking data."""
import os
from playwright.sync_api import sync_playwright

VIEWPORTS = [(320,568), (390,844), (768,1024), (932,430), (1024,768), (1440,900), (2560,1440)]
VISUALS = """async () => {
 const imgs = [...document.querySelectorAll('.bank-art img')].filter(i => i.checkVisibility());
 if (!imgs.length) throw Error('Missing artwork');
 await Promise.all(imgs.map(i => i.decode()));
 for (const i of imgs) {
   const rect = i.closest("picture").getBoundingClientRect();
   if (!i.naturalWidth || rect.width <= 0 || rect.height <= 0 || rect.left < -1 || rect.right > innerWidth+1)
     throw Error('Artwork missing or outside viewport: '+i.src);
   const header=i.closest('.illustrated-heading, .visual-card-heading');
   if(header) {
     const copy=header.querySelector(':scope > div, :scope > h2');
     const a=copy.getBoundingClientRect();
     if(Math.min(a.right,rect.right)-Math.max(a.left,rect.left)>1 && Math.min(a.bottom,rect.bottom)-Math.max(a.top,rect.top)>1)
       throw Error('Artwork overlaps copy');
   }
 }
 if(document.documentElement.scrollWidth > innerWidth+2) throw Error('Page overflow');
}"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("SMARTBANK_BROWSER"),headless=True,args=["--no-sandbox"])
    for w,h in VIEWPORTS:
        for mode in ["login","kyc","dashboard","officer"]:
            context=browser.new_context(viewport={"width":w,"height":h})
            role="BANK_OFFICER" if mode=="officer" else "CUSTOMER"
            init="localStorage.setItem('smartbank_cookie_consent','declined');"
            if mode!="login": init+=f"localStorage.setItem('smartbank_token','synthetic');localStorage.setItem('smartbank_role','{role}');"
            context.add_init_script(init)
            def route(r):
                path=r.request.url.split('/api/',1)[-1].split('?')[0]
                if path=="kyc/status":
                    data={"kycStatus":"PENDING" if mode=="kyc" else "VERIFIED","customerStatus":"PENDING_KYC" if mode=="kyc" else "ACTIVE"}
                elif path=="customers/me":data={"id":1,"fullName":"Synthetic Customer With a Long Name","status":"ACTIVE","kycStatus":"VERIFIED"}
                elif path.startswith("accounts/customer"):data=[{"id":1,"accountNumber":"123456789012","accountType":"SAVINGS","balance":12345,"status":"ACTIVE"}]
                elif path.startswith("admin/dashboard"):data={"totalCustomers":1,"activeCustomers":1,"totalAccounts":1,"activeAccounts":1,"totalTransactions":1,"completedTransactions":1,"highRiskTransactions":0,"pendingTransactions":0,"pendingKyc":0}
                elif path=="assistant/status":data={"available":True}
                else:data=[]
                r.fulfill(json=data)
            context.route("**/api/**",route)
            page=context.new_page()
            page.goto("http://127.0.0.1:5173")
            page.locator(".bank-art img").first.wait_for()
            page.evaluate(VISUALS)
            print(f"PASS {w}x{h} {mode}: artwork visible, no overlap or horizontal overflow")
            context.close()
    browser.close()
