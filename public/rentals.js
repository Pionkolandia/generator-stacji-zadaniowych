"use strict";

const RENTAL_EDITOR_EMAILS = new Set([
  "wiechowscy@gmail.com",
  "jtrychta@iuvi.pl",
  "vkijowska@ateneum.pl",
  "iuvigamespl@gmail.com"
]);
const RENTAL_SPREADSHEET_ID = "1Hmtd1qbQ_smlE08Qxa7NFTDI7946z5XMSDs3v7jklJI";
const RENTAL_SHEET_ID = 0;
const CAPACITY_PER_SET = 7;
const EXPECTED_TERMS = 12;
const FIREBASE_VERSION = "12.16.0";
const SETS = [
  { key: "junior", label: "Junior" },
  { key: "expert", label: "Ekspert" },
  { key: "master", label: "Master" }
];
const GALLERY_SLIDES = [
  {
    title: "Zestaw Junior",
    src: "/assets/rentals/junior.jpg",
    alt: "Zestaw Junior: siedem tytułów dla przedszkoli i klas pierwszych"
  },
  {
    title: "Zestaw Ekspert",
    src: "/assets/rentals/expert.jpg",
    alt: "Zestaw Ekspert: siedem tytułów dla klas od drugiej do ósmej"
  },
  {
    title: "Zestaw Master",
    src: "/assets/rentals/master.jpg",
    alt: "Zestaw Master: siedem tytułów dla klas siódmych i starszych"
  }
];

const ui = {
  free: document.getElementById("rentalsFreeCounter"),
  reserved: document.getElementById("rentalsReservedCounter"),
  percentage: document.getElementById("rentalsUsagePercent"),
  meter: document.getElementById("rentalsMeterBar"),
  summary: document.getElementById("rentalsCounterSummary"),
  updatedAt: document.getElementById("rentalsUpdatedAt"),
  grid: document.getElementById("rentalsGrid"),
  error: document.getElementById("rentalsError"),
  sync: document.getElementById("syncRentalsBtn"),
  syncStatus: document.getElementById("rentalsSyncStatus"),
  login: document.getElementById("rentalsAdminLogin"),
  freshness: document.getElementById("rentalsFreshness"),
  seasonRing: document.getElementById("rentalsSeasonRing"),
  navigator: document.getElementById("rentalsTermNavigator"),
  selected: document.getElementById("rentalsSelectedTerm"),
  galleryItems: [...document.querySelectorAll("[data-gallery-slide]")],
  galleryModal: document.getElementById("setGalleryModal"),
  galleryTitle: document.getElementById("setGalleryTitle"),
  galleryImage: document.getElementById("setGalleryImage"),
  galleryCaption: document.getElementById("setGalleryCaption"),
  galleryClose: document.getElementById("setGalleryClose"),
  galleryPrevious: document.getElementById("setGalleryPrevious"),
  galleryNext: document.getElementById("setGalleryNext"),
  galleryDots: document.getElementById("setGalleryDots")
};

let currentUser = null;
let onlineRentals = null;
let currentGallerySlide = 0;
let galleryTrigger = null;
let currentData = null;
let selectedTerm = null;
let autoSyncState = "loading";
let refreshPending = false;
let lastRefreshAttempt = 0;

init().catch(showLoadError);

async function init() {
  ui.sync.addEventListener("click", syncRentalsFromGoogle);
  initializeGallery();

  try {
    const response = await fetch("/rentals-data.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`Błąd pobierania danych: ${response.status}`);
    applyRentalData(await response.json());
  } catch (error) {
    showLoadError(error);
  }
  initializeOnlineRentals().catch(showConnectionWarning);
  refreshRentalData();
  window.setInterval(() => { updateFreshness(); refreshRentalData(); }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshRentalData();
  });
  window.addEventListener("focus", refreshRentalData);
}

