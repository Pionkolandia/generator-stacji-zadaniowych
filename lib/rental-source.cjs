"use strict";

const { JWT } = require("google-auth-library");
const { parseCalendarRows, occupancy } = require("../rental-model.js");
const spreadsheet = "1Hmtd1qbQ_smlE08Qxa7NFTDI7946z5XMSDs3v7jklJI";

async function readCalendar() {
  const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "{}");
  if (!credentials.client_email || !credentials.private_key) throw new Error("Missing calendar credentials");
  const client = new JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"]
  });
  // The range and spreadsheet are fixed server-side. No caller-supplied paths.
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheet}`;
  const metadata = await client.request({
    url: `${base}?fields=sheets.properties`,
    timeout: 10000,
    retry: false
  });
  const title = metadata.data.sheets?.find(sheet => sheet.properties?.sheetId === 0)?.properties?.title;
  if (!title) throw new Error("Missing calendar sheet");
  const range = encodeURIComponent(`'${title.replace(/'/g, "''")}'!A1:D200`);
  const response = await client.request({ url: `${base}/values/${range}`, timeout: 10000, retry: false });
  const terms = parseCalendarRows(response.data.values || []);
  // Deliberately discard every source cell before returning public data.
  return {
    terms,
    capacityPerSet: 7,
    totalCapacity: 252,
    totalReserved: terms.reduce((sum, term) => sum + occupancy(term).reserved, 0),
    updatedAt: new Date().toISOString(),
    source: "google-sheets"
  };
}

module.exports = { readCalendar };
