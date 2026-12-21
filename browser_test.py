"""Exercise the real ASGI app in-process, or set TEST_URL for a live server."""

import os
from urllib.parse import urlsplit

if not os.getenv("TEST_URL"):
    from fastapi.testclient import TestClient
    from app import app
    client = TestClient(app)


def serve(route):
    req = route.request
    response = client.request(
        req.method,
        urlsplit(req.url).path,
        content=req.post_data_buffer,
        headers={"content-type": req.headers.get("content-type", "")},
    )
    route.fulfill(
        status=response.status_code,
        body=response.content,
        headers=dict(response.headers),
    )


from playwright.sync_api import sync_playwright, expect
from pathlib import Path

with sync_playwright() as p:
    browser = p.chromium.launch(
        channel=None if Path(p.chromium.executable_path).exists() else "chrome"
    )
    for width in (1366, 390, 320):
        page = browser.new_page(viewport={"width": width, "height": 900})
        errors = []
        page.on(
            "pageerror",
            lambda error: print(error.stack, flush=True) or errors.append(str(error)),
        )
        if not os.getenv("TEST_URL"):
            page.route("http://testserver/**", serve)
        page.goto(os.getenv("TEST_URL", "http://testserver/"))
        assert not errors, errors
        Path("screens").mkdir(exist_ok=True)
        def navigate(key):
            if page.locator("#menu").is_visible():
                page.locator("#menu").click()
            page.locator(f'nav a[href="#{key}"]').click()

        page.emulate_media(reduced_motion="reduce")
        expect(page.locator("#moveBar")).to_have_css("animation-name", "none")
        page.locator("#growth").press("End")
        expect(page.locator("#growthResult")).to_contain_text("100% growth")
        page.locator("#growth").press("ArrowLeft")
        expect(page.locator("#moveBar")).to_have_text("79")
        if width == 1366:
            page.locator("#collapse").click()
            expect(page.locator("#collapse")).to_have_attribute("aria-expanded","false")
            page.locator("#collapse").click()
        else:
            page.locator("#menu").click()
        page.locator("#contrast").click()
        expect(page.locator("#contrast")).to_have_attribute("aria-pressed","true")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.locator("#contrast").click()
        if width != 1366:
            page.keyboard.press("Escape")
            expect(page.locator("#menu")).to_be_focused()
        page.screenshot(path=f"screens/home{width}.png")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.set_default_timeout(6500)
        page.locator("#settings").click()
        page.locator("#lang").select_option("mr-IN")
        page.locator("#command").fill("मार्गदर्शन")
        page.locator("#typed button").click()
        expect(page.locator("#stepTitle")).to_contain_text("आधी")
        page.locator("#forward").click()
        page.locator("#experiment").press("ArrowRight")
        expect(page.locator("#liveAnswer")).to_contain_text("55")
        page.locator("#forward").click()
        page.locator("#forward").click()
        page.locator("#end").click()
        navigate("reader")
        page.locator("#privateTranslate").click()
        expect(page.locator("#translated")).to_contain_text("उत्पादन")
        page.locator("#settings").click()
        page.locator("#lang").select_option("hi-IN")
        page.locator("#command").fill("मुख्य पृष्ठ")
        page.locator("#typed button").click()
        expect(page.locator("#prompt")).to_contain_text("उत्पादन")
        page.locator("#settings").click()
        page.locator("#lang").select_option("en-IN")
        page.locator("#done").click()
        page.evaluate("""() => {
         window.SpeechRecognition = class {
           start(){ this.onresult({results:[[{transcript:'Start walkthrough'}]]});this.onend() }
         }
        }""")
        page.keyboard.press("Alt+m")
        expect(page.locator("#walk")).to_be_visible()
        page.locator("#end").click()
        page.locator("#demo").click()
        result = page.locator("#result")
        expect(result).to_contain_text("50%")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if width == 1366:
            with page.expect_download() as file:
                page.locator("#chartfile").click()
            page.locator("#file").set_input_files(
                {
                    "name": "chart.png",
                    "mimeType": "image/png",
                    "buffer": file.value.path().read_bytes(),
                }
            )
            page.locator("#scan button").click(timeout=60000)
            assert [el.input_value() for el in page.locator("#rows input").all()] == [
                "2023",
                "40",
                "2024",
                "80",
            ]
            page.locator("#run").click()
        page.screenshot(path=f"screens/audit{width}.png", full_page=True)
        page.locator("#save").click()
        page.locator("#preview").click()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.locator("#seek").press("ArrowRight")
        expect(page.locator("#point")).to_contain_text("80 units")
        expect(page.locator(".notes i.hit")).to_have_count(1)
        page.locator("#speakValue").click()
        page.locator("#play").click()
        page.locator("#stop").click()
        navigate("library")
        page.locator("[data-open]").first.click()
        expect(result).to_contain_text("50%")
        page.locator("#repair").click()
        expect(result).to_contain_text("Supported checks passed")
        with page.expect_download() as event:
            page.locator("#student").click()
        student = event.value.path().read_text(encoding="utf8")
        assert "100%" not in student and "<table>" in student
        handout=browser.new_page()
        handout.set_content(student)
        expect(handout.locator("#player")).to_be_visible()
        handout.locator("#slider").press("ArrowRight")
        expect(handout.locator("#current")).to_contain_text("80 units")
        handout.locator("#endAudio").click()
        assert "Reference answer" not in student
        handout.close()
        for code in ("mr", "hi"):
            page.locator("#exportLang").select_option(code)
            expect(page.locator("#student")).to_be_disabled()
            page.locator("#confirmTranslation").check()
            with page.expect_download() as translated:
                page.locator("#student").click()
            doc=translated.value.path().read_text(encoding="utf8")
            assert "100%" not in doc and "Reference answer" not in doc
            view=browser.new_page()
            view.set_content(doc)
            expect(view.locator("html")).to_have_attribute("lang",code+"-IN")
            view.locator("#slider").press("ArrowRight")
            expect(view.locator("#current")).to_contain_text("80")
            view.close()
        page.locator("#objective").select_option("trend")
        page.locator("#run").click()
        expect(result).to_contain_text("Keep the original skill")
        expect(page.locator("#student")).to_have_count(0)
        for i, title in [
            (1, "Possible answer disclosure"),
            (2, "Source mismatch"),
            (3, "Supported checks passed"),
        ]:
            page.locator("#sample").select_option(index=i)
            expect(result).to_contain_text(title)
        navigate("batch")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.locator("#checkset").click()
        expect(page.locator("#checks")).to_contain_text("3 of 4")
        page.locator("#compareSchools").locator("..").locator("summary").click()
        page.locator("#compareSchools").click()
        expect(page.locator("#checks")).to_contain_text("1 of 2")
        navigate("model")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        expect(page.locator("#prediction")).to_contain_text("max")
        page.locator("#reset").click()
        page.locator("#run").click()
        expect(result).to_contain_text("Fill in all values")
        page.route("**/api/audit", lambda route: route.abort())
        page.locator("#sample").select_option(index=0)
        expect(result).to_contain_text("No verdict available")
        expect(page.locator("#student")).to_have_count(0)
        navigate("library")
        page.once("dialog",lambda dialog:dialog.accept())
        page.locator("#wipe").click()
        expect(page.locator("[data-open]")).to_have_count(0)
        assert not errors, errors
        print("Browser OK", width)
    browser.close()
