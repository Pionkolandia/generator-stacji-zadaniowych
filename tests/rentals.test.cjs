const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const model = require("../rental-model.js");
const data = require("../rentals-data.json");
const keys = ["junior", "expert", "master"];

function calendar() {
  const rows = [["DATA", "ZESTAW JUNIOR", "ZESTAW EKSPERT", "ZESTAW MASTER"]];
  data.terms.forEach(term => {
    for (let i = 0; i < 7; i++) rows.push([i === 0 ? term.term : "", ...keys.map(k => i < term[k] ? "Placówka testowa" : "")]);
    rows.push([]);
  });
  return rows;
}

test("12 turnusow: 220/252, piaty 21/21, przyszle 22 miejsca", () => {
  const result = model.validateData(data);
  assert.equal(result.terms.reduce((s, t) => s + model.occupancy(t).reserved, 0), 220);
  assert.deepEqual(model.occupancy(result.terms[4]), { reserved: 21, free: 0, percent: 100 });
  assert.equal(result.terms.filter(t => model.termDates(t.term).end >= "2026-12-02")
    .reduce((s, t) => s + model.occupancy(t).free, 0), 22);
  assert.deepEqual(model.parseCalendarRows(calendar()), result.terms);
});

test("daty z roznymi myslnikami, bialymi znakami i puste wiersze", () => {
  const rows = calendar();
  rows[1][0] = "\n31.08 – 18.09.2026 ";
  rows[9][0] = "21.09—09.10.2026";
  rows.push(["", "  ", "\n", null]);
  assert.deepEqual(model.parseCalendarRows(rows), data.terms);
});

test("bledne kolumny, nadmiar rezerwacji i brak turnusu nie sa publikowane", () => {
  const swapped = calendar();
  swapped[0] = ["DATA", "MASTER", "JUNIOR", "EKSPERT"];
  assert.throws(() => model.parseCalendarRows(swapped), /kolumny/);
  const excess = calendar();
  excess.splice(16, 0, ["", "Dodatkowa placówka"]);
  assert.throws(() => model.parseCalendarRows(excess), /0–7/);
  assert.throws(() => model.validateData({ ...data, terms: data.terms.slice(0, 11) }), /12/);
});

test("nieprawidlowe liczby, daty i powtorzone turnusy sa odrzucane", () => {
  for (const value of [-1, 8, 1.5, null, "7", NaN]) {
    const changed = structuredClone(data);
    changed.terms[0].junior = value;
    assert.throws(() => model.validateData(changed));
  }
  const repeated = structuredClone(data);
  repeated.terms[1] = repeated.terms[0];
  assert.throws(() => model.validateData(repeated), /nakładają/);
  const badDate = structuredClone(data);
  badDate.terms[0].term = "31.02 - 18.09.2026";
  assert.throws(() => model.validateData(badDate), /kalendarzowa/);
  assert.throws(() => model.validateData({ ...data, updatedAt: null }), /aktualizacji/);
});

test("starszy Firestore nie nadpisuje nowszego pliku ani UI", () => {
  const context = vm.createContext({ RentalModel: model, document: {
    getElementById: () => { return new Proxy({}, { set: () => { throw new Error("Nie wolno zmieniać UI"); } }); },
    querySelectorAll: () => []
  }});
  const script = fs.readFileSync(path.join(__dirname, "../rentals.js"), "utf8")
    .replace("init().catch(showLoadError);", "");
  vm.runInContext(script, context);
  context.input = data;
  vm.runInContext("currentData = input;", context);
  context.old = { ...data, updatedAt: "2026-08-29T12:47:00Z" };
  vm.runInContext("applyRentalData(old)", context);
  assert.equal(vm.runInContext("currentData.updatedAt", context), data.updatedAt);
  assert.equal(model.timestamp({ toDate: () => new Date(data.updatedAt) }), model.timestamp(data.updatedAt));
});

test("root i katalog public zawieraja te same pliki wydania", () => {
  for (const file of ["rental-model.js", "rentals.js", "rentals.css", "rentals-data.json", "wypozyczenia.html"]) {
    assert.equal(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), fs.readFileSync(path.join(__dirname, "../public", file), "utf8"));
  }
});
