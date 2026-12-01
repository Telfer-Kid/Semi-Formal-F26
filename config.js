/*
  EVENT SETTINGS — the only file you normally need to edit.
  Everything on the website (price, email, venue, date) is read from here.

  After you set up the Google Apps Script (see README.md), paste its
  "Web app URL" into apiUrl below.
*/
window.EVENT = {
  name: "BLACKOUT",
  subtitle: "SIGMA CHI — SEMI FORMAL",
  chapter: "Lambda Theta",
  school: "University of Ottawa",
  dateLabel: "DECEMBER 5TH",
  timeLabel: "8PM",
  venue: "Back to Brooklyn",
  address: "81 Clarence Street, Ottawa",
  dressCode: "Semi-formal attire",
  ageRequirement: "19+ ID REQUIRED",

  // Ticket price in dollars. ALSO change TICKET_PRICE in apps-script/Code.gs to match.
  price: 11,

  // Where people send their Interac e-Transfer
  paymentEmail: "quaestor.lambdatheta@gmail.com",

  // Paste your Apps Script Web app URL here (ends in /exec)
  apiUrl: "https://script.google.com/macros/s/AKfycbz4EEUsTOFXkd65k3T8OPzZbMureweXJlETxeOJkb0qwEavPrA4i0hCeRl08NoTmYv7dQ/exec",

  // Optional: link to your Google Sheet, shown on the admin dashboard
  sheetUrl: ""
};
