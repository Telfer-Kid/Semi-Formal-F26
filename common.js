// Shared helpers for the public page and the admin page.
(function () {
  var EVENT = window.EVENT;

  // Fill every element marked data-cfg="key" with the value from config.js
  function fillConfig() {
    document.querySelectorAll("[data-cfg]").forEach(function (el) {
      var v = EVENT[el.getAttribute("data-cfg")];
      if (v === undefined || v === null) return;
      v = String(v);
      el.textContent = el.hasAttribute("data-upper") ? v.toUpperCase() : v;
    });
  }

  function money(n) {
    return "$" + Number(n).toFixed(2);
  }
  function moneyShort(n) {
    n = Math.round(Number(n) * 100) / 100;
    return (n < 0 ? "−$" : "$") + Math.abs(n).toLocaleString("en-CA", { maximumFractionDigits: 2 });
  }

  // Talk to the Google Apps Script. "text/plain" avoids a CORS preflight,
  // which Apps Script can't answer.
  function api(action, data) {
    if (!EVENT.apiUrl || EVENT.apiUrl.indexOf("PASTE_") === 0) {
      return Promise.reject(new Error("The site isn't connected to the Google Sheet yet (apiUrl in config.js)."));
    }
    var body = Object.assign({ action: action }, data || {});
    return fetch(EVENT.apiUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
      redirect: "follow"
    })
      .then(function (r) {
        if (!r.ok) throw new Error("Network error (" + r.status + "). Please try again.");
        return r.json();
      })
      .then(function (res) {
        if (!res || res.ok !== true) {
          var err = new Error((res && res.error) || "Something went wrong. Please try again.");
          err.code = res && res.code;
          throw err;
        }
        return res;
      });
  }

  function toast(msg) {
    var t = document.createElement("div");
    t.className = "toast";
    t.setAttribute("role", "status");
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    // fallback for older phones
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "absolute";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) {}
    ta.remove();
    return ok ? Promise.resolve() : Promise.reject(new Error("copy failed"));
  }

  window.Site = { fillConfig: fillConfig, money: money, moneyShort: moneyShort, api: api, toast: toast, copyText: copyText };
  fillConfig();
})();
