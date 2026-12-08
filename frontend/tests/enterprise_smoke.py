"""Browser smoke test with mock enterprise session/API; no production requests."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("SMARTBANK_BROWSER"),headless=True,args=["--no-sandbox"])
    for width,height in [(320,640),(390,844),(768,1024),(1440,900)]:
        page=browser.new_page(viewport={"width":width,"height":height})
        page.add_init_script("localStorage.setItem('smartbank_token','synthetic');localStorage.setItem('smartbank_role','BANK_ADMIN')")
        def handle(route):
            path=route.request.url.split("/api/enterprise/")[-1]
            route.fulfill(json={"tenant":"REGIONAL","role":"BANK_ADMIN","username":"Synthetic"} if path=="session" else {"organization":{"code":"REGIONAL"},"syntheticCustomers":3,"heldTransfers":1,"riskDistribution":[]} if path=="dashboard" else [])
        page.route("**/api/enterprise/**",handle)
        page.goto("http://127.0.0.1:5173/enterprise")
        page.get_by_role("heading",name="Overview",exact=True).wait_for()
        page.get_by_role("button",name="Policies",exact=True).click()
        page.get_by_role("heading",name="Versions").wait_for()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+2")
        page.close()
        print(f"PASS enterprise layout {width}x{height}")
    browser.close()
