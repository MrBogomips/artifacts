#!/usr/bin/env python3
"""Check the status report page alone and on a simulated board, in Italian and English (not a structural
test: it needs playwright and Google Chrome).

    status_report.py [--keep DIR]

Checked: the first view (with the period in full) holds health, reason and every decision needed at 1280x800, panel closed and open,
standalone and on a board; no sideways scrolling at 390px in any view; a finding leads to its element in
another view; a comment on a milestone travels in the answer with its key, is restored after a reload, and a
closed session locks the page; print gives the three views on a light ground without bar, panel and
decision bar, and the screen comes back as it was. Exit status: 0 all pass, 1 failures.
"""
import asyncio
import json
import os
import re
import sys
import tempfile
import threading

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import board as B  # noqa: E402

KIND = "status-report"
SAMPLE = os.path.join(B.ROOT, "evals", KIND, "sample", "online-shop.status.json")
LANGS = ("en", "it")
# the bottoms of health, reason and every decision, against what the frame shows
FIRST_VIEW = """() => {
  const frame = document.querySelector('#frame').getBoundingClientRect();
  const els = [...document.querySelectorAll('.sr-overall .sr-health, .sr-reason, [data-pick^="decision:"]')];
  return els.length >= 4 && els.every(e => { const r = e.getBoundingClientRect();
    return r.top >= frame.top && r.bottom <= frame.bottom + 0.5 && r.right <= frame.right + 0.5; });
}"""
HOST = B.HOST.replace("width:1200px;height:640px", "width:1280px;height:800px")


