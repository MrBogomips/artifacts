#!/usr/bin/env python3
"""Check the question-page bridge of every artifact type on a simulated board (not a structural test: it
needs playwright, Google Chrome and the network for elkjs).

    board.py [--keep DIR]

Each type's smallest fixture is assembled and served with the page policy of AskStage (a sandboxed
frame, scripts only from three CDNs, no network from the page). A host page plays the board: it answers
`ready` with a `state`, records every message and sends the states a board sends. Checked per type:
the page says `ready` once; standalone it shows no board part and has no page error; on a board it takes
the mode and the neutral values (and gives them back), a comment plus a decision hand over the value of
the design (D2), a second decision works, a reload with a held answer restores the comments, typed text
survives a state that does not hold it and a dropped answer clears it, a view change keeps the comments,
Esc closes the panel, a closed session locks the page. The agile board (HTML views, no drawing) has its
own scenario, AgileRun: standalone as a file and at 390px, in English, Save through a stub of the artifact
capability (the saved document is the one the assembler writes for the edited model), and on the board: an
edit alone or with a comment is handed over in the answer, the send keys work from a text field and from a
select, a held answer is adopted after a reload, a drop keeps what the person changed since, a closed
session locks the page. Exit status: 0 all pass, 1 failures.
"""
import asyncio
import glob
import http.server
import json
import os
import re
import subprocess
import sys
import tempfile
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PLUGIN = os.path.join(ROOT, "plugins", "artifacts")
CSP = ("default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com "
       "https://cdn.jsdelivr.net https://unpkg.com; style-src 'unsafe-inline' https://cdnjs.cloudflare.com "
       "https://cdn.jsdelivr.net https://unpkg.com; font-src data: https://cdnjs.cloudflare.com "
       "https://cdn.jsdelivr.net https://unpkg.com; img-src data: blob:; connect-src 'none'; "
       "frame-ancestors 'self'; sandbox allow-scripts")
TYPES = ["erd", "uml-class-diagram", "uml-object-diagram", "uml-package-diagram", "uml-sequence-diagram",
         "uml-use-case-diagram", "uml-communication-diagram",
         "uml-component-diagram",
         "uml-deployment-diagram",
         "uml-composite-structure-diagram",
         "uml-state-machine-diagram",
         "uml-activity-diagram",
         "uml-interaction-overview-diagram",
         "uml-timing-diagram"]
TOKENS = {
    "light": {"ground": "#ffffff", "surface": "#f4f4f5", "line": "#e4e4e7", "text": "#09090b", "muted": "#6e6e77"},
    "dark": {"ground": "#09090b", "surface": "#18181b", "line": "#27272a", "text": "#fafafa", "muted": "#a1a1aa"},
}
FACES = {"font-sans": "Georgia, serif", "font-mono": "Courier, monospace"}  # unlike the theme's, so a drawing that keeps its own shows
for values in TOKENS.values():
    values.update(FACES)
HOST = """<!doctype html><meta charset=utf-8><iframe id=a sandbox=allow-scripts src="/pages/%s.html"
 style="width:1200px;height:640px;border:0"></iframe><script>
window.log = [];
addEventListener('message', e => { if (e.source === document.getElementById('a').contentWindow) window.log.push(e.data); });
window.send = m => document.getElementById('a').contentWindow.postMessage(Object.assign({askstage: 1}, m), '*');
window.reload = () => { const f = document.getElementById('a'); f.src = f.src; };
</script>"""
SERIALIZED_NOTE = "Hard to read: the name is ambiguous"


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # every type opens its pages at once


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        if self.path.startswith("/pages/"):
            self.send_header("Content-Security-Policy", CSP)
        super().end_headers()

    def log_message(self, *args):
        pass


AGILE = "agile-board"
VIEWS = (AGILE, "risk-board", "roadmap", "schedule", "status-report")  # HTML views: no zoom
AGILE_SAMPLE = os.path.join(ROOT, "evals", "agile-board", "sample", "booking.board.json")
# Chrome drops clicks in the lower part of a sandboxed frame without these
LAUNCH_FLAGS = ["--disable-site-isolation-trials", "--disable-features=IsolateSandboxedIframes"]


def smallest_fixture(kind):
    files = glob.glob(os.path.join(ROOT, "tests", "fixtures", kind, "valid", "*.json"))
    return min(files, key=os.path.getsize)


def build(kind, out, model=None):
    asm = os.path.join(PLUGIN, "shared", "scripts", "artifact_page.py")
    done = subprocess.run([sys.executable, asm, "--type", kind, "--model", model or smallest_fixture(kind), "--theme", "default", "--out", out],
                          capture_output=True, text=True)
    return None if done.returncode == 0 else done.stderr.strip()


