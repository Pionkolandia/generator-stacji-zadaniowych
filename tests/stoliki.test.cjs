const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {parseNames, numberedClass, formatTime, roundTimer, groupSizes, drawRounds, leagueRounds, playerTables, teamMembers, leagueStandings, classicTable, classicStandings, diplomaRecipients, diplomaLocation, gridFor, seats, wideSeats} = require("../stoliki.js");

test("diplomas use the selected Polish calendar date and allow either field to be blank", () => {
  const date = new Date("2027-05-14T00:00:00.000Z");
  assert.equal(diplomaLocation("  Toruń ", date), "Toruń, 14 maja 2027 r.");
  assert.equal(diplomaLocation("", date), "14 maja 2027 r.");
  assert.equal(diplomaLocation("Toruń", null), "Toruń");
  assert.equal(diplomaLocation(" ", null), "");
});

test("Klasyk diplomas keep individual ranks after ties and corrections", () => {
  const cards = [5,0,0,2];
  const awards = () => diplomaRecipients(classicStandings([[[0,1,2,3]]], [cards]).rows);
  assert.deepEqual(awards(), [{id:1,rank:1},{id:2,rank:1},{id:3,rank:3},{id:0,rank:4}]);
  cards[1] = 4;
  assert.deepEqual(awards(), [{id:2,rank:1},{id:3,rank:2},{id:1,rank:3},{id:0,rank:4}]);
});

test("Liga awards one diploma per student with the team's actual shared rank", () => {
  const {rows} = leagueStandings([[3,2,4,0, 0,1,2,1, 1,1,1,1]]);
  const awards = diplomaRecipients(rows);
  assert.equal(awards.length, 12);
  assert.deepEqual(awards.map(a => a.id), [4,5,6,7,8,9,10,11,0,1,2,3]);
  for (const {id, team, rank} of awards) {
    assert.equal(team, Math.floor(id / 4));
    assert.equal(rank, team === 0 ? 3 : 1);
  }
});

test("player cards follow original IDs and one-based tables throughout the draw", () => {
  for (const schedule of [drawRounds(11, 4, 3), drawRounds(5, 5, 1), leagueRounds(4), leagueRounds(3, 15)]) {
    const cards = playerTables(schedule);
    assert.equal(cards.length, schedule[0].flat().length);
    cards.forEach((tables, id) => {
      assert.equal(tables.length, schedule.length);
      tables.forEach((table, i) => assert.ok(schedule[i][table - 1].includes(id)));
    });
  }
});

test("leagues of 8 or 12 use four tables with no teammates or repeated opponents", () => {
  for (const teams of [2,3]) {
    const plan = leagueRounds(4, teams);
    const pairs = new Set();
    for (const [i, tables] of plan.entries()) {
      assert.equal(tables.length, 4);
      assert.deepEqual(tables.flat().sort((a,b) => a-b), Array.from({length: teams * 4}, (_, id) => id));
      for (const group of tables) {
        assert.equal(group.length, teams);
        assert.equal(new Set(group.map(id => Math.floor(id / 4))).size, teams);
        for (const a of group) for (const b of group) {
          if (a >= b) continue;
          assert.ok(!pairs.has(a + ":" + b));
          pairs.add(a + ":" + b);
        }
      }
      if (i > 0) assert.deepEqual(leagueRounds(i+1, teams), plan.slice(0, i+1));
    }
    for (const route of playerTables(plan)) assert.equal(new Set(route).size, 4);
  }
});

test("Klasyk assigns points at the player's actual table and shares the better place on ties", () => {
  const results = classicTable([2,0,1,3], [3,0,0,5]);
  assert.deepEqual(results.map(r => [r.id, r.place, r.points]), [[2,1,5],[0,3,2],[1,1,5],[3,4,1]]);
  assert.deepEqual(classicTable([0,1,2], [0,1,2]).map(r => r.points), [5,3,1]);
  assert.deepEqual(classicTable([0,1,2,3,4], [1,2,3,4,5]).map(r => r.points), [5,3,2,1,1]);
  for (const invalid of [-1, null, 71, 0.1, NaN]) {
    assert.equal(classicTable([2,0,1], [1,invalid,0]), null);
  }
});

test("Klasyk tracks students across moving tables, recalculates edits and ignores partial rounds", () => {
  const schedule = [[[0,1,2],[3,4,5]], [[2,4,0],[1,3,5]]];
  const cards = [[0,2,5,0,2,5], [2,3,0,1,4,null]];
  const results = () => classicStandings(schedule, cards);
  assert.deepEqual(results().complete, [true,false]);
  assert.deepEqual(results().rows.map(r => r.total), [5,5,3,3,1,1]);
  cards[1][5] = 4;
  assert.deepEqual(results().rows.map(r => [r.id,r.total,r.rank]), [[3,10,1],[0,8,2],[1,6,3],[2,6,3],[4,4,5],[5,2,6]]);
  assert.deepEqual(results().rows[0].details[1], {table:2, cards:1, place:1});
  cards[0][3] = 6;
  assert.equal(results().rows[0].id, 0);
});

