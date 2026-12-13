"""
JeepneyQ engine (Python)
========================
The doubly linked list, the departure log, the rush-hour check and the ETA
all live in this file. The website (script.js) runs it in the browser with
Pyodide and only handles the screen.

Time stamps are Unix seconds (float). Each api_* function at the bottom
returns a JSON string so that JavaScript can read it easily.
"""
import json
import re
from datetime import datetime, timedelta, timezone

# ---------------------------------------------------------------
# Settings (change these to match the terminal)
# ---------------------------------------------------------------
# Rush-hour windows as minutes after midnight: start inclusive, end exclusive.
RUSH_WINDOWS = ((6 * 60, 9 * 60),            # 6:00 AM - 9:00 AM
                (16 * 60 + 30, 19 * 60 + 30))  # 4:30 PM - 7:30 PM
DEFAULT_HEADWAY_MIN = {"RUSH": 4.0, "NORMAL": 8.0}   # used when no gaps are recorded
N_RECENT = 5          # how many recent gaps are averaged
MIN_GAP_MIN = 0.5     # ignore gaps shorter than this (accidental double dispatch)
MAX_GAP_MIN = 60.0    # ignore gaps longer than this (terminal was idle)

_tz = timezone.utc


def set_timezone(offset_minutes):
    """Use the browser's time zone so rush hour follows local time."""
    global _tz
    _tz = timezone(timedelta(minutes=int(offset_minutes)))


def minute_of_day(ts):
    dt = datetime.fromtimestamp(ts, _tz)
    return dt.hour * 60 + dt.minute


def period(ts):
    """RUSH if the time is inside a rush-hour window, otherwise NORMAL."""
    m = minute_of_day(ts)
    for start, end in RUSH_WINDOWS:
        if start <= m < end:
            return "RUSH"
    return "NORMAL"


# ---------------------------------------------------------------
# Doubly linked list
# ---------------------------------------------------------------
class Node:
    def __init__(self, placard_no, name, time_in):
        self.placard_no = placard_no
        self.name = name
        self.time_in = time_in
        self.prev = None
        self.next = None


