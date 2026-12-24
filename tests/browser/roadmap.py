#!/usr/bin/env python3
"""roadmap.py - the roadmap's page in Chrome: alone in both languages and at 390px, then on the simulated
board, where bars are really dragged by mouse, pen-like pointer, touch and keyboard, and the answer's value
is read back. Run: python3 tests/browser/roadmap.py [output directory]
"""
import re
import asyncio
import json
import pathlib
import subprocess
import sys
import tempfile
import threading

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import board as B  # noqa: E402
from roadmap_edit import adding, double_click, handed_over, mixed, removing, saved  # noqa: E402

from roadmap_pointer import FAILS, bar, box, check, data, drag, dropping, edits, following, ppd, scrolling  # noqa: E402


async def keyboard(page):
    await bar(page, "item:R-12").focus()
    before = await data(page, "item:R-12")
    for _ in range(2):
        await page.keyboard.press("ArrowRight")
        await page.wait_for_timeout(80)
    got = await data(page, "item:R-12")
    check("arrows move by a week", (got["start"], got["end"]) == ("2027-03-08", "2027-04-25"), got)
    check("the live region says the new dates", "8 Mar 2027" in await page.inner_text("#rm-live"), await page.inner_text("#rm-live"))
    await page.click("#rm-undo")
    check("a run of arrows is one step", await data(page, "item:R-12") == before)
    await bar(page, "item:R-12").focus()
    await page.keyboard.press("Shift+ArrowRight")
    await page.wait_for_timeout(80)
    got = await data(page, "item:R-12")
    check("Shift moves the end", (got["start"], got["end"]) == ("2027-02-22", "2027-04-18"), got)
    await page.keyboard.press("Alt+ArrowRight")
    await page.wait_for_timeout(80)
    check("Alt moves the start", (await data(page, "item:R-12"))["start"] == "2027-03-01")
    await page.keyboard.press("ArrowUp")
    await page.wait_for_timeout(80)
    check("up changes the lane", (await data(page, "item:R-12"))["lane"] == "ops")
    check("the bar keeps the focus", await page.evaluate("document.activeElement.getAttribute('data-pick')") == "item:R-12")


async def pointers(browser, base):
    """A move with no button held, another pointer's cancel, a drift onto another lane, the reasons of a refusal."""
    page, frame = await board_page(browser, base)
    p = Framed(page, frame)
    undo = frame.locator("#rm-undo")
    check("Undo is disabled with nothing to undo", await undo.is_disabled() and float(await undo.evaluate("e => getComputedStyle(e).opacity")) < 1)
    b = await box(p, "item:R-09")
    fire = ("(e, a) => e.dispatchEvent(new PointerEvent(a[0], {bubbles: true, isPrimary: true, pointerId: a[1], button: 0, buttons: a[2], "
            "clientX: e.getBoundingClientRect().x + a[3], clientY: e.getBoundingClientRect().y + 11}))")
    await bar(p, "item:R-09").evaluate(fire, ["pointerdown", 1, 1, 20])
    await bar(p, "item:R-09").evaluate(fire, ["pointermove", 1, 0, 80])
    check("a move with no button held does not drag", await frame.locator(".rm-ghost").count() == 0)
    await page.mouse.move(b["x"] + 20, b["y"] + 11)
    await page.mouse.down()
    await page.mouse.move(b["x"] + 80, b["y"] + 11, steps=3)
    await bar(p, "item:R-09").evaluate(fire, ["pointercancel", 77, 0, 0])
    check("another pointer's cancel leaves the drag", await frame.locator(".rm-ghost").count() == 1)
    await bar(p, "item:R-09").evaluate(fire, ["pointermove", 1, 0, 90])
    check("a lost pointerup ends the drag and sets nothing", await frame.locator(".rm-ghost").count() == 0 and await edits(p) == {}, await edits(p))
    await page.mouse.up()
    b = await box(p, "item:R-07")
    lane = await frame.locator('.rm-lane[data-lane="ops"]').bounding_box()
    await drag(p, "item:R-07", 2, dy=lane["y"] + lane["height"] / 2 - b["y"])
    got = await edits(p)
    check("a drop on another lane with a small drift keeps the dates", got == {"item:R-07": {"lane": "ops"}}, got)
    await bar(p, "item:R-13").click()
    await frame.select_option("#rm-f-status", "active")
    await page.wait_for_timeout(150)
    await frame.select_option("#rm-f-status", "planned")
    await page.wait_for_timeout(150)
    check("the default status is no edit where the model had none", "item:R-13" not in await edits(p), await edits(p))
    await frame.fill("#rm-f-end", "2027-01-01")
    await frame.press("#rm-f-end", "Enter")
    await page.wait_for_timeout(150)
    order = await frame.inner_text("#rm-error")
    await frame.fill("#rm-f-name", " ")
    await frame.press("#rm-f-name", "Enter")
    await page.wait_for_timeout(150)
    name = await frame.inner_text("#rm-error")
    check("each refusal says its own reason", "before" in order and "not a valid value" in name, (order, name))
    halo = await frame.evaluate("[...document.querySelectorAll('.rm-label.beside, .rm-mile > span')].every((e) => "
                                "getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)')")
    check("names beside bars hide the line of today behind them", halo)
    await page.close()