async function refreshRentalData() {
  if (document.hidden || refreshPending || Date.now() - lastRefreshAttempt < 15000) return;
  refreshPending = true;
  lastRefreshAttempt = Date.now();
  try {
    const response = await fetch("/api/rentals", { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("Calendar unavailable");
    const data = RentalModel.validateData(await response.json());
    autoSyncState = "ready";
    applyRentalData(data);
  } catch {
    autoSyncState = "error";
  } finally {
    refreshPending = false;
    updateFreshness();
  }
}

function initializeGallery() {
  const dots = GALLERY_SLIDES.map((slide, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("aria-label", `Pokaż ${slide.title}`);
    dot.addEventListener("click", () => showGallerySlide(index));
    return dot;
  });
  ui.galleryDots.replaceChildren(...dots);

  ui.galleryItems.forEach((item) => {
    item.addEventListener("click", () => {
      galleryTrigger = item;
      openGallery(Number(item.dataset.gallerySlide) || 0);
    });
  });
  ui.galleryClose.addEventListener("click", closeGallery);
  ui.galleryPrevious.addEventListener("click", () => changeGallerySlide(-1));
  ui.galleryNext.addEventListener("click", () => changeGallerySlide(1));
  ui.galleryModal.addEventListener("click", (event) => {
    if (event.target === ui.galleryModal) closeGallery();
  });
  ui.galleryModal.addEventListener("cancel", () => {
    document.body.classList.remove("gallery-open");
  });
  ui.galleryModal.addEventListener("close", () => {
    document.body.classList.remove("gallery-open");
    galleryTrigger?.focus();
  });
  document.addEventListener("keydown", (event) => {
    if (!ui.galleryModal.open) return;
    if (event.key === "ArrowLeft") changeGallerySlide(-1);
    if (event.key === "ArrowRight") changeGallerySlide(1);
  });
}

function openGallery(index) {
  showGallerySlide(index);
  document.body.classList.add("gallery-open");
  ui.galleryModal.showModal();
  ui.galleryClose.focus();
}

function closeGallery() {
  if (ui.galleryModal.open) ui.galleryModal.close();
}

function changeGallerySlide(direction) {
  const index = (currentGallerySlide + direction + GALLERY_SLIDES.length) % GALLERY_SLIDES.length;
  showGallerySlide(index);
}

function showGallerySlide(index) {
  currentGallerySlide = Math.max(0, Math.min(GALLERY_SLIDES.length - 1, index));
  const slide = GALLERY_SLIDES[currentGallerySlide];
  ui.galleryTitle.textContent = slide.title;
  ui.galleryCaption.textContent = slide.title;
  ui.galleryImage.src = slide.src;
  ui.galleryImage.alt = slide.alt;

  [...ui.galleryDots.children].forEach((dot, dotIndex) => {
    const active = dotIndex === currentGallerySlide;
    dot.classList.toggle("active", active);
    dot.setAttribute("aria-current", active ? "true" : "false");
  });
}

function showLoadError(error) {
  console.error("Nie udało się wczytać dostępności wypożyczeń.", error);
  ui.grid.classList.add("hidden");
  ui.error.classList.remove("hidden");
  ui.summary.textContent = "Dane są chwilowo niedostępne.";
}

function applyRentalData(data) {
  data = RentalModel.validateData(data);
  // An old Firestore document must never overwrite a newer published snapshot.
  if (currentData && RentalModel.timestamp(data.updatedAt) < RentalModel.timestamp(currentData.updatedAt)) return;
  const unchanged = currentData && JSON.stringify(currentData.terms) === JSON.stringify(data.terms);
  currentData = data;
  if (unchanged) {
    ui.updatedAt.textContent = `Ostatni odczyt arkusza: ${formatUpdatedAt(data.updatedAt)}`;
    updateFreshness();
    return;
  }
  const { terms } = data;

  const totalCapacity = EXPECTED_TERMS * SETS.length * CAPACITY_PER_SET;
  const totalReserved = terms.reduce((total, term) => {
    return total + SETS.reduce((sum, set) => sum + clampReservation(term[set.key]), 0);
  }, 0);
  const today = RentalModel.today();
  const totalFree = terms.filter(term => RentalModel.termDates(term.term).end >= today)
    .reduce((sum, term) => sum + RentalModel.occupancy(term).free, 0);
  const usage = Math.round((totalReserved / totalCapacity) * 100);

  animateCounter(ui.free, totalFree);
  animateCounter(ui.reserved, totalReserved);
  ui.percentage.textContent = `${usage}%`;
  ui.meter.style.width = `${usage}%`;
  ui.seasonRing.style.setProperty("--usage", `${usage}%`);
  ui.summary.textContent = `${totalReserved} miejsc jest już zajętych z puli ${totalCapacity}.`;
  ui.updatedAt.textContent = `Ostatni odczyt arkusza: ${formatUpdatedAt(data.updatedAt)}`;
  updateFreshness();
  if (selectedTerm === null) {
    const active = terms.findIndex(term => RentalModel.termDates(term.term).end >= today);
    selectedTerm = active < 0 ? terms.length - 1 : active;
  }
  renderTermNavigator();
  ui.grid.replaceChildren(...terms.map(createTermCard));
  ui.grid.classList.remove("hidden");
  ui.error.classList.add("hidden");
}

function updateFreshness() {
  if (!currentData) return;
  const stale = Date.now() - RentalModel.timestamp(currentData.updatedAt) > 48 * 60 * 60 * 1000;
  ui.freshness.classList.toggle("is-stale", stale || autoSyncState === "error");
  ui.freshness.textContent = stale
    ? "Dane mają ponad 48 godzin. Dostępność wymaga potwierdzenia u organizatora."
    : autoSyncState === "ready"
      ? "Aktualizacja automatyczna co minutę. Zmiany w arkuszu mogą pojawić się z opóźnieniem do 2 minut."
      : autoSyncState === "error"
        ? `Nie udało się odświeżyć danych. Pokazujemy stan z ${formatUpdatedAt(currentData.updatedAt)}. Ponowimy próbę automatycznie.`
        : "Sprawdzamy aktualny stan rezerwacji…";
}

function showConnectionWarning(error) {
  console.warn("Nie udało się połączyć z aktualizowaną dostępnością wypożyczeń.", error);
  if (autoSyncState !== "ready") ui.syncStatus.textContent = "Brak połączenia z bazą. Wyświetlamy ostatni dostępny zapis.";
}

function renderTermNavigator() {
  ui.navigator.replaceChildren(...currentData.terms.map((term, index) => {
    const { percent } = RentalModel.occupancy(term);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "rental-turn-button";
    button.setAttribute("aria-label", `Turnus ${index + 1}, ${percent}% miejsc zajętych`);
    button.setAttribute("aria-pressed", String(index === selectedTerm));
    button.setAttribute("aria-controls", "rentalsSelectedTerm");
    button.textContent = String(index + 1).padStart(2, "0");
    const track = document.createElement("span");
    track.className = "rental-turn-meter";
    track.setAttribute("aria-hidden", "true");
    const bar = document.createElement("span");
    bar.style.width = `${percent}%`;
    track.append(bar);
    button.append(track);
    button.addEventListener("click", () => {
      selectedTerm = index;
      [...ui.navigator.children].forEach((item, i) => item.setAttribute("aria-pressed", String(i === index)));
      renderSelectedTerm();
    });
    return button;
  }));
  renderSelectedTerm();
}

function renderSelectedTerm() {
  ui.selected.replaceChildren(createTermCard(currentData.terms[selectedTerm], selectedTerm));
}

function clampReservation(value) {
  return Math.max(0, Math.min(CAPACITY_PER_SET, Math.floor(Number(value) || 0)));
}

function createTermCard(term, index) {
  const card = document.createElement("article");
  card.className = "rental-term";
  const dates = RentalModel.termDates(term.term);
  const today = RentalModel.today();
  const past = dates.end < today;
  const ongoing = dates.start <= today && !past;
  const { reserved, free, percent } = RentalModel.occupancy(term);
  card.classList.toggle("is-full", free === 0);

  const head = document.createElement("header");
  head.className = "rental-term-head";

  const titleWrap = document.createElement("div");
  const turnLabel = document.createElement("span");
  turnLabel.textContent = `Turnus ${index + 1}${past ? " · zakończony" : ongoing ? " · trwa teraz" : ""}`;
  const title = document.createElement("h3");
  title.textContent = term.term;
  titleWrap.append(turnLabel, title);

  const total = document.createElement("div");
  total.className = "rental-occupancy-ring";
  total.style.setProperty("--usage", `${percent}%`);
  total.setAttribute("role", "img");
  total.setAttribute("aria-label", `${percent}% miejsc zajętych`);
  const totalNumber = document.createElement("strong");
  totalNumber.textContent = `${percent}%`;
  total.append(totalNumber);
  head.append(titleWrap, total);

  const list = document.createElement("dl");
  list.className = "rental-set-list";
  SETS.forEach((set) => list.append(createSetRow(set.label, term[set.key])));

  const summary = document.createElement("div");
  summary.className = "rental-term-summary";
  const status = document.createElement("strong");
  status.textContent = past ? "Turnus zakończony" : free === 0 ? "Komplet rezerwacji" : `Wolne miejsca: ${free}`;
  const count = document.createElement("span");
  count.textContent = `${reserved} z 21 miejsc zajętych`;
  const track = document.createElement("span");
  track.className = "rental-turn-meter";
  track.setAttribute("aria-hidden", "true");
  const bar = document.createElement("span");
  bar.style.width = `${percent}%`;
  track.append(bar);
  summary.append(status, count, track);
  const label = document.createElement("p");
  label.className = "rental-set-label";
  label.textContent = "Zajęte / wszystkie miejsca w zestawie";
  card.append(head, summary, label, list);
  return card;
}

function createSetRow(label, reservedValue) {
  const reserved = clampReservation(reservedValue);
  const free = CAPACITY_PER_SET - reserved;
  const status = free === 0 ? "full" : free <= 2 ? "limited" : "available";
  const row = document.createElement("div");
  row.className = `rental-set-row ${status}`;

  const name = document.createElement("dt");
  name.textContent = label;

  const meterWrap = document.createElement("dd");
  const meter = document.createElement("span");
  meter.className = "rental-set-meter";
  meter.setAttribute("role", "progressbar");
  meter.setAttribute("aria-label", `${label}: ${reserved} zajętych miejsc z ${CAPACITY_PER_SET}`);
  meter.setAttribute("aria-valuemin", "0");
  meter.setAttribute("aria-valuemax", String(CAPACITY_PER_SET));
  meter.setAttribute("aria-valuenow", String(reserved));
  const bar = document.createElement("span");
  bar.style.width = `${(reserved / CAPACITY_PER_SET) * 100}%`;
  meter.append(bar);
  meterWrap.append(meter);

  const count = document.createElement("dd");
  count.className = "rental-set-count";
  count.textContent = `${reserved} / ${CAPACITY_PER_SET}`;

  row.append(name, meterWrap, count);
  return row;
}

function formatUpdatedAt(value) {
  const date = typeof value?.toDate === "function" ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return "ostatnią aktualizację";
  return new Intl.DateTimeFormat("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Warsaw"
  }).format(date);
}

function animateCounter(element, target) {
  cancelAnimationFrame(element.counterAnimation);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    element.textContent = target;
    return;
  }

  const startedAt = performance.now();
  const duration = 650;

  function tick(now) {
    const progress = Math.min(1, (now - startedAt) / duration);
    const eased = 1 - ((1 - progress) ** 3);
    element.textContent = Math.round(target * eased);
    if (progress < 1) element.counterAnimation = requestAnimationFrame(tick);
  }

  element.counterAnimation = requestAnimationFrame(tick);
}

