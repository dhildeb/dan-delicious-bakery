// Public settings. Nothing here is secret: the server re-checks every price, fee, day and slot.
// Prices here are for display; if you change them, change them in Code.gs too (Code.gs is the one that counts).
// Open days, drop-off areas and time windows come from Code.gs automatically.
window.BAKERY = {
  NAME: 'Dan Delicious Bakery',
  API_URL: 'https://script.google.com/macros/s/AKfycbx0g1k5r6J7X8z3Z2n4y9Fj1G9eY0Q/exechttps://script.google.com/macros/s/AKfycbwbyrvZ6psiO6WbA0NS3EUAxoItiO1hUyVRgVyb4_U/dev',
  TZ: 'America/Boise',
  VENMO: '@Norah-Ashby',
  PICKUP_NOTE: 'Pickup in Caldwell. I\'ll show you the exact address once you order.',
  GROUPS: [
    { key: 'classic', name: 'Classic sourdough', desc: 'Crackly crust, open crumb, slow-fermented.', full: 10, half: 5 },
    { key: 'wheat', name: 'Wheat sourdough', desc: 'Nuttier and a little denser. Great toasted.', full: 12, half: 6 },
    { key: 'specialty', name: 'Specialty loaf', desc: 'A rotating flavor. Ask in the notes.', full: 20, half: 10 }
  ],
  DROP_FEE: 5,
  FREE_DROP_AT: 35,
  MIN_LEAD_HOURS: 24,
  CAP_PER_DAY: 10
};
