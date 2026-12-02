"use strict";

window.SchoolMap = (() => {
  const ns = "http://www.w3.org/2000/svg";
  const normalize = value => String(value || "").toLocaleLowerCase("pl").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/^woj(ewodztwo)?\.?\s*/, "").replace(/[^a-z]/g, "");
  let geometry;
  let entries = [];
  let selected = "";
  let choose;
  let loading;
  const canvas = () => document.getElementById("schoolsMapCanvas");

  function svgNode(tag, attributes = {}, text) {
    const node = document.createElementNS(ns, tag);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
    if (text !== undefined) node.textContent = text;
    return node;
  }

  async function load() {
    if (geometry) return;
    if (loading) return loading;
    loading = (async () => {
      try {
        const response = await fetch("/poland-provinces.json");
        if (!response.ok) throw new Error("map");
        const data = await response.json();
        if (data.provinces?.length !== 16) throw new Error("map");
        geometry = data;
        render();
      } catch {
        canvas().textContent = "Nie udało się wczytać mapy. Lista placówek i filtry pozostają dostępne.";
      } finally { loading = null; }
    })();
    return loading;
  }

  function update(schools, province, onChoose) {
    entries = schools;
    selected = province;
    choose = onChoose;
    if (geometry) render();
  }

  function render() {
    const stats = new Map(geometry.provinces.map(region => [normalize(region.name), 0]));
    let missing = 0;
    entries.forEach(school => {
      const key = normalize(school.variants[0]?.province);
      if (stats.has(key)) stats.set(key, stats.get(key) + 1);
      else missing++;
    });
    const maximum = Math.max(1, ...stats.values());
    const svg = svgNode("svg", { viewBox: geometry.viewBox, role: "group", "aria-label": "Województwa Polski i liczba placówek", preserveAspectRatio: "xMidYMid meet" });
    const buttons = [];
    // Keep focus on the same region after a filter change rebuilds the map.
    const focused = document.activeElement?.dataset.mapRegion;
    const focusedOnMap = document.activeElement?.namespaceURI === ns;
    for (const region of geometry.provinces) {
      const key = normalize(region.name);
      const count = stats.get(key);
      const active = normalize(selected) === key;
      const tone = count === 0 ? "empty" : count >= maximum * .65 ? "high" : count >= maximum * .3 ? "medium" : "low";
      const group = svgNode("g", { class: `schools-map-region tone-${tone}`, role: "button", tabindex: "0", "aria-pressed": active, "aria-label": `${region.name}: ${count} placówek`, "data-map-region": key });
      const select = () => {
        const originalName = entries.find(s => normalize(s.variants[0]?.province) === key)?.variants[0].province;
        if (originalName) choose(active ? "" : originalName);
      };
      group.append(svgNode("title", {}, `${region.name}: ${count}`));
      group.append(svgNode("path", { d: region.path, "fill-rule": "evenodd" }));
      group.append(svgNode("circle", { cx: region.labelX, cy: region.labelY, r: 21 }));
      group.append(svgNode("text", { x: region.labelX, y: region.labelY, "text-anchor": "middle", "dominant-baseline": "central" }, count));
      group.addEventListener("click", select);
      group.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); select(); }
      });
      svg.append(group);
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.mapRegion = key;
      button.setAttribute("aria-pressed", active);
      button.disabled = count === 0;
      const name = document.createElement("span");
      name.textContent = region.name;
      const value = document.createElement("strong");
      value.textContent = count;
      button.append(name, value);
      button.addEventListener("click", select);
      buttons.push(button);
    }
    canvas().replaceChildren(svg);
    document.getElementById("schoolsMapRegions").replaceChildren(...buttons);
    document.getElementById("schoolsMapSelection").textContent = selected || "Cała Polska";
    const missingLabel = document.getElementById("schoolsMapMissing");
    missingLabel.hidden = !missing;
    missingLabel.textContent = `${missing} placówek bez rozpoznanego województwa. Są uwzględnione na liście i w sumie.`;
    if (focused) {
      const container = focusedOnMap ? svg : document.getElementById("schoolsMapRegions");
      [...container.querySelectorAll("[data-map-region]")].find(node => node.dataset.mapRegion === focused)?.focus({ preventScroll: true });
    }
  }

  return { load, update, normalize };
})();
