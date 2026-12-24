#!/usr/bin/env python3
"""Check the risk board's page in Chrome (not a structural test: needs playwright and Google Chrome).

    risk_board.py [--keep DIR]

On its own: Italian and English, the three views, no board part, no sideways scrolling of the page at 390px
(the sample and a scale of ten with many marks in one cell), a date typed by keyboard. On the simulated
board of board.py: comment, edits (a select, a text the send keys take while it is typed), the answer value
and what read_back.py makes of it, the held answer confirmed and restored by a reload, a hostile answer
dropped, a closed session locking the card. Adding and removing risks: risk_board_edit.py. Exit status: 0 all pass, 1 failures.
"""
import asyncio
import json
import os
import sys
import tempfile
import threading

from board import HOST, LAUNCH_FLAGS, PLUGIN, ROOT, Handler, Run, Server, build, state
from risk_board_edit import EMPTY, STEPS, Edits
from risk_board_drag import DRAG_STEPS, Drags

sys.path.insert(0, os.path.join(PLUGIN, "shared", "scripts"))
import read_back  # noqa: E402

KIND = "risk-board"
SAMPLE = os.path.join(ROOT, "evals", KIND, "sample", "shop.risks.json")
TEN = os.path.join(ROOT, "tests", "fixtures", KIND, "valid", "scale-ten.risks.json")
CHORD = "Meta+Shift+Enter" if sys.platform == "darwin" else "Control+Shift+Enter"


