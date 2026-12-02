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

  categories: ['Cuts', 'Lines & Beard', 'Rituals', 'Private'],

  // price = public rate · founding = founding client rate (locked)
  services: [
    { id: 'signature', cat: 'Cuts', name: 'The Signature Cut', price: 60, mins: 60,
      desc: 'Consultation, cut, straight-razor line\u2011up and hot towel finish. The appointment Tom is known for.' },
    { id: 'clean', cat: 'Cuts', name: 'The Clean Cut', price: 45, mins: 30,
      desc: 'Clipper and shear cut, hot towel and style. Everything but the razor.' },
    { id: 'fade', cat: 'Cuts', name: 'Skin Fade & Razor Line', price: 55, mins: 50,
      desc: 'Bald, skin or shadow fade, edged square by straight razor.' },
    { id: 'locs', cat: 'Cuts', name: 'Locs, Taper & Part Lines', price: 80, mins: 75,
      desc: 'Taper or fade around the locs, razor-straight part lines and a clean edge\u2011up.' },
    { id: 'young', cat: 'Cuts', name: 'The Young Gentleman', price: 35, mins: 45,
      desc: 'For gentlemen twelve and under. Same chair, same standard.' },

    { id: 'lineup', cat: 'Lines & Beard', name: 'The Razor Line-Up', price: 25, mins: 20,
      desc: 'Hairline, temples and beard edges reset by straight razor between cuts. Book it on its own.' },
    { id: 'beard', cat: 'Lines & Beard', name: 'Beard Sculpt', price: 40, mins: 35,
      desc: 'Shape, bulk removal and razor line work, finished with hot towel, oil and balm.' },
    { id: 'cutbeard', cat: 'Lines & Beard', name: 'Cut & Beard Sculpt', price: 90, mins: 80,
      desc: 'The Signature Cut with a full beard sculpt.' },

    { id: 'shave', cat: 'Rituals', name: 'The Hot Towel Shave', price: 50, mins: 45,
      desc: 'Pre-shave oil, layered hot towels, a two-pass straight razor shave and a cold finish.' },
    { id: 'executive', cat: 'Rituals', name: 'The Executive', price: 120, mins: 110,
      desc: 'Signature Cut, beard sculpt or hot towel shave, scalp treatment and black mask. Close to two hours in the chair.' },

    { id: 'afterhours', cat: 'Private', name: 'After Hours', price: 100, mins: 75, request: true, deposit: 50,
      desc: 'The Signature Cut before or after hours. The suite is yours alone. Tom confirms the exact time personally.' },
    { id: 'housecall', cat: 'Private', name: 'The House Call', price: 200, from: true, mins: 90, request: true, deposit: 75,
      desc: 'Tom comes to you: home, office, hotel suite or wedding party. From $200 for one; groups quoted personally.' }
  ],

  addons: [
    { id: 'enhance', name: 'Line Enhancement', price: 10, desc: 'Natural-tone fill to sharpen hairline and beard.' },
    { id: 'design', name: 'Part or Design', price: 10, desc: 'A hard part or simple design, cut by razor.' },
    { id: 'mask', name: 'Black Mask & Steam', price: 15, desc: 'Charcoal mask, steam and cold towel.' },
    { id: 'scalp', name: 'Scalp Treatment', price: 10, desc: 'Exfoliating scrub and massage.' }
  ],

  requestWindows: ['Early — before 8 AM', 'Midday', 'Evening — after 7 PM', 'Late — after 9 PM'],

  // value = what the same visits cost at public à la carte prices
  memberships: [
    { id: 'fortnight', name: 'The Fortnight', price: 100, value: 120, per: '$50 a cut',
      perks: ['Two Signature Cuts every month', 'Your day and hour, held every other week', 'Line-ups between cuts at $15', 'Unused cuts carry over for 30 days'] },
    { id: 'lines', name: 'The Fortnight & Lines', price: 130, value: 170, feature: true, per: 'Two cuts and two line-ups',
      perks: ['Two Signature Cuts every month', 'Two Razor Line-Ups in between', 'A fresh line every week, held at your hour', 'First call on after-hours openings'] },
    { id: 'weekly', name: 'The Weekly', price: 180, value: 240, per: '$45 a cut',
      perks: ['A Signature Cut every week', 'The same day and hour, yours for as long as you keep it', 'Complimentary line enhancements', 'Priority on holiday and event dates'] }
  ],

  giftAmounts: [75, 150, 250, 500],
  tipOptions: [0, 18, 20, 25]
};
