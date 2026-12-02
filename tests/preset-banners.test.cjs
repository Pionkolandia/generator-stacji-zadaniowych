const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");

test("preset buttons use matching banners and retain selection handlers", () => {
  const source = fs.readFileSync(path.join(root, "app.js"), "utf8");
  const grid = {};
  const selected = [];
  const buttons = ["junior", "ekspert", "master"].map(id => ({
    dataset: { preset: id },
    addEventListener(event, handler) { this[event] = handler; }
  }));
  const context = vm.createContext({
    $: () => grid, document: { querySelectorAll: () => buttons },
    escapeHTML: value => value, applyPreset: id => selected.push(id)
  });
  vm.runInContext(source.slice(source.indexOf("const PRESETS ="), source.indexOf("const state ="))
    + source.slice(source.indexOf("function renderPresets()"), source.indexOf("function setActivePreset("))
    + "renderPresets();", context);
  for (const [index, name] of ["Junior", "Ekspert", "Master"].entries()) {
    const file = ["junior", "expert", "master"][index];
    assert.ok(grid.innerHTML.includes(`src="/assets/preset-banners/${file}.jpg"`));
    assert.ok(grid.innerHTML.includes(`alt="Zestaw ${name}"`));
    assert.ok(fs.existsSync(path.join(root, `public/assets/preset-banners/${file}.jpg`)));
    buttons[index].click();
  }
  assert.deepEqual(selected, ["junior", "ekspert", "master"]);
  assert.equal((grid.innerHTML.match(/aria-pressed="false"/g) || []).length, 3);
  for (const file of ["app.js", "styles.css", "index.html"]) {
    assert.equal(fs.readFileSync(path.join(root, file), "utf8"), fs.readFileSync(path.join(root, "public", file), "utf8"));
  }
});