async def as_seen(browser, base):
    """The panel, the line of the strip, the legend, the handles, the names when zoomed and the two shared marks."""
    page, frame = await board_page(browser, base)
    p = Framed(page, frame)
    line = frame.locator("#rm-say")
    check("the strip says how it works", "Drag a bar to move it" in await line.inner_text(), await line.inner_text())
    keys = await frame.locator(".rm-legend").inner_text()
    check("a legend names the status marks, the milestone and today", all(w in keys for w in ("Planned", "In progress", "Done", "At risk", "Late", "Milestone", "Today")), keys)
    grip = "getComputedStyle(e.querySelector('[data-grip=end]'), '::after').opacity"
    check("handles show faintly at rest on a wide bar", 0 < float(await bar(p, "item:R-01").evaluate("e => " + grip)) < 1)
    await drag(p, "item:R-09", 14)
    check("a drop does not open a closed panel", not await frame.locator("#panel").is_visible())
    said = await line.inner_text()
    check("after a drop the strip says the bar and its dates", "Customer service console" in said and "15 Mar 2027" in said and "Operations" not in said, said)
    await bar(p, "item:R-02").click()
    check("a click opens the panel", "Catalog and search" in await frame.inner_text("#panel"))
    await drag(p, "item:R-12", 14)
    check("an open panel follows the bar dropped", "Reporting" in await frame.inner_text("#pick-title"), await frame.inner_text("#panel"))
    await bar(p, "item:R-03").focus()
    await page.keyboard.press("ArrowRight")
    await page.wait_for_timeout(150)
    check("the card follows the bar the arrows move", await frame.inner_text("#pick-title") == "Cart and checkout"
          and "is-picked" in await bar(p, "item:R-03").get_attribute("class"), await frame.inner_text("#pick-title"))
    marks = await frame.evaluate("(() => { const t = getComputedStyle(document.querySelector('.rm-today')); "
                                 "return [t.width, t.backgroundImage, getComputedStyle(document.documentElement).getPropertyValue('--stroke').trim()]; })()")
    check("today is a dashed line of the stroke's width", marks[0] == marks[2] and "4px" in marks[1] and "7px" in marks[1], marks)
    await frame.select_option("#rm-zoom", "month")
    await page.wait_for_timeout(500)
    seen = await frame.evaluate("(() => { const f = document.getElementById('frame'), bar = document.querySelector('[data-pick=\"item:R-03\"]'); "
                                "f.scrollLeft += bar.getBoundingClientRect().left - f.getBoundingClientRect().left + 100; "
                                "const l = bar.querySelector('.rm-label').getBoundingClientRect(), names = document.querySelector('.rm-names').getBoundingClientRect(); "
                                "return [l.left, names.right, l.width, bar.getBoundingClientRect().right]; })()")
    check("zoomed in, the name stays at the visible left edge of its bar", seen[0] >= seen[1] - 1 and seen[0] < seen[1] + 12 and seen[2] > 60, seen)
    await page.close()


