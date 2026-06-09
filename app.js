const state = {
  events: [],
  filtered: [],
  selected: new Set(),
  category: "ALL",
  sort: { key: "date", direction: "asc" },
  selectedOnly: false,
  hideRestarts: false,
  averageRake: 0,
};

const $ = (id) => document.getElementById(id);

const controls = {
  dateFrom: $("date-from"),
  dateTo: $("date-to"),
  timeOfDay: $("time-of-day"),
  startTime: $("start-time"),
  casino: $("casino"),
  days: $("days"),
  eventType: $("event-type"),
  game: $("game"),
  buyinRange: $("buyin-range"),
  special: $("special"),
  lateRegistration: $("late-registration"),
  reEntry: $("re-entry"),
  blindLevels: $("blind-levels"),
  spointsRange: $("spoints-range"),
  stackRange: $("stack-range"),
  rakeRange: $("rake-range"),
};

boot();

async function boot() {
  bindEvents();
  await refreshData();
}

async function refreshData() {
  const { events } = await loadEvents();
  state.events = events;
  setupControls(events);
  setDateBounds(events);
  render();
}

function bindEvents() {
  Object.values(controls).forEach((control) => {
    control.addEventListener("input", render);
    control.addEventListener("change", render);
  });

  document.querySelectorAll(".tab").forEach((button) => {
    button.addEventListener("click", () => {
      state.category = button.dataset.category;
      document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("is-active", tab === button));
      render();
    });
  });

  document.querySelectorAll("th[data-sort]").forEach((header) => {
    header.addEventListener("click", () => {
      const key = header.dataset.sort;
      state.sort = {
        key,
        direction: state.sort.key === key && state.sort.direction === "asc" ? "desc" : "asc",
      };
      render();
    });
  });

  $("refresh").addEventListener("click", refreshData);
  $("clear-all").addEventListener("click", clearFilters);
  $("print-export").addEventListener("click", showExportDialog);
  $("hide-restarts").addEventListener("click", () => {
    state.hideRestarts = !state.hideRestarts;
    render();
  });

  $("select-visible").addEventListener("change", (event) => {
    state.filtered.forEach((item) => {
      if (event.target.checked) state.selected.add(item.id);
      else state.selected.delete(item.id);
    });
    saveSelection();
    render();
  });

  $("clear-selection").addEventListener("click", () => {
    state.selected.clear();
    saveSelection();
    render();
  });

  $("selected-only").addEventListener("click", () => {
    state.selectedOnly = !state.selectedOnly;
    render();
  });

  $("export-selected").addEventListener("click", exportSelected);
  $("export-selected-dialog").addEventListener("click", () => exportCsv(getSelectedEvents(), "selected-2026-vegas-poker-events.csv"));
  $("export-visible-dialog").addEventListener("click", () => exportCsv(state.filtered, "visible-2026-vegas-poker-events.csv"));
}

function setupControls(events) {
  optionList(controls.timeOfDay, [["", "(All)"], ["morning", "Morning"], ["afternoon", "Afternoon"], ["evening", "Evening"], ["tbd", "TBD"]]);
  optionList(controls.startTime, [["", "(All)"], ...unique(events.map((e) => e.startTime)).map((v) => [v, v])]);
  optionList(controls.casino, [["", "(All)"], ...unique(events.map((e) => e.casino)).map((v) => [v, v])]);
  optionList(controls.days, [["", "(All)"], ...unique(events.map((e) => e.days).filter(Boolean)).map((v) => [v, `${v} day${v > 1 ? "s" : ""}`])]);
  optionList(controls.eventType, [["", "(All)"], ...unique(events.map((e) => e.eventType)).map((v) => [v, v])]);
  optionList(controls.game, [["", "(All)"], ...unique(events.map((e) => e.game)).map((v) => [v, v])]);
  optionList(controls.special, [["", "(All)"], ...unique(events.map((e) => e.special).filter(Boolean)).map((v) => [v, v])]);
  optionList(controls.lateRegistration, [["", "(All)"], ["yes", "Has late reg"], ["no", "No late reg listed"]]);
  optionList(controls.reEntry, [["", "(All)"], ["yes", "Re-entry allowed"], ["no", "No re-entry listed"]]);
  optionList(controls.buyinRange, rangeOptions([[0, 299], [300, 599], [600, 999], [1000, 2499], [2500, 999999]], "$"));
  optionList(controls.blindLevels, rangeOptions([[0, 29], [30, 39], [40, 59], [60, 999]], ""));
  optionList(controls.spointsRange, rangeOptions([[0, 49], [50, 99], [100, 149], [150, 999]], ""));
  optionList(controls.stackRange, rangeOptions([[0, 24999], [25000, 39999], [40000, 74999], [75000, 9999999]], ""));
  optionList(controls.rakeRange, rangeOptions([[0, 9.9], [10, 15.2], [15.21, 99]], ""));
}

