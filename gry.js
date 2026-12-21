"use strict";

const $ = id => document.getElementById(id);
const catalog = buildIndex(window.STATION_GAME_CATALOG);
const query = $("query");
const filters = $("filters");
const mobile = $("mobileFilter");
const dialog = $("profile");
const categories = { "": ["Wszystkie gry", "layout-grid"], ...skills };
const params = new URLSearchParams(location.search);
let selected = Object.hasOwn(skills, params.get("skill")) ? params.get("skill") : "";
query.value = params.get("q") || "";

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS(svg.namespaceURI, "use");
  use.setAttribute("href", "/assets/skills-icons.svg#" + name);
  svg.setAttribute("aria-hidden", "true");
  svg.append(use);
  return svg;
}

function element(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

for (const [key, [label, symbol]] of Object.entries(categories)) {
  const count = rankGames(catalog, key, "").length;
  const button = document.createElement("button");
  button.dataset.skill = key;
  button.append(icon(symbol), element("span", label), element("small", count));
  button.onclick = () => selectSkill(key);
  filters.append(button);
  mobile.add(new Option(label + " (" + count + ")", key));
}

function selectSkill(key) {
  selected = key;
  render();
  window.scrollTo(0, 0);
}

function meter(key, value) {
  const row = document.createElement("span");
  row.className = "meter";
  row.dataset.skill = key;
  const bar = document.createElement("progress");
  bar.max = 100;
  bar.value = value;
  bar.setAttribute("aria-hidden", "true");
  row.append(element("span", skills[key][0]), element("strong", value + "%"), bar);
  return row;
}

function rankedSkills(game) {
  return Object.entries(game.scores).sort((a, b) => b[1] - a[1]);
}

function openProfile(game) {
  $("cover").src = game.image;
  $("gameName").textContent = game.title;
  $("task").textContent = game.task;
  $("publisher").href = game.url;
  $("breakdown").replaceChildren();
  for (const [key, value] of rankedSkills(game)) {
    const button = document.createElement("button");
    button.dataset.skill = key;
    button.append(icon(skills[key][1]), meter(key, value), icon("arrow-right"));
    button.title = "Wszystkie gry: " + skills[key][0];
    button.onclick = () => {
      dialog.close();
      query.value = "";
      selectSkill(key);
      $("heading").focus({ preventScroll: true });
    };
    $("breakdown").append(button);
  }
  dialog.showModal();
  dialog.scrollTop = 0;
}

function card(game) {
  const button = document.createElement("button");
  button.className = "game";
  button.setAttribute("aria-haspopup", "dialog");
  const image = new Image();
  image.loading = "lazy";
  image.src = game.image;
  image.alt = "";
  const title = element("strong", game.title);
  title.append(icon("arrow-right"));
  button.append(image, title);
  const ratings = selected ? [[selected, game.scores[selected]]] : rankedSkills(game).slice(0, 2);
  for (const [key, value] of ratings) button.append(meter(key, value));
  button.onclick = () => openProfile(game);
  return button;
}

function render() {
  const matches = rankGames(catalog, selected, query.value);
  const percentage = Math.round(matches.length * 100 / catalog.length);
  const [label, , description] = categories[selected];
  mobile.value = selected;
  for (const button of filters.children) {
    button.setAttribute("aria-pressed", String(button.dataset.skill === selected));
  }
  $("heading").textContent = label;
  $("description").textContent = selected ? description : "SmartGames · " + catalog.length + " gier · " + Object.keys(skills).length + " umiejętności";
  $("share").querySelector("strong").textContent = percentage + "%";
  $("share").style.setProperty("--percent", percentage + "%");
  $("share").title = percentage + "% katalogu";
  $("results").textContent = "Wyniki: " + matches.length + " z " + catalog.length + (selected ? " · Dopasowanie malejąco" : " · Główne umiejętności");
  $("empty").hidden = matches.length > 0;
  $("games").replaceChildren(...matches.map(card));
  const url = new URL(location.href);
  if (selected) url.searchParams.set("skill", selected);
  else url.searchParams.delete("skill");
  if (query.value) url.searchParams.set("q", query.value);
  else url.searchParams.delete("q");
  if (url.href !== location.href) history.replaceState(null, "", url);
}

mobile.onchange = () => selectSkill(mobile.value);
query.oninput = render;
$("reset").onclick = () => {
  query.value = "";
  selectSkill("");
  query.focus();
};
$("about").onclick = () => $("method").showModal();
for (const modal of document.querySelectorAll("dialog")) {
  modal.querySelector(".close").onclick = () => modal.close();
  modal.onclick = event => {
    if (event.target !== modal) return;
    const rect = modal.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) modal.close();
  };
}
render();