async def added_and_removed(browser, base, out, sample):
    page, frame = await board_page(browser, base)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    p = Framed(page, frame)
    other, frame2 = await board_page(browser, base)
    other.on("pageerror", lambda e: errors.append(str(e)))
    await mixed(other, Framed(other, frame2))
    await other.close()
    await adding(page, p)
    await double_click(page, p)
    await removing(page, p)
    await page.screenshot(path=str(out / "added-980.png"))
    await handed_over(browser, base, page, p, out, sample, board_page, Framed, B)
    check("adding and removing: no script error", not errors, errors)
    await page.close()


HEIGHT = "document.getElementById('strip').getBoundingClientRect().height"


async def the_strip(browser, html, width, touch_screen=False, words=("+ Initiative", "+ Milestone")):
    """One height whatever it says; at 390px two rows; handles clear of the status marks; the buttons' words."""
    context = await browser.new_context(viewport={"width": width, "height": 800}, has_touch=touch_screen, is_mobile=touch_screen)
    page = await context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(html.as_uri())
    await page.locator("#drawing .rm").wait_for()
    await page.wait_for_timeout(300)
    name = "%dpx%s %s" % (width, " touch" if touch_screen else "", words[0])
    first = await page.evaluate(HEIGHT)
    heights = [first]
    for text in ("", "x", "A very long message about an initiative with a very long name indeed, " * 4):
        await page.evaluate("t => { document.getElementById('rm-say').textContent = t; }", text)
        heights.append(await page.evaluate(HEIGHT))
    check("%s: the strip keeps its height whatever it says" % name, max(heights) - min(heights) < 1, heights)
    buttons = await page.locator("[data-add]").all_inner_texts()
    said_in = await page.locator(".rm-add").inner_text()
    check("%s: the buttons read + and the kind, nothing before them" % name, buttons == list(words)
          and said_in.replace("\n", "") == "".join(words), (buttons, said_in))
    if width < 620:
        tops = await page.evaluate("[...document.querySelectorAll('#strip span, #strip button, #strip select')].filter((e) => e.offsetParent "
                                   "&& e.getBoundingClientRect().width > 1).map((e) => e.getBoundingClientRect()).map((r) => [r.top, r.bottom, r.right])")
        rows = []
        for top, bottom, _ in sorted(tops):
            if not rows or top >= rows[-1]:
                rows.append(bottom)
        check("%s: the strip is two rows, all in sight" % name, len(rows) <= 2 and max(t[2] for t in tops) <= width, (len(rows), tops))
        check("%s: without the counts and today" % name, not await page.locator("#strip .rm-fig").first.is_visible()
              and not await page.locator("#strip .muted").is_visible())
    if touch_screen:
        covered = await page.evaluate("(() => { const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom && "
                                      "b.top < a.bottom; const grips = [...document.querySelectorAll('.rm-grip')].map((g) => g.getBoundingClientRect()); "
                                      "return [...document.querySelectorAll('.rm-item .status-mark')].filter((m) => grips.some((g) => "
                                      "hit(m.getBoundingClientRect(), g))).length; })()")
        check("%s: the handles cover no status mark" % name, covered == 0, covered)
    check("%s: no script error" % name, not errors, errors)
    await context.close()


