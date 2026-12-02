/* ==========================================================
   THOMAS FUGATE — site configuration
   Everything Tom would change lives here: prices, hours,
   memberships, founding rates, and the payment mode.
   Pricing rationale: see PRICING.md. CONFIRM WITH TOM.
   ========================================================== */
window.TF_CONFIG = {
  payments: {
    // 'demo'   → simulates checkout (no card is charged)
    // 'stripe' → POSTs to the endpoint below, which returns a Stripe Checkout URL
    mode: 'demo',
    endpoint: '/api/create-checkout-session',
    // 0 = regular appointments are held with a card on file, nothing charged today.
    // Request-only services (After Hours, House Call) use their own deposit below.
    deposit: 0,
    lateCancelHours: 12,     // inside this window, 50% of the service is charged
    lateCancelPct: 50
  },

  // Private founding à la carte rate retired 2026-12-02: The Charter (below) replaces it.
  founding: null,

  // THE CHARTER: six months of a membership, paid once up front. Funds Tom's launch.
  charter: {
    name: 'The Charter',
    months: 6,
    paidMonths: 5,         // pay for five months, get six
    seats: 25,             // capped so prepaid clients never crowd out his book
    perks: ['First choice of standing hours, before they open to anyone else', 'Your monthly rate held through 2027', 'A numbered card, N° 01 to 25']
  },

  // 0 = Sunday … 6 = Saturday. [openHour, closeHour] in 24h, or null = closed
  hours: { 0: null, 1: null, 2: [10, 19], 3: [10, 19], 4: [10, 20], 5: [9, 20], 6: [8, 15] },
  slotStep: 30,
  windowDays: 42,        // clients can book six weeks ahead
  leadHours: 3,
  // DEMO ONLY until his real calendar is connected: Tom books weeks in advance,
  // so the next ~2 weeks show fully booked, the third week nearly full.
  bookedOutDays: 15,
  demand: 0.6,

  // Real menu: matches Tom's Booksy profile (checked Dec 2, 2026). Keep these in step with Booksy.
  booksy: 'https://booksy.com/en-us/1002507_thomas-fugate-barber_barber-shop_134590_cincinnati',
  instagram: 'https://www.instagram.com/tommy.taperz/',
  rating: { score: '5.0', count: 21, source: 'Booksy' },

  categories: ['Cuts', 'Beard & Shave', 'Bring Someone'],

  services: [
    { id: 'signature', cat: 'Cuts', name: 'Haircut', price: 40, mins: 45,
      desc: 'A personalized cut with precision line work, hot towel, shampoo and style.' },
    { id: 'quick', cat: 'Cuts', name: 'Quick Cut / Tune-Up', price: 35, mins: 30,
      desc: 'A quick trim or maintenance cut between full appointments. No wash, style or hot towel.' },
    { id: 'kids', cat: 'Cuts', name: 'Kids Cut', price: 35, mins: 30,
      desc: 'For ages 3 to 10. Hair wash offered. Older than 10, book a Haircut.' },

    { id: 'cutbeard', cat: 'Beard & Shave', name: 'Haircut + Beard Grooming', price: 50, mins: 60,
      desc: 'Precision cut and beard sculpting, hot towel with hot foam, wash and style.' },
    { id: 'shavebeard', cat: 'Beard & Shave', name: 'Head Shave + Beard Grooming', price: 50, mins: 60,
      desc: 'A close head shave with beard trim, shaping and clean-up, finished with a hot towel.' },
    { id: 'beard', cat: 'Beard & Shave', name: 'Beard Grooming', price: 30, mins: 30,
      desc: 'Beard trim, shaping and clean-up.' },

    { id: 'plusone', cat: 'Bring Someone', name: 'You Plus One', price: 70, mins: 90,
      desc: 'Father and son, or you and a friend: two cuts back to back, with hot towel and wash.' }
  ],

  addons: [],
  requestWindows: [],

  // value = what the same visits cost at the regular prices above
  memberships: [
    { id: 'fortnight', name: 'The Fortnight', price: 72, value: 80, per: '$36 a cut',
      perks: ['Two haircuts every month', 'Your day and hour, held every other week', 'Tune-ups between cuts at $30', 'Unused cuts carry over for 30 days'] },
    { id: 'lines', name: 'The Fortnight & Tune-Ups', price: 130, value: 150, feature: true, per: 'Two cuts and two tune-ups',
      perks: ['Two haircuts every month', 'Two Quick Cut tune-ups in between', 'A fresh line every week, held at your hour', 'First call on new openings'] },
    { id: 'weekly', name: 'The Weekly', price: 140, value: 160, per: '$35 a cut',
      perks: ['A haircut every week', 'The same day and hour, yours for as long as you keep it', 'Priority on holiday and event dates', 'Beard grooming add-on at $20'] }
  ],

  giftAmounts: [50, 100, 150, 250],
  tipOptions: [0, 18, 20, 25]
};
