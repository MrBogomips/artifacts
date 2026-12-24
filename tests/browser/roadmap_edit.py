"""The roadmap's browser steps that add and remove initiatives and milestones (run by roadmap.py)."""
import json
import pathlib
import subprocess
import sys

from roadmap_pointer import bar, box, check, data, drag, edits, ppd

ROOT = pathlib.Path(__file__).resolve().parents[2]
PLUGIN = ROOT / "plugins/artifacts"


async def gone(page, key):
    return await bar(page, key).count() == 0


async def said(page):
    return await page.locator("#rm-say").inner_text()


async def empty_place(page, lane, after):
    """A point on a lane right of the bar `after`, where nothing is."""
    await box(page, after)
    end = await bar(page, after).bounding_box()
    row = await page.locator('.rm-lane[data-lane="%s"]' % lane).bounding_box()
    return end["x"] + end["width"] + 30, row["y"] + row["height"] - 12


async def adding(page, p):
    frame = p.frame
    await frame.click('[data-add="item"]')
    await page.wait_for_timeout(300)
    new = await edits(p)
    check("Add gives one initiative on the first lane, on the first week beginning today or later", new == {"item:R-17": {"+": True,
          "name": "New initiative", "lane": "store", "start": "2026-12-21", "end": "2027-01-17"}}, new)
    check("so it is not at once a point to decide on", "New initiative" not in await frame.evaluate(
          "JSON.stringify(RM.findings(Artifact.model).map((f) => Artifact.model.items.find((i) => i.id === f.id).name))"), new)
    focus = await frame.evaluate("[document.activeElement.id, String(document.activeElement.value).slice(document.activeElement.selectionStart, "
                                 "document.activeElement.selectionEnd)]")
    check("it is picked with its name ready to be typed", focus == ["rm-f-name", "New initiative"]
          and "is-picked" in await bar(p, "item:R-17").get_attribute("class"), focus)
    await page.keyboard.type("Fraud checks")
    await page.keyboard.press("Delete")
    await page.keyboard.press("Backspace")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(200)
    check("Delete and Backspace in a text field edit the text", (await edits(p))["item:R-17"]["name"] == "Fraud check"
          and not await gone(p, "item:R-17"), await edits(p))
    await bar(p, "item:R-17").focus()
    await page.keyboard.press("ArrowRight")
    await page.wait_for_timeout(100)
    await frame.click("#rm-undo")
    await page.wait_for_timeout(100)
    await frame.click("#rm-undo")
    await page.wait_for_timeout(100)
    check("Undo takes back the move, then the name", (await edits(p))["item:R-17"]["start"] == "2026-12-21"
          and (await edits(p))["item:R-17"]["name"] == "New initiative", await edits(p))
    await frame.click("#rm-undo")
    await page.wait_for_timeout(200)
    check("the strip says the addition was taken back", await said(p) == "New initiative removed", await said(p))
    check("then the addition", await gone(p, "item:R-17") and await edits(p) == {}, await edits(p))


async def double_click(page, p):
    frame = p.frame
    x, y = await empty_place(p, "ops", "item:R-09")
    scroll = "(() => { const f = document.getElementById('frame'); return [f.scrollLeft, f.scrollTop]; })()"
    await page.mouse.dblclick(x, y)
    await page.wait_for_timeout(300)
    added = await edits(p)
    key = next(iter(added), "")
    check("a double click on a lane adds an initiative there", list(added) == [key] and added[key].get("lane") == "ops"
          and added[key]["start"] > "2027-04-25", added)
    was = await frame.evaluate(scroll)
    await page.mouse.move(x - 60, y - 40, steps=4)
    check("it starts no drag and no pan", await frame.locator(".rm-ghost").count() == 0 and await frame.evaluate(scroll) == was,
          (was, await frame.evaluate(scroll)))
    before = len(added)
    await bar(p, "item:R-01").dblclick()
    await page.wait_for_timeout(200)
    check("a double click on a bar adds nothing", len(await edits(p)) == before, await edits(p))
    return key


