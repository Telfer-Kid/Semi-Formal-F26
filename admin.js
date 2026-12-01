// Admin page: login, dashboard, manage tickets.
(function () {
  var EVENT = window.EVENT;
  var S = window.Site;
  var $ = function (id) { return document.getElementById(id); };
  var TOKEN_KEY = "blackout_admin_token";

  var state = { rows: [], costs: [], price: EVENT.price, tab: "dash", search: "" };

  function token() { try { return sessionStorage.getItem(TOKEN_KEY); } catch (e) { return null; } }
  function setToken(t) { try { t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY); } catch (e) {} }

  function showLogin(msg) {
    $("app-view").hidden = true;
    $("login-view").hidden = false;
    if (msg) { $("login-error").textContent = msg; $("login-error").hidden = false; }
    $("password").focus();
  }
  function showApp() {
    $("login-view").hidden = true;
    $("app-view").hidden = false;
  }

  function authFail(err) {
    if (err.code === "AUTH") { setToken(null); showLogin("Your session expired. Please log in again."); return true; }
    return false;
  }

  // ---------- login ----------
  $("login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var pw = $("password").value;
    $("login-error").hidden = true;
    if (!pw) { $("login-error").textContent = "Enter the admin password."; $("login-error").hidden = false; return; }
    var btn = $("login-btn");
    btn.disabled = true; btn.textContent = "CHECKING…";
    S.api("login", { password: pw })
      .then(function (res) {
        setToken(res.token);
        $("password").value = "";
        showApp();
        load();
      })
      .catch(function (err) { $("login-error").textContent = err.message; $("login-error").hidden = false; })
      .finally(function () { btn.disabled = false; btn.textContent = "LOG IN"; });
  });

  $("logout-btn").addEventListener("click", function () { setToken(null); showLogin(); });

  // ---------- tabs ----------
  function setTab(tab) {
    state.tab = tab;
    $("tab-dash").hidden = tab !== "dash";
    $("tab-tickets").hidden = tab !== "tickets";
    document.querySelectorAll(".tabs .tab[data-tab]").forEach(function (b) {
      if (b.getAttribute("data-tab") === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
  }
  document.querySelectorAll("[data-tab]").forEach(function (b) {
    b.addEventListener("click", function () { setTab(b.getAttribute("data-tab")); });
  });

  // ---------- data ----------
  function load() {
    $("sync-time").textContent = "loading…";
    return S.api("list", { token: token() })
      .then(function (res) {
        state.rows = res.rows || [];
        state.costs = res.costs || [];
        state.price = Number(res.price) || EVENT.price;
        $("sync-time").textContent = "updated " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        render();
      })
      .catch(function (err) {
        if (!authFail(err)) { $("sync-time").textContent = "couldn't load"; S.toast(err.message); }
      });
  }
  $("refresh-btn").addEventListener("click", load);
  if (EVENT.sheetUrl) { $("sheet-link").href = EVENT.sheetUrl; $("sheet-link").hidden = false; }

  function setStatus(row, status) {
    var prev = row.status;
    row.status = status;
    render();
    S.api("setStatus", { token: token(), id: row.id, status: status })
      .then(function () {
        var msg = { paid: "marked as paid", unpaid: "marked as unpaid", removed: "removed" }[status];
        S.toast(row.name + " " + msg);
      })
      .catch(function (err) {
        row.status = prev;
        render();
        if (!authFail(err)) S.toast("Couldn't save: " + err.message);
      });
  }

  // ---------- render ----------
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  var LABEL = { paid: "PAID", unpaid: "UNPAID", removed: "REMOVED" };
  function pill(status) { return el("span", "pill pill-" + status, LABEL[status]); }

  function actionButtons(row, big) {
    var wrap = el("div", "actions");
    function add(label, cls, status) {
      var b = el("button", "btn-sm " + cls, label);
      b.type = "button";
      b.setAttribute("aria-label", label.toLowerCase() + ": " + row.name);
      b.addEventListener("click", function () {
        if (status === "removed" && !confirm("Remove " + row.name + " from the guest list and revenue?")) return;
        setStatus(row, status);
      });
      wrap.appendChild(b);
    }
    if (row.status === "unpaid") add("MARK PAID", "btn-paid", "paid");
    if (row.status === "paid") add(big ? "UNPAID" : "MARK UNPAID", "", "unpaid");
    if (row.status !== "removed") add("REMOVE", "btn-remove", "removed");
    else add("RESTORE", "", "unpaid");
    return wrap;
  }

  function render() {
    var price = state.price;
    var rows = state.rows;
    var sum = function (list) { return list.reduce(function (a, r) { return a + Number(r.tickets || 1); }, 0); };
    var paid = rows.filter(function (r) { return r.status === "paid"; });
    var unpaid = rows.filter(function (r) { return r.status === "unpaid"; });
    var removed = rows.filter(function (r) { return r.status === "removed"; });
    var paidT = sum(paid), unpaidT = sum(unpaid);
    var revenue = paidT * price;
    var projected = (paidT + unpaidT) * price;
    var totalCost = state.costs.reduce(function (a, c) { return a + (Number(c.amount) || 0); }, 0);
    var net = revenue - totalCost;
    var beTickets = price > 0 ? Math.ceil(totalCost / price) : 0;
    var need = Math.max(0, beTickets - paidT);
    var pct = totalCost > 0 ? Math.min(100, Math.round(revenue / totalCost * 100)) : 100;

    $("m-attending").textContent = paidT + unpaidT;
    $("m-paid").textContent = paidT + " paid";
    $("m-unpaid").textContent = unpaidT + " unpaid";
    $("m-revenue").textContent = S.moneyShort(revenue);
    $("m-projected").textContent = S.moneyShort(projected) + " projected if all unpaid pay";
    $("m-cost").textContent = S.moneyShort(totalCost);
    $("m-price").textContent = S.moneyShort(price) + " per ticket";
    $("m-net").textContent = (net >= 0 ? "+" : "") + S.moneyShort(net);
    $("m-net").style.color = net < 0 ? "var(--red)" : "var(--green)";
    $("m-net-card").style.borderTopColor = net < 0 ? "var(--red)" : "var(--green)";
    $("m-breakeven-note").textContent = totalCost === 0 ? "Add costs in the Sheet" : need > 0 ? need + " more paid tickets to break even" : "Break-even reached";
    $("be-needed").textContent = paidT + " of " + beTickets + " paid tickets needed";
    $("be-fill").style.width = pct + "%";
    $("be-bar").setAttribute("aria-valuenow", pct);
    $("be-text").textContent = pct + "% · " + S.moneyShort(revenue) + " / " + S.moneyShort(totalCost);

    var cl = $("cost-list"); cl.textContent = "";
    if (!state.costs.length) cl.appendChild(el("div", "empty", "No costs yet."));
    state.costs.forEach(function (c) {
      var r = el("div", "list-row");
      r.appendChild(el("span", "", c.item));
      r.appendChild(el("span", "", S.moneyShort(c.amount))).style.fontWeight = "600";
      cl.appendChild(r);
    });
    $("cost-total").textContent = S.moneyShort(totalCost);

    var al = $("attending-list"); al.textContent = "";
    var active = rows.filter(function (r) { return r.status !== "removed"; });
    if (!active.length) al.appendChild(el("div", "empty", "No reservations yet."));
    active.forEach(function (r) {
      var row = el("div", "list-row");
      var who = el("span", "", r.name);
      if (r.dateName) who.appendChild(el("span", "muted", " + " + r.dateName));
      row.appendChild(who);
      row.appendChild(pill(r.status));
      al.appendChild(row);
    });

    $("c-paid").textContent = paidT + " PAID";
    $("c-unpaid").textContent = unpaidT + " UNPAID";
    $("c-removed").textContent = removed.length + " REMOVED";

    // tickets table + phone cards
    var q = state.search.toLowerCase();
    var list = rows.filter(function (r) { return !q || (r.name + " " + r.email + " " + (r.dateName || "")).toLowerCase().indexOf(q) >= 0; });
    var tb = $("ticket-rows"); tb.textContent = "";
    var cards = $("ticket-cards"); cards.textContent = "";
    if (!list.length) {
      var tr = el("tr"); var td = el("td", "empty", q ? "No matches." : "No reservations yet."); td.colSpan = 6; tr.appendChild(td); tb.appendChild(tr);
      cards.appendChild(el("div", "card empty", q ? "No matches." : "No reservations yet."));
    }
    list.forEach(function (r) {
      var tr = el("tr", r.status === "removed" ? "is-removed" : "");
      var nameTd = el("td");
      nameTd.appendChild(el("div", "", r.name)).style.fontWeight = "500";
      if (r.dateName) nameTd.appendChild(el("div", "muted", "+ " + r.dateName)).style.fontSize = "12px";
      tr.appendChild(nameTd);
      tr.appendChild(el("td", "muted", r.email));
      tr.appendChild(el("td", "", String(r.tickets)));
      tr.appendChild(el("td", "", S.moneyShort(r.tickets * price)));
      var st = el("td"); st.appendChild(pill(r.status)); tr.appendChild(st);
      var ac = el("td"); ac.appendChild(actionButtons(r, false)); tr.appendChild(ac);
      tb.appendChild(tr);

      var card = el("div", "card ticket-card" + (r.status === "removed" ? " is-removed" : ""));
      var top = el("div", "row-between"); top.style.alignItems = "flex-start"; top.style.flexWrap = "nowrap";
      var info = el("div"); info.style.cssText = "display:flex;flex-direction:column;gap:3px;min-width:0";
      info.appendChild(el("span", "", r.name)).style.fontSize = "16px";
      if (r.dateName) info.appendChild(el("span", "muted", "+ " + r.dateName)).style.fontSize = "13px";
      var em = info.appendChild(el("span", "muted", r.email)); em.style.fontSize = "13px"; em.style.wordBreak = "break-all";
      top.appendChild(info); top.appendChild(pill(r.status));
      var bottom = el("div", "row-between"); bottom.style.cssText = "align-items:center;border-top:1px solid var(--line);padding-top:12px;flex-wrap:nowrap";
      bottom.appendChild(el("span", "metric-sub", r.tickets + (r.tickets === 2 ? " tickets · " : " ticket · ") + S.moneyShort(r.tickets * price)));
      bottom.appendChild(actionButtons(r, true));
      card.appendChild(top); card.appendChild(bottom);
      cards.appendChild(card);
    });
  }

  $("search").addEventListener("input", function () { state.search = this.value.trim(); render(); });

  // ---------- start ----------
  if (token()) { showApp(); load(); } else { showLogin(); }
})();
