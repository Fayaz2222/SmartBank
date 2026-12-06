"""Synthetic camera/UI check. Run with Vite on localhost:5173 and Playwright installed."""
import os
from playwright.sync_api import sync_playwright

PDF = b"%PDF-1.4\n% synthetic frontend-only test PDF\n"
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("SMARTBANK_BROWSER"), headless=True,
        args=["--no-sandbox", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
    for width, height in [(320, 568), (390, 844), (1440, 900)]:
        context = browser.new_context(viewport={"width":width, "height":height}, permissions=["camera"])
        context.add_init_script("localStorage.setItem('smartbank_cookie_consent','declined');localStorage.setItem('smartbank_token','testing-only');localStorage.setItem('smartbank_role','CUSTOMER')")
        submitted = [False]
        attempts = [0]
        def route(r):
            path = r.request.url.split("/api/")[1].split("?")[0]
            if path == "kyc/submit":
                attempts[0] += 1
                body = r.request.post_data_buffer
                assert b'filename="identity.pdf"' in body and b'filename="live-selfie.jpg"' in body
                if attempts[0] == 1:
                    r.fulfill(status=400, json={"message":"Synthetic validation error"}); return
                submitted[0] = True
            r.fulfill(status=201 if path=="kyc/submit" else 200, json={"kycStatus":"SUBMITTED" if submitted[0] else "PENDING","customerStatus":"PENDING_KYC"})
        context.route("**/api/**", route)
        page = context.new_page()
        page.goto("http://127.0.0.1:5173/")
        page.get_by_role("heading",name="Complete your KYC").wait_for()
        for label,value in [("Full legal name","Synthetic Test"),("Mobile number","8765432101"),("Date of birth","1995-01-01"),("Address","Sample"),("City","Chennai"),("State","Tamil Nadu"),("PIN code","600001")]:
            page.get_by_label(label,exact=True).fill(value)
        page.get_by_role("button",name="Continue to ID upload").click()
        file = page.locator('input[type="file"]')
        file.set_input_files({"name":"too-big.pdf","mimeType":"application/pdf","buffer":b"x"*50000})
        page.get_by_role("alert").get_by_text("Choose a PDF",exact=False).wait_for()
        file.set_input_files({"name":"fake.pdf","mimeType":"application/pdf","buffer":b"not a PDF"})
        page.get_by_role("alert").get_by_text("Upload a valid PDF",exact=False).wait_for()
        file.set_input_files({"name":"synthetic.pdf","mimeType":"application/pdf","buffer":PDF})
        page.get_by_role("button",name="Continue",exact=True).click()
        assert page.locator('input[type="file"]').count()==0
        page.get_by_role("button",name="Open live camera").click()
        page.get_by_role("button",name="Capture selfie").click()
        page.get_by_role("img",name="Captured live selfie").wait_for()
        page.get_by_role("button",name="Review details").click()
        page.get_by_role("checkbox").check()
        page.get_by_role("button",name="Submit KYC for review").click()
        page.get_by_text("Synthetic validation error").wait_for()
        assert page.get_by_role("img",name="Selfie preview").is_visible()
        page.get_by_role("button",name="Submit KYC for review").click()
        page.get_by_role("heading",name="Your KYC is under review").wait_for()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+2")
        print(f"PASS {width}x{height}: PDF size/type, camera capture, error display, retry and submission")
        context.close()
    browser.close()