def state(mode="light", held=None, status="open", closed=None, tokens=True):
    question = {"id": "review", "title": "Review", "status": status}
    if held:
        question["answer"] = {"value": held["value"], "summary": held["summary"], "sent": False}
    theme = {"mode": mode, "tokens": TOKENS[mode] if tokens else {}}
    return {"type": "state", "questions": [question], "active": "review", "theme": theme, "closed": closed}


class Run:
    """One type: its checks, its failures."""

    def __init__(self, kind, context, base):
        self.kind, self.context, self.base, self.failures, self.errors = kind, context, base, [], []

    def check(self, ok, what):
        if not ok:
            self.failures.append("%s: %s" % (self.kind, what))

    async def open_page(self, url):
        page = await self.context.new_page()
        page.set_default_timeout(20000)
        page.on("pageerror", lambda e: self.errors.append(str(e)[:200]))
        await page.goto(self.base + url)
        return page

    async def wait_drawn(self, frame):
        await frame.wait_for_function("() => document.querySelector('#drawing svg') || document.querySelector('#errors').textContent")
        self.check(await frame.evaluate("() => !!document.querySelector('#drawing svg')"), "the drawing did not draw")

    async def standalone(self):
        page = await self.open_page("/pages/%s.html" % self.kind)
        await self.wait_drawn(page.main_frame)
        shown = await page.evaluate("""() => {
          const vis = s => [...document.querySelectorAll(s)].some(e => e.offsetParent !== null);
          return { onBoard: document.body.classList.contains('on-board'), board: vis('.board'),
                   zoom: vis('.zoom'), toggle: vis('.mode-toggle'), help: vis('[data-panel=help]'),
                   fitted: document.querySelector('#drawing svg').getBoundingClientRect().height > 0 }; }""")
        self.check(not shown["onBoard"], "standalone is on a board")
        self.check(not shown["board"], "standalone shows a board part")
        self.check(shown["zoom"] and shown["toggle"] and shown["help"], "standalone lacks its zoom, toggle or help")
        await page.keyboard.press("?")
        await page.close()

    async def answers(self, page, n):
        """The answers posted so far, once `n` have arrived (or after a short wait)."""
        try:
            await page.wait_for_function("n => window.log.filter(m => m.type === 'answer').length >= n", arg=n, timeout=2000)
        except Exception:  # fewer than n arrived: the caller's check reports it
            pass
        return await page.evaluate("() => window.log.filter(m => m.type === 'answer')")

    async def board(self):
        page = await self.open_page("/host-%s.html" % self.kind)
        handle = await page.wait_for_selector("#a")
        frame = await handle.content_frame()
        await self.wait_drawn(frame)
        await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
        readies = await page.evaluate("() => window.log.filter(m => m.type === 'ready').length")
        self.check(readies == 1, "ready is posted %d times" % readies)
        await self.theme_checks(page, frame)
        key = await self.pick_and_comment(page, frame)
        await self.decide_twice(page, frame, key)
        await self.reload_restores(page)
        frame = await (await page.query_selector("#a")).content_frame()
        await self.typed_text_and_drop(page, frame)
        await self.view_and_escape(page, frame)
        await self.closed_locks(page, frame)
        await page.close()

    async def theme_checks(self, page, frame):
        await page.evaluate("s => window.send(s)", state("dark"))
        await frame.wait_for_function("() => document.body.classList.contains('on-board')")
        got = await frame.evaluate("""() => ({ mode: document.documentElement.getAttribute('data-theme'),
          canvas: document.documentElement.style.getPropertyValue('--canvas'), ink: document.documentElement.style.getPropertyValue('--ink'),
          node: document.documentElement.style.getPropertyValue('--node'),
          toggle: document.querySelector('.mode-toggle.own').offsetParent !== null, zoom: document.querySelector('.zoom').offsetParent !== null,
          face: getComputedStyle(document.documentElement).getPropertyValue('--font-body'),
          decide: document.querySelector('#decide').offsetParent !== null,
          neutral: getComputedStyle(document.body).backgroundColor }) """)
        self.check(got["mode"] == "dark", "the board's mode is not applied")
        self.check(got["canvas"] == TOKENS["dark"]["surface"] and got["ink"] == TOKENS["dark"]["text"], "neutrals not mapped")
        self.check(got["node"] == TOKENS["dark"]["surface"], "--node is not the surface in dark")
        self.check(got["zoom"] == (self.kind not in VIEWS) and not got["toggle"] and got["decide"], "on a board the toggle shows, or the zoom or the decision bar does not")
        self.check(got["face"].startswith(FACES["font-sans"]), "the drawing does not take the board's face")
        await page.evaluate("s => window.send(s)", state("light", tokens=False))
        await page.wait_for_timeout(100)
        back = await frame.evaluate("() => document.documentElement.style.getPropertyValue('--canvas')")
        self.check(back == "", "a token the board dropped did not go back to the theme's")
        await page.evaluate("s => window.send(s)", state("light"))
        await page.wait_for_timeout(100)
        await self.wait_drawn(frame)

    async def pick_and_comment(self, page, frame):
        await frame.evaluate("""() => { const n = document.querySelector('#drawing .node-group');
          n.dispatchEvent(new MouseEvent('click', { bubbles: true })); }""")
        await frame.wait_for_selector("#pick-card:not([hidden])")
        title = await frame.inner_text("#pick-title")
        self.check(title.strip() and not title.startswith("Element "), "the picked element has no readable title: %r" % title)
        await frame.fill("#pick-note", SERIALIZED_NOTE)
        status = await frame.inner_text("#decide-status")
        self.check("not confirmed" in status.lower(), "unconfirmed comment not announced: %r" % status)
        visible = await frame.evaluate("""() => { const f = document.querySelector('#frame').getBoundingClientRect();
          const e = document.querySelector('#drawing .node-group.hl'); const r = e && e.getBoundingClientRect();
          return !r || (r.top >= f.top - 1 && r.left >= f.left - 1) || r.height > f.height || r.width > f.width; }""")
        self.check(visible, "the picked element is out of the frame")
        await self.send_keys(page, frame)
        await frame.click("[data-decision=approve]")
        answers = await self.answers(page, 1)
        self.check(len(answers) == 1, "one decision did not post one answer")
        if not answers:
            return None
        a = answers[0]
        self.check(a["question"] == "review" and a["value"]["decision"] == "approve", "wrong question or decision")
        comments = a["value"]["comments"]
        self.check(len(comments) == 1 and comments[0]["text"] == SERIALIZED_NOTE and comments[0]["element"], "comment not handed over")
        key = comments[0]["key"] if comments else ""
        self.check(key.startswith(("node:", "link:")) and not key.endswith(":") and "undefined" not in key, "bad key %r" % key)
        self.check(a["summary"] == "Approved, 1 comment", "summary is %r" % a["summary"])
        self.check("confirmed:" not in (await frame.inner_text("#decide-status")).lower(), "Confirmed before the board held the answer")
        self.held = {"value": a["value"], "summary": a["summary"]}
        return key

    async def send_keys(self, page, frame):
        """The board's send keys typed in the comment field: one answer asking for changes, the focus on the board."""
        chord = "Meta+Shift+Enter" if sys.platform == "darwin" else "Control+Shift+Enter"
        await frame.focus("#pick-note")
        await page.keyboard.press(chord)
        answers = await self.answers(page, 1)
        self.check(len(answers) == 1 and answers[0]["value"]["decision"] == "changes"
                   and answers[0]["value"]["comments"][0]["text"] == SERIALIZED_NOTE, "the send keys did not ask for changes")
        self.check(await page.evaluate("() => document.activeElement === document.body && document.hasFocus()"),
                   "the send keys did not give the focus back to the board")
        await frame.fill("#pick-note", "")
        await frame.focus("#pick-note")
        await page.evaluate("() => { window.log = window.log.filter(m => m.type !== 'answer'); }")
        await page.keyboard.press(chord)
        await page.wait_for_timeout(50)
        self.check(await page.evaluate("() => !window.log.some(m => m.type === 'answer')"), "the send keys answered with no comment")
        await frame.fill("#pick-note", SERIALIZED_NOTE)

    async def decide_twice(self, page, frame, key):
        if not key:
            return
        await page.evaluate("s => window.send(s)", state(held=self.held))
        await frame.wait_for_function("() => document.querySelector('#decide-status').textContent.startsWith('Confirmed')")
        self.check(await frame.get_attribute("[data-decision=approve]", "aria-pressed") == "true", "held decision not shown")
        await frame.click("[data-decision=changes]")
        answers = await self.answers(page, 2)
        self.check(len(answers) == 2 and answers[1]["value"]["decision"] == "changes", "a second decision did not post")
        sizes = await page.evaluate("() => window.log.filter(m => m.type === 'size')")
        self.check(sizes and all(isinstance(m["width"], int) and 1 <= m["width"] <= 100000 and 1 <= m["height"] <= 100000 for m in sizes),
                   "no valid size message")

    async def reload_restores(self, page):
        if not getattr(self, "held", None):
            return
        await page.evaluate("() => { window.log.length = 0; window.reload(); }")
        await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
        await page.evaluate("s => window.send(s)", state(held=self.held))
        frame = await (await page.query_selector("#a")).content_frame()
        await frame.wait_for_function("() => document.body.classList.contains('on-board')")
        await self.wait_drawn(frame)
        await frame.wait_for_function("() => document.querySelector('[data-panel=comments]').textContent === 'Comments (1)'")
        await frame.wait_for_selector(".note-pin")
        self.check(await frame.get_attribute("[data-decision=approve]", "aria-pressed") == "true", "reloaded page lost the decision")

    async def typed_text_and_drop(self, page, frame):
        if not getattr(self, "held", None):
            return
        await frame.evaluate("""() => { document.querySelectorAll('#drawing .node-group')[1 % document.querySelectorAll('#drawing .node-group').length]
          .dispatchEvent(new MouseEvent('click', { bubbles: true })); }""")
        await frame.fill("#pick-note", "second note")
        await page.evaluate("s => window.send(s)", state(held=self.held))
        await page.wait_for_timeout(100)
        self.check(await frame.input_value("#pick-note") == "second note", "typed text lost when a state arrived")
        await page.evaluate("s => window.send(s)", state())
        await frame.wait_for_function("() => document.querySelector('[data-panel=comments]').textContent === 'Comments'")
        self.check(await frame.input_value("#pick-note") == "", "a dropped answer did not clear its comments")

    async def view_and_escape(self, page, frame):
        if getattr(self, "held", None):
            await page.evaluate("s => window.send(s)", state(held=self.held))
        await frame.wait_for_function("() => document.querySelector('[data-panel=comments]').textContent === 'Comments (1)'")
        options = await frame.query_selector_all("#view-options .vo-opt")
        if len(options) > 1:
            await options[-1].click()
            await frame.wait_for_selector("#drawing svg")
            await page.wait_for_timeout(300)
            text = await frame.inner_text("[data-panel=comments]")
            self.check(text == "Comments (1)", "a view change lost a comment: %r" % text)
        await frame.evaluate("() => document.querySelector('#drawing .node-group').dispatchEvent(new MouseEvent('click', { bubbles: true }))")
        await frame.wait_for_selector("#panel:not([hidden])")
        await frame.focus("#pick-note")
        await page.keyboard.press("Escape")
        self.check(await frame.evaluate("() => document.querySelector('#panel').hidden"), "Esc did not close the panel")

    async def closed_locks(self, page, frame):
        await page.evaluate("() => window.send({ type: 'closed', by: 'user' })")
        await frame.wait_for_function("() => document.querySelector('[data-decision=approve]').disabled")
        self.check(await frame.is_disabled("[data-decision=changes]"), "closed: the decision is not locked")
        self.check("closed" in (await frame.inner_text("#decide-status")).lower(), "closed is not said")