function setDateBounds(events) {
  const dates = unique(events.map((event) => event.date)).sort();
  const today = todayIso();
  const firstUpcoming = dates.find((date) => date >= today) || today;
  controls.dateFrom.value = firstUpcoming;
  controls.dateTo.value = dates[dates.length - 1] || "";
  controls.dateFrom.min = controls.dateTo.min = firstUpcoming;
  controls.dateFrom.max = controls.dateTo.max = dates[dates.length - 1] || "";
}

function render() {
  state.averageRake = getDateRangeAverageRake();
  state.filtered = getFilteredEvents().sort(sorter);
  renderStats();
  renderRows();
  renderCards();
  renderSelection();
  renderRestartsToggle();
}

function getFilteredEvents() {
  return state.events.filter((event) => {
    if (event.date < todayIso()) return false;
    if (state.category !== "ALL" && event.category !== state.category) return false;
    if (state.selectedOnly && !state.selected.has(event.id)) return false;
    if (state.hideRestarts && event.isRestart) return false;
    if (controls.dateFrom.value && event.date < controls.dateFrom.value) return false;
    if (controls.dateTo.value && event.date > controls.dateTo.value) return false;
    if (controls.startTime.value && event.startTime !== controls.startTime.value) return false;
    if (controls.casino.value && event.casino !== controls.casino.value) return false;
    if (controls.days.value && String(event.days) !== controls.days.value) return false;
    if (controls.eventType.value && event.eventType !== controls.eventType.value) return false;
    if (controls.game.value && event.game !== controls.game.value) return false;
    if (controls.special.value && event.special !== controls.special.value) return false;
    if (controls.lateRegistration.value === "yes" && !event.lateRegistration) return false;
    if (controls.lateRegistration.value === "no" && event.lateRegistration) return false;
    if (controls.reEntry.value === "yes" && !event.reEntry) return false;
    if (controls.reEntry.value === "no" && event.reEntry) return false;
    if (!inRange(event.buyIn, controls.buyinRange.value)) return false;
    if (!inRange(event.blindLevelMin, controls.blindLevels.value)) return false;
    if (!inRange(event.sPoints, controls.spointsRange.value)) return false;
    if (!inRange(event.startingStack, controls.stackRange.value)) return false;
    if (!inRange(event.rakePct, controls.rakeRange.value)) return false;
    if (controls.timeOfDay.value && timeOfDay(event) !== controls.timeOfDay.value) return false;
    return true;
  });
}

function renderStats() {
  $("event-count").textContent = `${state.filtered.length.toLocaleString()} events`;
  const total = state.filtered.reduce((sum, event) => sum + event.buyIn, 0);
  $("buyin-total").textContent = `${money(total)} total buy-ins`;
  $("average-rake").textContent = `${state.averageRake.toFixed(1)}%`;
  $("empty").hidden = state.filtered.length > 0;
}

