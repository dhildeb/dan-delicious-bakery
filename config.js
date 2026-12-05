// Public settings. Nothing here is secret: the server re-checks every price, fee, slot and address.
// If you change prices or days here, change them in Code.gs too (Code.gs is the one that counts).
window.BAKERY = {
  NAME: 'Dan Delisious Bakery',
  API_URL: 'https://script.google.com/macros/s/AKfycbwh0FjOYgt2BUebRMB97SIn222d_NdEoyqP7HaEuOdfeTTf6VHEvLXUNSlUdVVf28h-/exec',
  TZ: 'America/Boise',
  VENMO: '@Norah-Ashby',
  PICKUP_NOTE: 'Pickup in Caldwell. The exact address is sent after you confirm your order.',
  GROUPS: [
    { key: 'classic', name: 'Classic sourdough', desc: 'Crackly crust, open crumb, slow-fermented.', full: 10, half: 5 },
    { key: 'wheat', name: 'Wheat sourdough', desc: 'Nuttier and a little denser. Great for toast.', full: 12, half: 6 },
    { key: 'specialty', name: 'Specialty loaf', desc: 'A rotating flavor. Ask in the notes if you\'re curious.', full: 20, half: 10 }
  ],
  DROP_FEE: 5,
  FREE_DROP_AT: 35,
  ZIPS: ['83651', '83686', '83687', '83605', '83607', '83642', '83646'],
  WINDOWS: ['10:00-12:00', '12:00-14:00', '14:00-16:00', '16:00-18:00'],
  MIN_LEAD_HOURS: 24,
  CAP_PER_DAY: 10,
  HOLD_MINUTES: 30
};