class AgileRun(Run):
    """The agile board: its pages are HTML views, so the drawing checks of Run do not apply."""

    async def wait_drawn(self, frame):
        await frame.wait_for_selector(".ab-card")

    async def pick_card(self, frame, item="2.3"):
        await frame.evaluate("(s) => document.querySelector(s).click()", '.ab-card[data-pick="item:%s"]' % item)
        await frame.wait_for_selector("#ab-f-assignee")

    async def change_assignee(self, page, frame):
        """Focus the select and choose another person: the focus must stay in the select after the redraw."""
        await frame.focus("#ab-f-assignee")
        now = await frame.input_value("#ab-f-assignee")
        other = await frame.evaluate("(now) => [...document.querySelectorAll('#ab-f-assignee option')].map(o => o.value).find(v => v && v !== now)", now)
        await frame.select_option("#ab-f-assignee", other)
        await frame.wait_for_function("() => Artifact.edit.count() > 0")
        self.check(await frame.evaluate("() => document.activeElement.id") == "ab-f-assignee", "a change redrew the card and lost the focus")
        return await frame.input_value("#ab-f-assignee")

    async def standalone(self):
        page = await self.open_page("/pages/%s.html" % AGILE)
        await self.wait_drawn(page.main_frame)
        self.check(await page.evaluate("() => document.documentElement.lang") == "it", "the board does not open in Italian")
        shown = await page.evaluate("""() => { const vis = s => [...document.querySelectorAll(s)].some(e => e.offsetParent !== null);
          return { onBoard: document.body.classList.contains('on-board'), board: vis('.board'), zoom: vis('.zoom'),
                   tabs: document.querySelectorAll('#view-options .vo-opt').length }; }""")
        self.check(not shown["onBoard"] and not shown["board"], "standalone shows a board part")
        self.check(not shown["zoom"], "the views show the zoom of a drawing")
        self.check(shown["tabs"] == 4, "the board has %d views, not four" % shown["tabs"])
        await self.pick_card(page.main_frame)
        await self.change_assignee(page, page.main_frame)
        state = await page.inner_text("#edit-state")
        self.check("simulazione" in state, "without the artifact capability the page does not say it is a simulation: %r" % state)
        await page.click("[data-panel=changes]")
        self.check(await page.locator(".change-list li").count() == 1, "the Changes tab does not list the change")
        english = [t for t in await page.evaluate("""() => [...document.querySelectorAll('button, label, th, h3, .tool')].map(e => e.textContent.trim())""")
                   if t in ("Views", "Sprint planning", "To decide", "Undo", "Help", "Changes")]
        self.check(not english, "English words on the Italian page: %r" % english)
        await page.close()
        narrow = await self.context.new_page()
        await narrow.set_viewport_size({"width": 390, "height": 800})
        await narrow.goto(self.base + "/pages/%s.html" % AGILE)
        await self.wait_drawn(narrow.main_frame)
        self.check(await narrow.evaluate("() => document.documentElement.scrollWidth") <= 390, "the board scrolls sideways at 390px")
        await narrow.close()

    async def english(self):
        page = await self.open_page("/pages/%s-en.html" % AGILE)
        await self.wait_drawn(page.main_frame)
        self.check(await page.evaluate("() => document.documentElement.lang") == "en", "meta.lang en does not give an English page")
        text = await page.inner_text("body")
        self.check("To decide" in text and "Views" in text and "Da decidere" not in text and "Viste" not in text, "the English page has Italian words")
        await page.close()

    async def saves(self, tmp):
        """Save with a stub of the artifact capability: the document it publishes is what the assembler writes."""
        page = await self.context.new_page()
        await page.add_init_script("window.claude = { use: async () => ({ publish: async h => { window.saved = h; } }) }")
        await page.goto(self.base + "/pages/%s.html" % AGILE)
        await self.wait_drawn(page.main_frame)
        await self.pick_card(page.main_frame)
        await self.change_assignee(page, page.main_frame)
        await page.click("#save-page")
        await page.wait_for_function("() => window.saved")
        saved = await page.evaluate("() => window.saved")
        model = json.loads(__import__("re").search(r'<script type="application/json" id="model">\n?(.*?)\n?</script>', saved, __import__("re").S).group(1))
        edited = os.path.join(tmp, "edited.board.json")
        again = os.path.join(tmp, "edited.html")
        with open(edited, "w", encoding="utf-8") as fh:
            json.dump(model, fh, ensure_ascii=False)
        failure = build(AGILE, again, edited)
        self.check(failure is None, "the edited model does not build: %s" % failure)
        if failure is None:
            with open(again, encoding="utf-8") as fh:
                self.check(fh.read() == saved, "the saved document is not the one the assembler writes for the edited model")
        self.check("salvato" in (await page.inner_text("#edit-state")).lower(), "Save did not say it saved")
        await page.close()

    async def board(self):
        page = await self.open_page("/host-%s.html" % AGILE)
        frame = await (await page.wait_for_selector("#a")).content_frame()
        await self.wait_drawn(frame)
        await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
        await self.theme_checks(page, frame)
        self.check(not await frame.evaluate("() => [...document.querySelectorAll('#edit-bar, #save-page')].some(e => e.offsetParent !== null)"),
                   "on a board the page's own edit bar or Save shows")
        await self.pick_card(frame)
        value = await self.change_assignee(page, frame)
        edits = {"item:2.3": {"assignee": value}}
        status = (await frame.inner_text("#decide-status")).lower()
        self.check("non ancora confermat" in status and "1 modific" in status, "an edit alone is not announced as unconfirmed: %r" % status)
        chord = "Meta+Shift+Enter" if sys.platform == "darwin" else "Control+Shift+Enter"
        # the send keys with the focus in a select, an edit and no comment
        await frame.focus("#ab-f-assignee")
        await page.keyboard.press(chord)
        answers = await self.answers(page, 1)
        self.check(len(answers) == 1 and answers[0]["value"]["decision"] == "changes" and answers[0]["value"]["edits"] == edits
                   and answers[0]["value"]["comments"] == [], "the send keys from a select did not hand over the edit alone: %r" % answers)
        await self.gives_focus_back(page, "the select")
        # a comment too, the focus in the text field
        await self.pick_card(frame)
        await frame.fill("#pick-note", SERIALIZED_NOTE)
        await page.keyboard.press(chord)
        answers = await self.answers(page, 2)
        last = answers[-1]["value"] if answers else {}
        self.check(len(answers) == 2 and last.get("edits") == edits and [c["text"] for c in last.get("comments", [])] == [SERIALIZED_NOTE],
                   "the send keys from a text field did not hand over the edit and the comment")
        await self.gives_focus_back(page, "the text field")
        # no edit, no comment: the keys do nothing
        await frame.fill("#pick-note", "")
        await frame.click("[data-panel=changes]")
        await frame.click("[data-undo]")
        await frame.wait_for_function("() => Artifact.edit.count() === 0")
        await frame.focus("#pick-note")
        before = len(await self.answers(page, 0))
        await page.keyboard.press(chord)
        await page.wait_for_timeout(100)
        self.check(len(await self.answers(page, 0)) == before, "the send keys answered with nothing to say")
        # redo the edit and decide with the button
        await self.pick_card(frame)
        await self.change_assignee(page, frame)
        await frame.fill("#pick-note", SERIALIZED_NOTE)
        await frame.click("[data-decision=approve]")
        answers = await self.answers(page, 3)
        a = answers[-1]["value"]
        self.check(a["decision"] == "approve" and a["edits"] == edits and len(a["comments"]) == 1, "approve did not carry the edits and the comment")
        self.check(answers[-1]["summary"].startswith("Approvato") and "1 modific" in answers[-1]["summary"], "the summary is %r" % answers[-1]["summary"])
        self.held = {"value": a, "summary": answers[-1]["summary"]}
        await page.evaluate("s => window.send(s)", state(held=self.held))
        await frame.wait_for_function("() => document.querySelector('#decide-status').textContent.startsWith('Confermato')")
        # a reload with the held answer restores the edits and the comment
        await page.evaluate("() => { window.log.length = 0; window.reload(); }")
        await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
        await page.evaluate("s => window.send(s)", state(held=self.held))
        frame = await (await page.query_selector("#a")).content_frame()
        await frame.wait_for_function("() => document.body.classList.contains('on-board')")
        await self.wait_drawn(frame)
        await frame.wait_for_function("() => Artifact.edit.count() === 1")
        self.check(await frame.evaluate("() => JSON.stringify(Artifact.edit.current())") == json.dumps(edits, separators=(",", ":")),
                   "a reload with a held answer did not restore the edits")
        self.check(await frame.get_attribute("[data-decision=approve]", "aria-pressed") == "true", "reloaded page lost the decision")
        # a drop while the person has changed something since keeps their changes
        await self.pick_card(frame, "1.2")
        await frame.select_option("#ab-f-status", "risk")
        await page.evaluate("s => window.send(s)", state())
        await page.wait_for_timeout(150)
        self.check(await frame.evaluate("() => Artifact.edit.count()") == 2, "a dropped answer cleared what the person changed since")
        # an answered session locks the page and takes the held edits
        await page.evaluate("s => window.send(s)", state(held=self.held, status="answered"))
        await frame.wait_for_function("() => document.querySelector('[data-decision=approve]').disabled")
        self.check(await frame.evaluate("() => Artifact.edit.count()") == 1, "the answered session did not show the sent edits")
        self.check(await frame.is_disabled("#ab-f-assignee") and await frame.is_disabled("#ab-f-status"), "an answered session leaves the fields open")
        await page.close()

    async def host(self):
        page = await self.open_page("/host-%s.html" % AGILE)
        frame = await (await page.wait_for_selector("#a")).content_frame()
        await self.wait_drawn(frame)
        await page.wait_for_function("() => window.log.some(m => m.type === 'ready')")
        return page, frame

    async def number_being_typed(self):
        """The send keys take a number that is still being typed, and a press after typing is not lost."""
        page, frame = await self.host()
        await page.evaluate("s => window.send(s)", state())
        await frame.wait_for_function("() => document.body.classList.contains('on-board')")
        await self.pick_card(frame)
        await frame.focus("#ab-f-estimate")
        await page.keyboard.press("ControlOrMeta+A")
        await page.keyboard.type("9")
        chord = "Meta+Shift+Enter" if sys.platform == "darwin" else "Control+Shift+Enter"
        await page.keyboard.press(chord)
        answers = await self.answers(page, 1)
        self.check(len(answers) == 1 and answers[0]["value"]["edits"] == {"item:2.3": {"estimate": 9}},
                   "the send keys left out a number being typed: %r" % [a["value"] for a in answers])
        await page.close()

    async def press_after_typing(self):
        """A press on another card, right after typing a number, picks that card: the redraw waits for the pointer."""
        page = await self.context.new_page()
        page.on("pageerror", lambda e: self.errors.append(str(e)[:200]))
        await page.goto(self.base + "/pages/%s.html" % AGILE)
        await self.wait_drawn(page.main_frame)
        await self.pick_card(page.main_frame)
        await page.focus("#ab-f-estimate")
        await page.keyboard.press("ControlOrMeta+A")
        await page.keyboard.type("7")
        card = page.locator('.ab-card[data-pick="item:1.2"]').first
        await card.scroll_into_view_if_needed()
        box = await card.bounding_box()
        await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        await page.mouse.down()
        await page.wait_for_timeout(80)
        await page.mouse.up()
        await page.wait_for_timeout(200)
        title = await page.inner_text("#pick-title")
        self.check("1.2" in await page.evaluate("() => Artifact.hl.pinnedInfo().key") or title != "", "no card picked")
        self.check(await page.evaluate("() => Artifact.hl.pinnedInfo().key") == "item:1.2", "the first press after typing a number was lost")
        self.check(await page.evaluate("() => JSON.stringify(Artifact.edit.current())") == json.dumps({"item:2.3": {"estimate": 7}}, separators=(",", ":")),
                   "the number typed before the press is not in the edits")
        await page.close()

    async def tab_after_typing(self):
        """Tab after a typed number moves to the next field, which takes the next value; the card shows the change."""
        page = await self.context.new_page()
        page.on("pageerror", lambda e: self.errors.append(str(e)[:200]))
        await page.goto(self.base + "/pages/%s.html" % AGILE)
        await self.wait_drawn(page.main_frame)
        await self.pick_card(page.main_frame)
        order = await page.evaluate("() => [...document.querySelectorAll('[data-edit]:not([disabled])')].map((e) => e.id)")
        following = order[order.index("ab-f-estimate") + 1]
        await page.focus("#ab-f-estimate")
        await page.keyboard.press("ControlOrMeta+A")
        await page.keyboard.type("7")
        await page.keyboard.press("Tab")
        await page.wait_for_timeout(150)
        at = await page.evaluate("() => document.activeElement.id")
        self.check(at == following, "Tab after a typed number went to %r, not to %s" % (at, following))
        self.check(await page.evaluate("() => JSON.stringify(Artifact.edit.current())") == json.dumps({"item:2.3": {"estimate": 7}}, separators=(",", ":")),
                   "the number typed before Tab is not in the edits")
        self.check(await page.evaluate("() => Artifact.fill.untouched") is False, "the mark of an untouched field stayed after the redraw")
        # typing on without a pause, while the page is still drawing after Tab
        await page.focus("#ab-f-estimate")
        await page.keyboard.press("ControlOrMeta+A")
        await page.keyboard.type("8")
        await page.keyboard.press("Tab")
        await page.keyboard.type("12345", delay=4)
        await page.wait_for_timeout(200)
        got = await page.evaluate("() => document.activeElement.value")
        self.check(got == "12345", "typing right after Tab gave %r in place of 12345" % got)
        await page.close()

    async def questions_keep_their_own(self):
        """A page listed for two questions keeps the comments and edits of each while the other is active."""
        page, frame = await self.host()

        def two(active):
            return {"type": "state", "questions": [{"id": "q1", "title": "q1", "status": "open"}, {"id": "q2", "title": "q2", "status": "open"}],
                    "active": active, "theme": {"mode": "light", "tokens": {}}, "closed": None}
        await page.evaluate("s => window.send(s)", two("q1"))
        await frame.wait_for_function("() => document.body.classList.contains('on-board')")
        await self.pick_card(frame)
        await self.change_assignee(page, frame)
        await frame.fill("#pick-note", SERIALIZED_NOTE)
        read = "() => [document.querySelector('[data-panel=comments]').textContent, Artifact.edit.count()]"
        self.check(await frame.evaluate(read) == ["Commenti (1)", 1], "first question: %r" % await frame.evaluate(read))
        await page.evaluate("s => window.send(s)", two("q2"))
        await frame.wait_for_function("() => Artifact.edit.count() === 0")
        self.check(await frame.evaluate(read) == ["Commenti", 0], "second question is not clean: %r" % await frame.evaluate(read))
        await page.evaluate("s => window.send(s)", two("q1"))
        await frame.wait_for_function("() => Artifact.edit.count() === 1")
        self.check(await frame.evaluate(read) == ["Commenti (1)", 1], "back on the first question its work is gone: %r" % await frame.evaluate(read))
        await page.close()

    async def hostile_answer(self):
        """What a board holds is whatever a program put in it: nothing of it reaches the page unchecked."""
        for name, edits in (("markup", {"item:2.3": {"estimate": '"><img src=x onerror="window.__x=1">'}}),
                            ("unknown sprint", {"item:2.3": {"sprint": "NOPE"}}),
                            ("string patch", {"item:2.3": "abc"}),
                            ("prototype key", {"constructor:x": {"sprint": "S1"}}),
                            ("text in a number", {"item:2.3": {"assignee": '"><img src=x onerror="window.__x=1">', "size": "9<b>"}})):
            page, frame = await self.host()
            cards = await frame.evaluate("() => document.querySelectorAll('.ab-card').length")
            held = {"value": {"decision": "changes", "comments": [], "edits": edits}, "summary": "x"}
            await page.evaluate("s => window.send(s)", state(held=held))
            await page.wait_for_timeout(250)
            await frame.evaluate("() => Artifact.hl.pick('item:2.3')")
            await page.wait_for_timeout(250)
            self.check(await frame.evaluate("() => document.querySelectorAll('.ab-card').length") == cards, "%s: the cards changed" % name)
            self.check(await frame.evaluate("() => window.__x || 0") == 0, "%s: markup of an answer ran" % name)
            self.check(await frame.evaluate("() => Artifact.edit.count()") == 0, "%s: an unchecked value was adopted" % name)
            self.check(not (await frame.inner_text("#errors")).strip(), "%s: the page failed: %s" % (name, await frame.inner_text("#errors")))
            await page.close()

    async def lock_redraws_the_open_card(self):
        page, frame = await self.host()
        await page.evaluate("s => window.send(s)", state())
        await self.pick_card(frame)
        await page.evaluate("() => window.send({ type: 'closed', by: 'user' })")
        await frame.wait_for_function("() => document.querySelector('#ab-f-status').disabled")
        self.check(await frame.is_disabled("#ab-f-estimate"), "a closed session left a field of the open card editable")
        await page.close()

    async def texts_are_cut_whole(self):
        """A comment cut to its limit never ends in half an emoji."""
        page, frame = await self.host()
        held = {"value": {"decision": "changes", "comments": [{"key": "item:2.3", "element": "e", "text": "a" + "\U0001F600" * 400}], "edits": {}}, "summary": "x"}
        await page.evaluate("s => window.send(s)", state(held=held))
        await frame.wait_for_function("() => document.querySelector('#comment-list li')")
        text = await frame.evaluate("() => document.querySelector('#comment-list li div:nth-child(2)').textContent")
        self.check(0 < len(text) <= 600 and not re.search("[\ud800-\udbff]$", text) and not re.search("^[\udc00-\udfff]", text), "a cut comment ends inside a character")
        await page.close()

    async def externals_are_the_assemblers(self):
        """Save writes the document from the assembler's own parts: a script the host added to the live page is not copied."""
        page = await self.context.new_page()
        await page.goto(self.base + "/pages/%s.html" % AGILE)
        await self.wait_drawn(page.main_frame)
        await page.evaluate("() => { const s = document.createElement('script'); s.src = 'https://host.example/runtime.js'; document.head.appendChild(s); }")
        self.check(await page.evaluate("() => !Artifact.save.documentHtml(Artifact.model).includes('host.example')"), "Save copied a script of the live page")
        await page.close()

    async def gives_focus_back(self, page, where):
        self.check(await page.evaluate("() => document.activeElement === document.getElementById('a') || document.activeElement === document.body"),
                   "the send keys from %s did not give the focus to the board" % where)


