"""Critical path method over working days for a schedule model; assets/schedule-cpm.js computes the same.

Times are points on a working-day axis: an activity of duration d starting at point s ends at point s + d, so it
works the days s .. s + d - 1. A milestone is one point: it is reached at the end of the working day before it
(at the plan's first point, on the first day). Total float is late finish minus early finish in working days.
Python 3 standard library only.
"""
import bisect
import datetime
import math

ORIGIN = datetime.date(1990, 1, 1)
HORIZON = datetime.date(2200, 1, 1)
MAX_PATHS = 20


def day_of(text):
    return datetime.date.fromisoformat(text).toordinal()


def iso(number):
    return datetime.date.fromordinal(number).isoformat()


class Calendar:
    """Working days: days of the week (1 Monday .. 7 Sunday) minus days off."""

    def __init__(self, calendar=None):
        calendar = calendar or {}
        self.workdays = set(calendar.get("workdays") or (1, 2, 3, 4, 5))
        self.off = set()
        for entry in calendar.get("daysOff") or []:
            first, last = (entry, entry) if isinstance(entry, str) else (entry["from"], entry["to"])
            self.off.update(range(day_of(first), day_of(last) + 1))
        self._days, self._next = [], ORIGIN.toordinal()

    def is_working(self, number):
        return (number - 1) % 7 + 1 in self.workdays and number not in self.off

    def _extend(self, until):
        limit = HORIZON.toordinal() + 36500
        while self._next <= min(until, limit):
            if self.is_working(self._next):
                self._days.append(self._next)
            self._next += 1

    def after(self, number):
        """The index of the first working day on or after the day."""
        self._extend(number + 4000)
        return bisect.bisect_left(self._days, number)

    def before(self, number):
        """The index of the last working day on or before the day."""
        self._extend(number)
        return bisect.bisect_right(self._days, number) - 1

    def day(self, index):
        while index >= len(self._days) and self._next < HORIZON.toordinal() + 36500:
            self._extend(self._next + 366)
        return self._days[min(max(index, 0), len(self._days) - 1)]

    def between(self, first, second):
        """Working days from one ISO date to another: negative when the second is earlier."""
        return self.before(day_of(second)) - self.before(day_of(first))


def links_of(activity, known):
    return [(l["id"], l.get("type") or "FS", l.get("lag") or 0) for l in activity.get("predecessors") or []
            if l.get("id") in known and l.get("id") != activity["id"]]


def topological(activities):
    """(activities in dependency order, model order among equals; ids left in a cycle)."""
    by_id = {a["id"]: a for a in activities}
    successors = {a["id"]: [] for a in activities}
    waiting = {}
    for a in activities:
        preds = {p for p, _, _ in links_of(a, by_id)}
        waiting[a["id"]] = len(preds)
        for p in preds:
            successors[p].append(a["id"])
    ready = [a["id"] for a in activities if not waiting[a["id"]]]
    for current in ready:
        for s in successors[current]:
            waiting[s] -= 1
            if not waiting[s]:
                ready.append(s)
    order = [by_id[i] for i in ready]
    return order, [a["id"] for a in activities if waiting[a["id"]]]


def project_start(model):
    """meta.start, else the earliest start of an activity, else the day after the status date; or None."""
    meta = model.get("meta") or {}
    if meta.get("start"):
        return day_of(meta["start"])
    starts = [day_of(a["start"]) for a in model.get("activities") or [] if a.get("start")]
    if starts:
        return min(starts)
    return day_of(meta["statusDate"]) + 1 if meta.get("statusDate") else None


