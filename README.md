# 2026 Summer Las Vegas Poker Events

Static mobile/desktop app for browsing Las Vegas poker tournaments in summer 2026.

## Run

Serve the folder over HTTP so the browser can load `data/events.json`:

```powershell
python -m http.server 8420
```

Then open `http://localhost:8420`.

## Data

The current bundled dataset comes from `Summer_Poker_2026.xlsx`, tab `2026 Summer Poker`.

Refresh the bundled JSON after changing the workbook:

```powershell
python scripts/export_events.py
```

The requirements document points to this Google Sheet for the future live source:

https://docs.google.com/spreadsheets/d/1MEf9k79UG7GuqDuZOARI-Me-jOrN3xbi6lWX820rHnU/edit?gid=836290470#gid=836290470

To switch to live browser loading, set `GOOGLE_SHEET_CSV_URL` in `data-source.js` to the published CSV export URL for that tab.
