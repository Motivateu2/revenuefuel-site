/* Revenue Fuel preview "I'm interested" button + short form.
   One line in each preview's <head>, right after the tracker:
     <script src="/rf-interest.js" defer></script>
   What it does:
     - turns every "Email us" link on the page into an "I'm interested" button
       (and a card headed "Email us" into an "I'm interested" card)
     - adds an "I'm interested" button to the "Free preview built for ... by Revenue Fuel" ribbon
     - adds a small floating "I'm interested" pill so it is always one tap away
     - opens a short form (name, email or mobile, optional note) that posts to the
       same Formspree form the revenuefuel.ai home page uses; it lands in Jason's Gmail
   Nothing is stored in the browser: no cookies, no localStorage.
   On localhost / file:// the form does a dry run and sends nothing.
   Counts in the visit tracker: "tapped I'm interested", "sent the interest form". */
(function () {
  "use strict";
  if (window.__rfInterest) return;
  window.__rfInterest = true;

  var ENDPOINT = "https://formspree.io/f/xppqjkrl";
  var LIVE = !/^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname);
  var LABEL = "I’m interested";

  var slug = location.pathname.replace(/^\/+|\/+$/g, "").replace(/^p\//, "").split("/").pop() || "home";

  function businessName() {
    var r = document.querySelector(".ribbon, [class*=ribbon]");
    var t = r ? r.textContent : "";
    var m = t.match(/built for\s+(.+?)\s+by Revenue Fuel/i);
    if (m) return m[1].replace(/\s+/g, " ").trim();
    var sm = document.querySelector(".rfs-msg");
    m = sm && sm.textContent.match(/concept for\s+(.+?)\.\s+(?:Like it\?|We can)/i);
    if (m) return m[1].replace(/\s+/g, " ").trim();
    return slug.replace(/-/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  var BIZ = businessName();
  // Advisor previews carry the Revenue Fuel strip; we already have the firm's contact, so the form only asks about the design.
  var ADV = !!document.querySelector(".rfs");

  /* ---------- styles (all prefixed rfi- so they never touch the page) ---------- */
  var css =
    ".rfi-btn{text-transform:none;font:700 13px/1 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#FF8340;color:#1A120C;border:0;border-radius:999px;padding:8px 14px;cursor:pointer;letter-spacing:0;white-space:nowrap;text-decoration:none;display:inline-block}" +
    ".rfi-btn:hover{background:#ff9658}.rfi-btn:focus-visible,.rfi-x:focus-visible{outline:3px solid #1A120C;outline-offset:2px}" +
    ".rfs a.rfs-s.rfi-strip{background:#FF8340;color:#1A120C;border:0}.rfs a.rfs-s.rfi-strip:hover{opacity:1;background:#ff9658}" +
    ".rfi-rib{margin-left:10px;padding:5px 11px;font-size:clamp(10.5px,2.9vw,12.5px)}" +
    ".rfi-pill{position:fixed;right:14px;bottom:14px;z-index:2147483000;font-size:15px;padding:13px 20px;box-shadow:0 6px 22px rgba(0,0,0,.28)}" +
    "dialog.rfi-dlg{margin:auto;position:fixed;inset:0;border:0;border-radius:18px;padding:0;width:min(440px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;background:#fff;color:#131814;font:16px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.4)}" +
    "dialog.rfi-dlg *{text-transform:none;letter-spacing:normal;box-sizing:border-box}" +
    "dialog.rfi-dlg::backdrop{background:rgba(19,24,20,.6)}" +
    ".rfi-card{padding:26px 22px 22px;position:relative}" +
    ".rfi-x{position:absolute;top:10px;right:10px;width:36px;height:36px;border:0;background:transparent;border-radius:50%;cursor:pointer;color:#57615A;font-size:24px;line-height:1}" +
    ".rfi-card h2{font:800 22px/1.2 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;margin:0 28px 6px 0;color:#131814}" +
    ".rfi-sub{margin:0 0 16px;color:#57615A;font-size:15px}" +
    ".rfi-f{display:block;margin:0 0 12px}.rfi-f span{display:block;font-size:13px;font-weight:700;margin:0 0 4px;color:#131814}" +
    ".rfi-f i{font-style:normal;font-weight:400;color:#57615A}" +
    ".rfi-f input,.rfi-f textarea{box-sizing:border-box;width:100%;font:16px/1.3 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;padding:11px 12px;border:1.5px solid #DAE0D6;border-radius:10px;background:#fff;color:#131814}" +
    ".rfi-f textarea{min-height:68px;resize:vertical}" +
    ".rfi-f input:focus,.rfi-f textarea:focus{outline:3px solid #FFEADD;border-color:#FF8340}" +
    ".rfi-f [aria-invalid=true]{border-color:#B3261E}" +
    ".rfi-go{width:100%;font-size:16px;padding:14px 18px;border-radius:12px;margin-top:4px}" +
    ".rfi-go[disabled]{opacity:.6;cursor:default}" +
    ".rfi-st{margin:10px 0 0;font-size:14px;min-height:0}.rfi-st.err{color:#B3261E}" +
    ".rfi-fine{margin:12px 0 0;font-size:12.5px;color:#57615A}.rfi-fine a{color:#AE450D}" +
    ".rfi-q{border:0;margin:0 0 14px;padding:0;min-width:0}.rfi-q legend{padding:0;margin:0 0 7px;font-size:13px;font-weight:700;color:#131814}" +
    ".rfi-opts{display:flex;flex-wrap:wrap;gap:7px}.rfi-opts label{cursor:pointer;position:relative}" +
    ".rfi-opts input{position:absolute;opacity:0;width:1px;height:1px;margin:0}" +
    ".rfi-opts span{display:inline-block;padding:9px 13px;border:1.5px solid #DAE0D6;border-radius:999px;font-size:14px;line-height:1.2;color:#131814;background:#fff}" +
    ".rfi-opts input:checked+span{background:#FFEADD;border-color:#FF8340;font-weight:700}" +
    ".rfi-opts input:focus-visible+span{outline:3px solid #1A120C;outline-offset:2px}" +
    ".rfi-hint{margin:-6px 0 14px;font-size:12.5px;color:#57615A}" +
    ".rfi-cond{margin:-4px 0 14px}dialog.rfi-dlg [hidden]{display:none!important}" +
    ".rfi-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}" +
    ".rfi-done{text-align:center;padding:10px 0 4px}.rfi-done b{display:block;font-size:20px;margin-bottom:6px}" +
    ".rfi-done .rfi-btn{margin-top:16px}";
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- the dialog ---------- */
  var dlg, form, status, goBtn;
  function q(name, legend, opts) { // a row of tap-to-pick pills
    return '<fieldset class="rfi-q"><legend>' + legend + '</legend><div class="rfi-opts">' +
      opts.map(function (o) { return '<label><input type="radio" name="' + name + '" value="' + o + '"><span>' + o + '</span></label>'; }).join("") +
      '</div></fieldset>';
  }
  function reveal() { // follow-up lines appear only when they apply
    var who = form.elements.who ? form.elements.who.value : "", reach = form.elements.reach ? form.elements.reach.value : "";
    var show = { who: !!who && who !== "Just me", reach: reach === "Call" || reach === "Text" };
    Array.prototype.forEach.call(form.querySelectorAll(".rfi-cond"), function (el) { el.hidden = !show[el.getAttribute("data-for")]; });
  }
  function build() {
    dlg = document.createElement("dialog");
    dlg.className = "rfi-dlg";
    dlg.setAttribute("aria-labelledby", "rfi-t");
    dlg.innerHTML =
      '<div class="rfi-card">' +
      '<button class="rfi-x" type="button" aria-label="Close">&times;</button>' +
      '<div data-body>' +
      '<h2 id="rfi-t"></h2>' +
      (ADV
        ? '<p class="rfi-sub">Happy to help. Answer what you like, skip what you don&rsquo;t, and we&rsquo;ll follow up from there.</p>'
        : '<p class="rfi-sub">Tell us where to reach you and we&rsquo;ll take it from here. It takes about 30 seconds.</p>') +
      '<form novalidate data-rf-interest>' +
      (ADV
        ? q("who", "Who will we be working with?", ["Just me", "Me and our compliance officer", "Someone else on our team"]) +
          '<p class="rfi-hint">We&rsquo;re happy to work directly with your compliance officer and send them a review copy of every page.</p>' +
          '<label class="rfi-f rfi-cond" data-for="who" hidden><span>Their name and email <i>(optional)</i></span><input name="who_contact" type="text" autocomplete="off"></label>' +
          q("when", "When would you like it live?", ["As soon as possible", "In the next month or two", "Just exploring for now"]) +
          q("reach", "Best way to reach you?", ["Email", "Call", "Text"]) +
          '<label class="rfi-f rfi-cond" data-for="reach" hidden><span>Best number</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel"></label>' +
          '<label class="rfi-f"><span>Anything you&rsquo;d love to keep or change? <i>(optional)</i></span><textarea name="note"></textarea></label>'
        : '<label class="rfi-f"><span>Your name</span><input name="name" type="text" autocomplete="name" required></label>' +
          '<label class="rfi-f"><span>Mobile</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel"></label>' +
          '<label class="rfi-f"><span>Email</span><input name="email" type="email" autocomplete="email" inputmode="email"></label>' +
          '<label class="rfi-f"><span>Anything we should know? <i>(optional)</i></span><textarea name="note"></textarea></label>') +
      '<div class="rfi-hp" aria-hidden="true"><label>Leave blank<input name="_gotcha" type="text" tabindex="-1" autocomplete="off"></label></div>' +
      '<button class="rfi-btn rfi-go" type="submit">Send</button>' +
      '<p class="rfi-st" role="status" aria-live="polite"></p>' +
      '<p class="rfi-fine">' + (ADV ? '' : 'Mobile or email &mdash; either one is fine. ') + 'Sending this charges nothing and publishes nothing. <a href="/privacy.html" target="_blank" rel="noopener">Privacy</a></p>' +
      '</form></div></div>';
    dlg.querySelector("#rfi-t").textContent = "Let’s get " + BIZ + " started";
    document.body.appendChild(dlg);
    form = dlg.querySelector("form");
    status = dlg.querySelector(".rfi-st");
    goBtn = dlg.querySelector(".rfi-go");
    dlg.querySelector(".rfi-x").addEventListener("click", function () { dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    form.addEventListener("submit", submit);
    form.addEventListener("change", reveal);
    form.addEventListener("input", function (e) {
      if (e.target.getAttribute("aria-invalid") === "true") e.target.setAttribute("aria-invalid", "false");
    });
  }

  function open(e) {
    if (e) e.preventDefault();
    if (!dlg) build();
    if (!dlg.open) dlg.showModal();
    var first = !ADV && form && form.querySelector("input[name=name]");
    if (first && !dlg.querySelector("[data-done]")) setTimeout(function () { first.focus(); }, 30);
  }

  function msg(text, isErr) {
    status.textContent = text;
    status.className = "rfi-st" + (isErr ? " err" : "");
  }

  function submit(e) {
    e.preventDefault();
    var f = form.elements;
    if (ADV) { // nothing required: the tap itself is the signal
      if (f._gotcha.value) return done();
      var ph = f.phone.value.trim();
      if (ph && ph.replace(/\D/g, "").length < 10) { f.phone.setAttribute("aria-invalid", "true"); f.phone.focus(); return msg("That number doesn\u2019t look right.", true); }
      var whoV = f.who.value, reachV = f.reach.value;
      return send({
        "Working with": whoV || "(skipped)",
        "Their name and email": whoV && whoV !== "Just me" ? f.who_contact.value.trim() : "",
        "Timing": f.when.value || "(skipped)",
        "Best way to reach": reachV || "(skipped)",
        "Best number": reachV === "Call" || reachV === "Text" ? ph : "",
        "Keep or change": f.note.value.trim(),
        business: BIZ, preview: slug, page: location.href.split("#")[0], when: new Date().toISOString(),
        _subject: "Advisor preview interest: " + BIZ
      });
    }
    var name = f.name.value.trim(), phone = f.phone.value.trim(), email = f.email.value.trim();
    var okEmail = /^\S+@\S+\.\S+$/.test(email);
    var okPhone = phone.replace(/\D/g, "").length >= 10;
    [f.name, f.phone, f.email].forEach(function (el) { el.setAttribute("aria-invalid", "false"); });
    if (!name) { f.name.setAttribute("aria-invalid", "true"); f.name.focus(); return msg("Please add your name.", true); }
    if (!okEmail && !okPhone) {
      var bad = email ? f.email : f.phone;
      if (!email && !phone) { f.phone.setAttribute("aria-invalid", "true"); f.email.setAttribute("aria-invalid", "true"); }
      else bad.setAttribute("aria-invalid", "true");
      (email ? f.email : f.phone).focus();
      return msg(email || phone ? "That mobile number or email doesn’t look right." : "Please add a mobile number or an email.", true);
    }
    if (email && !okEmail) { f.email.setAttribute("aria-invalid", "true"); f.email.focus(); return msg("That email doesn’t look right.", true); }
    if (phone && !okPhone) { f.phone.setAttribute("aria-invalid", "true"); f.phone.focus(); return msg("That mobile number doesn’t look right.", true); }
    if (f._gotcha.value) return done(); // bot: pretend it worked

    var payload = {
      name: name, phone: phone, email: email, note: f.note.value.trim(),
      business: BIZ, preview: slug, page: location.href.split("#")[0], when: new Date().toISOString(),
      _subject: "Preview interest: " + BIZ
    };
    send(payload);
  }

  function send(payload) {
    goBtn.disabled = true;
    msg("Sending…", false);
    if (!LIVE) { // local dry run
      window.__rfInterestLast = payload;
      return setTimeout(done, 300);
    }
    fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(payload) })
      .then(function (r) { if (!r.ok) throw 0; done(); })
      .catch(function () {
        goBtn.disabled = false;
        msg("That didn’t go through. Please try again, or text or call us.", true);
      });
  }

  function done() {
    if (window.rfTrack) window.rfTrack("sent the interest form");
    var body = dlg.querySelector("[data-body]");
    body.innerHTML = '<div class="rfi-done" data-done><h2 style="margin:0 0 6px">Got it. Thank you!</h2>' +
      '<p class="rfi-sub" style="margin:0">' + (ADV ? 'Thanks. We&rsquo;ll follow up with you shortly about <b>' + esc(BIZ) + '</b>.' : 'We have your request for <b>' + esc(BIZ) + '</b> and we&rsquo;ll reach out to you shortly.') + '</p>' +
      '<button class="rfi-btn" type="button">Close</button></div>';
    body.querySelector(".rfi-btn").addEventListener("click", function () { dlg.close(); });
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- placing the buttons ---------- */
  function wire(el) {
    el.addEventListener("click", open);
    el.setAttribute("data-rfi", "1");
  }

  function turnIntoButton(a) {
    if (a.getAttribute("data-rfi")) return;
    a.setAttribute("href", "#interested");
    a.setAttribute("role", "button");
    a.removeAttribute("target");
    a.removeAttribute("data-track");
    a.textContent = LABEL;
    if (a.hasAttribute("aria-label")) a.setAttribute("aria-label", LABEL);
    if (a.classList.contains("rfs-s")) a.classList.add("rfi-strip");
    wire(a);
  }

  function replaceEmailUs() {
    // 1. any link whose text is just "Email us"
    var links = document.querySelectorAll("a");
    for (var i = 0; i < links.length; i++) {
      if (/^\s*email us\s*$/i.test(links[i].textContent)) turnIntoButton(links[i]);
    }
    // 2. a card headed "Email us": retitle it and turn its mailto link into the button
    var heads = document.querySelectorAll("h2,h3,h4");
    for (var j = 0; j < heads.length; j++) {
      var h = heads[j];
      if (!/^\s*email us\s*$/i.test(h.textContent)) continue;
      var card = h.parentElement;
      var a = card && card.querySelector('a[href^="mailto:"]');
      if (!a) continue;
      h.textContent = "Ready to get started?";
      var p = card.querySelector("p");
      if (p) p.textContent = "Tell us how to reach you and we’ll take it from here.";
      turnIntoButton(a);
    }
  }

  function addRibbonButton() {
    var r = document.querySelector(".ribbon");
    if (!r || r.querySelector(".rfi-rib")) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "rfi-btn rfi-rib"; b.textContent = LABEL;
    r.appendChild(b); wire(b);
  }

  var pill;
  function addPill() {
    pill = document.createElement("button");
    pill.type = "button"; pill.className = "rfi-btn rfi-pill"; pill.textContent = LABEL;
    document.body.appendChild(pill); wire(pill);
    placePill(); window.addEventListener("resize", placePill);
    setTimeout(placePill, 800); // after late-rendering bars appear
  }
  function placePill() { // sit above a fixed bottom bar if the page has one
    var bottom = 14, els = document.body.querySelectorAll("*"), vh = window.innerHeight;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el === pill || (dlg && dlg.contains(el))) continue;
      var cs = getComputedStyle(el);
      if ((cs.position === "fixed" || cs.position === "sticky") && cs.display !== "none" && cs.visibility !== "hidden") {
        var r = el.getBoundingClientRect();
        // a bar hugging the bottom edge of the screen
        if (r.height > 20 && r.width > window.innerWidth * 0.5 && r.bottom >= vh - 30 && r.top < vh && r.top > vh * 0.4) {
          bottom = Math.max(bottom, Math.round(vh - r.top) + 12);
        }
      }
    }
    pill.style.bottom = bottom + "px";
  }

  function init() {
    replaceEmailUs();
    if (document.querySelector(".rfs")) return; // advisor previews: the strips already carry the button
    addRibbonButton();
    addPill();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