class DispatchList:
    """HEAD = next unit to leave, TAIL = last unit to arrive."""

    def __init__(self):
        self.head = None
        self.tail = None
        self.size = 0
        self.log = []          # departure log: dicts with placard_no, name, time_in, time_out, period

    # ---- helpers ----
    def find(self, placard_no):
        node = self.head
        while node is not None:
            if node.placard_no == placard_no:
                return node
            node = node.next
        return None

    @staticmethod
    def clean_placard(value):
        return str(value or "").strip().upper()

    # ---- AddUnit: insert at the tail ----
    def add(self, placard_no, name, now):
        placard_no = self.clean_placard(placard_no)
        name = str(name or "").strip()
        if not re.fullmatch(r"[A-Z0-9-]{1,6}", placard_no):
            return {"ok": False, "msg": "Invalid placard. Use 1 to 6 letters or numbers."}
        if not name or len(name) > 30:
            return {"ok": False, "msg": "Enter a driver name (up to 30 characters)."}
        if self.find(placard_no) is not None:
            return {"ok": False, "msg": f"Duplicate: placard {placard_no} is already in line."}

        node = Node(placard_no, name, now)
        if self.head is None:
            self.head = self.tail = node
        else:
            node.prev = self.tail
            self.tail.next = node
            self.tail = node
        self.size += 1
        return {"ok": True, "placard": placard_no,
                "msg": f"Placard {placard_no} added to the rear of the line."}

    # ---- DispatchNext: remove the head and log the departure ----
    def dispatch(self, now):
        if self.head is None:
            return {"ok": False, "msg": "No units in line."}
        unit = self.head
        self.head = unit.next
        if self.head is None:
            self.tail = None
        else:
            self.head.prev = None
        unit.next = unit.prev = None
        self.size -= 1
        self.log.append({"placard_no": unit.placard_no, "name": unit.name,
                         "time_in": unit.time_in, "time_out": now, "period": period(now)})
        return {"ok": True, "msg": f"Placard {unit.placard_no} ({unit.name}) has left the terminal."}

    # ---- RemoveUnit: unlink a node from anywhere ----
    def remove(self, placard_no):
        placard_no = self.clean_placard(placard_no)
        if self.head is None:
            return {"ok": False, "msg": "No units in line."}
        node = self.find(placard_no)
        if node is None:
            return {"ok": False, "msg": f"Not found: placard {placard_no or '(blank)'} is not in line."}
        if node.prev is not None:
            node.prev.next = node.next
        else:
            self.head = node.next
        if node.next is not None:
            node.next.prev = node.prev
        else:
            self.tail = node.prev
        node.prev = node.next = None
        self.size -= 1
        return {"ok": True, "msg": f"Placard {node.placard_no} removed from the line."}

    # ---- SkipUnit: move a unit back one place ----
    def skip(self, placard_no):
        placard_no = self.clean_placard(placard_no)
        if self.head is None:
            return {"ok": False, "msg": "No units in line."}
        b = self.find(placard_no)
        if b is None:
            return {"ok": False, "msg": f"Not found: placard {placard_no or '(blank)'} is not in line."}
        c = b.next
        if c is None:
            return {"ok": False, "msg": f"Placard {b.placard_no} is already last in line."}
        a, d = b.prev, c.next
        if a is None:
            self.head = c
        else:
            a.next = c
        c.prev = a
        c.next = b
        b.prev = c
        b.next = d
        if d is None:
            self.tail = b
        else:
            d.prev = b
        return {"ok": True, "msg": f"Placard {b.placard_no} moved back one place."}

    def clear(self):
        self.head = self.tail = None
        self.size = 0
        self.log = []

    # ---- ETA ----
    def average_headway(self, p):
        """Average of the last N_RECENT gaps between departures made in period p.
        Returns (minutes, source, gaps_used). Falls back to the default headway."""
        gaps = []
        for i in range(1, len(self.log)):
            if self.log[i]["period"] != p:
                continue
            gap = (self.log[i]["time_out"] - self.log[i - 1]["time_out"]) / 60.0
            if MIN_GAP_MIN <= gap <= MAX_GAP_MIN:
                gaps.append(gap)
        recent = gaps[-N_RECENT:]
        if recent:
            return sum(recent) / len(recent), "recent", len(recent)
        return DEFAULT_HEADWAY_MIN[p], "default", 0

    def compute_eta(self, placard_no, now):
        """ETA = now + k x average headway of the current period (k = position, head = 1)."""
        placard_no = self.clean_placard(placard_no)
        k = 0
        node = self.head
        found = False
        while node is not None:
            k += 1
            if node.placard_no == placard_no:
                found = True
                break
            node = node.next
        if not found:
            return {"ok": False, "msg": f"Not found: placard {placard_no or '(blank)'} is not in line."}
        p = period(now)
        h, source, used = self.average_headway(p)
        return {"ok": True, "position": k, "period": p, "headway_min": h, "source": source,
                "wait_min": k * h, "eta_ts": now + k * h * 60.0}

    # ---- everything the screen needs ----
    def snapshot(self, now):
        p = period(now)
        h, source, used = self.average_headway(p)
        line = []
        node, k = self.head, 1
        while node is not None:
            line.append({"placard_no": node.placard_no, "name": node.name, "time_in": node.time_in,
                         "position": k, "wait_min": k * h, "eta_ts": now + k * h * 60.0})
            node, k = node.next, k + 1
        return {"size": self.size,
                "head": self.head.placard_no if self.head else None,
                "tail": self.tail.placard_no if self.tail else None,
                "period": p,
                "headway": {"minutes": h, "source": source, "gaps_used": used},
                "next_eta": line[0] if line else None,
                "line": line, "log": self.log}

    # ---- save / load ----
    def export_state(self):
        return {"line": [{"p": n["placard_no"], "n": n["name"], "t": n["time_in"]}
                         for n in self.snapshot(0)["line"]],
                "log": self.log}

    def import_state(self, data):
        self.clear()
        for x in data.get("line", []):
            self.add(x["p"], x["n"], float(x["t"]))
        log = []
        for r in data.get("log", []):
            if all(k in r for k in ("placard_no", "name", "time_in", "time_out", "period")) and r["period"] in DEFAULT_HEADWAY_MIN:
                log.append({"placard_no": str(r["placard_no"]), "name": str(r["name"]),
                            "time_in": float(r["time_in"]), "time_out": float(r["time_out"]),
                            "period": r["period"]})
        self.log = log


# ---------------------------------------------------------------
# Functions called from JavaScript (each returns a JSON string)
# ---------------------------------------------------------------
engine = DispatchList()


def api_set_timezone(offset_minutes):
    set_timezone(offset_minutes)
    return json.dumps({"ok": True})


def api_add(placard_no, name, now):
    return json.dumps(engine.add(placard_no, name, float(now)))


def api_dispatch(now):
    return json.dumps(engine.dispatch(float(now)))


def api_remove(placard_no):
    return json.dumps(engine.remove(placard_no))


def api_skip(placard_no):
    return json.dumps(engine.skip(placard_no))


def api_eta(placard_no, now):
    return json.dumps(engine.compute_eta(placard_no, float(now)))


def api_snapshot(now):
    return json.dumps(engine.snapshot(float(now)))


def api_clear():
    engine.clear()
    return json.dumps({"ok": True})


def api_export():
    return json.dumps(engine.export_state())


def api_import(text):
    try:
        engine.import_state(json.loads(text))
        return json.dumps({"ok": True})
    except Exception:
        engine.clear()
        return json.dumps({"ok": False, "msg": "Saved data was damaged and was ignored."})
