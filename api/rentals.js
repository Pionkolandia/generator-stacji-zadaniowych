"use strict";

const { readCalendar } = require("../lib/rental-source.cjs");
const { createHandler } = require("../lib/rental-api.cjs");

module.exports = createHandler(readCalendar);