async def run_agile(browser, base, tmp):
    context = await browser.new_context(viewport={"width": 1240, "height": 840})
    run = AgileRun(AGILE, context, base)
    try:
        for step in (run.standalone, run.english, lambda: run.saves(tmp), run.board, run.number_being_typed, run.press_after_typing, run.tab_after_typing,
                     run.questions_keep_their_own, run.hostile_answer, run.lock_redraws_the_open_card, run.texts_are_cut_whole,
                     run.externals_are_the_assemblers):
            try:  # one step failing does not hide the others
                await step()
            except Exception as exc:
                run.failures.append("%s: %s" % (AGILE, str(exc).splitlines()[0][:240] if str(exc) else type(exc).__name__))
    finally:
        await context.close()
    return run.failures + ["%s: page error: %s" % (AGILE, e) for e in run.errors]


async def run_type(kind, browser, base, tmp):
    context = await browser.new_context(viewport={"width": 1240, "height": 840})
    run = Run(kind, context, base)
    try:
        await run.standalone()
        await run.board()
    except Exception as exc:  # reported with the type it belongs to
        run.failures.append("%s: %s" % (kind, str(exc).splitlines()[0][:240] if str(exc) else type(exc).__name__))
    finally:
        await context.close()
    return run.failures + ["%s: page error: %s" % (kind, e) for e in run.errors]