async def removing(page, p):
    frame = p.frame
    before = await data(p, "item:R-02")
    await box(p, "item:R-02")
    await bar(p, "item:R-02").focus()
    await page.keyboard.press("Delete")
    await page.wait_for_timeout(200)
    check("Delete removes the focused bar, with no question", await gone(p, "item:R-02") and (await edits(p)).get("item:R-02", 0) is None, await edits(p))
    check("the strip says what was removed", "Catalog and search" in await said(p) and "removed" in await said(p), await said(p))
    await page.keyboard.press("Enter")  # the focus is on Undo
    await page.wait_for_timeout(200)
    check("and the strip says it is back", "Catalog and search" in await said(p) and "removed" not in await said(p), await said(p))
    check("Undo brings it back with dates, lane, status and owner", await data(p, "item:R-02") == before and "item:R-02" not in await edits(p),
          (before, await edits(p)))
    await bar(p, "milestone:M1").focus()
    await page.keyboard.press("Backspace")
    await page.wait_for_timeout(200)
    check("Backspace removes a milestone", await gone(p, "milestone:M1") and (await edits(p)).get("milestone:M1", 0) is None, await edits(p))
    await frame.click('[data-add="milestone"]')
    await page.wait_for_timeout(300)
    check("a new milestone is on the day the first week begins", [e.get("date") for k, e in (await edits(p)).items()
          if k.startswith("milestone:") and e] == ["2026-12-21"], await edits(p))
    check("a new milestone has its name ready", await frame.evaluate("document.activeElement.value") == "New milestone",
          await edits(p))
    await bar(p, "item:R-04").click()
    await frame.fill("#pick-note", "Do we still need this?")
    await frame.press("#pick-note", "Control+Enter")
    await page.wait_for_timeout(300)
    await frame.click("[data-rm-remove]")
    await page.wait_for_timeout(200)
    check("the card's button removes the picked bar", await gone(p, "item:R-04"), await edits(p))
    await frame.click("[data-panel=changes]")
    listed = await frame.inner_text("#panel")
    check("the changes list what was added and removed by name", all(w in listed for w in ("Added", "Removed", "Gift cards", "Design approved",
          "New milestone")), listed)
    await frame.click('#panel [data-undo="milestone:M1"]')
    await page.wait_for_timeout(200)
    check("undone in Changes, it is back", not await gone(p, "milestone:M1") and "milestone:M1" not in await edits(p), await edits(p))


async def mixed(page, p):
    """The strip's Undo and the list of changes on the same elements."""
    frame = p.frame
    start = await edits(p)
    await frame.click('[data-add="item"]')
    await page.wait_for_timeout(300)
    key = next(k for k in await edits(p) if k not in start)
    await bar(p, key).focus()
    await page.keyboard.press("Delete")
    await page.wait_for_timeout(200)
    await frame.click("#rm-undo")
    await page.wait_for_timeout(200)
    check("removing a new bar, Undo brings it back", not await gone(p, key) and key in await edits(p), await edits(p))
    await frame.click("#rm-undo")
    await page.wait_for_timeout(200)
    check("and Undo again takes the addition back", await gone(p, key) and await edits(p) == start, (start, await edits(p)))
    await drag(p, "item:R-09", 14)
    await box(p, "item:R-09")
    await bar(p, "item:R-09").focus()
    await page.keyboard.press("Delete")
    await page.wait_for_timeout(200)
    await frame.click("[data-panel=changes]")
    await frame.click('#panel [data-undo="item:R-09"]')
    await page.wait_for_timeout(200)
    check("undone in Changes, the bar is as the model had it", not await gone(p, "item:R-09") and "item:R-09" not in await edits(p), await edits(p))
    check("with nothing left to take back", await edits(p) == {} and await frame.locator("#rm-undo").is_disabled(), await edits(p))
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(100)
    check("Ctrl Z changes nothing", await edits(p) == {} and not await gone(p, "item:R-09"), await edits(p))


async def handed_over(browser, base, page, p, out, sample, board_page, framed, B):
    """The answer holds the additions, the removals and the comment; read back; held and taken again."""
    frame = p.frame
    await frame.click("[data-decision=approve]")
    await page.wait_for_function("() => window.log.some(m => m.type === 'answer')")
    answer = await page.evaluate("() => window.log.find(m => m.type === 'answer')")
    value = answer["value"]
    check("the comment on a removed element stays in the answer", [c["key"] for c in value["comments"]] == ["item:R-04"]
          and value["edits"]["item:R-04"] is None, value)
    count = len(value["edits"])
    check("the summary counts one edit for each", "%d edits" % count in answer["summary"], (count, answer["summary"]))
    model, path = out / "added.roadmap.json", out / "added-answer.json"
    model.write_text(sample.read_text(encoding="utf-8"), encoding="utf-8")
    path.write_text(json.dumps(value), encoding="utf-8")
    done = subprocess.run([sys.executable, str(PLUGIN / "shared/scripts/read_back.py"), str(path), str(model)], capture_output=True, text=True)
    ids = [i["id"] for i in json.loads(model.read_text(encoding="utf-8"))["items"]]
    check("read_back adds and removes and says so", done.returncode == 0 and "R-04" not in ids and "+ milestone:" in done.stdout
          and "- item:R-04 (Gift cards)" in done.stdout, (done.stdout, done.stderr))
    again, frame2 = await board_page(browser, base)
    q = framed(again, frame2)
    held = B.state(held={"value": value, "summary": answer["summary"]})
    await again.evaluate("s => window.send(s)", held)
    await again.wait_for_timeout(400)
    check("held and taken again, nothing is lost", await edits(q) == value["edits"], (value["edits"], await edits(q)))
    await frame2.click("[data-decision=changes]")
    await again.wait_for_function("() => window.log.some(m => m.type === 'answer')")
    second = await again.evaluate("() => window.log.find(m => m.type === 'answer').value")
    check("and handed over again as it was", second["edits"] == value["edits"] and second["comments"] == value["comments"], second)
    await again.evaluate("() => window.send({ type: 'closed', by: 'user' })")
    await again.wait_for_timeout(300)
    was = await edits(q)
    check("a locked page offers no Add", await frame2.locator("[data-add]:not([disabled])").count() == 0)
    x, y = await empty_place(q, "ops", "item:R-09")
    await again.mouse.dblclick(x, y)
    await bar(q, "item:R-09").focus()
    await again.keyboard.press("Delete")
    await again.wait_for_timeout(200)
    check("a locked page adds and removes nothing", await edits(q) == was and not await gone(q, "item:R-09"), (was, await edits(q)))
    await again.close()


