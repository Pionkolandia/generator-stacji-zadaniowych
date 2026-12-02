const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function setup() {
  const elements = new Map();
  const document = { activeElement: null };
  function element() {
    const classes = new Set();
    return { children: [], dataset: {}, attributes: {}, value: "", handlers: {},
      classList: { toggle(k, on) { on ? classes.add(k) : classes.delete(k); }, contains: k => classes.has(k) },
      replaceChildren(...children) { this.children = children; },
      append(child) { this.children.push(child); },
      setAttribute(k, v) { this.attributes[k] = v; },
      addEventListener(k, fn) { this.handlers[k] = fn; },
      contains(node) { return this.children.includes(node); },
      focus() { document.activeElement = this; }
    };
  }
  document.createElement = element;
  document.getElementById = id => {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  };
  document.querySelector = document.getElementById;
  const context = vm.createContext({ document, Intl, SchoolMap: { update() {} } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../schools.js"), "utf8")
    .replace("init().catch(showLoadError);", ""), context);
  vm.runInContext(`schools = Array.from({ length: 903 }, (_, i) => ({
    number: String(i + 1), name: 'Szkola ' + (i + 1),
    variants: [{ name: 'Szkola ' + (i + 1), city: 'Test', province: i < 40 ? 'test' : 'inne' }]
  })); applyFilters();`, context);
  return { context, elements, document };
}

test("100 rows per page and ten numbered buttons for 903 schools", () => {
  const { elements } = setup();
  assert.equal(elements.get("schoolsTableBody").children.length, 100);
  const buttons = elements.get("schoolsPagination").children;
  assert.equal(buttons.length, 10);
  assert.equal(buttons[0].attributes["aria-current"], "page");
  assert.equal(elements.get("schoolsPageInfo").textContent, "Wyświetlane 1–100 z 903");
});

test("direct page selection preserves focus and handles last page", () => {
  const { elements, document, context } = setup();
  const nav = elements.get("schoolsPagination");
  nav.children[9].focus();
  nav.children[9].handlers.click();
  assert.equal(elements.get("schoolsTableBody").children.length, 3);
  assert.equal(elements.get("schoolsPageInfo").textContent, "Wyświetlane 901–903 z 903");
  assert.equal(document.activeElement, nav.children[9]);
  assert.equal(nav.children[9].attributes["aria-current"], "page");
  vm.runInContext("changePage(11)", context);
  assert.equal(vm.runInContext("currentPage", context), 10);
  nav.children[1].handlers.click();
  assert.equal(elements.get("schoolsPageInfo").textContent, "Wyświetlane 101–200 z 903");
});

test("filtering clamps page and hides navigation for short or empty results", () => {
  const { elements, context } = setup();
  vm.runInContext("changePage(10)", context);
  elements.get("provinceFilter").value = "test";
  vm.runInContext("applyFilters()", context);
  assert.equal(elements.get("schoolsTableBody").children.length, 40);
  assert.equal(vm.runInContext("currentPage", context), 1);
  assert.equal(elements.get("schoolsPagination").classList.contains("hidden"), true);
  elements.get("schoolSearch").value = "no-match";
  vm.runInContext("applyFilters()", context);
  assert.equal(elements.get("schoolsTableBody").children.length, 0);
  assert.equal(elements.get("schoolsEmpty").classList.contains("hidden"), false);
});

test("pagination appears above the table and release copies match", () => {
  const html = fs.readFileSync(path.join(__dirname, "../szkoly.html"), "utf8");
  assert.ok(html.indexOf('id="schoolsPagination"') < html.indexOf('class="schools-table-wrap"'));
  assert.equal(html.includes('id="schoolsPrevPage"'), false);
  for (const file of ["schools.js", "schools.css", "szkoly.html"]) {
    assert.equal(fs.readFileSync(path.join(__dirname, "..", file), "utf8"),
      fs.readFileSync(path.join(__dirname, "../public", file), "utf8"));
  }
});

test("map is always visible above school filters without view tabs", () => {
  const html = fs.readFileSync(path.join(__dirname, "../szkoly.html"), "utf8");
  const mapTag = html.match(/<section[^>]*id="schoolsMapPanel"[^>]*>/)?.[0];
  assert.ok(mapTag);
  assert.equal(/\bhidden\b/.test(mapTag), false);
  assert.ok(html.indexOf('id="schoolsMapPanel"') < html.indexOf('id="schoolsFilters"'));
  assert.equal(/role="tab(list|panel)?"/.test(html), false);
  assert.equal(html.includes('id="provinceChart"'), false);
  const source = fs.readFileSync(path.join(__dirname, "../schools.js"), "utf8");
  assert.match(source, /async function init\(\)\s*\{\s*bindEvents\(\);\s*SchoolMap.load\(\);/);
  assert.equal(source.includes("initializeViews"), false);
});
