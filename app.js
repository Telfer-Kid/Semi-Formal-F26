// Public page: RSVP form, "bring a date", and payment instructions.
(function () {
  var EVENT = window.EVENT;
  var S = window.Site;
  var $ = function (id) { return document.getElementById(id); };

  var form = $("rsvp-form");
  var payStep = $("pay-step");
  var dateToggle = $("date-toggle");
  var dateBox = $("date-box");
  var dateInput = $("dateName");
  var errorEl = $("form-error");
  var submitBtn = $("submit-btn");
  var bringingDate = false;

  function ticketCount() { return bringingDate ? 2 : 1; }
  function ticketWord(n) { return n === 2 ? "2 tickets" : "1 ticket"; }

  function updateTotal() {
    var n = ticketCount();
    $("ticket-label").textContent = ticketWord(n).toUpperCase();
    $("total").textContent = S.money(n * EVENT.price);
  }

  function setDate(on) {
    bringingDate = on;
    dateToggle.setAttribute("aria-pressed", on ? "true" : "false");
    $("date-toggle-text").textContent = on ? "BRINGING A DATE" : "BRING A DATE";
    $("date-toggle-icon").textContent = on ? "×" : "+";
    dateToggle.setAttribute("aria-label", on ? "Remove date" : "Bring a date");
    dateBox.hidden = !on;
    if (on) { dateInput.focus(); } else { dateInput.value = ""; dateInput.removeAttribute("aria-invalid"); }
    updateTotal();
  }

  dateToggle.addEventListener("click", function () { setDate(!bringingDate); });
  form.addEventListener("input", function (e) {
    if (e.target.getAttribute("aria-invalid")) { e.target.removeAttribute("aria-invalid"); errorEl.hidden = true; }
  });

  function showError(msg, field) {
    errorEl.textContent = msg;
    errorEl.hidden = false;
    if (field) { field.setAttribute("aria-invalid", "true"); field.focus(); }
  }
  function clearErrors() {
    errorEl.hidden = true;
    form.querySelectorAll("[aria-invalid]").forEach(function (el) { el.removeAttribute("aria-invalid"); });
  }

  function showPayment(res) {
    var n = res.tickets;
    var amount = S.money(res.amount);
    $("pay-tickets").textContent = ticketWord(n).toUpperCase();
    $("pay-tickets-lower").textContent = ticketWord(n);
    $("pay-amount").textContent = amount;
    $("pay-amount-inline").textContent = amount;
    $("pay-ref").textContent = EVENT.name + " – " + res.name;
    form.hidden = true;
    payStep.hidden = false;
    var panel = $("panel");
    if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ behavior: "smooth", block: "start" });
    $("pay-heading").focus({ preventScroll: true });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    clearErrors();
    var name = $("name").value.trim();
    var email = $("email").value.trim();
    var dateName = dateInput.value.trim();

    if (name.length < 2) return showError("Please enter your full name.", $("name"));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError("Please enter a valid email address.", $("email"));
    if (bringingDate && dateName.length < 2) return showError("Please enter your date's full name, or tap “Bringing a date” to remove it.", dateInput);

    submitBtn.disabled = true;
    submitBtn.textContent = "RESERVING…";
    S.api("rsvp", { name: name, email: email, dateName: bringingDate ? dateName : "" })
      .then(showPayment)
      .catch(function (err) { showError(err.message); })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = "RESERVE MY TICKET";
      });
  });

  $("copy-btn").addEventListener("click", function () {
    var btn = this;
    S.copyText(EVENT.paymentEmail).then(function () {
      btn.textContent = "COPIED";
      setTimeout(function () { btn.textContent = "COPY"; }, 2000);
    }).catch(function () { S.toast("Couldn't copy — press and hold the email to copy it."); });
  });

  $("change-btn").addEventListener("click", function () {
    payStep.hidden = true;
    form.hidden = false;
    $("name").focus();
  });

  updateTotal();
})();
