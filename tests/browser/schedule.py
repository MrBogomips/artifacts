#!/usr/bin/env python3
"""The schedule's page in a real browser (not a structural test: needs playwright and Google Chrome).

    schedule.py [--keep DIR]

Alone: both languages, the three views, the highlight of a picked activity, a change that moves the plan,
390px without sideways scrolling, a plan of 200 activities drawn again quickly, a typed date and a refused change. On the simulated board
(board.py): the mode, a comment and an edit, the answer's value, a hostile held answer, a closed session.
"""
import asyncio
import json
import os
import sys
import tempfile
import threading

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import board  # noqa: E402

KIND = "schedule"
SAMPLE = os.path.join(board.ROOT, "evals", KIND, "sample", "online-shop.schedule.json")
failures = []


def check(ok, what):
    if not ok:
        failures.append("%s: %s" % (KIND, what))


def many(n):
    acts = [{"id": "a%d" % i, "name": "Activity %d" % i, "duration": i % 7,
             "predecessors": [{"id": "a%d" % j, "type": ("FS", "SS", "FF")[i % 3], "lag": i % 4 - 1}
                              for j in sorted({max(0, i - 1), max(0, i - 6)}) if j < i]} for i in range(n)]
    return {"meta": {"title": "Sixty", "start": "2026-01-05"}, "activities": acts}


async def opened(context, url, errors):
    page = await context.new_page()
    page.set_default_timeout(10000)
    page.on("pageerror", lambda e: errors.append(str(e)[:200]))
    await page.goto(url)
    await page.wait_for_selector("#drawing .sch-gantt, #drawing table")
    return page


async def pick(frame, ident):
    await frame.evaluate("s => document.querySelector(s).click()", '.sch-name[data-pick="activity:%s"]' % ident)
    await frame.wait_for_selector("#sch-f-duration")


async def enter(frame, field, value):
    await frame.fill("#sch-f-" + field, value)
    await frame.press("#sch-f-" + field, "Enter" if field != "deadline" else "Tab")


async def alone(context, base, errors):
    page = await opened(context, base + "/pages/en.html", errors)
    check(await page.evaluate("() => document.documentElement.lang") == "en", "not in English")
    text = await page.inner_text("body")
    check("Critical path" in text and "Percorso critico" not in text, "Italian words on the English page")
    check(await page.locator("#drawing .sch-act").count() == 24, "not one bar per activity")
    await pick(page, "A09")
    check(await page.locator("#drawing .edge-group.hl").count() == 2, "the picked activity's two ties are not highlighted")
    end = await page.inner_text("#strip-figures")
    await enter(page, "duration", "46")
    await page.wait_for_function("t => document.querySelector('#strip-figures').textContent !== t", arg=end)
    check("2027-02-19" not in await page.inner_text("#strip-figures"), "a longer critical activity did not move the end")
    check(await page.evaluate("() => document.activeElement.id") == "sch-f-duration", "the change lost the focus")
    await page.click("#sch-critical")
    check(await page.locator("#drawing .sch-name[data-pick]").count() < 10, "Critical only shows everything")
    await page.click("[data-panel=changes]")
    check(await page.locator(".change-list li").count() == 1, "the change is not listed")
    for view in ("milestones", "path"):
        await page.goto(base + "/pages/en.html#" + view)
        await page.wait_for_selector("#drawing table")
    await page.close()


async def typed_date(context, base, errors):
    """A date typed over an existing one is taken whole, not at the first keystroke that reads as a date."""
    page = await opened(context, base + "/pages/en.html", errors)
    await pick(page, "A14")
    await page.click("#sch-f-start", position={"x": 12, "y": 10})
    await page.keyboard.type("25012027")
    await page.keyboard.press("Enter")
    got = await page.evaluate("() => JSON.stringify(Artifact.edit.current())")
    check(got == '{"activity:A14":{"start":"2027-01-25"}}', "a date typed over another landed as %s" % got)
    await page.close()


async def narrow(context, base, errors):
    for name in ("en", "it"):
        page = await context.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)[:200]))
        await page.set_viewport_size({"width": 390, "height": 780})
        for view in ("gantt", "milestones", "path"):
            await page.goto(base + "/pages/%s.html#%s" % (name, view))
            await page.wait_for_selector("#drawing .sch-gantt, #drawing table")
            check(await page.evaluate("() => document.documentElement.scrollWidth") <= 390, "%s %s scrolls sideways at 390px" % (name, view))
        if name == "it":
            text = await page.inner_text("body")
            check("Percorso critico" in text and "Critical path" not in text, "English words on the Italian page")
        await page.close()


