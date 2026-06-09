const GOOGLE_SHEET_CSV_URL = "";
const GOOGLE_SHEET_EXPORT_URL =
  "https://docs.google.com/spreadsheets/d/1MEf9k79UG7GuqDuZOARI-Me-jOrN3xbi6lWX820rHnU/export?format=csv&gid=836290470";

async function loadEvents() {
  if (GOOGLE_SHEET_CSV_URL) {
    try {
      const response = await fetch(GOOGLE_SHEET_CSV_URL, { cache: "no-store" });
      if (!response.ok) throw new Error(`Google Sheet returned ${response.status}`);
      return { events: normalizeCsv(await response.text()), source: "google-sheet" };
    } catch (error) {
      console.warn("Falling back to bundled data/events.json", error);
    }
  }

  const response = await fetch("data/events.json");
  if (!response.ok) throw new Error(`Bundled data returned ${response.status}`);
  return { events: await response.json(), source: "bundled" };
}

function normalizeCsv(text) {
  const rows = parseCsv(text);
  const headers = rows.shift().map((header) => header.trim().toLowerCase());
  return rows
    .map((row, index) => Object.fromEntries(headers.map((header, column) => [header, row[column] || ""])))
    .filter((row) => row.location && row.date && row.event)
    .map((row, index) => {
      const game = row.game || "";
      const special = row.special || "";
      const event = row.event || "";
      const rakePct = parsePercent(row["rake %"]);
      return {
        id: `gs-${index + 1}`,
        date: toIsoDate(row.date),
        startTime: row["start time"] || "TBD",
        startMinutes: toMinutes(row["start time"]),
        casino: row.location,
        series: row.series,
        eventNumber: row["event #"],
        event,
        days: numberOrNull(row.days),
        handed: numberOrNull(row.handed),
        buyIn: parseMoney(row["buy-in"]),
        reEntry: row["re-entry"],
        lateRegistration: row["late registration"],
        startingStack: parseMoney(row["starting stack"]),
        blindLevels: row["blind levels"],
        blindLevelMin: numberOrNull(String(row["blind levels"]).split("/")[0]),
        eventType: row["event type"],
        game,
        guarantee: row.gte || "---",
        guaranteeAmount: parseMoney(row.gte),
        rake: parseMoney(row.rake),
        rakePct,
        sPoints: numberOrNull(row["s-points"]),
        special,
        structureUrl: row["structure url"],
        notes: row.notes,
        category: deriveCategory(game, special, event),
        isRestart: /restart/i.test(event),
      };
    });
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (char === '"' && quoted && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((items) => items.some((item) => item.trim()));
}

function parseMoney(value) {
  const number = Number(String(value || "").replace(/[$,%\s,]/g, ""));
  return Number.isFinite(number) ? number : 0;
}

function parsePercent(value) {
  const number = parseMoney(value);
  return number > 0 && number <= 1 ? number * 100 : number;
}

function numberOrNull(value) {
  const number = Number(String(value || "").replace(/[$,%\s,]/g, ""));
  return Number.isFinite(number) ? number : null;
}

function toIsoDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? value : date.toISOString().slice(0, 10);
}

function toMinutes(value) {
  const match = String(value || "").match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const suffix = (match[3] || "").toUpperCase();
  if (suffix === "PM" && hour < 12) hour += 12;
  if (suffix === "AM" && hour === 12) hour = 0;
  return hour * 60 + minute;
}

function deriveCategory(game, special, event) {
  const text = `${game} ${special} ${event}`.toUpperCase();
  if (/WOMEN|LADIES|LIPS/.test(text)) return "WOMENS";
  if (/SENIOR/.test(text)) return "SENIORS";
  if (/PLO|OMAHA|BIG-O/.test(text)) return "PLO";
  if (/NLH|NO LIMIT HOLD|HOLD'EM/.test(text)) return "NLHE";
  return "MIXED";
}