STUB = ("window.claude = { use: () => Promise.resolve({ publish: (html) => { window.__doc = html; return Promise.resolve(); } }) };")


async def saved(browser, html):
    """A published page saves the document with the additions and without the removed."""
    page = await browser.new_page(viewport={"width": 1280, "height": 800})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.add_init_script(STUB)
    await page.goto(html.as_uri())
    await page.locator("#drawing .rm").wait_for()
    await page.wait_for_timeout(300)
    await page.click('[data-add="item"]')
    await page.wait_for_timeout(300)
    await bar(page, "item:R-02").focus()
    await page.keyboard.press("Delete")
    await page.wait_for_timeout(300)
    await page.screenshot(path=str(html.parent / "added.png"))
    await page.select_option("#rm-zoom", "month")
    await bar(page, "item:R-05").focus()
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(300)
    view = "[document.getElementById('frame').scrollLeft, document.getElementById('rm-zoom').value, (document.getElementById('rm-f-name') || {}).value]"
    before = await page.evaluate(view)
    await page.click("#save-page")
    await page.wait_for_function("() => window.__doc")
    doc = await page.evaluate("JSON.parse(window.__doc.split('id=\"model\">')[1].split('</script>')[0])")
    ids = [i["id"] for i in doc["items"]]
    await page.wait_for_timeout(300)
    check("Save publishes the model with what was added and without what was removed", "R-17" in ids and "R-02" not in ids
          and await page.evaluate("Artifact.edit.count()") == 0 and not errors, (ids, errors))
    after = await page.evaluate(view)
    check("Save keeps the scroll, the zoom and the open card", before == after and before[2], (before, after))
    await page.select_option("#rm-zoom", "")
    await page.wait_for_timeout(300)
    check("after Save the strip's Undo has nothing, and says why", await page.is_disabled("#rm-undo")
          and "Saved" in await said(page), await said(page))
    await page.keyboard.press("Control+z")
    await page.wait_for_timeout(200)
    check("Ctrl Z after Save brings nothing back and takes nothing away", await gone(page, "item:R-02") and not await gone(page, "item:R-17")
          and await edits(page) == {} and not errors, errors)
    await page.click('[data-add="item"]')
    await page.wait_for_timeout(300)
    await bar(page, "item:R-18").focus()
    await page.keyboard.press("Delete")
    await page.wait_for_timeout(200)
    await page.click('[data-add="item"]')
    await page.wait_for_timeout(300)
    check("an id given is not given again after a removal", list(await edits(page)) == ["item:R-19"], await edits(page))
    await page.click("#rm-undo")
    await page.click("#rm-undo")
    await page.wait_for_timeout(200)
    check("after Save a new id goes on from the saved ones", list(await edits(page)) == ["item:R-18"], await edits(page))
    for key in await page.evaluate("Artifact.model.items.map((i) => 'item:' + i.id)"):
        await page.evaluate("k => Artifact.edit.remove(k)", key)
    await page.wait_for_timeout(300)
    check("with no initiative left the page says how to add one", "+ Initiative" in await page.locator(".rm-empty").inner_text() and not errors, errors)
    cut = await page.evaluate("[...document.querySelectorAll('.rm-mile > span')].filter((s) => s.getBoundingClientRect().right > "
                              "s.closest('.rm-chart').getBoundingClientRect().right + 1).map((s) => s.textContent)")
    check("no milestone's name is cut at the end of the period", not cut, cut)
    await page.screenshot(path=str(html.parent / "empty.png"))
    await page.close()
