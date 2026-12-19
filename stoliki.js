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

function groupSizes(count, limit) {
  const tables = Math.ceil(count / limit);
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

function drawTables(names, limit, previous = []) {
  // Deal each previous table across distinct new tables before reusing a table.
  const ids = previous.length ? shuffled(previous).flatMap(shuffled) : shuffled(names.map((_, i) => i));
  const groups = groupSizes(names.length, limit).map(() => []);
  ids.forEach((id, i) => groups[i % groups.length].push(id));
  return groups.map(shuffled);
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
  module.exports = {parseNames, numberedClass, formatTime, roundTimer, groupSizes, drawTables, gridFor, seats, wideSeats};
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
  let names = [], groups = [], round = 0;
  const capacity = () => Number(form.elements.capacity.value);
  const plural = (n, few, many) => n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;

  function element(className, text) {
    const el = document.createElement("div");
    el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function table(group, index) {
    const region = element("table");
    region.setAttribute("role", "group");
    region.setAttribute("aria-label", "Stolik " + (index + 1));
    const wide = group.some(name => name.length > 7);
    const scene = element(wide ? "scene wide" : "scene");
    const desk = element("desk", "Stolik");
    const number = document.createElement("b");
    number.textContent = index + 1;
    desk.append(number);
    scene.append(desk);
    group.forEach((name, i) => {
      const place = element((wide ? wideSeats : seats)[group.length][i]);
      place.append(element("chair"), element("name", name));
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
    // Keep the text proportional to each desk even when printing or resizing.
    let labels = Array.from(board.querySelectorAll(".name"));
    for (const el of labels) el.style.overflowWrap = "normal";
    const height = board.querySelector(".scene").getBoundingClientRect().height;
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
    board.replaceChildren(...plan.map(table));
    const print = gridFor(count, 283, 181);
    board.style.setProperty("--print-columns", print.columns);
    board.style.setProperty("--print-rows", print.rows);
    layout();
  }

  function preview() {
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
      capacity() === 2 && names.length % 2 ? "Przy nieparzystej liczbie uczniów wybierz co najmniej 3 miejsca." : "";
    $("notice").textContent = error;
    if (error) {
      show([], "Plan stolików");
      $("stats").textContent = error;
      return false;
    }
    const list = names.length ? names.slice() : sample.slice();
    const plan = groupSizes(list.length, capacity()).map(size => list.splice(0, size));
    show(plan, names.length ? "Podgląd przed losowaniem" : "Przykładowy układ");
    if (new Set(names).size < names.length) {
      $("notice").textContent = "Niektóre imiona się powtarzają. Każdy wpis to osobne miejsce. Możesz dopisać inicjały nazwisk.";
    }
    return names.length > 0;
  }

  function draw() {
    groups = drawTables(names, capacity(), groups);
    round++;
    document.body.classList.add("drawn");
    $("actions").hidden = false;
    clock.hidden = false;
    timer.reset($("minutes").valueAsNumber * 60000);
    show(groups.map(group => group.map(id => names[id])), "Runda " + round);
    $("again").focus({preventScroll: true});
    window.scrollTo(0, 0);
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const valid = preview();
    if (!names.length) $("notice").textContent = "Podaj liczbę uczniów lub wklej listę.";
    if (!valid) {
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
  $("clear").onclick = () => { manualSize = false; input.value = ""; preview(); input.focus(); };
  $("again").onclick = draw;
  $("print").onclick = () => window.print();
  $("edit").onclick = async () => {
    timer.reset();
    clock.hidden = true;
    if (document.fullscreenElement) await document.exitFullscreen();
    groups = [];
    round = 0;
    document.body.classList.remove("drawn");
    $("actions").hidden = true;
    preview();
    (input.value ? input : sizeInput).focus();
  };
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