async def month_names(browser, html):
    page = await browser.new_page(viewport={"width": 1280, "height": 800})
    await page.goto(html.as_uri())
    await page.locator("#drawing .rm").wait_for()
    await page.select_option("#rm-zoom", "month")
    await page.wait_for_timeout(500)
    seen = await page.evaluate("(() => { const f = document.getElementById('frame'), edge = () => document.querySelector('.rm-corner')"
                               ".getBoundingClientRect().right; f.scrollLeft = 0; const x = (day) => RM.MARGIN; "
                               "const tick = [...document.querySelectorAll('.rm-tick.r1')].find((t) => t.textContent.startsWith('Nov')); "
                               "f.scrollLeft += tick.getBoundingClientRect().left - edge() + 200; "
                               "const r = tick.getBoundingClientRect(); return [r.left - edge(), r.width]; })()")
    check("at Month zoom the month at the left edge keeps its name in sight", 0 <= seen[0] < 12 and seen[1] > 30, seen)
    await page.close()


async def mid_month(browser, html):
    """A period that starts inside a month still names that month."""
    page = await browser.new_page(viewport={"width": 1280, "height": 800})
    head, rest = html.read_text().split('id="model">', 1)
    text, tail = rest.split("</script>", 1)
    model = json.loads(text)
    model["meta"]["start"] = "2026-05-14"
    other = html.with_name("mid-month.html")
    other.write_text(head + 'id="model">' + json.dumps(model).replace("<", "\\u003c") + "</script>" + tail)
    await page.goto(other.as_uri())
    await page.locator("#drawing .rm").wait_for()
    await page.select_option("#rm-zoom", "month")
    await page.wait_for_timeout(500)
    await page.evaluate("document.getElementById('frame').scrollLeft = 0")
    names = await page.locator(".rm-tick.r1").all_inner_texts()
    check("a first month shown in part has its name", names[0].startswith("May") and names[1].startswith("Jun"), names[:3])
    await page.close()


async def keeps_scale(browser, base):
    """The first drop opens the panel: the bar stays where it was let go."""
    page, frame = await board_page(browser, base)
    p = Framed(page, frame)
    await drag(p, "item:R-09", 14)
    first = await bar(p, "item:R-09").bounding_box()
    await page.wait_for_timeout(600)
    later = await bar(p, "item:R-09").bounding_box()
    check("the dropped bar does not move when the panel opens", abs(first["x"] - later["x"]) < 2 and abs(first["width"] - later["width"]) < 2, (first, later))
    await page.close()


async def fields(page):
    await bar(page, "item:R-13").click()
    await page.fill("#rm-f-end", "2027-01-01")
    await page.press("#rm-f-end", "Enter")
    await page.wait_for_timeout(100)
    check("an end before its start is refused and said why", (await data(page, "item:R-13"))["end"] == "2027-02-14"
          and "before" in await page.inner_text("#rm-error"), await page.inner_text("#rm-error"))
    await page.select_option("#rm-f-status", "active")
    check("a status is set from the card", (await data(page, "item:R-13"))["status"] == "active")


async def board_page(browser, base):
    page = await browser.new_page(viewport={"width": 1000, "height": 680})
    page.set_default_timeout(10000)
    await page.goto(base + "/host.html")
    frame = await (await page.wait_for_selector("#a")).content_frame()
    await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
    await page.evaluate("s => window.send(s)", B.state())
    await frame.wait_for_function("() => document.body.classList.contains('on-board')")
    await frame.locator("#drawing .rm").wait_for()
    await page.wait_for_timeout(300)
    return page, frame


class Framed:
    """The board's frame with the page's mouse and keyboard, so that the steps run in it as on a page."""

    def __init__(self, page, frame):
        self.page, self.frame = page, frame
        self.mouse, self.keyboard, self.viewport_size = page.mouse, page.keyboard, page.viewport_size

    def __getattr__(self, name):
        return getattr(self.frame, name)


