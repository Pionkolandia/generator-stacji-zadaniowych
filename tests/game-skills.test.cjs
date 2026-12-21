const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const { profiles, skills, buildIndex, rankGames } = require("../game-skills.js");
const root = path.join(__dirname, "..");
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(root, "game-catalog.js"), "utf8"), { window });
const games = buildIndex(window.STATION_GAME_CATALOG);

test("each official game has a task, a complete rating profile and its own cover", () => {
  assert.deepEqual(Object.keys(profiles).sort(), Array.from(games, game => game.title).sort());
  for (const {title, scores, task, image} of games) {
    assert.ok(task && Object.values(scores).includes(100), title);
    assert.ok(fs.existsSync(path.join(root, "public", image)), title);
    for (const [key, rating] of Object.entries(scores)) {
      assert.ok(skills[key] && [25, 50, 75, 100].includes(rating), title);
    }
  }
});

test("each skill returns all and only matches, strongest first, with Polish title tie breaks", () => {
  const order = Array.from(games, game => game.title);
  for (const key of Object.keys(skills)) {
    const matches = rankGames(games, key, "");
    assert.ok(matches.length);
    assert.equal(matches.length, games.filter(game => game.scores[key]).length);
    matches.forEach((game, i) => {
      assert.ok(game.scores[key] > 0);
      if (!i) return;
      const previous = matches[i - 1];
      assert.ok(previous.scores[key] > game.scores[key] ||
        (previous.scores[key] === game.scores[key] && previous.title.localeCompare(game.title, "pl") < 0));
    });
  }
  assert.deepEqual(Array.from(games, game => game.title), order);
});

test("title search handles aliases and Polish letters, combined with a skill", () => {
  const titles = (key, search) => Array.from(rankGames(games, key, search), game => game.title);
  assert.deepEqual(titles("", "Trucky 3"), ["3 Traki"]);
  assert.deepEqual(titles("", "MALE swinki"), ["Trzy Małe Świnki"]);
  assert.deepEqual(titles("count", "iq"), ["IQ Digits"]);
  assert.deepEqual(titles("strategy", "iq digits"), []);
});

test("the published search page, catalog, and profiles are in sync", () => {
  for (const file of ["gry.html", "gry.css", "gry.js", "game-skills.js", "game-catalog.js", "konto.html", "index.html"]) {
    assert.deepEqual(fs.readFileSync(path.join(root, file)), fs.readFileSync(path.join(root, "public", file)), file);
  }
  const icons = fs.readFileSync(path.join(root, "public/assets/skills-icons.svg"), "utf8");
  for (const [, icon] of Object.values(skills)) assert.ok(icons.includes('id="' + icon + '"'));
});