class RiskRun(Edits, Drags, Run):
    """HTML views, no drawing: board.py's drawing checks are replaced."""

    async def wait_drawn(self, frame):
        await frame.wait_for_selector("#drawing .rk-box")

    async def open_sized(self, name, width=1240, height=840):
        page = await self.open_page("/pages/%s.html" % name)
        await page.set_viewport_size({"width": width, "height": height})
        await self.wait_drawn(page.main_frame)
        return page

    async def pick(self, frame, ident):
        await frame.evaluate("(k) => Artifact.hl.pick(k)", "risk:" + ident)
        await frame.wait_for_selector('#rk-f-response[data-risk="%s"]' % ident)

    async def standalone(self):
        for name, lang, word in (("sample", "en", "Register"), ("italian", "it", "Registro")):
            page = await self.open_sized(name)
            got = await page.evaluate("""() => ({ lang: document.documentElement.lang, tabs: [...document.querySelectorAll('#view-options .vo-opt')].map(b => b.textContent),
              board: [...document.querySelectorAll('.board, .zoom')].some(e => e.offsetParent !== null) })""")
            self.check(got["lang"] == lang and word in got["tabs"] and len(got["tabs"]) == 3, "%s: language or views: %r" % (name, got))
            self.check(not got["board"], "standalone shows a board part or the zoom")
            await page.close()
        for name in ("sample", "ten", "italian"):
            page = await self.open_sized(name, 390, 800)
            for view in ("matrix", "register", "reviews"):
                await page.evaluate("v => { location.hash = v }", view)
                await page.wait_for_timeout(60)
                width = await page.evaluate("() => document.documentElement.scrollWidth")
                frame = await page.evaluate("() => { const f = document.querySelector('#frame'); return f.scrollWidth - f.clientWidth }")
                self.check(width <= 390 and frame <= 0, "%s %s scrolls sideways at 390px (%d, %d)" % (name, view, width, frame))
            await self.pick(page.main_frame, "constructor" if name == "ten" else "R-001")
            self.check(await page.evaluate("() => document.documentElement.scrollWidth") <= 390, "%s: the card widens the page at 390px" % name)
            await page.close()

    async def targets(self):
        """No target by default; the picked risk's is shown and joined; the toggle shows all of them."""
        page = await self.open_sized("sample")
        count = "() => [document.querySelectorAll('.rk-target[data-target]:not([hidden])').length, document.querySelectorAll('.rk-links .edge').length]"
        async def expect(want, what):
            await page.wait_for_timeout(120)
            got = await page.evaluate(count)
            self.check(got == want, "%s: %r targets and lines, expected %r" % (what, got, want))
        await expect([0, 0], "at the start")
        await self.pick(page.main_frame, "R-001")
        await expect([1, 1], "with a risk picked")
        await page.keyboard.press("Escape")
        await expect([0, 0], "after the pick is closed")
        with open(SAMPLE, encoding="utf-8") as fh:
            aimed = sum(1 for r in json.load(fh)["risks"] if r["status"] != "closed" and ("targetProbability" in r or "targetImpact" in r))
        await page.click("#rk-targets")
        await expect([aimed, aimed], "with the toggle on")
        await page.close()

    async def typed_date(self):
        """A date typed by keyboard is taken when the field is left, and the card is not redrawn under it."""
        page = await self.open_sized("sample")
        frame = page.main_frame
        await self.pick(frame, "R-001")
        await frame.focus("#rk-f-review")
        await frame.evaluate("() => { window.field = document.querySelector('#rk-f-review') }")
        await page.keyboard.type("05/05/2027", delay=20)
        same = await frame.evaluate("() => window.field.isConnected && document.activeElement === window.field")
        self.check(same, "the date field was replaced while the date was typed")
        await page.keyboard.press("Enter")
        edits = await frame.evaluate("() => Artifact.edit.current()")
        self.check(edits == {"risk:R-001": {"review": "2027-05-05"}}, "the typed date gave %r" % edits)
        await frame.fill("#rk-f-owner", "<b>x</b>")
        await frame.press("#rk-f-owner", "Tab")
        self.check("owner" not in json.dumps(await frame.evaluate("() => Artifact.edit.current()")), "markup was taken as an owner")
        self.check((await frame.inner_text("#rk-error-owner")).strip() != "", "a refused text is not said")
        await frame.fill("#rk-f-owner", await frame.evaluate("() => Artifact.model.risks.find((r) => r.id === 'R-001').owner || ''"))
        await frame.press("#rk-f-owner", "Tab")
        self.check((await frame.inner_text("#rk-error-owner")).strip() == "", "an error stays after the text was put right")
        await page.close()

    async def tab_order(self):
        """Tab after a change keeps the focus: what is typed next is not lost, out of a text and out of a date."""
        page = await self.open_sized("sample")
        frame = page.main_frame
        focused = "() => document.activeElement.id || document.activeElement.tagName"
        await self.pick(frame, "R-004")   # it has a response and no owner
        await frame.focus("#rk-f-response")
        await page.keyboard.press("ControlOrMeta+A")
        await page.keyboard.type("Test the peak")
        await page.keyboard.press("Tab")
        await page.wait_for_timeout(120)
        self.check(await frame.evaluate(focused) == "rk-f-owner", "Tab from the response reached %r" % await frame.evaluate(focused))
        await page.keyboard.type("Dana")
        await page.keyboard.press("Tab")
        await page.wait_for_timeout(120)
        edits = await frame.evaluate("() => Artifact.edit.current()")
        self.check(edits == {"risk:R-004": {"response": "Test the peak", "owner": "Dana"}}, "typed across Tab gave %r" % edits)
        self.check(await frame.evaluate(focused) == "rk-f-status", "Tab from the owner reached %r" % await frame.evaluate(focused))
        await frame.focus("#rk-f-review")
        await page.keyboard.type("05/05/2027", delay=20)
        for _ in range(5):                # the date's own parts take a Tab each
            await page.keyboard.press("Tab")
            await page.wait_for_timeout(120)
            if await frame.evaluate(focused) != "rk-f-review":
                break
        now = await frame.evaluate(focused)
        self.check(now not in ("rk-f-review", "BODY"), "Tab out of the review date left the focus on %r" % now)
        edits = await frame.evaluate("() => Artifact.edit.current()")
        self.check(edits.get("risk:R-004", {}).get("review") == "2027-05-05", "the date left by Tab gave %r" % edits)
        await page.keyboard.press("Shift+Tab")   # nothing follows the date in the card: go back into it
        self.check(await frame.evaluate(focused) == "rk-f-review", "Shift+Tab did not go back to the date: %r" % await frame.evaluate(focused))
        await page.close()

    async def host(self):
        page = await self.open_page("/host-sample.html")
        frame = await (await page.wait_for_selector("#a")).content_frame()
        await self.wait_drawn(frame)
        await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
        return page, frame

    async def board(self):
        page, frame = await self.host()
        await self.theme_checks(page, frame)
        await self.pick(frame, "R-004")
        await frame.select_option("#rk-f-impact", "4")
        await frame.fill("#pick-note", "Who owns this?")
        await frame.focus("#rk-f-owner")
        await page.keyboard.type("Bo")
        await page.keyboard.press(CHORD)          # the send keys, the owner still being typed
        edits = {"risk:R-004": {"impact": 4, "owner": "Bo"}}
        answers = await self.answers(page, 1)
        value = answers[-1]["value"] if answers else {}
        self.check(value.get("decision") == "changes" and value.get("edits") == edits and [c["key"] for c in value.get("comments", [])] == ["risk:R-004"],
                   "the send keys handed over %r" % value)
        await frame.fill("#rk-f-response", "Load test in January. " * 12)
        await frame.click("[data-decision=approve]")
        answers = await self.answers(page, 2)
        held = {"value": answers[-1]["value"], "summary": answers[-1]["summary"]}
        self.check(held["value"]["decision"] == "approve" and len(held["value"]["edits"]["risk:R-004"].get("response", "")) == 264,
                   "approve did not carry the whole response: %r" % held["value"])
        self.read_back(held["value"])
        await page.evaluate("s => window.send(s)", state(held=held))
        await frame.wait_for_function("() => document.querySelector('#decide-status').textContent.startsWith('Confirmed')")
        await page.evaluate("() => { window.log.length = 0; window.reload(); }")
        await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
        await page.evaluate("s => window.send(s)", state(held=held))
        frame = await (await page.query_selector("#a")).content_frame()
        await frame.wait_for_function("() => Artifact.edit.count() === 1 && document.querySelector('#decide-status').textContent.startsWith('Confirmed')")
        self.check(await frame.evaluate("() => Artifact.edit.current()") == held["value"]["edits"], "a reload did not restore the edits")
        await self.pick(frame, "R-004")
        await page.evaluate("() => window.send({ type: 'closed', by: 'user' })")
        await frame.wait_for_function("() => document.querySelector('#rk-f-status').disabled")
        self.check(await frame.is_disabled("#rk-f-response") and await frame.is_disabled("#rk-f-review"), "a closed session leaves a field open")
        await page.close()

    def read_back(self, value):
        with tempfile.TemporaryDirectory() as tmp:
            source = os.path.join(tmp, "answer.json")
            with open(source, "w", encoding="utf-8") as fh:
                json.dump(value, fh)
            try:
                new, _ = read_back.read_back(PLUGIN, source, SAMPLE, None)   # reads only; main() writes
                self.check(any(r["id"] == "R-004" and r.get("owner") == "Bo" for r in new["risks"]), "read_back lost the owner")
            except read_back.ReadBackError as exc:
                self.check(False, "read_back refuses the answer: %s" % exc)

    async def date_across_redraw(self):
        """A held answer draws the card again while a date is typed: the date stays, the page does not loop."""
        page, frame = await self.host()
        await self.pick(frame, "R-004")
        await frame.evaluate("() => { window.draws = 0; Artifact.on('drawn', () => { window.draws++; }); }")
        await frame.focus("#rk-f-review")
        await page.keyboard.type("05/05/2027", delay=20)
        await page.evaluate("s => window.send(s)", state(held={"value": {"decision": "changes", "comments": [], "edits": {"risk:R-004": {"impact": 2}}}, "summary": "x"}))
        await page.wait_for_timeout(300)
        draws = await asyncio.wait_for(frame.evaluate("() => window.draws"), 5)
        self.check(draws < 5, "the page was drawn %d times for one answer" % draws)
        await frame.focus("#rk-f-owner")
        await page.wait_for_timeout(150)
        got = await frame.evaluate("() => Artifact.edit.current()['risk:R-004']")
        self.check(got == {"impact": 2, "review": "2027-05-05"}, "a date typed across a redraw gave %r" % got)
        await page.close()

    async def hostile(self):
        edits = {"risk:R-004": {"impact": "4", "probability": 9, "owner": "<img src=x onerror=window.__x=1>", "strategy": "exploit",
                                "status": None, "review": "tomorrow", "title": "<b>x</b>", "type": "opportunity"}, "risk:nope": {"impact": 1}, "constructor:x": {"impact": 1}}
        page, frame = await self.host()
        await page.evaluate("s => window.send(s)", state(held={"value": {"decision": "changes", "comments": [], "edits": edits}, "summary": "x"}))
        await page.wait_for_timeout(250)
        self.check(await frame.evaluate("() => [Artifact.edit.count(), window.__x || 0]") == [0, 0], "an unchecked value of an answer was taken")
        await page.close()


