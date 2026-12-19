const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {parseNames, groupSizes, drawTables, gridFor, seats, wideSeats} = require("../stoliki.js");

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
