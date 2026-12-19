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

function teamScore(cards, team) {
  const values = cards.slice(team * 4, team * 4 + 4);
  if (values.length !== 4 || !values.every(n => Number.isInteger(n) && n >= 0 && n <= 70)) return null;
  return values.reduce((sum, n) => sum + n, 0);
}

function leagueStandings(scores) {
  const rows = Array.from({length: scores[0].length / 4}, (_, team) => ({
    team, rounds: scores.map(cards => teamScore(cards, team))
  }));
  const complete = scores.map((_, i) => rows.every(row => row.rounds[i] !== null));
  for (const row of rows) {
    row.total = row.rounds.reduce((sum, n, i) => complete[i] ? sum + n : sum, 0);
  }
  rows.sort((a, b) => a.total - b.total);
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
  module.exports = {parseNames, numberedClass, formatTime, roundTimer, groupSizes, drawRounds, leagueRounds, teamMembers, teamScore, leagueStandings, gridFor, seats, wideSeats};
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
  for (let n = 16; n <= teams.length * 4; n += 4) {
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

  function table(group, index) {
    const region = element("table");
    region.setAttribute("role", "group");
    region.setAttribute("aria-label", "Stolik " + (index + 1));
    const league = isLeague();
    const wide = league || group.some(name => name.length > 7);
    const positions = league ? leagueSeats : (wide ? wideSeats : seats)[group.length];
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
        chair.textContent = (team + 1) + "ABCD"[i];
        chair.setAttribute("aria-label", teams[team] + ", gracz " + "ABCD"[i]);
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
      const error = roster.length && roster.length !== leagueSize() ? "Dopasuj liczbę uczniów do listy lub popraw listę." :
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
      $("notice").textContent = empty ? "" : teams[invalid] + ": " +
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
    $("scores").hidden = !isLeague();
    $("next").textContent = schedule.length === 1 ? "Losuj ponownie" :
      round + 1 < schedule.length ? "Następna runda" : isLeague() ? "Klasyfikacja" : "Nowa sesja";
    clock.hidden = false;
    timer.reset($("minutes").valueAsNumber * 60000);
    show(planFor(index), roundTitle(index));
    toggle.focus({preventScroll: true});
    window.scrollTo(0, 0);
  }

  function draw() {
    if (isLeague() && wholeClass()) names = shuffled(names);
    schedule = isLeague() ? leagueRounds(Number($("leagueRounds").value), teamCount()) : drawRounds(names.length, capacity(), rounds());
    scores = isLeague() ? schedule.map(() => Array(names.length).fill(null)) : [];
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
    } else {
      const fields = teamInputs.slice(0, teamCount());
      const clear = fields.some(field => field.value.trim());
      fields.forEach((field, i) => { field.value = clear ? "" : example.slice(i * 4, i * 4 + 4).join("\n"); });
    }
    preview();
  };
  $("clear").onclick = () => { manualSize = false; input.value = ""; preview(); input.focus(); };
  $("previous").onclick = () => showRound(round - 1);
  $("next").onclick = () => {
    if (schedule.length === 1) draw();
    else if (round + 1 < schedule.length) showRound(round + 1);
    else if (isLeague()) openScores(scores.length);
    else editSetup();
  };

  // Scores use the same team-major player IDs as the seating plan, not names
  // or seat numbers, which may repeat or change between rounds.
  let scores = [];
  const scoreDialog = $("scoreDialog");
  const entries = $("scoreEntries");
  const standings = $("standings");
  const action = $("scoreAction");
  $("scores").onclick = () => openScores(round);
  $("closeScores").onclick = () => scoreDialog.close();

  function openScores(index) {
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
    entries.replaceChildren();
    standings.replaceChildren();
    if (ranking) showStandings();
    else showScores(index);
    if (!scoreDialog.open) scoreDialog.showModal();
    scoreDialog.scrollTop = 0;
    tabs.children[index].focus({preventScroll: true});
  }

  function showScores(index) {
    const cards = scores[index];
    $("scoreTitle").textContent = "Zebrane karty · Runda " + (index + 1);
    action.textContent = "Pokaż klasyfikację";
    action.onclick = () => openScores(scores.length);
    function update(team, sum) {
      sum.textContent = teamScore(cards, team) ?? "–";
      const missing = cards.filter(n => n === null).length;
      $("scoreNote").textContent = missing ? "Liczba kart na gracza: 0–70. Brakujące wyniki: " + missing + " z " + cards.length + "." :
        "Wszystkie wyniki tej rundy wliczono do klasyfikacji.";
    }
    for (let team = 0; team < teamCount(); team++) {
      const row = element("score-row");
      row.dataset.team = team;
      const sum = element("score-sum");
      row.append(element("team-title", (team + 1) + ". " + teams[team]));
      for (let letter = 0; letter < 4; letter++) {
        const id = team * 4 + letter;
        const label = document.createElement("label");
        label.textContent = "ABCD"[letter] + " · " + names[id];
        const field = document.createElement("input");
        field.type = "number";
        field.inputMode = "numeric";
        field.autocomplete = "off";
        field.min = 0;
        field.max = 70;
        field.placeholder = "–";
        field.value = cards[id] ?? "";
        field.setAttribute("aria-label", teams[team] + ", " + label.textContent + ", liczba kart");
        field.oninput = () => {
          cards[id] = field.validity.valid && field.value !== "" ? field.valueAsNumber : null;
          update(team, sum);
        };
        label.append(field);
        row.append(label);
      }
      update(team, sum);
      row.append(sum);
      entries.append(row);
    }
  }

  function showStandings() {
    const {rows, complete} = leagueStandings(scores);
    const missing = complete.indexOf(false);
    const counted = complete.filter(Boolean).length;
    const winners = rows.filter(row => row.rank === 1).map(row => teams[row.team]);
    $("scoreTitle").textContent = missing < 0 ? "Klasyfikacja końcowa" : "Klasyfikacja drużyn";
    $("scoreNote").textContent = missing < 0 ?
      (winners.length > 1 ? "Wspólne zwycięstwo: " : "Zwycięstwo: ") + winners.join(", ") :
      "Pełne rundy: " + counted + " z " + scores.length + ". Niepełne rundy nie wliczają się do sumy.";
    const table = document.createElement("table");
    const head = table.createTHead().insertRow();
    for (const text of ["M.", "Drużyna", ...scores.map((_, i) => "R" + (i+1)), "Suma"]) {
      const th = document.createElement("th");
      th.textContent = text;
      head.append(th);
    }
    const body = table.createTBody();
    for (const {team, rounds, total, rank} of rows) {
      const row = body.insertRow();
      row.dataset.team = team;
      if (counted && rank === 1) row.className = "leader";
      row.insertCell().textContent = counted ? rank : "–";
      row.insertCell().append(element("team-title", teams[team]));
      rounds.forEach((n, i) => { row.insertCell().textContent = complete[i] ? n : "–"; });
      row.insertCell().textContent = counted ? total : "–";
    }
    standings.append(table, element("score-rule", "Wygrywa najmniejsza suma kart. Remis oznacza wspólne miejsce."));
    $("printScores").hidden = !counted;
    if (missing >= 0) {
      action.textContent = "Uzupełnij rundę " + (missing + 1);
      action.onclick = () => openScores(missing);
    } else {
      action.textContent = "Nowa sesja";
      action.onclick = editSetup;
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
  const options = $("printOptions");
  $("print").onclick = () => {
    if (schedule.length === 1) return window.print();
    $("printAll").textContent = "Wszystkie rundy (" + schedule.length + ")";
    $("printCurrent").textContent = "Tylko runda " + (round + 1);
    options.returnValue = "";
    options.showModal();
  };
  options.addEventListener("close", async () => {
    if (!["current", "all"].includes(options.returnValue)) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    if (options.returnValue === "current") {
      Array.from($("printPages").children).forEach((page, i) => { page.hidden = i !== round; });
    }
    window.print();
  });
  window.addEventListener("afterprint", () => {
    for (const page of $("printPages").children) page.hidden = false;
  });
  $("edit").onclick = editSetup;
  async function editSetup() {
    if (scores.some(cards => cards.some(n => n !== null)) &&
        !confirm("Powrót do ustawień usunie wyniki i plan wszystkich rund. Kontynuować?")) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    resetPlan();
    (isLeague() ? $("leagueSize") : input.value ? input : sizeInput).focus();
  }

  function resetPlan() {
    timer.reset();
    clock.hidden = true;
    schedule = [];
    scores = [];
    scoreDialog.close();
    options.close();
    entries.replaceChildren();
    standings.replaceChildren();
    action.onclick = null;
    $("scoreNote").textContent = "";
    $("printPages").replaceChildren();
    round = 0;
    document.body.classList.remove("drawn");
    $("actions").hidden = true;
    preview();
  }
  // Avoid restoring a class roster from the browser's back/forward cache.
  window.addEventListener("pagehide", () => {
    form.reset();
    manualSize = false;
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