test("leagues of at least 16 seat four different teams at each table", () => {
  for (let size = 4; size <= 15; size++) {
    const plan = leagueRounds(4, size);
    assert.deepEqual(leagueRounds(2, size), plan.slice(0, 2));
    assert.deepEqual(leagueRounds(3, size), plan.slice(0, 3));
    for (const [round, tables] of plan.entries()) {
      assert.equal(tables.length, size);
      assert.deepEqual(tables.flat().sort((a,b) => a-b), Array.from({length: size * 4}, (_, i) => i));
      for (const [index, group] of tables.entries()) {
        assert.equal(new Set(group.map(id => Math.floor(id / 4))).size, 4);
        assert.deepEqual(group.map(id => id % 4), [0,1,2,3]);
        if (round && size > 4) group.forEach((id, letter) => {
          assert.equal(id, plan[round - 1][(index + size - letter) % size][letter]);
        });
      }
    }
  }
});

test("only complete rounds count; zero is a score, fewest cards wins and ties share rank", () => {
  const first = [0,0,0,0, 1,1,0,0, 2,0,0,0, 1,1,1,1];
  const second = [2,0,0,0, 0,0,0,0, 0,0,0,0, 1,1,1,1];
  const result = () => leagueStandings([first, second]);
  assert.deepEqual(result().rows.map(r => [r.total, r.rank]), [[2,1],[2,1],[2,1],[8,4]]);
  for (const invalid of [null, NaN, -1, 0.1, 71]) {
    first[0] = invalid;
    assert.deepEqual(result().complete, [false,true]);
    assert.deepEqual(result().rows.map(r => r.total), [0,0,2,4]);
  }
  first[0] = 70;
  assert.deepEqual(result().rows.map(r => r.team), [1,2,3,0]);
  assert.equal(result().rows.at(-1).total, 72);
});

test("Liga taquerii preserves roster order and follows the tournament diagram", () => {
  assert.deepEqual(teamMembers("A. Łucja\nB: Marek\nC) Jan Nowak\nD. Anna"), ["Łucja", "Marek", "Jan Nowak", "Anna"]);
  const plan = leagueRounds(4);
  assert.deepEqual(leagueRounds(2), plan.slice(0, 2));
  assert.equal(plan.length, 4);
  assert.deepEqual(plan[0][0], [0, 21, 14, 11]);
  for (const [round, tables] of plan.entries()) {
    assert.equal(tables.length, 6);
    assert.deepEqual(tables.flat().sort((a,b) => a-b), Array.from({length: 24}, (_, i) => i));
    for (const [index, group] of tables.entries()) {
      assert.equal(new Set(group.map(id => Math.floor(id / 4))).size, 4);
      assert.deepEqual(group.map(id => id % 4), [0,1,2,3]);
      if (round > 0) group.forEach((id, letter) => {
        assert.equal(id, plan[round - 1][(index + 6 - letter) % 6][letter]);
      });
    }
  }
});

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

test("one chair per student, balanced tables and no repeated pairs across all rounds", () => {
  for (let count = 2; count <= 60; count++) {
    for (let limit = 2; limit <= 6; limit++) {
      for (const rounds of [1, 2, 3]) {
        const plan = drawRounds(count, limit, rounds);
        if ((limit === 2 && count % 2) || (rounds > 1 && [2, 3, 5].includes(count))) {
          assert.deepEqual(plan, []);
          continue;
        }
        assert.equal(plan.length, rounds);
        const pairs = new Set();
        for (const round of plan) {
          const sizes = round.map(group => group.length);
          assert.ok(Math.max(...sizes) <= limit && Math.min(...sizes) >= 2);
          assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
          assert.deepEqual(round.flat().sort((a,b) => a-b), Array.from({length: count}, (_, i) => i));
          for (const group of round) {
            for (const layout of [seats, wideSeats]) assert.equal(new Set(layout[group.length]).size, group.length);
            for (const a of group) for (const b of group) {
              if (a >= b) continue;
              const pair = a + ":" + b;
              assert.ok(!pairs.has(pair), "Repeated pair " + pair + " in class of " + count);
              pairs.add(pair);
            }
          }
        }
      }
    }
  }
});

test("class tournament fits six tables in a 3 by 2 plan on A4", () => {
  assert.deepEqual(groupSizes(24, 4), [4,4,4,4,4,4]);
  assert.deepEqual(groupSizes(25, 4), [4,4,4,4,3,3,3]);
  assert.deepEqual(groupSizes(24, 4, 3), [4,4,4,4,4,4]);
  assert.deepEqual(groupSizes(12, 4, 3), [3,3,3,3]);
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