class Check:
    def __init__(self, browser, base, lang):
        self.browser, self.base, self.lang, self.problems = browser, base, lang, []

    def check(self, ok, what):
        if not ok:
            self.problems.append("%s (%s): %s" % (KIND, self.lang, what))

    async def page(self, url, width=1280, height=800, **more):
        page = await self.browser.new_page(viewport={"width": width, "height": height}, **more)
        page.set_default_timeout(8000)
        page.on("pageerror", lambda e: self.check(False, "page error on %s: %s" % (url, str(e)[:200])))
        await page.goto(self.base + url)
        return page

    async def standalone(self):
        page = await self.page("/pages/%s.html" % self.lang)
        await page.wait_for_selector("#panel:not([hidden])")
        self.check(await page.evaluate(FIRST_VIEW), "first view cut with the panel open")
        await page.click("#panel-x")
        self.check(await page.evaluate(FIRST_VIEW), "first view cut with the panel closed")
        self.check(await page.evaluate("() => !document.body.classList.contains('on-board') && !document.querySelector('.edit-state')"),
                   "standalone shows a board part or an edit count")
        self.check(await page.evaluate("() => { const e = document.querySelector('.sr-period'); return e.offsetWidth > 0 && e.scrollWidth <= e.clientWidth + 1; }"),
                   "the period is cut")
        await page.close()

    async def linked(self):
        """A finding on the summary leads to a milestone of the detail view."""
        page = await self.page("/pages/%s-green.html" % self.lang, 980, 640)
        await page.click(".sr-findings li[data-pick='milestone:M3']")
        await page.wait_for_selector("[data-view=detail]:not(.sr-off) tr.is-picked[data-pick='milestone:M3']")
        self.check(await page.evaluate("""() => { const f = document.querySelector('#frame').getBoundingClientRect();
          const r = document.querySelector('tr.is-picked').getBoundingClientRect();
          return r.top >= f.top && r.bottom <= f.bottom + 0.5 && !document.querySelector('#pick-card').hidden; }"""),
                   "the finding's milestone is not in sight")
        await page.close()

    async def nothing_to_report(self):
        """A model with almost nothing: every empty section says so, the budget is not tracked."""
        page = await self.page("/pages/empty.html")
        await page.wait_for_selector("[data-view=summary]")
        text = await page.evaluate("() => document.querySelector('#drawing').textContent")
        self.check("Il budget non \u00e8 tracciato." in text and text.count("Nulla da segnalare.") >= 6,
                   "empty sections do not say so")
        await page.close()

    async def narrow(self):
        page = await self.page("/pages/%s.html" % self.lang, 390, 800)
        for view in ("summary", "detail", "sources"):
            await page.evaluate("v => { location.hash = v; }", view)
            await page.wait_for_selector("[data-view=%s]:not(.sr-off)" % view)
            wide = await page.evaluate("""() => { const f = document.querySelector('#frame');
              return Math.max(document.documentElement.scrollWidth - innerWidth, f.scrollWidth - f.clientWidth); }""")
            self.check(wide <= 0, "%s scrolls sideways by %spx at 390px" % (view, wide))
        await page.close()

    async def board(self):
        page = await self.page("/host-%s.html" % self.lang, 1300, 820)
        frame = await (await page.wait_for_selector("#a")).content_frame()
        await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
        await page.evaluate("s => window.send(s)", B.state("light"))
        await frame.wait_for_selector("body.on-board")
        self.check(await frame.evaluate(FIRST_VIEW), "first view cut on the board")
        await frame.click("#view-options .vo-opt:nth-child(2)")
        await frame.click("[data-pick='milestone:M3']")
        await frame.fill("#pick-note", "Check this date")
        await frame.click("[data-decision=changes]")
        await page.wait_for_function("() => window.log.some(m => m.type === 'answer')")
        answer = await page.evaluate("() => window.log.find(m => m.type === 'answer')")
        value = answer["value"]
        self.check(sorted(value) == ["comments", "decision"] and value["decision"] == "changes"
                   and [c["key"] for c in value["comments"]] == ["milestone:M3"] and bool(value["comments"][0]["element"]),
                   "wrong answer %r" % value)
        await self.held(page, value, answer["summary"])
        await page.close()

    async def long_source(self):
        """A comment on a source with a 130-character name comes back from the answer the board holds."""
        page = await self.page("/host-%s-long.html" % self.lang, 1300, 820)
        frame = await (await page.wait_for_selector("#a")).content_frame()
        await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
        await page.evaluate("s => window.send(s)", B.state("light"))
        await frame.click("#view-options .vo-opt:nth-child(3)")
        await frame.click("[data-pick='source:1']")
        await frame.fill("#pick-note", "Which one?")
        await frame.click("[data-decision=changes]")
        await page.wait_for_function("() => window.log.some(m => m.type === 'answer')")
        answer = await page.evaluate("() => window.log.find(m => m.type === 'answer')")
        self.check([c["key"] for c in answer["value"]["comments"]] == ["source:1"], "wrong key for a long source")
        await page.evaluate("() => { window.log.length = 0; window.reload(); }")
        await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
        frame = await (await page.query_selector("#a")).content_frame()
        await page.evaluate("s => window.send(s)", B.state(held=answer))
        await frame.wait_for_selector("body.on-board")
        await frame.evaluate("() => { location.hash = 'sources'; }")
        await frame.wait_for_selector("[data-pick='source:1'].has-note")
        await page.close()

    async def held(self, page, value, summary):
        held = {"value": value, "summary": summary}
        await page.evaluate("() => { window.log.length = 0; window.reload(); }")
        await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
        frame = await (await page.query_selector("#a")).content_frame()
        await page.evaluate("s => window.send(s)", B.state(held=held))
        await frame.wait_for_selector("body.on-board")
        await frame.evaluate("() => { location.hash = 'detail'; }")
        await frame.wait_for_selector("[data-pick='milestone:M3'].has-note")
        self.check(await frame.get_attribute("[data-decision=changes]", "aria-pressed") == "true", "reload lost the decision")
        await page.evaluate("() => window.send({ type: 'closed', by: 'user' })")
        await frame.wait_for_function("() => document.querySelector('[data-decision=approve]').disabled")

    async def printing(self):
        page = await self.page("/pages/%s.html" % self.lang, color_scheme="dark")
        look = """() => ({ views: [...document.querySelectorAll('.sr-view')].filter(e => e.offsetHeight > 0).length,
          chrome: ['.page-head', '#panel', '#decide'].filter(s => getComputedStyle(document.querySelector(s)).display !== 'none'),
          theme: document.documentElement.getAttribute('data-theme'), ground: getComputedStyle(document.body).backgroundColor,
          title: document.querySelector('.sr-print-head').offsetHeight > 0,
          tall: document.documentElement.scrollHeight > innerHeight })"""
        before = await page.evaluate(look)
        await page.emulate_media(media="print", color_scheme="dark")
        await page.wait_for_function("() => document.documentElement.getAttribute('data-theme') === 'light'")
        printed = await page.evaluate(look)
        self.check(printed["views"] == 3 and not printed["chrome"] and printed["title"], "print layout: %r" % printed)
        self.check(printed["tall"], "print is clipped to one screen")
        self.check(printed["ground"] != before["ground"], "print ground is the dark one")
        await page.emulate_media(media="screen", color_scheme="dark")
        await page.evaluate("() => window.dispatchEvent(new Event('afterprint'))")
        self.check(await page.evaluate(look) == before, "the screen did not come back after print")
        await page.emulate_media(media="null")  # pdf() then prints with the print media
        pdf = await page.pdf()
        self.check(len(re.findall(rb"/Type\s*/Page\b", pdf)) >= 2, "the printed document has one page")
        await page.close()

    async def run(self):
        steps = (self.standalone, self.linked, self.long_source, self.nothing_to_report, self.narrow, self.board, self.printing)

        async def step(f):
            try:
                await f()
            except Exception as exc:
                self.check(False, "%s: %s" % (f.__name__, (str(exc).splitlines() or [type(exc).__name__])[0][:240]))
        await asyncio.gather(*(step(f) for f in steps))
        return self.problems


