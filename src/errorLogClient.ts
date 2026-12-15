// src/errorLogClient.ts
//
// THE BROWSER'S HALF OF THE ERROR LOG, FOR ALL THREE APPS, PRODUCTION ONLY: a small script in <head> (listening before React hydrates) sends to the app's POST /api/client-errors:
//   1. every uncaught error and unhandled promise rejection;
//   2. what the page writes with console.error and console.warn (the original console still runs first, so the browser's own console is unchanged);
//   3. an API call that failed: the server answered 500 or more, or the network did not answer (not a refusal such as 401, 403 or 404, which is normal; not a call the page itself cancelled).
// Each is sent as the message, the stack and the page's PATH only (never its query, never what the person typed or saw); a request is named by its METHOD and PATH, never its query or body. At most 8 different ones per page load; the server limits and
// groups the rest and masks every text again before it is stored (errorScrub.ts). NOT sent, on purpose: console.log / info / debug (they are chatter and may carry what the person sees), failed pictures, browser extensions.
// What a console message holds is whatever the page's code wrote into it: the server masks e-mail addresses, numbers that identify a person, tokens and links' queries, but NOT a name; so write no person's name into console.error.

export const CLIENT_ERROR_URL = "/api/client-errors";

export function clientErrorScript(url: string = CLIENT_ERROR_URL): string {
  return `(function(){
  if (window.__dspErrorReporter) return; window.__dspErrorReporter = true;
  var URL_ = ${JSON.stringify(url)}, MAX = 8, sent = {}, n = 0;
  function send(message, stack) {
    try {
      message = String(message == null ? "" : message);
      if (!message || n >= MAX) return;
      if (/-extension:\\/\\//.test(String(stack || "") + message)) return;
      var key = message.slice(0, 120) + "|" + String(stack || "").split("\\n")[1];
      if (sent[key]) return; sent[key] = 1; n++;
      var body = JSON.stringify({ message: message.slice(0, 1000), stack: String(stack || "").slice(0, 3000), page: location.pathname });
      if (navigator.sendBeacon && navigator.sendBeacon(URL_, new Blob([body], { type: "application/json" }))) return;
      if (window.__dspRawFetch) window.__dspRawFetch(URL_, { method: "POST", headers: { "content-type": "application/json" }, body: body, keepalive: true }).catch(function () {});
    } catch (e) {}
  }
  window.addEventListener("error", function (ev) {
    var t = ev && ev.target;
    if (t && t !== window && t.nodeName) return;
    send(ev.message || (ev.error && ev.error.message), ev.error && ev.error.stack);
  }, true);
  window.addEventListener("unhandledrejection", function (ev) {
    var r = ev && ev.reason;
    send("Unhandled promise rejection: " + (r && r.message ? r.message : String(r)), r && r.stack);
  });
  function text(a) {
    if (typeof a === "string") return a;
    if (a && a.message) return String(a.message);
    try { return JSON.stringify(a); } catch (e) { return String(a); }
  }
  ["error", "warn"].forEach(function (level) {
    var native = console[level];
    if (typeof native !== "function") return;
    console[level] = function () {
      try { native.apply(console, arguments); } catch (e) {}
      try {
        var args = Array.prototype.slice.call(arguments), err = null;
        for (var i = 0; i < args.length; i++) if (args[i] && args[i].stack) { err = args[i]; break; }
        send("console." + level + ": " + args.map(text).join(" ").slice(0, 600), err && err.stack);
      } catch (e) {}
    };
  });
  if (window.fetch) {
    var raw = window.fetch;
    window.__dspRawFetch = function () { return raw.apply(window, arguments); };
    window.fetch = function (input, init) {
      var p = raw.apply(this, arguments);
      try {
        var method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
        var u = typeof input === "string" ? input : (input && input.url) || String(input || "");
        var path = ""; try { path = new URL(u, location.href).pathname; } catch (e) { path = String(u).split("?")[0]; }
        if (path !== URL_) p.then(function (res) {
          if (res && res.status >= 500) send("HTTP " + res.status + " " + method + " " + path);
        }, function (err) {
          if (err && err.name === "AbortError") return;
          send("Request failed: " + method + " " + path + " (" + (err && err.message ? err.message : "no answer") + ")");
        });
      } catch (e) {}
      return p;
    };
  }
})();`;
}

export const CLIENT_ERROR_SCRIPT = clientErrorScript(CLIENT_ERROR_URL);