async def changes_tab(page):
    """An edit undone in the list of changes leaves the strip's Undo nothing to take back."""
    await page.evaluate("Object.keys(Artifact.edit.current()).forEach((k) => { while (RM.steps.count()) document.getElementById('rm-undo').click(); })")
    await page.wait_for_timeout(200)
    check("Undo steps back to the model as it was", await edits(page) == {}, await edits(page))
    await drag(page, "item:R-09", 14)
    await page.click("[data-panel=changes]")
    listed = await page.inner_text("#panel")
    check("the change is listed with its dates", "Start" in listed and "2027" in listed, listed)
    await page.click("#panel [data-undo]")
    await page.wait_for_timeout(200)
    check("undone in Changes, the strip has nothing to undo", await page.is_disabled("#rm-undo") and await edits(page) == {}, await edits(page))
    await page.keyboard.press("Control+z")
    check("and Ctrl Z changes nothing", await edits(page) == {})


async def hostile(page, p):
    """A held answer the validator would refuse is not adopted."""
    frame = p.frame
    held = {"decision": "changes", "comments": [], "edits": {"item:R-01": {"name": '<img src=x onerror="window.__x=1">', "start": "2026-13-45", "lane": None},
            "item:R-02": {"start": "2028-01-01"}, "item:nope": {"end": "2027-01-01"}, "constructor:x": {"name": "y"}}}
    was = await edits(p)
    await page.evaluate("s => window.send(s)", B.state(held={"value": held, "summary": "x"}))
    await page.wait_for_timeout(300)
    got = await edits(p)
    check("a hostile held answer changes nothing it should not", got == was and not await frame.evaluate("!!window.__x"), (was, got))


async def read_back(page, p, out, sample):
    """A comment and Approve: the answer's value, read back into a copy of the model."""
    frame = p.frame
    await bar(p, "item:R-03").click()
    await frame.fill("#pick-note", "Can this end before Christmas?")
    await frame.press("#pick-note", "Control+Enter")
    await page.wait_for_timeout(300)
    for key in ("item:R-12", "milestone:M3"):
        await bar(p, key).click()
        await frame.fill("#pick-note", "Check this one")
        await frame.press("#pick-note", "Control+Enter")
        await page.wait_for_timeout(300)
    await box(p, "item:R-03")
    await page.screenshot(path=str(out / "board-commented.png"))
    check("a commented bar stays where it is", await bar(p, "item:R-03").evaluate("e => getComputedStyle(e).position") == "absolute")
    await frame.click("[data-decision=approve]")
    await page.wait_for_function("() => window.log.some(m => m.type === 'answer')")
    value = await page.evaluate("() => window.log.find(m => m.type === 'answer').value")
    model, answer = out / "read-back.roadmap.json", out / "answer.json"
    model.write_text(sample.read_text(encoding="utf-8"), encoding="utf-8")
    answer.write_text(json.dumps(value), encoding="utf-8")
    script = pathlib.Path(B.PLUGIN) / "shared/scripts/read_back.py"
    done = subprocess.run([sys.executable, str(script), str(answer), str(model)], capture_output=True, text=True)
    check("read_back takes the answer", done.returncode == 0, done.stderr)
    was = {i["id"]: i for i in json.loads(sample.read_text(encoding="utf-8"))["items"]}
    got = {i["id"]: i for i in json.loads(model.read_text(encoding="utf-8"))["items"]}
    changed = {k: {f: v for f, v in got[k].items() if was[k].get(f) != v} for k in got if got[k] != was[k]}
    sent = {k.split(":", 1)[1]: v for k, v in value["edits"].items() if k.startswith("item:")}
    check("read_back writes the new dates and lanes and nothing else", changed == sent and len(changed) >= 2, (changed, sent))
    check("the comment is handed over", [c["key"] for c in value["comments"]] == ["item:R-03", "item:R-12", "milestone:M3"], value["comments"])
    await page.evaluate("() => window.send({ type: 'closed', by: 'user' })")
    await frame.wait_for_function("() => document.querySelector('[data-decision=approve]').disabled")
    await page.wait_for_timeout(300)
    check("a closed session has no handles", await frame.locator(".rm-grip").count() == 0 and await frame.is_disabled("#rm-undo"))
    b = await box(p, "item:R-09")
    await page.mouse.move(b["x"] + 20, b["y"] + 11)
    await page.mouse.down()
    await page.mouse.move(b["x"] + 90, b["y"] + 11, steps=4)
    check("a closed session has no drag", await frame.locator(".rm-ghost").count() == 0)
    await page.mouse.up()


