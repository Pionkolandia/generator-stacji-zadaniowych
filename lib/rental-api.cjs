"use strict";

const { validateData, occupancy } = require("../rental-model.js");

function createHandler(readCalendar, now = Date.now) {
  let cached = null;
  let expiresAt = 0;
  let pending = null;
  return async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      return res.status(405).json({ error: "Method not allowed" });
    }
    try {
      if (!cached || now() >= expiresAt) {
        if (!pending) pending = readCalendar().then(input => {
          const { terms, updatedAt } = validateData(input);
          // Explicit allowlist prevents accidental publication of future source fields.
          cached = { terms, updatedAt, capacityPerSet: 7, totalCapacity: 252,
            totalReserved: terms.reduce((sum, term) => sum + occupancy(term).reserved, 0), source: "google-sheets" };
          expiresAt = now() + 20000;
        }).finally(() => { pending = null; });
        await pending;
      }
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=30, must-revalidate");
      return res.status(200).json(cached);
    } catch (error) {
      // Google errors may contain private response data and authorization headers.
      console.warn("Calendar refresh failed", Number(error?.response?.status) || "unavailable");
      return res.status(503).json({ error: "Calendar temporarily unavailable" });
    }
  };
}

module.exports = { createHandler };