async def main_async(tmp):
    from playwright.async_api import async_playwright
    os.makedirs(os.path.join(tmp, "pages"), exist_ok=True)
    with open(SAMPLE, encoding="utf-8") as fh:
        model = json.load(fh)
    for lang in LANGS:
        path = os.path.join(tmp, lang + ".status.json")
        model["meta"]["lang"] = lang
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(model, fh)
        failure = B.build(KIND, os.path.join(tmp, "pages", lang + ".html"), path)
        if failure:
            return ["%s: build failed: %s" % (KIND, failure)]
        with open(os.path.join(tmp, "host-%s.html" % lang), "w") as fh:
            fh.write(HOST % lang)
        green = json.loads(json.dumps(model))
        green["dimensions"][0]["health"] = "green"
        path = os.path.join(tmp, lang + "-green.status.json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(green, fh)
        B.build(KIND, os.path.join(tmp, "pages", lang + "-green.html"), path)
        longer = json.loads(json.dumps(model))
        longer["sources"][0]["name"] = "Register " * 14 + "name"
        path = os.path.join(tmp, lang + "-long.status.json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump(longer, fh)
        B.build(KIND, os.path.join(tmp, "pages", lang + "-long.html"), path)
        with open(os.path.join(tmp, "host-%s-long.html" % lang), "w") as fh:
            fh.write(HOST % (lang + "-long"))
    B.build(KIND, os.path.join(tmp, "pages", "empty.html"),
            os.path.join(B.ROOT, "tests", "fixtures", KIND, "valid", "italian.status.json"))
    server = B.Server(("127.0.0.1", 0), lambda *a, **k: B.Handler(*a, directory=tmp, **k))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d" % server.server_address[1]
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", args=B.LAUNCH_FLAGS)
        found = await asyncio.gather(*(Check(browser, base, lang).run() for lang in LANGS))
        await browser.close()
    server.shutdown()
    return [x for problems in found for x in problems]


def main(argv):
    keep = argv[1] if len(argv) == 2 and argv[0] == "--keep" else None
    with tempfile.TemporaryDirectory() as tmp:
        problems = asyncio.run(main_async(keep or tmp))
    for problem in problems:
        print(problem)
    print("%s: %d problem(s)" % (KIND, len(problems)))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
