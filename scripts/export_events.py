from __future__ import annotations

import datetime as dt
import json
import math
from pathlib import Path

import openpyxl


ROOT = Path(__file__).resolve().parents[1]
WORKBOOK = ROOT / "Summer_Poker_2026.xlsx"
OUTPUT = ROOT / "data" / "events.json"
SHEET = "2026 Summer Poker"


def clean_text(value):
    if value is None:
        return ""
    return " ".join(str(value).split())


def as_number(value):
    if value in (None, "", "N/A"):
        return None
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        if isinstance(value, float) and math.isnan(value):
            return None
        return value
    text = str(value).replace("$", "").replace(",", "").replace("%", "").strip()
    try:
        return float(text)
    except ValueError:
        return None


def date_iso(value):
    if isinstance(value, dt.datetime):
        return value.date().isoformat()
    if isinstance(value, dt.date):
        return value.isoformat()
    return clean_text(value)


def time_label(value):
    if isinstance(value, dt.datetime):
        value = value.time()
    if isinstance(value, dt.time):
        hour = value.hour
        suffix = "AM" if hour < 12 else "PM"
        hour = hour % 12 or 12
        return f"{hour}:{value.minute:02d} {suffix}"
    return clean_text(value) or "TBD"


def time_sort(value):
    if isinstance(value, dt.datetime):
        value = value.time()
    if isinstance(value, dt.time):
        return value.hour * 60 + value.minute
    return None


def category(game, special, event):
    text = f"{game} {special} {event}".upper()
    if "WOMEN" in text or "LADIES" in text or "LIPS" in text:
        return "WOMENS"
    if "SENIOR" in text:
        return "SENIORS"
    if "PLO" in text or "OMAHA" in text or "BIG-O" in text:
        return "PLO"
    if "NLH" in text or "NO LIMIT HOLD" in text or "HOLD'EM" in text:
        return "NLHE"
    return "MIXED"


def main():
    workbook = openpyxl.load_workbook(WORKBOOK, data_only=True, read_only=True)
    sheet = workbook[SHEET]
    events = []

    for index, row in enumerate(sheet.iter_rows(min_row=2, max_col=23, values_only=True), start=2):
        (
            casino,
            series,
            date,
            start_time,
            event_number,
            event,
            days,
            handed,
            buy_in,
            re_entry,
            late_registration,
            starting_stack,
            blind_levels,
            event_type,
            game,
            guarantee,
            rake,
            rake_pct,
            s_points,
            _blank,
            special,
            structure_url,
            notes,
        ) = row

        if not casino or not date or not event:
            continue

        clean_event = clean_text(event)
        game_text = clean_text(game)
        special_text = clean_text(special)
        buyin_num = as_number(buy_in) or 0
        rake_percent = as_number(rake_pct)
        if rake_percent is not None and rake_percent <= 1:
            rake_percent *= 100

        guarantee_num = as_number(guarantee)
        event_record = {
            "id": f"evt-{index}",
            "date": date_iso(date),
            "startTime": time_label(start_time),
            "startMinutes": time_sort(start_time),
            "casino": clean_text(casino),
            "series": clean_text(series),
            "eventNumber": clean_text(event_number),
            "event": clean_event,
            "days": int(days) if isinstance(days, (int, float)) and not isinstance(days, bool) else None,
            "handed": int(handed) if isinstance(handed, (int, float)) and not isinstance(handed, bool) else None,
            "buyIn": int(buyin_num),
            "reEntry": clean_text(re_entry),
            "lateRegistration": clean_text(late_registration),
            "startingStack": int(as_number(starting_stack) or 0),
            "blindLevels": clean_text(blind_levels),
            "blindLevelMin": as_number(str(blind_levels).split("/")[0]) if blind_levels else None,
            "eventType": clean_text(event_type),
            "game": game_text,
            "guarantee": clean_text(guarantee) or "---",
            "guaranteeAmount": int(guarantee_num or 0),
            "rake": int(as_number(rake) or 0),
            "rakePct": round(rake_percent or 0, 1),
            "sPoints": None if s_points in (None, "", "N/A") else round(float(s_points), 1),
            "special": special_text,
            "structureUrl": clean_text(structure_url),
            "notes": clean_text(notes),
            "category": category(game_text, special_text, clean_event),
            "isRestart": "RESTART" in clean_event.upper(),
        }
        events.append(event_record)

    OUTPUT.write_text(json.dumps(events, indent=2), encoding="utf-8")
    print(f"Wrote {len(events)} events to {OUTPUT}")


if __name__ == "__main__":
    main()
