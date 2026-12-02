const test = require("node:test");
const assert = require("node:assert/strict");
const { createHandler } = require("../lib/rental-api.cjs");
const fixture = require("../rentals-data.json");

function response() {
  return { headers: {}, setHeader(k, v) { this.headers[k] = v; },
    status(n) { this.statusCode = n; return this; }, json(data) { this.body = data; return this; } };
}

test("API publishes counts only, never source names, emails or arbitrary fields", async () => {
  const handler = createHandler(async () => ({ ...fixture, email: "private@example.com", rows: ["Private school"],
    terms: fixture.terms.map(t => ({ ...t, school: "Private school" })) }));
  const res = response();
  await handler({ method: "GET", query: { spreadsheet: "not-allowed" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.totalReserved, 220);
  assert.deepEqual(Object.keys(res.body).sort(), ["capacityPerSet", "source", "terms", "totalCapacity", "totalReserved", "updatedAt"]);
  assert.equal(JSON.stringify(res.body).includes("Private"), false);
  assert.equal(JSON.stringify(res.body).includes("@"), false);
});

test("short cache expires and simultaneous callers share one source read", async () => {
  let time = 0, calls = 0;
  const handler = createHandler(async () => { calls++; return fixture; }, () => time);
  await Promise.all([handler({ method: "GET" }, response()), handler({ method: "GET" }, response())]);
  assert.equal(calls, 1);
  time = 19000;
  await handler({ method: "GET" }, response());
  assert.equal(calls, 1);
  time = 21000;
  await handler({ method: "GET" }, response());
  assert.equal(calls, 2);
});

test("failed or malformed source cannot publish fake fresh availability", async () => {
  for (const load of [async () => { throw new Error("Private source details"); }, async () => ({ ...fixture, terms: [] })]) {
    const handler = createHandler(load);
    const res = response();
    await handler({ method: "GET" }, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.headers["Cache-Control"], "no-store");
    assert.deepEqual(res.body, { error: "Calendar temporarily unavailable" });
  }
});

test("public endpoint accepts reads only", async () => {
  const handler = createHandler(async () => { throw new Error("Must not read"); });
  const res = response();
  await handler({ method: "POST" }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, "GET");
});

test("browser refresh validates updates, retries failures and skips hidden tabs", async () => {
  const vm = require("node:vm");
  const fs = require("node:fs");
  let calls = 0;
  const elements = new Map();
  const context = vm.createContext({
    RentalModel: require("../rental-model.js"), AbortSignal, Date, Intl,
    document: { hidden: false, querySelectorAll: () => [], getElementById: id => {
      if (!elements.has(id)) elements.set(id, { textContent: "", classList: { toggle() {} } });
      return elements.get(id);
    } },
    fetch: async () => { calls++; return { ok: true, json: async () => fixture }; }
  });
  vm.runInContext(fs.readFileSync(require("node:path").join(__dirname, "../rentals.js"), "utf8")
    .replace("init().catch(showLoadError);", ""), context);
  vm.runInContext("applyRentalData = data => { currentData = data; };", context);
  await vm.runInContext("refreshRentalData()", context);
  assert.equal(vm.runInContext("autoSyncState", context), "ready");
  assert.equal(calls, 1);
  await vm.runInContext("refreshRentalData()", context);
  assert.equal(calls, 1);
  context.fetch = async () => { calls++; throw new Error("offline"); };
  await vm.runInContext("lastRefreshAttempt = 0; refreshRentalData()", context);
  assert.equal(vm.runInContext("autoSyncState", context), "error");
  assert.equal(vm.runInContext("currentData.terms.reduce((s, t) => s + RentalModel.occupancy(t).reserved, 0)", context), 220);
  context.document.hidden = true;
  await vm.runInContext("lastRefreshAttempt = 0; refreshRentalData()", context);
  assert.equal(calls, 2);
});
