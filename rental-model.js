/* Shared validation for the published snapshot and administrator imports. */
(function (root) {
  "use strict";
  const keys = ["junior", "expert", "master"];
  const capacity = 7;
  const termCount = 12;

  function normalizeTerm(value) {
    const text = String(value || "").trim();
    const match = text.match(/^(\d{2}\.\d{2})\s*[-–—]\s*(\d{2}\.\d{2}\.20\d{2})$/);
    if (!match) throw new Error("Nieprawidłowa data turnusu w kalendarzu.");
    const term = `${match[1]} - ${match[2]}`;
    const { start, end } = termDates(term);
    if (start > end) throw new Error("Nieprawidłowa kolejność dat turnusu.");
    return term;
  }

  function termDates(term) {
    const [startText, endText] = term.split(" - ");
    const [endDay, endMonth, year] = endText.split(".").map(Number);
    const [startDay, startMonth] = startText.split(".").map(Number);
    function iso(day, month, y) {
      const date = new Date(Date.UTC(y, month - 1, day));
      if (date.getUTCDate() !== day || date.getUTCMonth() !== month - 1) throw new Error("Nieprawidłowa data kalendarzowa.");
      return date.toISOString().slice(0, 10);
    }
    return { start: iso(startDay, startMonth, year), end: iso(endDay, endMonth, year) };
  }

  function timestamp(value) {
    if (typeof value?.toDate === "function") value = value.toDate();
    const result = value == null ? NaN : new Date(value).getTime();
    return Number.isFinite(result) ? result : 0;
  }

  function validateData(data) {
    if (!Array.isArray(data?.terms) || data.terms.length !== termCount) throw new Error("Dane muszą zawierać dokładnie 12 turnusów.");
    if (!timestamp(data.updatedAt)) throw new Error("Brak poprawnej daty aktualizacji danych.");
    const terms = data.terms.map(item => {
      const term = normalizeTerm(item.term);
      const result = { term };
      for (const key of keys) {
        const n = item[key];
        if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > capacity) throw new Error("Nieprawidłowa liczba rezerwacji: wymagane 0–7 zestawów.");
        result[key] = n;
      }
      return result;
    });
    for (let i = 1; i < terms.length; i++) {
      if (termDates(terms[i].term).start <= termDates(terms[i - 1].term).end) throw new Error("Turnusy powtarzają się lub nakładają.");
    }
    return { ...data, terms };
  }

  function parseCalendarRows(rows) {
    const expected = ["junior", "ekspert", "master"];
    if (!expected.every((name, i) => String(rows[0]?.[i + 1] || "").toLowerCase().includes(name))) throw new Error("Zmieniono kolumny kalendarza. Oczekiwano: Junior, Ekspert, Master.");
    const terms = [];
    let current;
    for (const row of rows.slice(1)) {
      if (String(row[0] || "").trim()) {
        current = { term: normalizeTerm(row[0]), junior: 0, expert: 0, master: 0 };
        terms.push(current);
      }
      if (!current) continue;
      keys.forEach((key, i) => { if (String(row[i + 1] || "").trim()) current[key]++; });
    }
    return validateData({ terms, updatedAt: new Date().toISOString() }).terms;
  }

  function occupancy(term) {
    const reserved = keys.reduce((sum, key) => sum + term[key], 0);
    return { reserved, free: 21 - reserved, percent: Math.round(reserved / 21 * 100) };
  }

  function today() {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date());
  }

  const api = { validateData, parseCalendarRows, timestamp, termDates, occupancy, today };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RentalModel = api;
})(typeof window !== "undefined" ? window : globalThis);