async def main_async(keep):
    from playwright.async_api import async_playwright
    with tempfile.TemporaryDirectory() as tmp:
        tmp = keep or tmp
        os.makedirs(os.path.join(tmp, "pages"), exist_ok=True)
        problems = []
        for kind in TYPES:
            failure = build(kind, os.path.join(tmp, "pages", kind + ".html"))
            if failure:
                problems.append("%s: build failed: %s" % (kind, failure))
            with open(os.path.join(tmp, "host-%s.html" % kind), "w") as fh:
                fh.write(HOST % kind)
        failure = build(AGILE, os.path.join(tmp, "pages", AGILE + ".html"), AGILE_SAMPLE)
        with open(AGILE_SAMPLE, encoding="utf-8") as fh:
            english = json.load(fh)
        english["meta"]["lang"] = "en"
        with open(os.path.join(tmp, "english.board.json"), "w", encoding="utf-8") as fh:
            json.dump(english, fh)
        failure = failure or build(AGILE, os.path.join(tmp, "pages", AGILE + "-en.html"), os.path.join(tmp, "english.board.json"))
        if failure:
            problems.append("%s: build failed: %s" % (AGILE, failure))
        with open(os.path.join(tmp, "host-%s.html" % AGILE), "w") as fh:
            fh.write(HOST % AGILE)
        server = Server(("127.0.0.1", 0), lambda *a, **k: Handler(*a, directory=tmp, **k))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = "http://127.0.0.1:%d" % server.server_address[1]
        async with async_playwright() as p:
            browser = await p.chromium.launch(channel="chrome", args=LAUNCH_FLAGS)
            for found in await asyncio.gather(*(run_type(k, browser, base, tmp) for k in TYPES if not any(k in x for x in problems))):
                problems += found
            if not any(AGILE in x for x in problems):
                problems += await run_agile(browser, base, tmp)
            await browser.close()
        server.shutdown()
    return problems


def main(argv):
    keep = argv[1] if len(argv) == 2 and argv[0] == "--keep" else None
    problems = asyncio.run(main_async(keep))
    for problem in problems:
        print(problem)
    print("%d type(s), %d problem(s)" % (len(TYPES) + 1, len(problems)))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