async def on_board(browser, base, out, sample):
    page, frame = await board_page(browser, base)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    p = Framed(page, frame)
    await following(p)
    await dropping(p)
    await changes_tab(p)
    await scrolling(p)
    await keyboard(p)
    await fields(p)
    await page.screenshot(path=str(out / "board-980.png"))
    await page.evaluate("s => window.send(s)", B.state("dark"))
    await page.wait_for_timeout(300)
    await page.screenshot(path=str(out / "board-980-dark.png"))
    await hostile(page, p)
    await read_back(page, p, out, sample)
    check("board: no script error", not errors, errors)
    await page.close()


async def alone(browser, html, out, lang, width):
    page = await browser.new_page(viewport={"width": width, "height": 800})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(html.as_uri())
    await page.locator("#drawing .rm").wait_for()
    await page.wait_for_timeout(300)
    check("%s %d: no script error" % (lang, width), not errors, errors)
    wide = await page.evaluate("document.documentElement.scrollWidth")
    check("%s %d: the page does not scroll sideways" % (lang, width), wide <= width, wide)
    small = await page.evaluate("[...document.querySelectorAll('#drawing *')].filter(e => e.firstChild && e.firstChild.nodeType === 3 "
                                "&& parseFloat(getComputedStyle(e).fontSize) < 11).length")
    check("%s %d: no text under 11px" % (lang, width), small == 0, small)
    over = await page.evaluate("[...document.querySelectorAll('.rm-label.beside')].filter((l) => { const r = document.createRange(); r.selectNodeContents(l); const a = r.getBoundingClientRect(), "
                               "b = l.parentElement.getBoundingClientRect(); return a.left < b.right && b.left < a.right; }).length")
    check("%s %d: a name beside its bar stays clear of it" % (lang, width), over == 0, over)
    cut = await page.evaluate("(() => { const a = document.getElementById('rm-say').getBoundingClientRect(); return [a.right, a.height]; })()")
    check("%s %d: the line of the strip is whole" % (lang, width), cut[0] <= width, cut)
    await page.screenshot(path=str(out / ("alone-%s-%d.png" % (lang, width))))
    await page.locator("#view-options").get_by_text("Elenco" if lang == "it" else "List", exact=True).click()
    await page.wait_for_timeout(300)
    wide = await page.evaluate("document.documentElement.scrollWidth")
    await page.screenshot(path=str(out / ("list-%s-%d.png" % (lang, width))))
    await page.locator('#drawing tr[data-pick="item:R-05"]').click()
    check("%s %d: the list shows, fits and picks" % (lang, width), wide <= width and not errors
          and await page.locator("#panel #rm-f-start").count() == 1, (wide, errors))
    await page.close()


