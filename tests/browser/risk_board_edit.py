"""The risk board's browser steps that add and remove risks (mixed into the run of risk_board.py)."""
import json
import os
import sys
import tempfile

from board import PLUGIN, ROOT, state

sys.path.insert(0, os.path.join(PLUGIN, "shared", "scripts"))
import read_back  # noqa: E402

SAMPLE = os.path.join(ROOT, "evals", "risk-board", "sample", "shop.risks.json")
EDITS = "() => Artifact.edit.current()"
FOCUS = ("() => { const a = document.activeElement; return [a.id, a.selectionStart === undefined ? '' : "
         "String(a.value).slice(a.selectionStart, a.selectionEnd)] }")
STUB = "window.claude = { use: () => Promise.resolve({ publish: (html) => { window.__doc = html; return Promise.resolve(); } }) };"
EMPTY = os.path.join(ROOT, "tests", "fixtures", "risk-board", "valid", "empty.risks.json")
STEPS = ("starts_empty", "findings_list", "adding", "not_on_a_mark", "filtered", "removing", "emptied", "held", "hostile_additions", "published", "narrow_add",
         "one_undo", "card", "empty_matrices", "contrast")


def cell(kind, p, i):
    return '.rk-cell[data-cell="%s|%d|%d"]' % (kind, p, i)


def chip(ident):
    return '#drawing [data-pick="risk:%s"]' % ident