async def main_async(keep):
    from playwright.async_api import async_playwright
    with tempfile.TemporaryDirectory() as tmp:
        tmp = keep or tmp
        os.makedirs(os.path.join(tmp, "pages"), exist_ok=True)
        with open(SAMPLE, encoding="utf-8") as fh:
            italian = json.load(fh)
        italian["meta"]["lang"] = "it"
        with open(os.path.join(tmp, "italian.risks.json"), "w", encoding="utf-8") as fh:
            json.dump(italian, fh)
        for name, model in (("sample", SAMPLE), ("ten", TEN), ("italian", os.path.join(tmp, "italian.risks.json")), ("empty", EMPTY)):
            failure = build(KIND, os.path.join(tmp, "pages", name + ".html"), model)
            if failure:
                return ["%s: build failed: %s" % (name, failure)]
        with open(os.path.join(tmp, "host-sample.html"), "w") as fh:
            fh.write(HOST % "sample")
        server = Server(("127.0.0.1", 0), lambda *a, **k: Handler(*a, directory=tmp, **k))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = "http://127.0.0.1:%d" % server.server_address[1]
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", args=LAUNCH_FLAGS)

            async def step(name):
                context = await browser.new_context(viewport={"width": 1240, "height": 840}, locale="en-US")
                run = RiskRun(KIND, context, base)
                try:
                    await getattr(run, name)()
                except Exception as exc:  # one step failing does not hide the others
                    run.failures.append("%s %s: %s" % (KIND, name, str(exc).splitlines()[0][:240] if str(exc) else type(exc).__name__))
                finally:
                    await context.close()
                return run.failures + ["%s: page error: %s" % (KIND, e) for e in run.errors]
            found = await asyncio.gather(*(step(n) for n in ("standalone", "targets", "typed_date", "tab_order", "date_across_redraw", "board", "hostile") + STEPS + DRAG_STEPS))
            await browser.close()
        server.shutdown()
    return [problem for problems in found for problem in problems]


def main(argv):
    keep = argv[1] if len(argv) == 2 and argv[0] == "--keep" else None
    problems = asyncio.run(main_async(keep))
    for problem in problems:
        print(problem)
    print("%s: %d problem(s)" % (KIND, len(problems)))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
