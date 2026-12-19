const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {parseNames, numberedClass, formatTime, roundTimer, groupSizes, drawTables, gridFor, seats, wideSeats} = require("../stoliki.js");

test("numbered classes include exactly the requested student numbers", () => {
  assert.deepEqual(numberedClass(3), ["Nr 1", "Nr 2", "Nr 3"]);
  assert.equal(numberedClass(60).at(-1), "Nr 60");
  for (const n of [NaN, 0, 1, 2.5, 61]) assert.deepEqual(numberedClass(n), []);
});

test("round clock uses elapsed time, keeps partial seconds on pause and resets between rounds", t => {
  let now = 1000000, tick, display;
  t.mock.method(Date, "now", () => now);
  t.mock.method(global, "setInterval", callback => { tick = callback; return 1; });
  t.mock.method(global, "clearInterval", () => { tick = null; });
  const timer = roundTimer((ms, state) => { display = [formatTime(ms), state]; });
  timer.reset(900000);
  assert.deepEqual(display, ["15:00", "ready"]);
  timer.toggle();
  now += 61250;
  tick();
  assert.deepEqual(display, ["13:59", "running"]);
  timer.toggle();
  now += 900000;
  assert.equal(tick, null);
  assert.deepEqual(display, ["13:59", "paused"]);
  timer.toggle();
  now += 750;
  tick();
  assert.deepEqual(display, ["13:58", "running"]);
  now += 840000;
  tick();
  assert.deepEqual(display, ["00:00", "done"]);
  assert.equal(tick, null);
  timer.toggle();
  assert.deepEqual(display, ["15:00", "running"]);
  timer.reset(300000);
  assert.deepEqual(display, ["05:00", "ready"]);
  assert.equal(tick, null);
});

test("pasted list keeps full names, accents and duplicate entries", () => {
  assert.deepEqual(parseNames("1. Jan Żak\r\n2)\tAnna  Nowak\n\n3\tJan Żak; Ola, Igor"),
    ["Jan Żak", "Anna Nowak", "Jan Żak", "Ola", "Igor"]);
});

test("every student gets one chair; tables are balanced across rounds", () => {
  for (let count = 2; count <= 60; count++) {
    for (let limit = 2; limit <= 6; limit++) {
      if (limit === 2 && count % 2) continue;
      const names = Array(count).fill("Ola");
      const first = drawTables(names, limit);
      const next = drawTables(names, limit, first);
      const sizes = groupSizes(count, limit);
      assert.ok(Math.max(...sizes) <= limit && Math.min(...sizes) >= 2);
      assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
      for (const round of [first, next]) {
        assert.deepEqual(round.map(group => group.length), sizes);
        assert.deepEqual(round.flat().sort((a,b) => a-b), names.map((_,i) => i));
        for (const size of sizes) {
          for (const layout of [seats, wideSeats]) assert.equal(new Set(layout[size]).size, size);
        }
      }
      for (const group of first) {
        const destinations = group.map(id => next.findIndex(table => table.includes(id)));
        assert.equal(new Set(destinations).size, Math.min(group.length, next.length));
      }
    }
  }
});

test("class tournament fits six tables in a 3 by 2 plan on A4", () => {
  assert.deepEqual(groupSizes(24, 4), [4,4,4,4,4,4]);
  assert.deepEqual(groupSizes(25, 4), [4,4,4,4,3,3,3]);
  assert.deepEqual(gridFor(6, 283, 181), {columns: 3, rows: 2});
});

test("home link and published seating files are in sync", () => {
  const root = path.join(__dirname, "..");
  const read = file => fs.readFileSync(path.join(root, file), "utf8");
  assert.match(read("public/index.html"), /href="\/stoliki"/);
  for (const file of ["index.html", "stoliki.html", "stoliki.js", "stoliki.css"]) {
    assert.equal(read(file), read("public/" + file));
  }
});
