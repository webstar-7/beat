/* ============================================================
   NYANSATEK tools sign-in (Passport, Fullbody, Video Editor,
   Graphic Studio, Beat). Same file in all five: keep them identical.

   The tool stays covered until someone signs in who may use it:
   an active NYANSATEK marketer (their Team Portal email and
   password), active NYANSATEK Resources staff, or the tool's demo
   login (staff@<tool>.demo, password in Resources > Demo logins).
   The check is public.nt_tools_access() in the nyansatek-misc
   Supabase project.

   Opened inside NYANSATEK Resources, the tool asks Resources for its
   access pass (postMessage) and checks it, so staff aren't asked again
   for each tab.
   Offline, someone who was let in on this device within the last
   14 days can keep working.
   ============================================================ */
(function () {
  var SB_URL = "https://uhjqhclfjqjbnaqqeutt.supabase.co";
  var SB_KEY = "sb_publishable_Qdy6DDmex9k62up4G-PoOw_HJox3e6p";
  var OK_KEY = "nt-tools-ok", OFFLINE_DAYS = 14;
  var RESOURCES = /^https:\/\/resources\.nyansatek\.systems$/;
  var sb = null, box = null;

  // cover the page straight away, before the tool draws anything
  var css = document.createElement("style");
  css.textContent =
    "#nt-gate{position:fixed;inset:0;z-index:2147483647;background:#0B1020;color:#E8E6E1;display:flex;align-items:center;justify-content:center;font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:20px}" +
    "#nt-gate form{width:100%;max-width:360px;background:#131A2E;border:1px solid #2A3350;border-radius:16px;padding:26px 24px}" +
    "#nt-gate h1{font-size:20px;margin:10px 0 4px}#nt-gate p{margin:0 0 16px;color:#9AA3B8;font-size:13.5px}" +
    "#nt-gate label{display:block;font-size:12.5px;color:#9AA3B8;margin:10px 0 4px}" +
    "#nt-gate input{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:1px solid #2A3350;background:#0B1020;color:#E8E6E1;font-size:15px}" +
    "#nt-gate .nt-go{width:100%;margin-top:16px;padding:12px;border:0;border-radius:10px;background:#E3A54C;color:#14130F;font-weight:700;font-size:15px;cursor:pointer}" +
    "#nt-gate .nt-go:disabled{opacity:.6}#nt-gate .err{color:#F28B82;font-size:13px;margin-top:10px;min-height:1em}" +
    "#nt-gate .logo{display:flex;align-items:center;gap:8px;font-weight:700;letter-spacing:.04em;color:#E3A54C;font-size:13px}" +
    "html.nt-locked body{overflow:hidden}html.nt-locked body>*:not(#nt-gate){visibility:hidden}";
  document.head.appendChild(css);
  document.documentElement.classList.add("nt-locked");

  function el(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstChild; }
  function show(msg) {
    if (!box) {
      box = el('<div id="nt-gate" role="dialog" aria-modal="true" aria-labelledby="nt-gate-h"><form autocomplete="on">' +
        '<div class="logo">NYANSATEK</div><h1 id="nt-gate-h">Sign in to ' + document.title.replace(/[<>&]/g, "") + '</h1>' +
        '<p>For NYANSATEK marketers and staff. Use your Team Portal email and password, or a demo login.</p>' +
        '<label for="nt-gate-e">Email</label><input id="nt-gate-e" type="email" autocomplete="username" required>' +
        '<label for="nt-gate-p">Password</label><input id="nt-gate-p" type="password" autocomplete="current-password" required>' +
        '<button type="submit" class="nt-go">Sign in</button><div class="err" id="nt-gate-err" role="alert"></div></form></div>');
      (document.body || document.documentElement).appendChild(box);
      box.querySelector("form").addEventListener("submit", signIn);
    }
    box.style.display = "flex";
    box.querySelector("#nt-gate-err").textContent = msg || "";
  }
  function open() {
    if (box) box.style.display = "none";
    document.documentElement.classList.remove("nt-locked");
    try { localStorage.setItem(OK_KEY, String(Date.now())); } catch (e) { /* private mode */ }
  }
  function okOffline() {
    try { var t = +localStorage.getItem(OK_KEY); return t && Date.now() - t < OFFLINE_DAYS * 864e5; } catch (e) { return false; }
  }

  // signed in: may this person use the tools?
  function check() {
    return sb.rpc("nt_tools_access").then(function (r) {
      if (r.error) throw r.error;
      if (r.data === true) return open();
      try { localStorage.removeItem(OK_KEY); } catch (e) { /* ignore */ }
      return sb.auth.signOut().then(function () { show("This account can't use the NYANSATEK tools. They're for NYANSATEK marketers and staff."); });
    });
  }
  function signIn(ev) {
    ev.preventDefault();
    var b = box.querySelector(".nt-go"), err = box.querySelector("#nt-gate-err");
    b.disabled = true; err.textContent = "";
    sb.auth.signInWithPassword({ email: box.querySelector("#nt-gate-e").value.trim(), password: box.querySelector("#nt-gate-p").value })
      .then(function (r) {
        if (r.error) { err.textContent = /invalid/i.test(r.error.message) ? "Wrong email or password." : "Couldn't sign in. Check your internet connection and try again."; return; }
        return check();
      })
      .catch(function () { err.textContent = "Couldn't sign in. Check your internet connection and try again."; })
      .then(function () { b.disabled = false; });
  }

  // inside NYANSATEK Resources: ask it for its current access pass, check it, keep nothing
  // (taking over its session would make the two renew the same sign-in and log each other out)
  function askResources() {
    return new Promise(function (resolve) {
      if (window.parent === window) return resolve(false);
      var done = false;
      function on(e) {
        if (!RESOURCES.test(e.origin) || !e.data || e.data.type !== "nt-session") return;
        window.removeEventListener("message", on); done = true;
        if (!e.data.access_token) return resolve(false);
        var c = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: "Bearer " + e.data.access_token } } });
        c.rpc("nt_tools_access").then(function (r) { resolve(!r.error && r.data === true); }, function () { resolve(false); });
      }
      window.addEventListener("message", on);
      try { window.parent.postMessage({ type: "nt-session-request" }, "https://resources.nyansatek.systems"); } catch (e) { /* ignore */ }
      setTimeout(function () { if (!done) { window.removeEventListener("message", on); resolve(false); } }, 2500);
    });
  }

  function start() {
    if (!window.supabase || !window.supabase.createClient) {
      if (okOffline()) return open();
      return show("Couldn't load the sign-in. Check your internet connection and reload the page.");
    }
    sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "nt-tools-auth" } });
    sb.auth.getSession()
      .then(function (r) {
        if (r.data && r.data.session) return check();
        return askResources().then(function (ok) { return ok ? open() : show(); });
      })
      .catch(function () {
        // offline: someone let in here recently keeps working; online, an error means the sign-in is no longer valid
        if (navigator.onLine === false && okOffline()) open();
        else show(navigator.onLine === false ? "You're offline. Connect to the internet to sign in." : "");
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.NTGate = { signOut: function () { try { localStorage.removeItem(OK_KEY); } catch (e) { /* ignore */ } return sb ? sb.auth.signOut().then(function () { location.reload(); }) : location.reload(); } };
})();