async def touch(browser, html, out):
    context = await browser.new_context(viewport={"width": 390, "height": 800}, has_touch=True, is_mobile=True)
    page = await context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(html.as_uri())
    await page.locator("#drawing .rm").wait_for()
    await page.wait_for_timeout(300)
    cdp = await context.new_cdp_session(page)
    check("touch: the strip says to tap first", "Tap a bar, then drag it" in await page.inner_text("#rm-say"), await page.inner_text("#rm-say"))

    async def swipe(x, y, dx):
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        for i in range(1, 9):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + dx * i / 8, "y": y}]})
            await page.wait_for_timeout(30)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await page.wait_for_timeout(600)

    scroll = "document.getElementById('frame').scrollLeft"
    await bar(page, "item:R-11").evaluate("e => e.scrollIntoView({block: 'center', inline: 'center'})")
    b = await bar(page, "item:R-11").bounding_box()
    before, left = await data(page, "item:R-11"), await page.evaluate(scroll)
    await swipe(b["x"] + 30, b["y"] + 11, -80)
    check("touch: a swipe over a bar not picked scrolls and edits nothing", await page.evaluate(scroll) > left
          and await data(page, "item:R-11") == before, (left, await page.evaluate(scroll), await edits(page)))
    await bar(page, "item:R-11").evaluate("e => e.scrollIntoView({block: 'center', inline: 'center'})")
    await bar(page, "item:R-11").tap()
    await page.wait_for_timeout(300)
    grip = await bar(page, "item:R-11").locator('[data-grip="end"]').bounding_box()
    check("touch: a handle is at least 20px wide", grip["width"] >= 20, grip)
    if await page.locator("#panel").is_visible():
        await page.screenshot(path=str(out / "touch-panel.png"))
    await bar(page, "item:R-11").evaluate("e => e.scrollIntoView({block: 'start', inline: 'center'})")
    b = await bar(page, "item:R-11").bounding_box()
    days = 14 * await ppd(page)
    await swipe(b["x"] + 30, b["y"] + 11, days)
    got = await data(page, "item:R-11")
    check("touch: a picked bar is dragged by the finger", got["start"] > before["start"], (before, got, await edits(page)))
    await page.locator('[data-add="item"]').tap()
    await page.wait_for_timeout(500)
    check("touch: Add gives an initiative with its card", "item:R-17" in await edits(page) and await page.locator("#rm-f-name").is_visible(), await edits(page))
    await page.screenshot(path=str(out / "touch-added.png"))
    await page.locator("[data-rm-remove]").tap()
    await page.wait_for_timeout(300)
    check("touch: the card's button removes it", "item:R-17" not in await edits(page), await edits(page))
    check("touch: no script error", not errors, errors)
    await context.close()


async def run(out):
    from playwright.async_api import async_playwright
    sample = pathlib.Path(B.ROOT) / "evals/roadmap/sample/online-shop.roadmap.json"
    italian = json.loads(sample.read_text(encoding="utf-8"))
    italian["meta"]["lang"] = "it"
    (out / "it.roadmap.json").write_text(json.dumps(italian), encoding="utf-8")
    (out / "pages").mkdir(exist_ok=True)
    pages = {"en": sample, "it": out / "it.roadmap.json"}
    for name, model in pages.items():
        failed = B.build("roadmap", str(out / "pages" / (name + ".html")), str(model))
        if failed:
            check("build " + name, False, failed)
            return
    (out / "host.html").write_text((B.HOST % "en").replace("width:1200px", "width:980px"), encoding="utf-8")
    server = B.Server(("127.0.0.1", 0), lambda *a, **k: B.Handler(*a, directory=str(out), **k))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d" % server.server_address[1]
    en, it = (out / "pages/en.html"), (out / "pages/it.html")
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome", args=B.LAUNCH_FLAGS)
        steps = [alone(browser, en, out, "en", 1280), alone(browser, it, out, "it", 390), touch(browser, en, out),
                 on_board(browser, base, out, sample), keeps_scale(browser, base), pointers(browser, base), as_seen(browser, base), added_and_removed(browser, base, out, sample), saved(browser, en), the_strip(browser, en, 1280), the_strip(browser, en, 390), the_strip(browser, en, 390, True), month_names(browser, en), the_strip(browser, it, 390, True, ("+ Iniziativa", "+ Milestone")), mid_month(browser, en)]
        for result in await asyncio.gather(*steps, return_exceptions=True):
            if isinstance(result, BaseException):
                check("step", False, str(result)[:400])
        await browser.close()
    server.shutdown()


if __name__ == "__main__":
    target = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(tempfile.mkdtemp(prefix="roadmap-"))
    target.mkdir(parents=True, exist_ok=True)
    asyncio.run(run(target.resolve()))
    print("screenshots in %s" % target)
    sys.exit(1 if FAILS else 0)