async function initializeOnlineRentals() {
  const config = window.STATION_APP_CONFIG || {};
  if (!config.apiKey || !config.authDomain || !config.projectId || !config.appId) return;

  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`);
  const { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup } = await import(
    `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-auth.js`
  );
  const { doc, onSnapshot, getFirestore, serverTimestamp, setDoc } = await import(
    `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-firestore.js`
  );

  const firebaseApp = initializeApp(config);
  const auth = getAuth(firebaseApp);
  const db = getFirestore(firebaseApp);
  const rentalsDocument = doc(db, "publicData", "rentals");
  onlineRentals = { auth, rentalsDocument, GoogleAuthProvider, serverTimestamp, setDoc, signInWithPopup };

  onAuthStateChanged(auth, (user) => {
    currentUser = user;
    const canSync = isRentalEditor(user);
    ui.sync.classList.toggle("hidden", !canSync);
    ui.login.classList.toggle("hidden", canSync);
    if (!canSync) ui.syncStatus.textContent = "";
  });

  onSnapshot(rentalsDocument, (snapshot) => {
    if (!snapshot.exists() || snapshot.metadata.hasPendingWrites) return;
    try { applyRentalData(snapshot.data()); } catch (error) { showConnectionWarning(error); }
  }, showConnectionWarning);
}

async function syncRentalsFromGoogle() {
  if (!onlineRentals || !isRentalEditor(currentUser)) return;

  ui.sync.disabled = true;
  ui.syncStatus.textContent = "Przeliczam rezerwacje…";

  try {
    const provider = new onlineRentals.GoogleAuthProvider();
    provider.addScope("https://www.googleapis.com/auth/spreadsheets.readonly");
    provider.setCustomParameters({ prompt: "select_account" });

    const result = await onlineRentals.signInWithPopup(onlineRentals.auth, provider);
    if (!isRentalEditor(result.user)) throw new Error("Do aktualizacji potrzebne jest konto administratora.");

    const credential = onlineRentals.GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) throw new Error("Google nie przekazał dostępu do kalendarza.");

    const terms = await fetchRentalCalendar(credential.accessToken);
    const totalReserved = terms.reduce((total, term) => {
      return total + SETS.reduce((sum, set) => sum + clampReservation(term[set.key]), 0);
    }, 0);
    const data = {
      terms,
      capacityPerSet: CAPACITY_PER_SET,
      totalCapacity: EXPECTED_TERMS * SETS.length * CAPACITY_PER_SET,
      totalReserved,
      updatedAt: onlineRentals.serverTimestamp()
    };

    await onlineRentals.setDoc(onlineRentals.rentalsDocument, data, { merge: true });
    applyRentalData({ ...data, updatedAt: new Date() });
    ui.syncStatus.textContent = `Zaktualizowano: ${data.totalCapacity - totalReserved} wolnych miejsc.`;
  } catch (error) {
    console.error("Nie udało się zaktualizować dostępności wypożyczeń.", error);
    ui.syncStatus.textContent = syncErrorMessage(error);
  } finally {
    ui.sync.disabled = false;
  }
}

async function fetchRentalCalendar(accessToken) {
  const metadataUrl = `https://sheets.googleapis.com/v4/spreadsheets/${RENTAL_SPREADSHEET_ID}?fields=sheets.properties`;
  const metadata = await googleApiRequest(metadataUrl, accessToken);
  const sourceSheet = metadata.sheets?.find((sheet) => sheet.properties?.sheetId === RENTAL_SHEET_ID);
  if (!sourceSheet?.properties?.title) throw new Error("Nie znaleziono kalendarza wypożyczeń.");

  const escapedTitle = sourceSheet.properties.title.replace(/'/g, "''");
  const range = encodeURIComponent(`'${escapedTitle}'!A1:D200`);
  const valuesUrl = `https://sheets.googleapis.com/v4/spreadsheets/${RENTAL_SPREADSHEET_ID}/values/${range}`;
  const response = await googleApiRequest(valuesUrl, accessToken);
  return parseCalendarRows(response.values || []);
}

function parseCalendarRows(values) {
  return RentalModel.parseCalendarRows(values);
}

async function googleApiRequest(url, accessToken) {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (response.ok) return response.json();

  const details = await response.json().catch(() => ({}));
  const error = new Error(details.error?.message || `Błąd usługi Google: ${response.status}`);
  error.status = response.status;
  throw error;
}

function syncErrorMessage(error) {
  if (error?.code === "auth/popup-closed-by-user") return "Aktualizacja została anulowana.";
  if (error?.status === 403) return "Brak dostępu do kalendarza lub usługa Arkuszy Google nie jest włączona.";
  return error?.message || "Nie udało się pobrać kalendarza.";
}

function isRentalEditor(user) {
  return Boolean(
    user?.emailVerified
    && RENTAL_EDITOR_EMAILS.has(String(user.email || "").trim().toLocaleLowerCase("pl"))
  );
}