function renderRows() {
  const tbody = $("event-rows");
  tbody.innerHTML = "";
  state.filtered.forEach((event) => {
    const row = document.createElement("tr");
    row.className = event.rakePct > state.averageRake ? "high-rake" : "";
    row.innerHTML = `
      <td><input type="checkbox" ${state.selected.has(event.id) ? "checked" : ""} data-select="${event.id}"></td>
      <td>${dateLabel(event.date)}</td>
      <td>${event.startTime}</td>
      <td>${event.casino}</td>
      <td class="event-name">${event.event}</td>
      <td>${event.game}</td>
      <td>${money(event.buyIn)}</td>
      <td>${event.blindLevels || "---"}</td>
      <td>${compact(event.startingStack)}</td>
      <td>${event.sPoints ?? "---"}</td>
      <td>${event.rakePct.toFixed(1)}%</td>
      <td>${event.guarantee || "---"}</td>
      <td><button class="info" data-info="${event.id}" type="button">Info</button></td>
    `;
    tbody.appendChild(row);
  });
  tbody.querySelectorAll("[data-select]").forEach((box) => box.addEventListener("change", toggleSelected));
  tbody.querySelectorAll("[data-info]").forEach((button) => button.addEventListener("click", showDetails));
}

function renderCards() {
  const cards = $("cards");
  cards.innerHTML = "";
  state.filtered.forEach((event) => {
    const card = document.createElement("article");
    card.className = `card ${event.rakePct > state.averageRake ? "high-rake" : ""}`;
    card.innerHTML = `
      <div class="card-top">
        <label><input type="checkbox" ${state.selected.has(event.id) ? "checked" : ""} data-select="${event.id}"> ${dateLabel(event.date)} - ${event.startTime}</label>
        <button class="info" data-info="${event.id}" type="button">Info</button>
      </div>
      <h3>${event.event}</h3>
      <p>${event.casino} - ${event.game} - ${money(event.buyIn)}</p>
      <dl>
        <div><dt>Levels</dt><dd>${event.blindLevels || "---"}</dd></div>
        <div><dt>Stack</dt><dd>${compact(event.startingStack)}</dd></div>
        <div><dt>Rake</dt><dd>${event.rakePct.toFixed(1)}%</dd></div>
        <div><dt>Guarantee</dt><dd>${event.guarantee || "---"}</dd></div>
      </dl>
    `;
    cards.appendChild(card);
  });
  cards.querySelectorAll("[data-select]").forEach((box) => box.addEventListener("change", toggleSelected));
  cards.querySelectorAll("[data-info]").forEach((button) => button.addEventListener("click", showDetails));
}

function renderSelection() {
  $("selected-count").textContent = state.selected.size;
  $("selection-bar").classList.toggle("is-visible", state.selected.size > 0);
  $("selected-only").classList.toggle("is-active", state.selectedOnly);
  $("select-visible").checked = state.filtered.length > 0 && state.filtered.every((event) => state.selected.has(event.id));
}

function renderRestartsToggle() {
  const button = $("hide-restarts");
  button.textContent = state.hideRestarts ? "Hide restarts" : "Show restarts";
  button.setAttribute("aria-pressed", String(state.hideRestarts));
  button.classList.toggle("is-active", state.hideRestarts);
}

function toggleSelected(event) {
  const id = event.currentTarget.dataset.select;
  if (event.currentTarget.checked) state.selected.add(id);
  else state.selected.delete(id);
  saveSelection();
  render();
}

function showDetails(event) {
  const item = state.events.find((candidate) => candidate.id === event.currentTarget.dataset.info);
  $("detail-title").textContent = item.event;
  $("detail-list").innerHTML = [
    ["Date", `${dateLabel(item.date)} at ${item.startTime}`],
    ["Casino", item.casino],
    ["Series", item.series],
    ["Game", item.game],
    ["Buy-in", money(item.buyIn)],
    ["Late registration", item.lateRegistration || "---"],
    ["Re-entry", item.reEntry || "---"],
    ["Starting stack", compact(item.startingStack)],
    ["Blind levels", item.blindLevels || "---"],
    ["S-points", item.sPoints ?? "---"],
    ["Rake", `${item.rakePct.toFixed(1)}%`],
    ["Special", item.special || "---"],
  ].map(([key, value]) => `<dt>${key}</dt><dd>${value}</dd>`).join("");
  $("detail-notes").textContent = item.notes || "";
  $("structure-link").hidden = !item.structureUrl;
  $("structure-link").href = item.structureUrl || "#";
  $("detail-dialog").showModal();
}