async def large(context, base, errors):
    page = await opened(context, base + "/pages/large.html", errors)
    took = await page.evaluate("async () => { const t = performance.now(); Artifact.edit.change({'activity:a0': {duration: 9}}); await Artifact.redraw(); document.body.offsetHeight; return performance.now() - t; }")
    check(took < 400, "200 activities took %d ms to draw again" % took)
    await page.close()


async def tabbed(context, base, errors):
    """A value, Tab, the next value: the focus stays on the next field across the redraw."""
    page = await opened(context, base + "/pages/en.html", errors)
    await pick(page, "A14")
    await page.fill("#sch-f-duration", "9")
    await page.press("#sch-f-duration", "Tab")
    await page.wait_for_timeout(150)
    check(await page.evaluate("() => document.activeElement.id") == "sch-f-progress", "Tab after a change lost the focus")
    await page.keyboard.type("50")
    await page.keyboard.press("Tab")
    await page.wait_for_timeout(150)
    got = await page.evaluate("() => Artifact.edit.current()['activity:A14'] || {}")
    check(got.get("duration") == 9 and got.get("progress") == 50, "duration, Tab, progress landed as %r" % got)
    # typing on without a pause, while the page is still drawing after Tab
    await page.focus("#sch-f-duration")
    await page.keyboard.press("ControlOrMeta+A")
    await page.keyboard.type("11")
    await page.keyboard.press("Tab")
    await page.keyboard.type("65", delay=4)
    await page.wait_for_timeout(200)
    got = await page.evaluate("() => document.activeElement.value")
    check(got == "65", "typing right after Tab gave %r in place of 65" % got)
    await page.close()


async def left_field(context, base, errors):
    """A typed date is taken however the field is left: to another row, another field, the decision."""
    for leave in (".sch-name[data-pick='activity:A15']", "#sch-f-progress"):
        page = await opened(context, base + "/pages/en.html", errors)
        await pick(page, "A14")
        await page.click("#sch-f-start", position={"x": 12, "y": 10})
        await page.keyboard.type("25012027")
        await page.click(leave)
        await page.wait_for_timeout(150)
        got = await page.evaluate("() => JSON.stringify(Artifact.edit.current())")
        check(got == '{"activity:A14":{"start":"2027-01-25"}}', "a date typed and left for %s landed as %s" % (leave, got))
        await page.close()
    page = await context.new_page()
    page.set_default_timeout(10000)
    await page.goto(base + "/host.html")
    frame = await (await page.wait_for_selector("#a")).content_frame()
    await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
    await page.evaluate("s => window.send(s)", board.state())
    await frame.wait_for_function("() => document.body.classList.contains('on-board')")
    await pick(frame, "A14")
    await frame.click("#sch-f-deadline", position={"x": 12, "y": 10})
    await page.keyboard.type("25012027")
    await frame.click("[data-decision=approve]")
    await page.wait_for_function("() => window.log.some(m => m.type === 'answer')")
    value = await page.evaluate("() => window.log.find(m => m.type === 'answer').value")
    check(value["edits"] == {"activity:A14": {"deadline": "2027-01-25"}}, "a date typed before Approve answered %r" % value["edits"])
    await page.close()


async def only_start(context, base, errors):
    """The only start of a plan with no other first day cannot be cleared, and the page says why."""
    page = await opened(context, base + "/pages/single.html", errors)
    await pick(page, "A")
    await page.evaluate("() => Artifact.edit.change({'activity:A': {start: null}})")
    await page.click("[data-panel=changes]")
    check(await page.evaluate("() => Artifact.edit.count()") == 0, "the only start was cleared")
    await page.fill("#sch-f-start", "")
    await page.press("#sch-f-start", "Enter")
    await page.wait_for_timeout(100)
    check(await page.input_value("#sch-f-start") == "2026-01-08", "the refused field does not show the model's value")
    check("needs a start date" in await page.inner_text("#panel"), "the refusal is not shown")
    await page.close()