class _Net:
    def __init__(self, model):
        self.cal = Calendar(model.get("calendar"))
        self.acts = model["activities"]
        self.by_id = {a["id"]: a for a in self.acts}
        self.order = topological(self.acts)[0]
        self.p = self.cal.after(project_start(model))
        status = (model.get("meta") or {}).get("statusDate")
        self.s = self.cal.before(day_of(status)) + 1 if status else None
        self.es, self.ef, self.lf, self.drivers = {}, {}, {}, {}

    def off(self, kind, pred, succ):
        """A milestone tied to the start of an activity is reached on that day, not the day before."""
        return 1 if kind == "SS" and not succ["duration"] and self.by_id[pred]["duration"] else 0

    def bounds(self, a):
        out = []
        for pred, kind, lag in links_of(a, self.by_id):
            if kind == "SS":
                value = self.es[pred] + lag + self.off(kind, pred, a)
            elif kind == "FF":
                value = self.ef[pred] + lag - a["duration"]
            else:
                value = self.ef[pred] + lag
            out.append((pred, value))
        return out

    def planned(self, a):
        return max([self.p] + [v for _, v in self.bounds(a)])

    def done(self, a):
        d, start, finish = a["duration"], a.get("start"), a.get("finish")
        if not d:
            date = finish or start
            point = self.cal.before(day_of(date)) + 1 if date else self.planned(a)
            return point, point
        es = self.cal.after(day_of(start)) if start else None
        ef = self.cal.before(day_of(finish)) + 1 if finish else None
        if es is None:
            es = ef - d if ef is not None else self.planned(a)
        return es, ef if ef is not None else es + d

    def running(self, a):
        return 0 < (a.get("progress") or 0) < 100

    def fixed(self, link):
        """The start of an activity in progress is a fact: an SS tie from it neither limits it nor drives."""
        pred, kind, _ = link
        return kind == "SS" and self.running(self.by_id[pred])

    def started(self, a):
        d = a["duration"]
        es = self.cal.after(day_of(a["start"])) if a.get("start") else self.planned(a)
        remaining = math.ceil(d * (100 - a["progress"]) / 100)
        ef = es + d if self.s is None else max(es, self.s) + remaining
        ties = [(pred, self.ef[pred] + lag) for pred, kind, lag in links_of(a, self.by_id) if kind == "FF"]
        ef = max([ef] + [v for _, v in ties])
        self.drivers[a["id"]] = {pred for pred, v in ties if v == ef}
        return es, ef

    def waiting(self, a):
        milestone = 0 if a["duration"] else 1
        es = self.planned(a)
        if a.get("start"):
            es = max(es, self.cal.after(day_of(a["start"])) + milestone)
        if self.s is not None:
            es = max(es, self.s + milestone)
        self.drivers[a["id"]] = {pred for (pred, v), link in zip(self.bounds(a), links_of(a, self.by_id))
                                 if v == es and not self.fixed(link)}
        return es, es + a["duration"]

    def forward(self):
        for a in self.order:
            progress = a.get("progress") or 0
            run = self.done if progress == 100 else self.started if progress else self.waiting
            self.es[a["id"]], self.ef[a["id"]] = run(a)

    def on_first_day(self, a):
        """A milestone on the first day of the plan is dated on its own point, not the day before it."""
        return not a["duration"] and self.ef[a["id"]] <= self.p

    def deadline(self, a):
        if not a.get("deadline") or a.get("progress") == 100:
            return None
        return self.cal.before(day_of(a["deadline"])) + (0 if self.on_first_day(a) else 1)

    def backward(self):
        end = max(self.ef.values())
        succ = {a["id"]: [] for a in self.acts}
        for a in self.acts:
            for pred, kind, lag in links_of(a, self.by_id):
                succ[pred].append((a, kind, lag))
        for a in reversed(self.order):
            i = a["id"]
            if a.get("progress") == 100:
                self.lf[i] = self.ef[i]
                continue
            span = self.ef[i] - self.es[i]
            found = [end]
            for b, kind, lag in succ[i]:
                progress = b.get("progress") or 0
                if progress == 100 or (progress and kind != "FF") or (kind == "SS" and self.running(a)):
                    continue
                late_start = self.lf[b["id"]] - (self.ef[b["id"]] - self.es[b["id"]])
                if kind == "SS":
                    found.append(late_start - self.off(kind, i, b) - lag + span)
                elif kind == "FF":
                    found.append(self.lf[b["id"]] - lag)
                else:
                    found.append(late_start - lag)
            if self.deadline(a) is not None:
                found.append(self.deadline(a))
            self.lf[i] = min(found)

    def point_date(self, a, point):
        return iso(self.cal.day(point if self.on_first_day(a) and point <= self.p else point - 1))

    def row(self, a):
        i, progress = a["id"], a.get("progress") or 0
        es, ef, lf = self.es[i], self.ef[i], self.lf[i]
        ls = lf - (ef - es)
        if a["duration"]:
            start, finish = iso(self.cal.day(es)), iso(self.cal.day(ef - 1))
            late_start, late_finish = iso(self.cal.day(ls)), iso(self.cal.day(lf - 1))
        else:
            start = finish = self.point_date(a, es)
            late_start = late_finish = self.point_date(a, lf)
        if progress:
            start = a.get("start") or start
        if progress == 100:
            finish = a.get("finish") or finish
            if not a["duration"]:
                start = finish
        total = None if progress == 100 else lf - ef
        deadline = self.deadline(a)
        return {"es": start, "ef": finish, "ls": None if progress else late_start,
                "lf": None if progress == 100 else late_finish, "float": total,
                "critical": total is not None and total <= 0,
                "missed": max(0, ef - deadline) if deadline is not None else 0}

    def paths(self, rows):
        """Chains of critical activities through the dependencies that drive their dates."""
        critical = [a["id"] for a in self.acts if rows[a["id"]]["critical"]]
        wanted = set(critical)
        nexts = {i: [] for i in critical}
        targets = set()
        for i in critical:
            for pred in self.drivers.get(i, ()):
                if pred in wanted:
                    nexts[pred].append(i)
                    targets.add(i)
        out = []
        stack = [[i] for i in reversed(critical) if i not in targets]
        while stack and len(out) <= MAX_PATHS:
            path = stack.pop()
            if not nexts[path[-1]]:
                out.append(path)
            stack.extend(path + [s] for s in reversed(nexts[path[-1]]))
        return out[:MAX_PATHS], len(out) > MAX_PATHS


def schedule(model):
    """{rows: {id: es, ef, ls, lf, float, critical, missed}, finish, paths, truncated, calendar} of a valid model."""
    net = _Net(model)
    net.forward()
    net.backward()
    rows = {a["id"]: net.row(a) for a in net.acts}
    paths, truncated = net.paths(rows)
    return {"rows": rows, "finish": max(r["ef"] for r in rows.values()), "paths": paths, "truncated": truncated,
            "calendar": net.cal}


def variance(run, baseline):
    """{id: finish variance in working days against the baseline, positive when later}."""
    dates = (baseline or {}).get("dates") or {}
    return {i: run["calendar"].between(dates[i]["finish"], r["ef"]) for i, r in run["rows"].items() if i in dates}