function exportSelected() {
  exportCsv(getSelectedEvents(), "selected-2026-vegas-poker-events.csv");
}

function getSelectedEvents() {
  return state.events.filter((event) => state.selected.has(event.id));
}

function showExportDialog() {
  const selectedCount = state.selected.size;
  $("export-summary").textContent = `${selectedCount.toLocaleString()} selected event${selectedCount === 1 ? "" : "s"}; ${state.filtered.length.toLocaleString()} visible event${state.filtered.length === 1 ? "" : "s"}.`;
  $("export-selected-dialog").disabled = selectedCount === 0;
  $("export-visible-dialog").disabled = state.filtered.length === 0;
  $("export-dialog").showModal();
}

function exportCsv(events, filename) {
  const headers = ["date", "startTime", "casino", "series", "event", "game", "buyIn", "rakePct", "guarantee", "structureUrl"];
  const csv = [headers, ...events.map((event) => headers.map((key) => event[key]))]
    .map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
  $("export-dialog").close();
}

function clearFilters() {
  Object.values(controls).forEach((control) => { control.value = ""; });
  state.category = "ALL";
  state.selectedOnly = false;
  state.hideRestarts = false;
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("is-active", tab.dataset.category === "ALL"));
  setDateBounds(state.events);
  render();
}

function optionList(select, options) {
  const current = select.value;
  select.innerHTML = options.map(([value, label]) => `<option value="${value}">${label}</option>`).join("");
  select.value = [...select.options].some((option) => option.value === current) ? current : "";
}

function rangeOptions(ranges, prefix) {
  return [["", "(All)"], ...ranges.map(([min, max]) => [`${min}:${max}`, `${prefix}${compact(min)} - ${prefix}${compact(max)}`])];
}

function inRange(value, range) {
  if (!range) return true;
  if (value === null || value === undefined) return false;
  const [min, max] = range.split(":").map(Number);
  return value >= min && value <= max;
}

function timeOfDay(event) {
  if (event.startMinutes == null) return "tbd";
  if (event.startMinutes < 12 * 60) return "morning";
  if (event.startMinutes < 17 * 60) return "afternoon";
  return "evening";
}

function getDateRangeAverageRake() {
  const dateRangeEvents = state.events.filter((event) => {
    if (event.date < todayIso()) return false;
    if (controls.dateFrom.value && event.date < controls.dateFrom.value) return false;
    if (controls.dateTo.value && event.date > controls.dateTo.value) return false;
    return Number.isFinite(event.rakePct);
  });
  if (!dateRangeEvents.length) return 0;
  return dateRangeEvents.reduce((sum, event) => sum + event.rakePct, 0) / dateRangeEvents.length;
}

function sorter(a, b) {
  const { key, direction } = state.sort;
  const left = a[key] ?? "";
  const right = b[key] ?? "";
  const result = typeof left === "number" && typeof right === "number"
    ? left - right
    : String(left).localeCompare(String(right), undefined, { numeric: true });
  return direction === "asc" ? result : -result;
}

function unique(values) {
  return [...new Set(values.filter((value) => value !== "" && value !== null && value !== undefined))]
    .sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));
}

function saveSelection() {
  localStorage.removeItem("lv-poker-2026-selected");
}

function money(value) {
  return Number(value || 0).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

function compact(value) {
  return Number(value || 0).toLocaleString("en-US", { maximumFractionDigits: 1 });
}

function dateLabel(value) {
  const [year, month, day] = value.split("-");
  return `${month}/${day}`;
}

function todayIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
