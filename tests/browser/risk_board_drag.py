"""The risk board's browser steps that move a risk on the matrix, by mouse, touch and keyboard (mixed into
the run of risk_board.py)."""
from board import state
from risk_board_edit import EDITS, cell, chip

DRAG_STEPS = ("dragged", "dropped_elsewhere", "drag_ended_by_board", "moved_by_arrows", "dragged_by_touch", "wide_matrix",
              "second_pointer", "redrawn_before_moving")
VALUES = "(id) => { const r = Artifact.model.risks.find((x) => x.id === id); return [r.probability, r.impact]; }"
LEFTOVERS = "() => document.querySelectorAll('.rk-float, .is-dragged, .is-target, .is-dragging').length"


class Drags:
    async def middle(self, frame, selector):
        box = await frame.locator(selector).bounding_box()
        return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2

    async def take(self, page, frame, ident, to):
        """Press on a mark and move over a cell (a selector) or a point, without releasing."""
        x, y = await self.middle(frame, ".rk-matrix " + chip(ident).replace("#drawing ", ""))
        px, py = to if isinstance(to, tuple) else await self.middle(frame, to)
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(px, py, steps=8)

    async def dragged(self):
        page = await self.open_sized("sample", 1280, 800)
        frame = page.main_frame
        self.check("Drag a risk" in await frame.inner_text("#rk-say"), "the strip does not say that risks are dragged")
        await self.take(page, frame, "R-003", cell("threat", 2, 5))
        self.check(await frame.evaluate(EDITS) == {}, "the model changed before the drop")
        self.check(await frame.locator(cell("threat", 2, 5) + ".is-target").count() == 1, "the cell under the pointer is not marked")
        note = await frame.inner_text(".rk-float")
        self.check("10" in note and "2 \u00d7 5" in note, "the note says %r" % note)
        await page.mouse.up()
        await self.settle(page)
        self.check(await frame.evaluate(EDITS) == {"risk:R-003": {"probability": 2, "impact": 5}}, "a drop gave %r" % await frame.evaluate(EDITS))
        self.check(await frame.locator(cell("threat", 2, 5) + ' [data-pick="risk:R-003"].is-picked').count() == 1, "the dropped risk is not picked in its cell")
        self.check(await frame.evaluate(LEFTOVERS) == 0, "the drag left something on the page")
        self.check("R-003" in await frame.inner_text("#rk-say"), "the strip does not say what moved")
        await frame.click("#rk-undo")
        await self.settle(page)
        self.check(await frame.evaluate(EDITS) == {}, "one Undo does not take back a drop: %r" % await frame.evaluate(EDITS))
        self.check((await frame.inner_text("#rk-say")).startswith("Undone"), "after Undo the strip says %r" % await frame.inner_text("#rk-say"))
        await self.take(page, frame, "R-003", cell("threat", 4, 4))   # only the probability changes
        await page.mouse.up()
        await self.settle(page)
        self.check((await frame.inner_text("#rk-say")).endswith("(Probability)"), "the strip names %r" % await frame.inner_text("#rk-say"))
        await page.close()

    async def dropped_elsewhere(self):
        """Esc, the other matrix, a place off the matrix and the own cell change nothing."""
        page = await self.open_sized("sample", 1280, 800)
        frame = page.main_frame
        await self.take(page, frame, "R-003", cell("threat", 2, 5))
        await page.keyboard.press("Escape")
        await page.mouse.up()
        await self.settle(page)
        self.check(await frame.evaluate(LEFTOVERS) == 0, "Esc left something on the page")
        for where in (cell("opportunity", 2, 5), ".rk-legend", cell("threat", 3, 4)):
            await self.take(page, frame, "R-003", where)
            self.check(await frame.locator(".is-target").count() == (1 if where == cell("threat", 3, 4) else 0), "%s: the marked cell is wrong" % where)
            await page.mouse.up()
            await self.settle(page)
            self.check(await frame.evaluate(LEFTOVERS) == 0, "%s: the drag left something on the page" % where)
        self.check(await frame.evaluate(EDITS) == {}, "a drop elsewhere gave %r" % await frame.evaluate(EDITS))
        await frame.click(".rk-matrix " + '[data-pick="risk:R-001"]')
        await self.settle(page)
        self.check("R-001" in await frame.inner_text("#panel"), "a click after a drag does not open the card")
        await page.close()

    async def drag_ended_by_board(self):
        """The board closes the question in the middle of a drag: it ends, and the page then moves nothing."""
        page, frame = await self.host()
        await frame.locator('.rk-matrix [data-pick="risk:R-003"]').scroll_into_view_if_needed()
        await self.take(page, frame, "R-003", cell("threat", 3, 5))
        await page.evaluate("s => window.send(s)", state(closed={"reason": "done"}))
        await self.settle(page)
        await page.mouse.up()
        await self.settle(page)
        self.check(await frame.evaluate(LEFTOVERS) == 0, "a closed board leaves the drag on the page")
        self.check(await frame.evaluate(EDITS) == {}, "a closed board took a drop: %r" % await frame.evaluate(EDITS))
        await self.take(page, frame, "R-003", cell("threat", 3, 5))
        await page.mouse.up()
        await frame.focus('.rk-matrix [data-pick="risk:R-003"]')
        await page.keyboard.press("ArrowUp")
        await self.settle(page)
        self.check(await frame.evaluate(EDITS) == {}, "a locked page moved a risk: %r" % await frame.evaluate(EDITS))
        await page.close()

    async def moved_by_arrows(self):
        page = await self.open_sized("sample", 1280, 800)
        frame = page.main_frame
        was = await frame.evaluate(VALUES, "R-003")
        await frame.click('.rk-matrix [data-pick="risk:R-001"]')
        await self.settle(page)
        await frame.focus('.rk-matrix [data-pick="risk:R-003"]')
        for key in ("ArrowUp", "ArrowUp", "ArrowUp", "ArrowRight", "ArrowRight", "ArrowLeft"):   # the scale ends at 5
            await page.keyboard.press(key)
            await page.wait_for_timeout(80)
        now = await frame.evaluate(VALUES, "R-003")
        self.check(was == [3, 4] and now == [5, 4], "the arrows moved %r to %r" % (was, now))
        focused = await frame.evaluate("() => document.activeElement.getAttribute('data-pick')")
        self.check(focused == "risk:R-003", "the arrows lost the focus to %r" % focused)
        self.check(await frame.locator("#rk-f-title").get_attribute("data-risk") == "R-003", "the card is not of the risk the arrows move")
        self.check(await frame.locator(".rk-matrix .is-picked").count() == 1, "the arrows leave another risk picked")
        await page.keyboard.press("ControlOrMeta+z")
        await self.settle(page)
        self.check(await frame.evaluate(EDITS) == {}, "a run of arrows is not one step: %r" % await frame.evaluate(EDITS))
        await page.close()

    async def dragged_by_touch(self):
        """A swipe over a mark not picked moves nothing; once picked, the finger drags it, its copy under it."""
        context = await self.context.browser.new_context(viewport={"width": 390, "height": 800}, has_touch=True, is_mobile=True)
        page = await context.new_page()
        await page.goto(self.base + "/pages/sample.html")
        await self.wait_drawn(page.main_frame)
        cdp = await context.new_cdp_session(page)
        mark = page.locator('.rk-matrix [data-pick="risk:R-007"]')

        async def swipe(target):
            x, y = await self.middle(page.main_frame, '.rk-matrix [data-pick="risk:R-007"]')
            tx, ty = await self.middle(page.main_frame, target)
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
            for i in range(1, 9):
                await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + (tx - x) * i / 8, "y": y + (ty - y) * i / 8}]})
                await page.wait_for_timeout(30)
            copy = page.locator(".rk-float .rk-chip")
            if await copy.count():
                b = await copy.bounding_box()
                self.check(b["x"] <= tx <= b["x"] + b["width"], "the copy left the finger: %r at %d" % (b, tx))
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            await page.wait_for_timeout(500)

        p, i = await page.evaluate(VALUES, "R-007")
        target = cell("threat", p, i + 1)
        await swipe(target)
        self.check(await page.evaluate(EDITS) == {}, "a swipe over a mark not picked moved it")
        await mark.tap()
        await page.wait_for_timeout(300)
        await page.locator(target).evaluate("e => e.scrollIntoView({ block: 'start' })")
        await page.evaluate("() => document.getElementById('rk-f-title').focus({ preventScroll: true })")   # a finger on a mark does not leave a field
        await swipe(target)
        self.check(await page.evaluate("() => document.getElementById('rk-f-impact').value") == str(i + 1), "the card shows the old impact after a touch drag")
        self.check(await page.evaluate(EDITS) == {"risk:R-007": {"impact": i + 1}}, "the finger gave %r" % await page.evaluate(EDITS))
        await swipe(cell("threat", p, 5))   # by the right edge of the screen
        await context.close()

    async def wide_matrix(self):
        """A scale of ten scrolls in its own box: a move keeps the place and the mark in sight."""
        page = await self.open_sized("ten", 390, 800)
        frame = page.main_frame
        shape = """(id) => { const e = document.querySelector(`.rk-matrix [data-pick="risk:${id}"]`), s = e.closest('.scroll');
          const a = e.getBoundingClientRect(), b = s.getBoundingClientRect(); return [s.scrollLeft, a.left >= b.left - 1 && a.right <= b.right + 1]; }"""
        ident = await frame.evaluate("() => Artifact.model.risks.filter((r) => r.status !== 'closed').sort((a, b) => b.impact - a.impact)[0].id")
        mark = '.rk-matrix [data-pick="risk:%s"]' % ident
        await frame.evaluate("(s) => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center', inline: 'center' }); e.focus(); }", mark)
        await self.settle(page)
        before = await frame.evaluate(shape, ident)
        p, _ = await frame.evaluate(VALUES, ident)
        await page.keyboard.press("ArrowDown" if p > 1 else "ArrowUp")
        await self.settle(page)
        after = await frame.evaluate(shape, ident)
        self.check(before[0] > 50 and abs(after[0] - before[0]) < 5 and after[1], "an arrow scrolled the matrix from %r to %r" % (before, after))
        for _ in range(9):
            await page.keyboard.press("ArrowLeft")
            await page.wait_for_timeout(60)
        await self.settle(page)
        after = await frame.evaluate(shape, ident)
        self.check((await frame.evaluate(VALUES, ident))[1] == 1 and after[1], "a risk moved to the far side is out of sight: %r" % after)
        await page.close()

    async def second_pointer(self):
        """Another pointer pressed in the middle of a drag is ignored."""
        page = await self.open_sized("sample", 1280, 800)
        frame = page.main_frame
        await self.take(page, frame, "R-003", cell("threat", 2, 5))
        await frame.evaluate("""() => document.querySelector('.rk-matrix [data-pick="risk:R-001"]').dispatchEvent(
          new PointerEvent('pointerdown', { bubbles: true, button: 0, buttons: 1, isPrimary: true, pointerId: 77, pointerType: 'pen' }))""")
        await page.mouse.up()
        await self.settle(page)
        self.check(await frame.evaluate(LEFTOVERS) == 0, "a second pointer leaves the drag on the page")
        self.check(await frame.evaluate(EDITS) == {"risk:R-003": {"probability": 2, "impact": 5}}, "with a second pointer: %r" % await frame.evaluate(EDITS))
        await page.close()

    async def redrawn_before_moving(self):
        """A held answer arrives between the press and the first pixels: the mark is not there any more, no drag begins."""
        page, frame = await self.host()
        mark = '.rk-matrix [data-pick="risk:R-003"]'
        await frame.locator(mark).scroll_into_view_if_needed()
        x, y = await self.middle(frame, mark)
        await page.mouse.move(x, y)
        await page.mouse.down()
        held = {"value": {"decision": "changes", "comments": [], "edits": {"risk:R-003": None}}, "summary": "x"}
        await page.evaluate("s => window.send(s)", state(held=held))
        await self.settle(page)
        await page.mouse.move(x + 40, y + 10, steps=4)
        self.check(await frame.evaluate(LEFTOVERS) == 0, "a risk that is gone is dragged")
        await page.mouse.up()
        await self.settle(page)
        self.check(await frame.evaluate(EDITS) == {"risk:R-003": None}, "after the held answer: %r" % await frame.evaluate(EDITS))
        await page.close()
