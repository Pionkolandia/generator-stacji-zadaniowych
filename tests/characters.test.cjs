const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");

test("six decorative characters are available and excluded from accessible control names", () => {
  const used = new Set();
  for (const file of ["index.html", "konto.html", "szkoly.html", "wypozyczenia.html"]) {
    const html = fs.readFileSync(path.join(root, file), "utf8");
    assert.ok(html.includes('/characters.css?v='));
    const images = html.match(/<img class="smart-character"[^>]+>/g) || [];
    assert.ok(images.length);
    for (const image of images) {
      assert.match(image, /alt=""/);
      assert.match(image, /aria-hidden="true"/);
      assert.match(image, /draggable="false"/);
      const source = image.match(/src="([^"]+)"/)[1];
      used.add(source);
      assert.deepEqual(fs.readFileSync(path.join(root, source)), fs.readFileSync(path.join(root, "public", source)));
    }
    assert.equal(html, fs.readFileSync(path.join(root, "public", file), "utf8"));
  }
  assert.equal(used.size, 6);
});

test("character motion is bounded, nonblocking and respects reduced motion and print", () => {
  const css = fs.readFileSync(path.join(root, "characters.css"), "utf8");
  assert.match(css, /pointer-events: none/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /animation: none !important/);
  assert.match(css, /@media print/);
  assert.match(css, /focus-within/);
  assert.equal(css.includes("infinite"), false);
  assert.equal(css, fs.readFileSync(path.join(root, "public/characters.css"), "utf8"));
});