async def on_board(context, base, errors):
    page = await context.new_page()
    page.set_default_timeout(10000)
    page.on("pageerror", lambda e: errors.append(str(e)[:200]))
    await page.goto(base + "/host.html")
    frame = await (await page.wait_for_selector("#a")).content_frame()
    await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
    await page.evaluate("s => window.send(s)", board.state("dark"))
    await frame.wait_for_function("() => document.body.classList.contains('on-board')")
    check(await frame.evaluate("() => document.documentElement.getAttribute('data-theme')") == "dark", "the board's mode is not applied")
    await page.wait_for_timeout(200)
    top = await frame.evaluate("""() => { const at = s => document.querySelector(s).getBoundingClientRect().top;
        return at('.sch-name[data-pick="activity:A06"]') - at('#frame') - document.querySelector('.sch-head').offsetHeight; }""")
    check(0 <= top <= 45, "the first activity not finished opens %d px under the header" % top)
    await pick(frame, "A11")
    await frame.fill("#pick-note", "too short")
    await enter(frame, "duration", "15")
    await frame.wait_for_function("() => Artifact.edit.count() === 1")
    await frame.click("[data-decision=approve]")
    await page.wait_for_function("() => window.log.some(m => m.type === 'answer')")
    answer = await page.evaluate("() => window.log.find(m => m.type === 'answer')")
    value = answer["value"]
    check(value["edits"] == {"activity:A11": {"duration": 15}}, "the answer's edits are %r" % value.get("edits"))
    check([c["key"] for c in value["comments"]] == ["activity:A11"], "the comment is not handed over")
    await page.evaluate("s => window.send(s)", board.state(held={"value": value, "summary": answer["summary"]}))
    await frame.wait_for_function("() => document.querySelector('#decide-status').textContent.startsWith('Confirmed')")
    hostile = {"decision": "changes", "comments": [], "edits": {"activity:A11": {"duration": '"><img src=x onerror="window.__x=1">',
               "start": "2026-13-45", "progress": 1000}, "activity:nope": {"duration": 3}, "constructor:x": {"duration": 1}}}
    await page.evaluate("s => window.send(s)", board.state(held={"value": hostile, "summary": "x"}))
    await page.wait_for_timeout(200)
    check(await frame.evaluate("() => Artifact.edit.count() === 0 && !window.__x"), "a hostile answer was adopted")
    await page.evaluate("() => window.send({ type: 'closed', by: 'user' })")
    await frame.wait_for_function("() => document.querySelector('[data-decision=approve]').disabled")
    check(await frame.is_disabled("#sch-f-duration"), "a closed session leaves the fields open")
    await page.close()


async def main_async(keep):
    from playwright.async_api import async_playwright
    with tempfile.TemporaryDirectory() as tmp:
        tmp = keep or tmp
        os.makedirs(os.path.join(tmp, "pages"), exist_ok=True)
        with open(SAMPLE, encoding="utf-8") as fh:
            italian = json.load(fh)
        italian["meta"]["lang"] = "it"
        models = {"en": SAMPLE}
        for name, model in (("it", italian), ("large", many(200)), ("single", {"meta": {"title": "One", "lang": "en"}, "activities": [{"id": "A", "name": "A", "duration": 2, "start": "2026-01-08"}]})):
            models[name] = os.path.join(tmp, name + ".schedule.json")
            with open(models[name], "w", encoding="utf-8") as fh:
                json.dump(model, fh)
        for name, model in models.items():
            failed = board.build(KIND, os.path.join(tmp, "pages", name + ".html"), model)
            if failed:
                return ["%s: build failed: %s" % (KIND, failed)]
        with open(os.path.join(tmp, "host.html"), "w") as fh:
            fh.write(board.HOST % "en")
        server = board.Server(("127.0.0.1", 0), lambda *a, **k: board.Handler(*a, directory=tmp, **k))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base, errors = "http://127.0.0.1:%d" % server.server_address[1], []
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", args=board.LAUNCH_FLAGS)
            context = await browser.new_context(viewport={"width": 1280, "height": 800})
            steps = [f(context, base, errors) for f in (alone, typed_date, narrow, on_board, left_field, only_start, tabbed)]
            for result in await asyncio.gather(*steps, return_exceptions=True):
                if isinstance(result, Exception):
                    check(False, str(result).split("\n")[0][:240] or type(result).__name__)
            await large(context, base, errors)  # alone: it measures time
            await browser.close()
        server.shutdown()
    return failures + ["%s: page error: %s" % (KIND, e) for e in errors]


def main(argv):
    keep = argv[1] if len(argv) == 2 and argv[0] == "--keep" else None
    problems = asyncio.run(main_async(keep))
    for line in problems:
        print(line)
    print("schedule in the browser: %s" % ("ok" if not problems else "%d problem(s)" % len(problems)))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