class Edits:
    async def double_click_empty(self, frame, selector):
        """A double click in the lower right corner of a cell, where no mark is."""
        box = await (await frame.query_selector(selector)).bounding_box()
        await frame.locator(selector).dblclick(position={"x": box["width"] - 4, "y": box["height"] - 4})

    async def settle(self, page):
        await page.wait_for_timeout(250)

    async def findings_list(self):
        """The panel's lists are not marks of the board: Delete there removes nothing."""
        page = await self.open_sized("sample", 1280, 800)
        frame = page.main_frame
        for key in ("Delete", "Backspace"):
            await frame.focus('#panel li[data-pick^="risk:"]')
            await page.keyboard.press(key)
            await self.settle(page)
        self.check(await frame.evaluate(EDITS) == {}, "Delete on a finding in the panel removed %r" % await frame.evaluate(EDITS))
        await page.close()

    async def starts_empty(self):
        """A register with no risks: the first one is added to it and read back."""
        page = await self.open_sized("empty", 1280, 800)
        frame = page.main_frame
        self.check("+ " in await frame.inner_text("#drawing"), "an empty register does not say how to add a risk")
        await frame.click('[data-add="threat"]')
        await self.settle(page)
        edits = await frame.evaluate(EDITS)
        self.check(list(edits) == ["risk:risk-1"] and (await frame.evaluate(FOCUS))[0] == "rk-f-title", "the first risk: %r" % edits)
        with tempfile.TemporaryDirectory() as tmp:
            source = os.path.join(tmp, "answer.json")
            with open(source, "w", encoding="utf-8") as fh:
                json.dump({"decision": "approve", "edits": edits}, fh)
            try:
                new, _ = read_back.read_back(PLUGIN, source, EMPTY, None)
                self.check([r["id"] for r in new["risks"]] == ["risk-1"], "read_back: %r" % new["risks"])
            except read_back.ReadBackError as exc:
                self.check(False, "read_back refuses the first risk: %s" % exc)
        await page.close()

    async def adding(self):
        page = await self.open_sized("sample", 1280, 800)
        frame = page.main_frame
        await self.double_click_empty(frame, cell("threat", 4, 5))
        await self.settle(page)
        edits = await frame.evaluate(EDITS)
        want = {"+": True, "type": "threat", "title": "New threat", "risk": "New threat", "probability": 4, "impact": 5,
                "status": "open", "raised": "2026-12-18"}
        self.check(edits == {"risk:R-013": want}, "a double click on a cell added %r" % edits)
        self.check(await frame.locator(cell("threat", 4, 5) + " .rk-chip.is-picked").inner_text() == "R-013", "the new threat is not picked in its cell")
        self.check(await frame.evaluate(FOCUS) == ["rk-f-title", "New threat"], "the title is not ready to be typed: %r" % await frame.evaluate(FOCUS))
        await page.keyboard.type("Peak outage")
        await page.keyboard.press("Tab")
        await self.settle(page)
        self.check(await frame.evaluate(FOCUS) == ["rk-f-risk", "New threat"], "Tab from the title reached %r" % await frame.evaluate(FOCUS))
        await page.keyboard.type("If the peak comes, checkout stops")
        await page.keyboard.press("Delete")
        await page.keyboard.press("Backspace")
        await page.keyboard.press("Tab")
        await self.settle(page)
        self.check((await frame.evaluate(FOCUS))[0] == "rk-f-category", "Tab from the statement reached %r" % await frame.evaluate(FOCUS))
        await page.keyboard.press("Tab")
        await self.settle(page)
        self.check((await frame.evaluate(FOCUS))[0] == "rk-f-probability", "Tab from the category reached %r" % await frame.evaluate(FOCUS))
        await page.keyboard.press("Tab")
        await self.settle(page)
        self.check((await frame.evaluate(FOCUS))[0] == "rk-f-impact", "Tab from the probability reached %r" % await frame.evaluate(FOCUS))
        new = (await frame.evaluate(EDITS)).get("risk:R-013", {})
        self.check([new.get("title"), new.get("risk")] == ["Peak outage", "If the peak comes, checkout stop"], "typed in the new threat: %r" % new)
        await frame.fill("#rk-f-risk", "  ")
        await frame.press("#rk-f-risk", "Tab")
        await self.settle(page)
        self.check(await frame.input_value("#rk-f-risk") == "If the peak comes, checkout stop", "an empty statement was kept")
        self.check((await frame.inner_text("#rk-error-risk")).strip() != "", "an empty statement is refused in silence")
        await frame.fill("#rk-f-title", "")
        await frame.press("#rk-f-title", "Tab")
        await self.settle(page)
        self.check("title" not in (await frame.evaluate(EDITS))["risk:R-013"], "an empty title did not clear it")
        await frame.select_option("#rk-f-category", index=1)
        await self.settle(page)
        self.check("category" in (await frame.evaluate(EDITS))["risk:R-013"], "the category was not set")
        await page.keyboard.press("Escape")
        await self.double_click_empty(frame, cell("opportunity", 2, 2))
        await self.settle(page)
        self.check((await frame.evaluate(EDITS)).get("risk:R-014", {}).get("type") == "opportunity", "no opportunity from its matrix")
        await self.double_click_empty(frame, cell("threat", 1, 1))   # with a card open
        await self.settle(page)
        self.check("risk:R-015" in await frame.evaluate(EDITS), "a double click with a card open added nothing")
        await page.close()

    async def not_on_a_mark(self):
        for width in (1280, 980):
            page = await self.open_sized("sample", width, 800)
            frame = page.main_frame
            await frame.locator(chip("R-001")).first.dblclick()
            await self.settle(page)
            self.check(await frame.evaluate(EDITS) == {}, "%d: a double click on a mark added a risk" % width)
            await frame.click("#rk-targets")
            await self.settle(page)
            await frame.locator(".rk-target[data-target]:not([hidden])").first.dblclick()
            await self.settle(page)
            self.check(await frame.evaluate(EDITS) == {}, "%d: a double click on a target added a risk" % width)
            await frame.focus(chip("R-001"))
            await page.keyboard.press("Enter")
            await self.settle(page)
            self.check(await frame.evaluate(EDITS) == {}, "%d: Enter on a mark added a risk" % width)
            await frame.focus(cell("threat", 2, 3))
            await page.keyboard.press("Enter")
            await self.settle(page)
            added = await frame.evaluate(EDITS)
            self.check([(e["probability"], e["impact"]) for e in added.values()] == [(2, 3)], "%d: Enter on a cell added %r" % (width, added))
            self.check((await frame.evaluate(FOCUS))[0] == "rk-f-title", "%d: Enter on a cell leaves the focus on %r" % (width, await frame.evaluate(FOCUS)))
            await page.close()

    async def filtered(self):
        page = await self.open_sized("sample", 1280, 800)
        frame = page.main_frame
        await frame.select_option("#rk-cat", index=1)
        await frame.select_option("#rk-owner", index=2)
        await frame.select_option("#rk-status", "closed")
        await frame.fill("#rk-q", "zzz")
        cat, owner = await frame.input_value("#rk-cat"), await frame.input_value("#rk-owner")
        await frame.click('[data-add="opportunity"]')
        await self.settle(page)
        new = (await frame.evaluate(EDITS)).get("risk:R-013", {})
        self.check([new.get("probability"), new.get("impact"), new.get("category"), new.get("owner")] == [3, 3, cat[2:], owner[2:]],
                   "added under filters: %r" % new)
        got = [await frame.input_value(s) for s in ("#rk-status", "#rk-q", "#rk-cat", "#rk-owner")]
        self.check(got == ["", "", cat, owner], "the filters after adding: %r" % got)
        self.check(await frame.locator(cell("opportunity", 3, 3) + " " + '[data-pick="risk:R-013"]').count() == 1, "the new one is filtered away")
        await page.close()

    async def removing(self):
        page = await self.open_sized("sample", 1280, 800)
        frame = page.main_frame
        data = "() => Artifact.model.risks.find((r) => r.id === 'R-004') || null"
        await self.pick(frame, "R-004")
        await frame.fill("#rk-f-owner", "Dana")
        await frame.press("#rk-f-owner", "Tab")
        await self.settle(page)
        before = await frame.evaluate(data)
        await frame.focus(chip("R-004"))
        await page.keyboard.press("Delete")
        await self.settle(page)
        self.check(await frame.evaluate(data) is None and await frame.evaluate(EDITS) == {"risk:R-004": None}, "Delete on a mark: %r" % await frame.evaluate(EDITS))
        said = await frame.inner_text("#rk-say")
        self.check("R-004" in said and said.startswith("Removed"), "the strip says %r" % said)
        self.check((await frame.evaluate(FOCUS))[0] == "rk-undo", "the focus is not on Undo: %r" % await frame.evaluate(FOCUS))
        await page.keyboard.press("Enter")
        await self.settle(page)
        self.check(await frame.evaluate(data) == before, "Undo did not give back the risk as it was: %r" % await frame.evaluate(data))
        await frame.click("#rk-undo")
        await self.settle(page)
        self.check(await frame.evaluate(EDITS) == {} and await frame.is_disabled("#rk-undo"), "the owner was not taken back: %r" % await frame.evaluate(EDITS))
        await frame.evaluate("() => { location.hash = 'register' }")
        await self.settle(page)
        await frame.focus('#drawing tr[data-pick="risk:R-002"]')
        await page.keyboard.press("Backspace")
        await self.settle(page)
        self.check((await frame.evaluate(EDITS)).get("risk:R-002", 0) is None, "Backspace on a row did not remove")
        await page.keyboard.press("ControlOrMeta+z")
        await self.settle(page)
        self.check("risk:R-002" not in await frame.evaluate(EDITS), "Ctrl Z did not bring the row back")
        await self.pick(frame, "R-003")
        await frame.click("[data-rk-remove]")
        await self.settle(page)
        self.check((await frame.evaluate(EDITS)).get("risk:R-003", 0) is None, "the card's button did not remove")
        await frame.click("[data-panel=changes]")
        listed = await frame.inner_text("#panel")
        self.check("Removed" in listed and "R-003 " in listed, "the changes list: %r" % listed)
        await frame.click('#panel [data-undo="risk:R-003"]')
        await self.settle(page)
        self.check(await frame.is_disabled("#rk-undo"), "the strip's Undo stays after Undo in Changes")
        said = await frame.evaluate("() => document.querySelector('#rk-say').textContent")
        self.check("R-003" not in said, "after Undo in Changes the strip still says %r" % said)
        await frame.click('[data-add="threat"]')
        await self.settle(page)
        await frame.focus('#drawing tr[data-pick="risk:R-013"]')
        await page.keyboard.press("Delete")
        await self.settle(page)
        self.check("risk:R-013" not in await frame.evaluate(EDITS), "removing a new risk leaves an edit")
        await frame.click("#rk-undo")
        await self.settle(page)
        self.check("risk:R-013" in await frame.evaluate(EDITS), "Undo does not bring back a new risk")
        await frame.click('[data-add="threat"]')
        await self.settle(page)
        self.check("risk:R-014" in await frame.evaluate(EDITS), "an id was given twice: %r" % await frame.evaluate(EDITS))
        await page.close()

    async def emptied(self):
        page = await self.open_sized("sample", 1280, 800)
        frame = page.main_frame
        for ident in await frame.evaluate("() => Artifact.model.risks.map((r) => r.id)"):
            await frame.evaluate("k => Artifact.edit.remove(k)", "risk:" + ident)
        for view in ("matrix", "register", "reviews"):
            await frame.evaluate("v => { location.hash = v }", view)
            await self.settle(page)
            text = await frame.inner_text("#drawing")
            self.check("+ Threat" in text, "%s with no risks does not say how to add one: %r" % (view, text[:200]))
        await frame.evaluate("() => { location.hash = 'matrix' }")
        await self.settle(page)
        self.check(await frame.locator(".rk-matrix").count() == 1, "an empty board shows %d matrices" % await frame.locator(".rk-matrix").count())
        await frame.click('[data-add="opportunity"]')
        await self.settle(page)
        self.check(await frame.locator(cell("opportunity", 3, 3) + " .rk-chip").count() == 1, "the first opportunity does not bring up its matrix")
        await page.close()

    async def held(self):
        page, frame = await self.host()
        await page.evaluate("s => window.send(s)", state())
        await frame.click('[data-add="threat"]')
        await self.settle(page)
        await frame.select_option("#rk-f-strategy", "mitigate")
        await self.settle(page)
        await frame.locator(chip("R-002")).first.click()
        await self.settle(page)
        await frame.fill("#pick-note", "Not ours")
        await frame.press("#pick-note", "Control+Enter")
        await self.settle(page)
        await frame.click("[data-rk-remove]")
        await self.settle(page)
        await frame.click("[data-decision=approve]")
        answer = (await self.answers(page, 1))[-1]
        value = answer["value"]
        self.check(sorted(value["edits"]) == ["risk:R-002", "risk:R-013"] and value["edits"]["risk:R-002"] is None, "handed over: %r" % value)
        self.check([c["key"] for c in value["comments"]] == ["risk:R-002"], "the comment on the removed risk: %r" % value["comments"])
        with tempfile.TemporaryDirectory() as tmp:
            source = os.path.join(tmp, "answer.json")
            with open(source, "w", encoding="utf-8") as fh:
                json.dump(value, fh)
            try:
                new, report = read_back.read_back(PLUGIN, source, SAMPLE, None)
                ids, lines = [r["id"] for r in new["risks"]], "\n".join(report)
                self.check("R-002" not in ids and "R-013" in ids and "+ risk:R-013 (New threat)" in lines and "- risk:R-002" in lines,
                           "read_back: %r" % lines)
            except read_back.ReadBackError as exc:
                self.check(False, "read_back refuses the answer: %s" % exc)
        await page.close()
        again, frame = await self.host()
        await again.evaluate("s => window.send(s)", state(held={"value": value, "summary": answer["summary"]}))
        await self.settle(again)
        got = await frame.evaluate(EDITS)
        self.check(got == value["edits"], "held and taken again: %r" % got)
        await frame.click("[data-decision=changes]")
        second = (await self.answers(again, 1))[-1]["value"]
        self.check(second["edits"] == value["edits"] and second["comments"] == value["comments"], "handed over again: %r" % second)
        await again.evaluate("() => window.send({ type: 'closed', by: 'user' })")
        await self.settle(again)
        self.check(await frame.locator("[data-add]:not([disabled])").count() == 0, "a locked page offers Add")
        await self.double_click_empty(frame, cell("threat", 1, 1))
        await frame.focus(chip("R-001"))
        await again.keyboard.press("Delete")
        await self.settle(again)
        self.check(await frame.evaluate(EDITS) == got, "a locked page adds or removes")
        await again.close()

    async def hostile_additions(self):
        good = {"+": True, "type": "threat", "risk": "x", "probability": 1, "impact": 1, "status": "open"}
        bad = [dict(good, type="other"), dict(good, risk=" "), dict(good, impact=None), dict(good, title="<b>x</b>"),
               dict(good, category="nope"), dict(good, raised="soon")]
        edits = {"risk:H-%d" % i: e for i, e in enumerate(bad)}
        edits.update({"risk:H-ok": good, "risk:R-004": {"type": "opportunity", "raised": "2026-01-01", "risk": None}})
        for extra, want in (({}, ["risk:H-ok"]), ({"risk:H-s": dict(good, type="opportunity", strategy="mitigate")}, [])):
            page, frame = await self.host()
            await page.evaluate("s => window.send(s)", state(held={"value": {"decision": "changes", "comments": [], "edits": dict(edits, **extra)},
                                                                    "summary": "x"}))
            await self.settle(page)
            got = sorted(await frame.evaluate(EDITS))
            self.check(got == want, "a hostile answer gave %r, not %r" % (got, want))
            await page.close()

    async def published(self):
        """A published page saves the document with the addition and without the removed; Undo then has nothing."""
        context = self.context
        page = await context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.add_init_script(STUB)
        await page.goto("%s/pages/sample.html" % self.base)
        await self.wait_drawn(page.main_frame)
        await self.settle(page)
        await page.click('[data-add="threat"]')
        await self.settle(page)
        await page.locator(chip("R-002")).first.focus()
        await page.keyboard.press("Delete")
        await self.settle(page)
        await page.click("#save-page")
        await page.wait_for_function("() => window.__doc")
        await self.settle(page)
        doc = await page.evaluate("JSON.parse(window.__doc.split('id=\"model\">')[1].split('</script>')[0])")
        ids = [r["id"] for r in doc["risks"]]
        self.check("R-013" in ids and "R-002" not in ids and await page.evaluate("Artifact.edit.count()") == 0, "saved: %r" % ids)
        self.check(await page.is_disabled("#rk-undo") and "Saved" in await page.inner_text("#rk-say"), "after Save the strip still offers Undo")
        await page.keyboard.press("ControlOrMeta+z")
        await self.settle(page)
        self.check(await page.evaluate(EDITS) == {} and not errors, "Ctrl Z after Save: %r %r" % (await page.evaluate(EDITS), errors))
        await page.locator(chip("R-013")).first.focus()
        await page.keyboard.press("Delete")
        await self.settle(page)
        await page.click('[data-add="threat"]')
        await self.settle(page)
        self.check("risk:R-014" in await page.evaluate(EDITS), "after Save an id was given again: %r" % await page.evaluate(EDITS))
        await page.close()

    async def narrow_add(self):
        page = await self.open_sized("italian", 390, 800)
        await page.click('[data-add="threat"]')
        await self.settle(page)
        await page.keyboard.press("Escape")
        await page.locator(chip("R-001")).first.focus()
        await page.keyboard.press("Delete")
        await self.settle(page)
        width = await page.evaluate("() => document.documentElement.scrollWidth")
        self.check(width <= 390, "with the message the page is %dpx wide at 390px" % width)
        for selector in ('[data-add="threat"]', '[data-add="opportunity"]', "#rk-undo"):
            box = await page.locator(selector).bounding_box()
            self.check(bool(box) and box["x"] >= 0 and box["x"] + box["width"] <= 390, "%s is out of sight at 390px: %r" % (selector, box))
        await page.close()

    async def one_undo(self):
        """One Undo for every change, the last first; the message never stands for another change."""
        page = await self.open_sized("sample", 1280, 800)
        frame = page.main_frame
        self.check(await frame.is_disabled("#rk-undo"), "Undo is offered with nothing changed")
        await frame.focus('#drawing [data-pick="risk:R-003"]')
        await page.keyboard.press("Delete")
        await self.settle(page)
        await frame.click('[data-add="threat"]')
        await self.settle(page)
        await frame.click("#rk-undo")
        await self.settle(page)
        self.check(await frame.evaluate(EDITS) == {"risk:R-003": None}, "Undo after adding: %r" % await frame.evaluate(EDITS))
        await frame.click("#rk-undo")
        await self.settle(page)
        self.check(await frame.evaluate(EDITS) == {}, "Undo after that: %r" % await frame.evaluate(EDITS))
        await self.pick(frame, "R-004")
        await frame.fill("#rk-f-title", "Peak")
        await frame.press("#rk-f-title", "Tab")
        await self.settle(page)
        await frame.select_option("#rk-f-impact", "2")
        await self.settle(page)
        said = await frame.inner_text("#rk-say")
        self.check(said.startswith("Changed") and "Impact" in said, "the message after a value: %r" % said)
        await frame.click("#rk-undo")
        await self.settle(page)
        self.check(await frame.evaluate(EDITS) == {"risk:R-004": {"title": "Peak"}}, "Undo of a value: %r" % await frame.evaluate(EDITS))
        await frame.focus("#drawing .rk-cell")
        await page.keyboard.press("ControlOrMeta+z")
        await self.settle(page)
        self.check(await frame.evaluate(EDITS) == {}, "Ctrl Z of a text: %r" % await frame.evaluate(EDITS))
        await frame.click('[data-add="opportunity"]')
        await self.settle(page)
        await frame.focus("#drawing .rk-cell")
        await page.keyboard.press("ControlOrMeta+z")
        await self.settle(page)
        self.check(await frame.evaluate(EDITS) == {} and await frame.is_disabled("#rk-undo"), "Ctrl Z of an addition: %r" % await frame.evaluate(EDITS))
        await page.close()

    async def card(self):
        """Remove in sight at the top, the fields in order, the keyboard's focus kept, a refusal under its field."""
        for name, width, height in (("sample", 980, 640), ("italian", 390, 800)):
            page = await self.open_sized(name, width, height)
            frame = page.main_frame
            await self.pick(frame, "R-001")
            box = await frame.locator("[data-rk-remove]").bounding_box()
            self.check(bool(box) and box["y"] + box["height"] <= height, "%d: Remove is below the fold: %r" % (width, box))
            order = await frame.evaluate("() => [...document.querySelectorAll('#panel [data-field]')].map((e) => e.dataset.field)")
            self.check(order == ["title", "risk", "category", "probability", "impact", "strategy", "response", "owner", "status", "review",
                                 "targetProbability", "targetImpact"], "the order of the fields: %r" % order)
            await frame.fill("#rk-f-risk", "")
            await frame.press("#rk-f-risk", "Tab")
            await self.settle(page)
            where = await frame.evaluate("() => { const e = document.querySelector('#rk-error-risk'); return [e.textContent !== '', "
                                         "e.getBoundingClientRect().top - document.querySelector('#rk-f-risk').getBoundingClientRect().bottom] }")
            self.check(where[0] and 0 <= where[1] <= 12, "%d: the refusal is not under the statement: %r" % (width, where))
            await frame.focus("[data-rk-remove]")
            await page.keyboard.press("Enter")
            await self.settle(page)
            self.check((await frame.evaluate(FOCUS))[0] == "rk-undo", "%d: Remove by keyboard leaves the focus on %r" % (width, await frame.evaluate(FOCUS)))
            said = await frame.inner_text("#rk-say")
            self.check(said.startswith(("Removed", "Rimosso")), "the message does not start with the verb: %r" % said)
            if width == 390:
                tall = (await frame.locator("#strip").bounding_box())["height"]
                self.check(tall <= 125, "the strip takes %dpx at 390px" % tall)
                self.check(await frame.evaluate("() => document.documentElement.scrollWidth") <= 390, "the page is wider than 390px")
            await page.close()

    async def empty_matrices(self):
        page = await self.open_sized("empty", 1280, 800)
        frame = page.main_frame
        kinds = "() => [...document.querySelectorAll('.rk-cell:first-of-type, .rk-matrix')].length && " \
                "[...new Set([...document.querySelectorAll('.rk-cell')].map((c) => c.dataset.cell.split('|')[0]))]"
        self.check(await frame.evaluate(kinds) == ["threat"], "an empty register shows %r" % await frame.evaluate(kinds))
        text = await frame.inner_text("#drawing")
        said = text.count("No risks yet") + text.count("Ancora nessun rischio")
        self.check(said == 1, "'No risks yet' is said %d times" % said)
        await frame.click('[data-add="opportunity"]')
        await self.settle(page)
        self.check(await frame.evaluate(kinds) == ["threat", "opportunity"], "after the first opportunity: %r" % await frame.evaluate(kinds))
        await page.close()

    async def contrast(self):
        """The score of a tinted cell is read at 4.5:1 or more, with the colors of the simulated board too."""
        page, frame = await self.host()
        await page.evaluate("s => window.send(s)", state())
        await self.settle(page)
        ratios = await frame.evaluate("""() => {
          const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
          const lum = (color) => { c.fillStyle = color; c.fillRect(0, 0, 1, 1);
            const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
            return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
          return [...document.querySelectorAll('.rk-cell .rk-key .data')].map((e) => {
            const a = lum(getComputedStyle(e).color), b = lum(getComputedStyle(e.closest('.rk-cell')).backgroundColor);
            return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); });
        }""")
        self.check(len(ratios) > 0 and min(ratios) >= 4.5, "a cell's score at %.2f:1" % min(ratios or [0]))
        await page.close()
