"use strict";

function parseNames(value) {
  return value.split(/[\n\r;,]+/)
    .map(line => line.trim().replace(/^\d+[.)]\s*|^\d+\t+|^[•*-]\s+/, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function numberedClass(count) {
  if (!Number.isInteger(count) || count < 2 || count > 60) return [];
  return Array.from({length: count}, (_, i) => "Nr " + (i + 1));
}

function formatTime(ms) {
  const seconds = Math.ceil(ms / 1000);
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
}

function roundTimer(render) {
  let duration = 0, remaining = 0, deadline = 0, interval = null;

  function stop() {
    clearInterval(interval);
    interval = null;
  }

  function reset(ms = duration) {
    stop();
    duration = remaining = ms;
    render(remaining, "ready");
  }

  function tick() {
    // A throttled background tab must not extend the round.
    remaining = Math.max(0, deadline - Date.now());
    if (!remaining) stop();
    render(remaining, !remaining ? "done" : interval === null ? "paused" : "running");
  }

  function toggle() {
    if (interval !== null) {
      stop();
    } else {
      deadline = Date.now() + (remaining || duration);
      interval = setInterval(tick, 250);
    }
    tick();
  }

  return {reset, toggle};
}

function groupSizes(count, limit, rounds = 1) {
  // Two rounds with t tables have only t² distinct pairs of table numbers.
  const tables = Math.max(Math.ceil(count / limit), rounds > 1 ? Math.ceil(Math.sqrt(count)) : 1);
  if (count < 2 * tables) return [];
  const base = Math.floor(count / tables);
  return Array.from({length: tables}, (_, i) => base + Number(i < count % tables));
}

function shuffled(values) {
  const ids = values.slice();
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

function balanceThirdRound(places, tables) {
  // Each student is an edge between their first two tables. Its colour is
  // their third table. Swapping two colours along an entire alternating
  // path preserves the distinct colours at each endpoint (no repeat pairs).
  const sizes = Array(tables).fill(0);
  for (const place of places) sizes[place[2]]++;
  while (Math.max(...sizes) - Math.min(...sizes) > 1) {
    const large = sizes.indexOf(Math.max(...sizes));
    const small = sizes.indexOf(Math.min(...sizes));
    const edges = places.filter(p => p[2] === large || p[2] === small);
    // More large edges guarantee a path starting and ending in large.
    for (const start of edges) {
      if (start[2] !== large || edges.some(p => p !== start && p[0] === start[0])) continue;
      const path = [start];
      let side = 1;
      while (true) {
        const last = path.at(-1);
        const next = edges.find(p => p !== last && p[side] === last[side]);
        if (!next) break;
        path.push(next);
        side = 1 - side;
      }
      if (path.length % 2 === 0) continue;
      for (const p of path) p[2] = p[2] === large ? small : large;
      sizes[large]--;
      sizes[small]++;
      break;
    }
  }
}

function drawRounds(count, limit, rounds) {
  const sizes = groupSizes(count, limit, rounds);
  const tables = sizes.length;
  if (!tables) return [];
  // Use different cells of a Latin square. Row, column and symbol are the
  // three assignments; any two coordinates uniquely identify a student.
  const places = Array.from({length: count}, (_, i) => {
    const row = i % tables;
    const column = (row + Math.floor(i / tables)) % tables;
    return [row, column, (row + column) % tables];
  });
  if (rounds === 3) balanceThirdRound(places, tables);
  const ids = shuffled(places.map((_, i) => i));
  return Array.from({length: rounds}, (_, round) => {
    const groups = sizes.map(() => []);
    places.forEach((place, i) => groups[place[round]].push(ids[i]));
    return shuffled(groups).map(shuffled);
  });
}

const teams = ["Pomidory", "Kukurydze", "Awokado", "Tortille", "Papryczki", "Fasolki",
  "Limonki", "Nachosy", "Oliwki", "Cebulki", "Salsy", "Kolendry", "Mango", "Chili", "Tacos"];
const leagueSeats = ["north pair first", "north pair last", "south pair first", "south pair last"];

function leagueRounds(count, size = 6) {
  if (size === 2 || size === 3) {
    // One player per team at each of four tables. Each column and the
    // pairwise XOR of any two columns permute 0..3, so opponents never repeat.
    const shifts = [[0,0,0], [1,2,3], [2,3,1], [3,1,2]];
    return shifts.slice(0, count).map(round =>
      Array.from({length: 4}, (_, table) =>
        round.slice(0, size).map((shift, team) => team * 4 + (table ^ shift))));
  }
  // Distinct offsets keep teammates apart after each move of 0, 1, 2, 3.
  // Four tables require a different rotation, even with a different start.
  const starts = {6: [0,1,3,4], 8: [0,1,3,4], 9: [0,1,2,5], 12: [0,1,2,4]};
  const four = [[0,1,2,3], [0,2,3,1], [0,3,1,2], [0,1,3,2]];
  const initial = starts[size] || [0,1,2,3];
  return Array.from({length: count}, (_, round) => {
    const tables = Array.from({length: size}, () => []);
    const offsets = size === 4 ? four[round] : initial.map((offset, i) => offset + round * i);
    tables.forEach((_, team) => {
      offsets.forEach((offset, letter) => {
        const table = (team + offset) % size;
        tables[table][letter] = team * 4 + letter;
      });
    });
    return tables;
  });
}

function playerTables(schedule) {
  const routes = Array.from({length: schedule[0].flat().length}, () => []);
  schedule.forEach(tables => {
    tables.forEach((players, i) => {
      for (const id of players) routes[id].push(i + 1);
    });
  });
  return routes;
}

function validCards(n) {
  return Number.isInteger(n) && n >= 0 && n <= 70;
}

function teamScore(cards, team) {
  const values = cards.slice(team * 4, team * 4 + 4);
  if (values.length !== 4 || !values.every(validCards)) return null;
  return values.reduce((sum, n) => sum + n, 0);
}

function classicTable(group, cards) {
  if (!group.every(id => validCards(cards[id]))) return null;
  // The three-player table skips the 2-point prize. Equal card counts
  // share the better place, so 1, 1, 3 is possible.
  const awards = group.length === 3 ? [5, 3, 1] : [5, 3, 2, 1, 1, 1];
  return group.map(id => {
    const better = group.filter(other => cards[other] < cards[id]).length;
    return {id, place: better + 1, points: awards[better]};
  });
}

function classicStandings(schedule, scores) {
  const rows = Array.from({length: scores[0].length}, (_, id) => ({
    id, rounds: Array(scores.length).fill(null), details: []
  }));
  scores.forEach((cards, i) => {
    schedule[i].forEach((group, table) => {
      for (const {id, place, points} of classicTable(group, cards) || []) {
        rows[id].rounds[i] = points;
        rows[id].details[i] = {table: table + 1, cards: cards[id], place};
      }
    });
  });
  return rankRows(rows, true);
}

function leagueStandings(scores) {
  const rows = Array.from({length: scores[0].length / 4}, (_, team) => ({
    team, rounds: scores.map(cards => teamScore(cards, team))
  }));
  return rankRows(rows, false);
}

// Expand a team result into four individual awards. Use the existing ranks
// (including ties) and roster IDs, not the position in the sorted table.
function diplomaRecipients(rows) {
  return rows.flatMap(({team, id, rank}) => team === undefined
    ? [{id, rank}]
    : [0,1,2,3].map(offset => ({id: team * 4 + offset, team, rank})));
}

function diplomaLocation(town, date) {
  // Date inputs return midnight UTC, regardless of the teacher's time zone.
  const day = date ? date.toLocaleDateString("pl-PL", {dateStyle: "long", timeZone: "UTC"}) + " r." : "";
  return [town.trim(), day].filter(Boolean).join(", ");
}

function rankRows(rows, highestWins) {
  const complete = rows[0].rounds.map((_, i) => rows.every(row => row.rounds[i] !== null));
  for (const row of rows) {
    row.total = row.rounds.reduce((sum, n, i) => complete[i] ? sum + n : sum, 0);
  }
  rows.sort((a, b) => highestWins ? b.total - a.total : a.total - b.total);
  rows.forEach((row, i) => {
    row.rank = i && row.total === rows[i-1].total ? rows[i-1].rank : i + 1;
  });
  return {rows, complete};
}

function teamMembers(value) {
  return parseNames(value).map(name => name.replace(/^[A-D][.):]\s+/i, ""));
}

function gridFor(count, width, height) {
  let best = 0, columns = 1;
  for (let n = 1; n <= count; n++) {
    const score = Math.min(width / n, 1.5 * height / Math.ceil(count / n));
    if (score > best) {
      best = score;
      columns = n;
    }
  }
  return {columns, rows: Math.ceil(count / columns)};
}

const seats = {
  2: ["west", "east"],
  3: ["north", "east", "west"],
  4: ["north", "east", "south", "west"],
  5: ["north pair first", "north pair last", "east", "south", "west"],
  6: ["north pair first", "north pair last", "east", "south pair last", "south pair first", "west"]
};

// Longer names need more space than the narrow sides of a square desk.
const wideSeats = {
  2: ["north", "south"],
  3: ["north", "south pair last", "south pair first"],
  4: ["north pair first", "north pair last", "south pair last", "south pair first"],
  5: ["north triple first", "north triple", "north triple last", "south pair last", "south pair first"],
  6: ["north triple first", "north triple", "north triple last", "south triple last", "south triple", "south triple first"]
};

if (typeof module !== "undefined") {
  module.exports = {parseNames, numberedClass, formatTime, roundTimer, groupSizes, drawRounds, leagueRounds, playerTables, teamMembers, teamScore, leagueStandings, classicTable, classicStandings, diplomaRecipients, diplomaLocation, gridFor, seats, wideSeats};
} else {
  start();
}

function start() {
  const $ = id => document.getElementById(id);
  const form = $("setup");
  const input = $("names");
  const sizeInput = $("classSize");
  let manualSize = false;
  const clock = $("clock");
  const toggle = $("toggleClock");
  const statuses = {ready: "Czas rundy", running: "Do końca", paused: "Pauza", done: "Koniec rundy"};
  const timer = roundTimer((ms, state) => {
    const time = formatTime(ms);
    if ($("remaining").textContent !== time) $("remaining").textContent = time;
    clock.classList.toggle("ending", ms <= 60000);
    if (clock.dataset.state === state) return;
    clock.dataset.state = state;
    $("clockStatus").textContent = statuses[state];
    toggle.querySelector("span").textContent = state === "running" ? "Pauza" : state === "paused" ? "Wznów" : "Start";
    toggle.querySelector("use").setAttribute("href", "/assets/stoliki-icons.svg?v=2#" + (state === "running" ? "Pause" : "Play"));
  });
  toggle.onclick = timer.toggle;
  $("resetClock").onclick = () => timer.reset();
  const board = $("tables");
  const sample = "Ania Kuba Ola Franek Maja Leon Nina Jan Lena Bartek Olek Iga Zosia Adaś Hania Filip Pola Igor Klara Tymon Laura Adam Ewa Staś".split(" ");
  let names = [], schedule = [], round = 0;
  const capacity = () => Number(form.elements.capacity.value);
  const rounds = () => Number(form.elements.rounds.value);
  const isLeague = () => form.elements.mode.value === "league";
  const wholeClass = () => form.elements.source.value === "class";
  const leagueSize = () => Number($("leagueSize").value);
  const teamCount = () => leagueSize() / 4;
  for (let n = 8; n <= teams.length * 4; n += 4) {
    $("leagueSize").add(new Option(n, n, n === 24, n === 24));
  }
  const plural = (n, few, many) => n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;

  function element(className, text) {
    const el = document.createElement("div");
    el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  const teamInputs = teams.map((name, i) => {
    const title = (i + 1) + ". " + name;
    const label = document.createElement("label");
    label.dataset.team = i;
    label.append(element("team-title", title));
    const field = document.createElement("textarea");
    field.rows = 4;
    field.wrap = "off";
    field.spellcheck = false;
    field.placeholder = "Gracz A\nGracz B\nGracz C\nGracz D";
    field.setAttribute("aria-label", title);
    field.setAttribute("aria-describedby", "teamOrder notice");
    label.append(field);
    $("teams").append(label);
    const key = element("team-title", title);
    key.dataset.team = i;
    $("teamLegend").append(key);
    return field;
  });

  let editedTeams = false;
  let drawnRoster = null;
  function copyToTeams(roster) {
    teamInputs.forEach((field, i) => {
      field.value = roster.slice(i * 4, i * 4 + 4).join("\n");
    });
    editedTeams = false;
  }

  function classRoster() {
    return drawnRoster || parseNames($("leagueNames").value);
  }

  function transferRoster() {
    const roster = classRoster();
    if (!roster.length) {
      if (!editedTeams) copyToTeams([]);
      return;
    }
    if (roster.length > 60) {
      if (!editedTeams) copyToTeams([]);
      return;
    }
    // Keep an incomplete last team editable without dropping any names.
    $("leagueSize").value = Math.max(8, 4 * Math.ceil(roster.length / 4));
    copyToTeams(roster);
  }

  $("copyRoster").onclick = () => {
    if (editedTeams && !confirm("Zastąpić ręcznie wpisane składy drużyn?")) return;
    transferRoster();
    preview();
  };

  function table(group, index) {
    const region = element("table");
    region.setAttribute("role", "group");
    region.setAttribute("aria-label", "Stolik " + (index + 1));
    const league = isLeague();
    const wide = league || group.some(name => name.length > 7);
    const positions = league && group.length === 4 ? leagueSeats : (wide ? wideSeats : seats)[group.length];
    const scene = element(wide ? "scene wide" : "scene");
    const desk = element("desk", "Stolik");
    const number = document.createElement("b");
    number.textContent = index + 1;
    desk.append(number);
    scene.append(desk);
    group.forEach((player, i) => {
      const chair = element("chair");
      const place = element(positions[i]);
      if (league) {
        const team = Math.floor(player / 4);
        place.dataset.team = team;
        const letter = "ABCD"[player % 4];
        chair.textContent = (team + 1) + letter;
        chair.setAttribute("aria-label", teams[team] + ", gracz " + letter);
      }
      place.append(chair, element("name", league ? names[player] : player));
      scene.append(place);
    });
    region.append(scene);
    return region;
  }

  function layout() {
    const count = board.childElementCount;
    if (!count) return;
    const {columns, rows} = gridFor(count, board.clientWidth, board.clientHeight);
    board.style.setProperty("--columns", columns);
    board.style.setProperty("--rows", rows);
    fitNames(board);
  }

  function fitNames(grid) {
    let labels = Array.from(grid.querySelectorAll(".name"));
    for (const el of labels) el.style.overflowWrap = "normal";
    const height = grid.querySelector(".scene").getBoundingClientRect().height;
    for (let size = 5.8; labels.length && size > 1; size -= 0.25) {
      for (const el of labels) el.style.setProperty("--size", size + "cqw");
      labels = labels.filter(el => {
        const side = el.parentElement.matches(".west, .east");
        return el.getBoundingClientRect().height > height * (side ? 0.5 : 0.17) || el.scrollWidth > el.clientWidth;
      });
      if (size <= 3.8) {
        for (const el of labels) el.style.overflowWrap = "anywhere";
      }
    }
  }

  function show(plan, title) {
    const count = plan.length, total = plan.flat().length;
    $("planTitle").textContent = title;
    $("stats").textContent = total + " " + (total === 1 ? "uczeń" : "uczniów") + " · " +
      count + " " + (count === 1 ? "stolik" : plural(count, "stoliki", "stolików"));
    if (isLeague()) $("stats").textContent = schedule.length ? "Liga taquerii · " + teamCount() + " " + plural(teamCount(), "drużyny", "drużyn") :
      teamCount() < 4 ? "4 stoliki po " + teamCount() + " osoby · W każdej rundzie inni rywale." :
      teamCount() === 4 ? "Przesiadki dla 4 drużyn · A zostaje, B, C i D według planu." :
      "Po rundzie: A zostaje, B o 1 stolik dalej, C o 2, D o 3.";
    board.replaceChildren(...plan.map(table));
    const print = gridFor(count, 283, 181);
    board.style.setProperty("--print-columns", print.columns);
    board.style.setProperty("--print-rows", print.rows);
    layout();
  }

  function previewLeague() {
    const auto = wholeClass();
    const count = teamCount();
    const roster = parseNames($("leagueNames").value);
    const fields = teamInputs.slice(0, count);
    $("teamCount").textContent = count + " " + plural(count, "drużyny", "drużyn") + " po 4 osoby";
    $("wholeClass").hidden = !auto;
    $("manualTeams").hidden = auto;
    $("copyRoster").hidden = !editedTeams || !classRoster().length || roster.length > 60;
    $("copyRoster").textContent = drawnRoster ? "Przenieś wylosowane składy" : "Przenieś listę klasy do drużyn";
    $("submitText").textContent = auto ? "Losuj i rozstaw drużyny" : "Rozstaw drużyny";
    teamInputs.forEach((field, i) => {
      field.parentElement.hidden = i >= count;
      $("teamLegend").children[i].hidden = i >= count;
    });
    $("pairing").textContent = "";
    $("notice").textContent = "";
    const plan = leagueRounds(1, count)[0];
    if (auto) {
      $("teamExample").textContent = roster.length ? "Wyczyść" : "Wstaw przykład";
      $("leagueCount").textContent = roster.length ? "Na liście: " + roster.length + " / " + leagueSize() : "Bez listy: numery 1–" + leagueSize();
      const error = roster.length && (roster.length < 8 || roster.length > 60 || roster.length % 4) ?
        "Liga wymaga od 8 do 60 osób w pełnych drużynach po 4." :
        roster.length && roster.length !== leagueSize() ? "Dopasuj liczbę uczniów do listy lub popraw listę." :
        roster.some(name => name.length > 80) ? "Skróć każdy wpis do 80 znaków." : "";
      names = !error && roster.length ? roster : numberedClass(leagueSize());
      show(plan, "Podgląd przed losowaniem");
      $("notice").textContent = error || (new Set(names).size < names.length ? "Imiona się powtarzają. Możesz dopisać inicjały nazwisk." : "");
      return !error;
    }
    const rosters = fields.map(field => teamMembers(field.value));
    const empty = rosters.every(list => !list.length);
    const invalid = rosters.findIndex(list => list.length !== 4 || list.some(name => name.length > 80));
    $("teamExample").textContent = empty ? "Wstaw przykład" : "Wyczyść";
    fields.forEach((field, i) => {
      field.setAttribute("aria-invalid", String(i === invalid));
      field.parentElement.querySelector(".team-title").textContent =
        (i + 1) + ". " + teams[i] + " · " + rosters[i].length + "/4";
    });
    names = rosters.flatMap((list, i) => Array.from({length: 4}, (_, j) =>
      list[j]?.slice(0, 80) || teams[i] + " " + "ABCD"[j]));
    show(plan, "Liga taquerii · Runda 1");
    if (invalid !== -1) {
      const list = rosters[invalid];
      $("notice").textContent = empty ? (roster.length > 60 ? "Nie przeniesiono listy. W lidze może grać maksymalnie 60 osób." : "") : teams[invalid] + ": " +
        (list.length !== 4 ? "wpisz dokładnie 4 osoby." : "skróć wpis do 80 znaków.");
      return false;
    }
    if (new Set(names).size < names.length) $("notice").textContent = "Niektóre imiona się powtarzają. Sprawdź składy drużyn.";
    return true;
  }

  function preview() {
    const league = isLeague();
    $("classicSetup").hidden = league;
    $("sizeField").hidden = league;
    sizeInput.disabled = league;
    $("leagueSetup").hidden = !league;
    $("leagueLength").hidden = !league;
    $("leagueSizeField").hidden = !league;
    $("teamLegend").hidden = !league;
    document.body.classList.toggle("league", league);
    $("submitText").textContent = league ? "Rozstaw drużyny" : "Losuj stoliki";
    if (league) return previewLeague();
    const roster = parseNames(input.value);
    if (!manualSize) sizeInput.value = roster.length || "";
    const count = sizeInput.valueAsNumber;
    names = roster.length ? roster : numberedClass(count);
    $("clear").hidden = !input.value;
    $("sample").hidden = !!input.value;
    $("count").textContent = roster.length ? "Na liście: " + roster.length : names.length ? "Numery 1–" + count : "Bez listy: numery";
    const error = names.length > 60 ? "Podziel listę na grupy do 60 osób." :
      names.some(name => name.length > 80) ? "Sprawdź długi wpis. Wklej każdą osobę w osobnym wierszu." :
      names.length === 1 ? "Dodaj jeszcze co najmniej jedną osobę." :
      !sizeInput.validity.valid ? "Podaj liczbę uczniów od 2 do 60." :
      roster.length && count !== roster.length ? "Liczba osób na liście: " + roster.length + ". Popraw liczbę uczniów lub listę." :
      capacity() === 2 && names.length % 2 ? "Przy nieparzystej liczbie uczniów wybierz co najmniej 3 miejsca." :
      names.length && !groupSizes(names.length, capacity(), rounds()).length ?
        "Bez powtórek ktoś musiałby siedzieć sam. Wybierz 1 rundę lub zmień liczbę uczestników." : "";
    $("pairing").textContent = "";
    $("notice").textContent = error;
    if (error) {
      show([], "Plan stolików");
      $("stats").textContent = error;
      return false;
    }
    const list = names.length ? names.slice() : sample.slice();
    const sizes = groupSizes(list.length, capacity(), rounds());
    if (rounds() > 1) {
      const extra = sizes.length > Math.ceil(list.length / capacity());
      $("pairing").textContent = "Każda para spotka się najwyżej raz." +
        (extra ? " Potrzeba więcej stolików: " + sizes.length + "." : "");
    }
    const plan = sizes.map(size => list.splice(0, size));
    show(plan, names.length ? "Podgląd przed losowaniem" : "Przykładowy układ");
    if (new Set(names).size < names.length) {
      $("notice").textContent = "Niektóre imiona się powtarzają. Każdy wpis to osobne miejsce. Możesz dopisać inicjały nazwisk.";
    }
    return names.length > 0;
  }

  function planFor(index) {
    return isLeague() ? schedule[index] : schedule[index].map(group => group.map(id => names[id]));
  }

  function roundTitle(index) {
    return "Runda " + (index + 1) + " z " + schedule.length;
  }

  function showRound(index) {
    round = index;
    document.body.classList.add("drawn");
    $("actions").hidden = false;
    $("previous").hidden = round === 0;
    $("scores").hidden = false;
    $("next").textContent = schedule.length === 1 ? "Losuj ponownie" :
      round + 1 < schedule.length ? "Następna runda" : "Klasyfikacja";
    clock.hidden = false;
    timer.reset($("minutes").valueAsNumber * 60000);
    show(planFor(index), roundTitle(index));
    toggle.focus({preventScroll: true});
    window.scrollTo(0, 0);
  }

  function draw() {
    if (isLeague() && wholeClass()) {
      names = shuffled(names);
      drawnRoster = names.slice();
      if (!editedTeams) copyToTeams(names);
    }
    schedule = isLeague() ? leagueRounds(Number($("leagueRounds").value), teamCount()) : drawRounds(names.length, capacity(), rounds());
    scores = schedule.map(() => Array(names.length).fill(null));
    showRound(0);
    preparePrintPages();
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const valid = preview();
    if (!names.length) $("notice").textContent = "Podaj liczbę uczniów lub wklej listę.";
    if (!valid) {
      if (isLeague()) {
        if (!$("notice").textContent) $("notice").textContent = "Wklej po 4 osoby do każdej drużyny.";
        (wholeClass() ? $("leagueNames") : form.querySelector('#teams [aria-invalid="true"]')).focus();
        return;
      }
      (names.length && !manualSize ? input : sizeInput).focus();
      return;
    }
    draw();
  });
  form.addEventListener("input", event => {
    if (event.target === $("minutes")) return;
    if (event.target === sizeInput) manualSize = true;
    if (event.target === $("leagueNames") || event.target === $("leagueSize")) drawnRoster = null;
    if (teamInputs.includes(event.target)) editedTeams = teamInputs.some(field => field.value.trim());
    if (event.target.name === "mode" && isLeague() && !drawnRoster && !$("leagueNames").value && input.value.trim()) {
      $("leagueNames").value = input.value;
      const count = parseNames(input.value).length;
      if (count >= 8 && count <= 60 && count % 4 === 0) $("leagueSize").value = count;
    }
    if (isLeague() && !wholeClass() && !editedTeams && ["mode", "source"].includes(event.target.name)) {
      transferRoster();
    }
    preview();
  });
  sizeInput.addEventListener("change", () => {
    if (!sizeInput.value && !sizeInput.validity.badInput) {
      manualSize = false;
      preview();
    }
  });
  $("sample").onclick = () => { manualSize = false; input.value = sample.join("\n"); preview(); };
  $("teamExample").onclick = () => {
    const example = Array.from({length: leagueSize()}, (_, i) => sample[i] || "Nr " + (i + 1));
    if (wholeClass()) {
      const field = $("leagueNames");
      field.value = field.value.trim() ? "" : example.join("\n");
      drawnRoster = null;
      if (!editedTeams) copyToTeams([]);
    } else {
      const fields = teamInputs.slice(0, teamCount());
      const clear = fields.some(field => field.value.trim());
      fields.forEach((field, i) => { field.value = clear ? "" : example.slice(i * 4, i * 4 + 4).join("\n"); });
      editedTeams = teamInputs.some(field => field.value.trim());
    }
    preview();
  };
  $("clear").onclick = () => { manualSize = false; input.value = ""; preview(); input.focus(); };
  $("previous").onclick = () => showRound(round - 1);
  $("next").onclick = () => {
    if (schedule.length === 1) {
      if (confirmScoreReset()) draw();
    } else if (round + 1 < schedule.length) showRound(round + 1);
    else openScores(scores.length);
  };

  // Keep scores by player ID: names can repeat and seats change each round.
  let scores = [];
  const scoreDialog = $("scoreDialog");
  const entries = $("scoreEntries");
  const standings = $("standings");
  const diplomas = $("printDiplomas");
  const previewButton = $("previewDiplomas");
  const action = $("scoreAction");
  $("scores").onclick = () => openScores(round);
  $("closeScores").onclick = () => scoreDialog.close();

  const scope = $("scoreScope");
  scope.onchange = showStandings;

  function openScores(index, range = "all") {
    const ranking = index === scores.length;
    const tabs = $("scoreTabs");
    tabs.replaceChildren();
    for (let i = 0; i <= scores.length; i++) {
      const button = document.createElement("button");
      button.textContent = i === scores.length ? "Klasyfikacja" : "Runda " + (i + 1);
      button.setAttribute("aria-pressed", String(i === index));
      button.onclick = () => openScores(i);
      tabs.append(button);
    }
    entries.hidden = ranking;
    standings.hidden = !ranking;
    $("printScores").hidden = !ranking;
    previewButton.hidden = diplomas.hidden = true;
    $("diplomaDetails").hidden = true;
    previewButton.onclick = diplomas.onclick = null;
    entries.replaceChildren();
    standings.replaceChildren();
    $("scoreRange").hidden = !ranking || isLeague() || scores.length === 1;
    if (ranking) {
      scope.replaceChildren(new Option("Cały turniej", "all"));
      if (!isLeague() && scores.length > 1) {
        for (let n = 1; n <= scores.length; n++) {
          scope.add(new Option("Tylko runda " + n, "round" + n));
          if (n < scores.length) scope.add(new Option("Łącznie po rundzie " + n, "after" + n));
        }
      }
      scope.value = range;
      showStandings();
    } else showScores(index);
    if (!scoreDialog.open) scoreDialog.showModal();
    scoreDialog.scrollTop = 0;
    tabs.children[index].focus({preventScroll: true});
  }

  function showScores(index) {
    const cards = scores[index];
    $("scoreTitle").textContent = "Zebrane karty · Runda " + (index + 1);
    action.textContent = "Pokaż klasyfikację";
    action.onclick = () => openScores(scores.length, !isLeague() && index + 1 < scores.length ? "after" + (index + 1) : "all");
    function updateNote() {
      const missing = cards.filter(n => n === null).length;
      $("scoreNote").textContent = missing ? "Liczba kart na gracza: 0–70. Brakujące wyniki: " + missing + " z " + cards.length + "." :
        "Wszystkie wyniki tej rundy wliczono do klasyfikacji.";
    }
    updateNote();
    const league = isLeague();
    const groups = league ? Array.from({length: teamCount()}, (_, team) =>
      [0,1,2,3].map(i => team * 4 + i)) : schedule[index];
    groups.forEach((group, i) => {
      const row = element(league ? "score-row" : "score-row classic-row");
      const title = league ? (i + 1) + ". " + teams[i] : "Stolik " + (i + 1);
      if (league) row.dataset.team = i;
      else row.style.setProperty("--players", group.length);
      row.append(element(league ? "team-title" : "table-title", title));
      const sum = element("score-sum");
      const results = [];
      function update() {
        if (league) {
          sum.textContent = teamScore(cards, i) ?? "–";
          return;
        }
        const places = classicTable(group, cards);
        results.forEach((el, j) => {
          el.textContent = places ? places[j].place + ". miejsce · " + places[j].points + " pkt" : "";
        });
      }
      group.forEach((id, letter) => {
        const label = document.createElement("label");
        label.textContent = league ? "ABCD"[letter] + " · " + names[id] : names[id];
        const field = document.createElement("input");
        field.type = "number";
        field.inputMode = "numeric";
        field.autocomplete = "off";
        field.min = 0;
        field.max = 70;
        field.placeholder = "–";
        field.value = cards[id] ?? "";
        field.setAttribute("aria-label", title + ", " + label.textContent + ", liczba kart");
        field.oninput = () => {
          cards[id] = field.validity.valid && field.value !== "" ? field.valueAsNumber : null;
          update();
          updateNote();
        };
        label.append(field);
        if (!league) {
          const result = element("place-points");
          results.push(result);
          label.append(result);
        }
        row.append(label);
      });
      update();
      if (league) row.append(sum);
      entries.append(row);
    });
  }

  function showStandings() {
    standings.replaceChildren();
    const league = isLeague();
    const single = scope.value.startsWith("round");
    const end = scope.value === "all" ? scores.length : Number(scope.value.slice(5));
    const start = single ? end - 1 : 0;
    const {rows, complete} = league ? leagueStandings(scores) :
      classicStandings(schedule.slice(start, end), scores.slice(start, end));
    const missing = complete.indexOf(false);
    const counted = complete.filter(Boolean).length;
    const final = scope.value === "all" && missing < 0;
    previewButton.hidden = diplomas.hidden = !final;
    $("diplomaDetails").hidden = !final;
    diplomas.onclick = final ? () => prepareDiplomas(rows, false) : null;
    previewButton.onclick = final ? () => prepareDiplomas(rows, true) : null;
    const title = row => league ? teams[row.team] : names[row.id];
    const winners = rows.filter(row => row.rank === 1).map(title);
    $("scoreTitle").textContent = final ? "Klasyfikacja końcowa" :
      single ? "Klasyfikacja · Runda " + end :
      end < scores.length ? "Klasyfikacja po rundzie " + end :
      league ? "Klasyfikacja drużyn" : "Klasyfikacja indywidualna";
    $("scoreNote").textContent = missing < 0 ?
      (!final ? "Na pierwszym miejscu: " : winners.length > 1 ? "Wspólne zwycięstwo: " : "Zwycięstwo: ") + winners.join(", ") :
      "Pełne rundy: " + counted + " z " + complete.length + ". Niepełne rundy nie wliczają się do sumy.";
    const table = document.createElement("table");
    const head = table.createTHead().insertRow();
    const columns = single ? ["Stolik", "Karty", "Miejsce przy stoliku", "Pkt"] :
      [...complete.map((_, i) => "R" + (i+1)), league ? "Suma" : "Suma pkt"];
    for (const text of ["M.", league ? "Drużyna" : "Uczeń", ...columns]) {
      const th = document.createElement("th");
      th.textContent = text;
      head.append(th);
    }
    const body = table.createTBody();
    for (const participant of rows) {
      const {team, rounds, total, rank, details} = participant;
      const row = body.insertRow();
      if (league) row.dataset.team = team;
      if (counted && rank === 1) row.className = "leader";
      row.insertCell().textContent = counted ? rank : "–";
      row.insertCell().append(element(league ? "team-title" : "pupil-title", title(participant)));
      if (single) {
        for (const key of ["table", "cards", "place"]) {
          row.insertCell().textContent = counted ? details[0][key] : "–";
        }
      } else {
        rounds.forEach((n, i) => { row.insertCell().textContent = complete[i] ? n : "–"; });
      }
      row.insertCell().textContent = counted ? total : "–";
    }
    standings.append(table, element("score-rule", league ?
      "Wygrywa najmniejsza suma kart. Remis oznacza wspólne miejsce." :
      "Wygrywa największa liczba punktów. Remis oznacza wspólne miejsce."));
    $("printScores").hidden = !counted;
    if (missing >= 0) {
      action.textContent = "Uzupełnij rundę " + (start + missing + 1);
      action.onclick = () => openScores(start + missing);
    } else if (!final) {
      action.textContent = "Wróć do stolików";
      action.onclick = () => scoreDialog.close();
    } else {
      action.textContent = "Nowa sesja";
      action.onclick = editSetup;
    }
  }

  const logoInput = $("diplomaLogo");
  const logoPreview = $("logoPreview");
  $("chooseLogo").onclick = () => logoInput.click();

  function clearLogo() {
    logoInput.value = "";
    if (logoPreview.src) URL.revokeObjectURL(logoPreview.src);
    logoPreview.removeAttribute("src");
    logoPreview.hidden = true;
    $("removeLogo").hidden = true;
    $("chooseLogo").textContent = "Wybierz logo";
    $("logoError").textContent = "";
  }
  $("removeLogo").onclick = clearLogo;

  logoInput.onchange = async () => {
    const file = logoInput.files[0];
    if (!file) return;
    $("logoError").textContent = "";
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      $("logoError").textContent = "Wybierz obraz PNG, JPG lub WebP o rozmiarze do 5 MB.";
      logoInput.value = "";
      return;
    }

    // Validate locally before replacing a working logo. Resetting the session
    // or choosing a different file invalidates an in-flight decode.
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.src = url;
    previewButton.disabled = diplomas.disabled = true;
    try {
      await image.decode();
      if (logoInput.files[0] !== file) return;
      clearLogo();
      logoPreview.src = url;
      logoPreview.hidden = false;
      $("removeLogo").hidden = false;
      $("chooseLogo").textContent = "Zmień logo";
    } catch {
      if (logoInput.files[0] === file) {
        $("logoError").textContent = "Nie udało się odczytać obrazu. Wybierz inny plik.";
        logoInput.value = "";
      }
    } finally {
      if (logoPreview.src !== url) URL.revokeObjectURL(url);
      if (!logoInput.files.length) previewButton.disabled = diplomas.disabled = false;
    }
  };

  const previewDialog = $("diplomaPreview");
  const previewStudent = $("previewStudent");
  const viewport = $("previewViewport");
  const paper = $("previewPaper");
  const pages = $("diplomaPages");
  const zoom = $("zoomDiploma");

  // Keep the print geometry in millimetres and scale the entire sheet together.
  new ResizeObserver(() => {
    if (viewport.clientWidth) paper.style.setProperty("--fit", viewport.clientWidth / paper.offsetWidth);
  }).observe(viewport);

  function showDiploma(index) {
    previewStudent.selectedIndex = index;
    paper.replaceChildren(pages.children[index].cloneNode(true));
    $("previewCount").textContent = (index + 1) + " z " + pages.childElementCount;
    $("prevDiploma").disabled = index === 0;
    $("nextDiploma").disabled = index === pages.childElementCount - 1;
  }

  function setZoom(enlarged) {
    viewport.classList.toggle("enlarged", enlarged);
    zoom.title = enlarged ? "Dopasuj do okna" : "Powiększ dyplom";
    zoom.setAttribute("aria-label", zoom.title);
    zoom.querySelector("use").setAttribute("href", "/assets/stoliki-icons.svg#" + (enlarged ? "Minimize" : "Maximize"));
    viewport.scrollTo(enlarged ? (paper.offsetWidth - viewport.clientWidth) / 2 : 0, 0);
  }

  zoom.onclick = () => setZoom(!viewport.classList.contains("enlarged"));
  previewStudent.onchange = () => showDiploma(previewStudent.selectedIndex);
  $("prevDiploma").onclick = () => showDiploma(previewStudent.selectedIndex - 1);
  $("nextDiploma").onclick = () => showDiploma(previewStudent.selectedIndex + 1);
  $("printFromPreview").onclick = () => window.print();
  $("closePreview").onclick = () => previewDialog.close();
  previewDialog.onclose = () => {
    paper.replaceChildren();
    previewStudent.replaceChildren();
    pages.replaceChildren();
    setZoom(false);
  };

  async function prepareDiplomas(rows, previewOnly) {
    const date = $("diplomaDate");
    if (!date.reportValidity()) return;
    const school = $("diplomaSchool").value.trim();
    const teacher = $("diplomaTeacher").value.trim();
    const location = diplomaLocation($("diplomaTown").value, date.valueAsDate);
    if (document.fullscreenElement) await document.exitFullscreen();
    const template = $("diplomaTemplate");
    pages.replaceChildren();
    const recipients = diplomaRecipients(rows);
    for (const {id, team, rank} of recipients) {
      const sheet = template.content.firstElementChild.cloneNode(true);
      if (!logoPreview.hidden) {
        const logo = new Image();
        logo.className = "award-logo";
        logo.alt = "Logo szkoły";
        logo.src = logoPreview.src;
        sheet.prepend(logo);
      }
      const schoolLabel = sheet.querySelector(".award-school");
      schoolLabel.textContent = school;
      if (school.length > 100) schoolLabel.classList.add("long-name");
      sheet.querySelector(".award-town-date").textContent = location;
      sheet.querySelector(".award-teacher").textContent = teacher;
      const name = names[id];
      if (/^Nr \d+$/.test(name)) {
        sheet.querySelector(".award-recipient").textContent = "otrzymuje gracz nr " + name.slice(3);
      } else {
        const label = sheet.querySelector(".award-name");
        label.textContent = name;
        if (name.length > 32) label.classList.add("long-name");
      }
      sheet.querySelector(".award-place strong").textContent = rank + ". miejsca";
      sheet.querySelector(".award-event").textContent =
        "w turnieju Taco Loco · " + (team === undefined ? "Klasyk" : "Liga taquerii");
      if (team !== undefined) {
        const group = sheet.querySelector(".award-team");
        group.hidden = false;
        group.dataset.team = team;
        group.textContent = "Drużyna: " + teams[team];
      }
      pages.append(sheet);
    }
    if (!logoPreview.hidden) {
      try {
        await Promise.all(Array.from(pages.querySelectorAll(".award-logo"), img => img.decode()));
      } catch {
        pages.replaceChildren();
        $("logoError").textContent = "Nie udało się przygotować logo do druku. Wybierz je ponownie lub usuń.";
        return;
      }
    }
    if (!scoreDialog.open || !pages.childElementCount) {
      pages.replaceChildren();
      return;
    }
    if (previewOnly) {
      previewStudent.replaceChildren(...recipients.map(({id}) => new Option(names[id], id)));
      showDiploma(0);
      previewDialog.showModal();
    } else {
      window.print();
    }
  }

  $("printScores").onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    window.print();
  };
  // Build from the original schedule, without navigating or resetting the clock.
  function preparePrintPages() {
    const pages = $("printPages");
    pages.replaceChildren();
    schedule.forEach((groups, index) => {
      const sheet = element("sheet");
      const heading = element("toolbar");
      const title = document.createElement("h2");
      title.textContent = roundTitle(index);
      heading.append(title, element("print-details",
        (isLeague() ? "Taco Loco · Liga taquerii" : "Stacje zadaniowe") +
        " · " + names.length + " uczniów · " + $("minutes").value + " min"));
      sheet.append(heading);
      if (isLeague()) {
        const key = $("teamLegend").cloneNode(true);
        key.removeAttribute("id");
        sheet.append(key);
      }
      const grid = element("boards");
      const {columns, rows} = gridFor(groups.length, 283, isLeague() ? 169 : 181);
      grid.style.setProperty("--columns", columns);
      grid.style.setProperty("--rows", rows);
      grid.append(...planFor(index).map(table));
      sheet.append(grid);
      pages.append(sheet);
      fitNames(grid);
    });
  }
  function preparePlayerCards() {
    const pages = $("playerPages");
    const league = isLeague();
    const columns = league ? ["Runda", "Stolik", "Zebrane karty"] :
      ["Runda", "Stolik", "Karty", "Miejsce", "Punkty"];
    pages.replaceChildren();
    playerTables(schedule).forEach((route, id) => {
      if (id % 4 === 0) pages.append(element("card-sheet"));
      const card = element("player-card");
      if (names[id].length > 32) card.classList.add("long-name");
      const head = element("card-heading");
      head.append(element("card-variant", league ? "Karta gracza · Liga taquerii" : "Karta gracza · Klasyk"));
      if (league) {
        const team = Math.floor(id / 4);
        card.dataset.team = team;
        head.append(element("card-team", (team + 1) + "ABCD"[id % 4] + " · " + teams[team]));
      } else {
        head.append(element("card-brand", "Stacje zadaniowe"));
      }
      const grid = document.createElement("table");
      const header = grid.createTHead().insertRow();
      for (const column of columns) {
        const th = document.createElement("th");
        th.textContent = column;
        header.append(th);
      }
      const body = grid.createTBody();
      route.forEach((table, i) => {
        const row = body.insertRow();
        row.insertCell().textContent = i + 1;
        row.insertCell().textContent = table;
        for (let j = 2; j < columns.length; j++) row.insertCell();
      });
      const footer = element("card-footer");
      footer.append(element("", "Klasa"), element("", league ? "Suma kart" : "Suma punktów"));
      card.append(head, element("card-name", names[id]), grid, footer);
      pages.lastElementChild.append(card);
    });
  }

  const options = $("printOptions");
  $("print").onclick = () => {
    $("printAll").textContent = schedule.length === 1 ? "Plan stolików" : "Wszystkie rundy (" + schedule.length + ")";
    $("printCurrent").hidden = schedule.length === 1;
    $("printCurrent").textContent = "Tylko runda " + (round + 1);
    $("printCards").textContent = "Karty graczy (" + names.length + ")";
    options.returnValue = "";
    options.showModal();
  };
  options.addEventListener("close", async () => {
    if (!["current", "all", "cards"].includes(options.returnValue)) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    if (options.returnValue === "cards") preparePlayerCards();
    if (options.returnValue === "current") {
      Array.from($("printPages").children).forEach((page, i) => { page.hidden = i !== round; });
    }
    window.print();
  });
  window.addEventListener("afterprint", () => {
    if (!previewDialog.open) pages.replaceChildren();
    $("playerPages").replaceChildren();
    for (const page of $("printPages").children) page.hidden = false;
  });
  $("edit").onclick = editSetup;
  function confirmScoreReset() {
    return !scores.some(cards => cards.some(n => n !== null)) ||
      confirm("Ta zmiana usunie wyniki i plan wszystkich rund. Kontynuować?");
  }
  async function editSetup() {
    if (!confirmScoreReset()) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    resetPlan();
    (isLeague() ? $("leagueSize") : input.value ? input : sizeInput).focus();
  }

  function resetPlan() {
    timer.reset();
    clock.hidden = true;
    schedule = [];
    scores = [];
    previewDialog.close();
    scoreDialog.close();
    options.close();
    entries.replaceChildren();
    standings.replaceChildren();
    action.onclick = null;
    previewButton.onclick = diplomas.onclick = null;
    clearLogo();
    for (const field of $("diplomaDetails").querySelectorAll("input")) field.value = "";
    $("diplomaPages").replaceChildren();
    $("scoreNote").textContent = "";
    $("printPages").replaceChildren();
    $("playerPages").replaceChildren();
    round = 0;
    document.body.classList.remove("drawn");
    $("actions").hidden = true;
    preview();
  }
  // Avoid restoring a class roster from the browser's back/forward cache.
  window.addEventListener("pagehide", () => {
    form.reset();
    manualSize = false;
    editedTeams = false;
    drawnRoster = null;
    resetPlan();
  });
  const full = $("fullscreen");
  full.hidden = !document.fullscreenEnabled;
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await $("plan").requestFullscreen();
    } catch {
      full.hidden = true;
    }
  };
  document.addEventListener("fullscreenchange", () => {
    const on = !!document.fullscreenElement;
    full.title = on ? "Opuść pełny ekran" : "Pełny ekran";
    full.setAttribute("aria-label", full.title);
    full.querySelector("use").setAttribute("href", "/assets/stoliki-icons.svg#" + (on ? "Minimize" : "Maximize"));
  });
  new ResizeObserver(layout).observe(board);
  preview();
  form.removeAttribute("inert");
}
