"""The roadmap's browser steps that drag with the mouse, and the helpers every step uses (run by roadmap.py)."""
FAILS = []


def check(name, ok, seen=""):
    print(("ok   " if ok else "FAIL ") + name + ("" if ok else ": %r" % (seen,)))
    if not ok:
        FAILS.append(name)


def bar(page, key):
    return page.locator('#drawing [data-pick="%s"]' % key)


async def box(page, key):
    # high in the frame: a drag from here does not come near an edge, where the view would scroll
    await bar(page, key).evaluate("e => { e.scrollIntoView({block: 'nearest', inline: 'center'}); const f = document.getElementById('frame'); "
                                  "f.scrollTop += e.getBoundingClientRect().top - f.getBoundingClientRect().top - 130; }")
    return await bar(page, key).bounding_box()


async def edits(page):
    return await page.evaluate("JSON.parse(JSON.stringify(Artifact.edit.current()))")


async def data(page, key):
    kind, ident = key.split(":", 1)
    return await page.evaluate("([k, i]) => Object.assign({}, Artifact.model[k].find((x) => x.id === i))", [kind + "s", ident])


async def ppd(page):
    """Pixels a day, from a bar whose days are known."""
    item = await data(page, "item:R-01")
    width = await bar(page, "item:R-01").evaluate("e => parseFloat(e.style.width)")
    return width / await page.evaluate("([a, b]) => RM.dayOf(b) - RM.dayOf(a) + 1", [item["start"], item["end"]])


async def drag(page, key, days, dy=0, grip=None, during=None):
    """Take a bar by its body or an edge and move it `days` to the right and `dy` pixels down."""
    target = bar(page, key).locator('[data-grip="%s"]' % grip) if grip else bar(page, key)
    await box(page, key)
    b = await target.bounding_box()
    x, y = b["x"] + (b["width"] / 2 if grip else min(b["width"] / 2, 20)), b["y"] + b["height"] / 2
    dx = days * await ppd(page)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + dx, y + dy, steps=8)
    if during:
        await during(x + dx, y + dy)
    await page.mouse.up()
    await page.wait_for_timeout(150)


async def following(page):
    """The pointer: what follows it, what stays, and the ways back."""
    before = await data(page, "item:R-09")
    start = await box(page, "item:R-09")
    grab, y = start["x"] + 20, start["y"] + 11
    await page.mouse.move(grab, y)
    await page.mouse.down()
    await page.mouse.move(grab + 3, y)
    check("under 4px nothing is dragged", await page.locator(".rm-ghost").count() == 0)
    draws = await page.evaluate("Artifact.stats.draws")
    gaps = []
    for dx in (5, 30, 70):
        await page.mouse.move(grab + dx, y)
        b = await bar(page, "item:R-09").bounding_box()
        gaps.append(round(grab + dx - b["x"], 1))
    check("the bar follows the pointer with no jump", max(gaps) - min(gaps) <= 1 and abs(gaps[0] - 20) <= 1, gaps)
    tip = page.locator(".rm-tip")
    check("the new dates are read beside the bar", "2027" in await tip.inner_text(), await tip.inner_text())
    t = await tip.bounding_box()
    check("the dates stay in sight", t["x"] >= 0 and t["x"] + t["width"] <= page.viewport_size["width"], t)
    check("the old place stays outlined", await page.locator(".rm-ghost").count() == 1)
    check("nothing is stored before the drop", await edits(page) == {})
    check("the page is not drawn during a drag", await page.evaluate("Artifact.stats.draws") == draws)
    check("no text is selected", await page.evaluate("String(getSelection())") == "")
    await page.keyboard.press("Escape")
    await page.mouse.up()
    after = await bar(page, "item:R-09").bounding_box()
    check("Esc puts the bar back and leaves nothing", abs(after["x"] - start["x"]) < 1 and await edits(page) == {}
          and await page.locator(".rm-ghost, .rm-tip, .rm-land").count() == 0, (after, start, await edits(page)))
    check("Esc does not pick", await page.locator("#drawing .is-picked").count() == 0)

async def dropping(page):
    """What each drop sets."""
    before = await data(page, "item:R-09")
    await drag(page, "item:R-09", 14)
    moved = await data(page, "item:R-09")
    check("a drag moves both ends by two weeks", (moved["start"], moved["end"]) == ("2027-03-15", "2027-05-09"), moved)
    check("the drop picks the bar", "is-picked" in await bar(page, "item:R-09").get_attribute("class"))
    await page.click("#rm-undo")
    check("Undo takes the drag back", await data(page, "item:R-09") == before and await edits(page) == {}, await edits(page))

    await drag(page, "item:R-09", 14, grip="end")
    got = await data(page, "item:R-09")
    check("the right edge changes only the end", (got["start"], got["end"]) == (before["start"], "2027-05-09"), got)
    await drag(page, "item:R-09", -7, grip="start")
    got = await data(page, "item:R-09")
    check("the left edge changes only the start", (got["start"], got["end"]) == ("2027-02-22", "2027-05-09"), got)
    await drag(page, "item:R-09", -400, grip="end")
    got = await data(page, "item:R-09")
    check("an edge stops one week from the other", (got["start"], got["end"]) == ("2027-02-22", "2027-02-28"), got)
    await page.keyboard.press("Control+z")
    check("Ctrl Z takes back the last step", (await data(page, "item:R-09"))["end"] == "2027-05-09")

    b = await box(page, "item:R-07")
    lane = await page.locator('.rm-lane[data-lane="ops"]').bounding_box()
    await drag(page, "item:R-07", 0, dy=lane["y"] + lane["height"] / 2 - b["y"])
    got = await data(page, "item:R-07")
    check("a bar is dropped onto another lane, dates kept", (got["lane"], got["start"]) == ("ops", "2027-04-05"), got)
    check("and takes its color", "g-3" in await bar(page, "item:R-07").get_attribute("class"))

    await drag(page, "milestone:M4", 7)
    check("a milestone moves by the day", (await data(page, "milestone:M4"))["date"] == "2027-02-26", await data(page, "milestone:M4"))

    before = (await data(page, "item:R-01"))["start"]
    await bar(page, "item:R-01").click()
    check("a click still picks and changes nothing", (await data(page, "item:R-01"))["start"] == before
          and "Design system" in await page.inner_text("#panel"), await page.inner_text("#panel"))


async def scrolling(page):
    """Held near the frame's edge, the view scrolls and the period grows."""
    await page.select_option("#rm-zoom", "quarter")
    await page.wait_for_timeout(300)
    await bar(page, "item:R-04").scroll_into_view_if_needed()
    b = await bar(page, "item:R-04").bounding_box()
    frame = await page.locator("#frame").bounding_box()
    await page.mouse.move(b["x"] + 20, b["y"] + 11)
    await page.mouse.down()
    left = await page.evaluate("document.getElementById('frame').scrollLeft")
    await page.mouse.move(frame["x"] + frame["width"] - 8, b["y"] + 11, steps=6)
    await page.wait_for_timeout(500)
    now = await page.evaluate("document.getElementById('frame').scrollLeft")
    check("near the edge the view scrolls while dragging", now > left + 50, (left, now))
    after = await bar(page, "item:R-04").bounding_box()
    check("the bar stays under the pointer as it scrolls", abs(frame["x"] + frame["width"] - 8 - after["x"] - 20) <= 2, after)
    await page.keyboard.press("Escape")
    await page.mouse.up()
    await page.select_option("#rm-zoom", "")
    await page.wait_for_timeout(300)


