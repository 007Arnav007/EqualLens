"""Exercise the real ASGI app in-process, or set TEST_URL for a live server."""
from fastapi.testclient import TestClient
from app import app
from urllib.parse import urlsplit
client=TestClient(app)
def serve(route):
    req=route.request
    response=client.request(req.method,urlsplit(req.url).path,content=req.post_data_buffer,headers={"content-type":req.headers.get("content-type","")})
    route.fulfill(status=response.status_code,body=response.content,headers=dict(response.headers))
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os
with sync_playwright() as p:
    browser=p.chromium.launch(channel=None if Path(p.chromium.executable_path).exists() else 'chrome')
    for width in (1366,390):
        page=browser.new_page(viewport={"width":width,"height":900})
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        if not os.getenv("TEST_URL"):
            page.route("http://testserver/**",serve)
        page.goto(os.getenv("TEST_URL","http://testserver/"))
        result=page.locator("#result")
        expect(result).to_contain_text("50%")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if width==1366:
            with page.expect_download() as file:
                page.locator("#chartfile").click()
            page.locator("#file").set_input_files({"name":"chart.png","mimeType":"image/png","buffer":file.value.path().read_bytes()})
            page.locator("#scan button").click(timeout=60000)
            assert [el.input_value() for el in page.locator('#rows input').all()]==['2023','40','2024','80']
            page.locator("#run").click()
        page.locator("#repair").click()
        expect(result).to_contain_text("Supported checks passed")
        with page.expect_download() as event:
            page.locator("#student").click()
        student=event.value.path().read_text(encoding='utf8')
        assert "100%" not in student and "<table>" in student
        for i,title in [(1,"Possible answer disclosure"),(2,"Source mismatch"),(3,"Supported checks passed")]:
            page.locator("#sample").select_option(index=i)
            expect(result).to_contain_text(title)
        page.locator("#reset").click()
        page.locator("#run").click()
        expect(result).to_contain_text("Fill in all values")
        assert not errors,errors
        print("Browser OK",width)
    browser.close()
