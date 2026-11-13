import { verifyCode, applyCommunity, communityKey } from "./verify.js";
import { Scanner, scanImageFile, cameraProblem } from "./scanner.js";
import { auth, history, prefs, community, ready, onAuthChange } from "./store.js";
import { icon, logo, productArt } from "./ui.js";

const app = document.getElementById("app");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (sel, root = app) => root.querySelector(sel);
const $$ = (sel, root = app) => [...root.querySelectorAll(sel)];
const go = (route) => { location.hash = "#/" + route; };

/* ---------- theme ---------- */
function applyTheme(t = prefs.get("theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "dark" ? "#121212" : "#e6e6e6");
}
const toggleTheme = () => { const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; prefs.set("theme", t); applyTheme(t); };

/* ---------- toast + sheets ---------- */
function toast(msg, ms = 2800) {
  $(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast"; el.setAttribute("role", "status"); el.textContent = msg;
  app.appendChild(el);
  setTimeout(() => el.remove(), ms);
}
function sheet(html, onMount) {
  closeSheet();
  const bd = document.createElement("div");
  bd.className = "sheet-backdrop";
  bd.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  bd.addEventListener("click", (e) => { if (e.target === bd || e.target.closest("[data-close]")) closeSheet(); });
  app.appendChild(bd);
  onMount?.(bd);
  bd.querySelector("input, textarea")?.focus();
  return bd;
}
const closeSheet = () => $(".sheet-backdrop")?.remove();

/* ---------- layout pieces ---------- */
const topbar = ({ back = false, theme = false } = {}) => `
  <div class="topbar">
    ${back ? `<button class="icon-btn" data-back aria-label="Back">${icon.back}</button>` : logo()}
    ${theme ? `<button class="icon-btn sun" data-theme-toggle aria-label="Toggle dark mode">${document.documentElement.dataset.theme === "dark" ? icon.moon : icon.sun}</button>` : ""}
  </div>`;
const tabbar = (on) => `
  <nav class="tabbar" aria-label="Main">
    ${[["home", "scan", "Scan"], ["history", "history", "History"], ["settings", "settings", "Settings"]]
      .map(([r, ic, label]) => `<button data-go="${r}" class="${on === r ? "on" : ""}" ${on === r ? 'aria-current="page"' : ""}>${icon[ic]}${label.toUpperCase()}</button>`).join("")}
  </nav>`;
function render(html, { tabs } = {}) {
  closeSheet();
  app.innerHTML = `<main class="screen">${html}</main>${tabs ? tabbar(tabs) : ""}`;
  $$("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
  $$("[data-back]").forEach((b) => b.addEventListener("click", () => history_back()));
  $$("[data-theme-toggle]").forEach((b) => b.addEventListener("click", () => { toggleTheme(); b.innerHTML = document.documentElement.dataset.theme === "dark" ? icon.moon : icon.sun; }));
  $(".screen").scrollTop = 0;
}
const history_back = () => (window.history.length > 1 ? window.history.back() : go("home"));
const busy = (btn, on, label) => { btn.disabled = on; if (label) btn.textContent = label; };

/* ---------- screens ---------- */
function splash(next) {
  app.innerHTML = `<main class="screen splash">${logo("logo-lg", true)}<div style="position:absolute;bottom:90px;text-align:center"><p style="font-size:13px">Welcome..</p><div class="dots"><i></i><i></i><i></i></div></div></main>`;
  setTimeout(next, 1400);
}

function passwordField(id, label, placeholder, autocomplete) {
  return `<div class="field"><label for="${id}">${label}</label><div class="input-wrap">
    <input class="input" id="${id}" type="password" placeholder="${placeholder}" autocomplete="${autocomplete}" required>
    <button type="button" class="icon-btn" data-reveal="${id}" aria-label="Show password">${icon.eye}</button></div></div>`;
}
function bindReveal() {
  $$("[data-reveal]").forEach((b) => b.addEventListener("click", () => {
    const inp = document.getElementById(b.dataset.reveal);
    const show = inp.type === "password";
    inp.type = show ? "text" : "password";
    b.innerHTML = show ? icon.eyeOff : icon.eye;
    b.setAttribute("aria-label", show ? "Hide password" : "Show password");
  }));
}

function login() {
  render(`
    <div class="center" style="margin:4px 0 40px">${logo("logo-lg", true).replace('class="logo-lg"', 'style="width:150px"')}</div>
    <p class="eyebrow">Welcome</p><h1>Log In</h1>
    <form id="f" novalidate>
      <div class="field"><label for="email">Email address</label><input class="input" id="email" type="email" placeholder="name@example.com" autocomplete="email" required></div>
      ${passwordField("pw", "Password", "Enter password", "current-password")}
      <div class="link-row"><button type="button" class="link" id="forgot">Forgot Password?</button></div>
      <p class="form-error" id="err" aria-live="polite"></p>
      <button class="btn" id="submit">Log In</button>
    </form>
    <div class="or">OR</div>
    <button class="btn outline" id="google">${googleG}Continue with Google</button>
    <p class="foot">Don't have an account?<button data-go="signup">Sign Up</button></p>`);
  bindReveal();
  $("#f").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("#submit"); busy(btn, true, "Logging in…"); $("#err").textContent = "";
    try { await auth.logIn($("#email").value, $("#pw").value); afterAuth(); }
    catch (err) { $("#err").textContent = err.message; busy(btn, false, "Log In"); }
  });
  $("#google").addEventListener("click", googleSignIn);
  $("#forgot").addEventListener("click", forgotPassword);
}

function signup() {
  render(`
    ${topbar({ back: true })}
    <p class="eyebrow">Create account</p><h1>Sign Up</h1>
    <form id="f" novalidate>
      <div class="field"><label for="name">Full name</label><input class="input" id="name" placeholder="Your name" autocomplete="name" required></div>
      <div class="field"><label for="email">Email address</label><input class="input" id="email" type="email" placeholder="name@example.com" autocomplete="email" required></div>
      ${passwordField("pw", "Password", "At least 8 characters", "new-password")}
      ${passwordField("pw2", "Confirm password", "Re-enter password", "new-password")}
      <p class="form-error" id="err" aria-live="polite"></p>
      <button class="btn" id="submit">Create Account</button>
    </form>
    <div class="or">OR</div>
    <button class="btn outline" id="google">${googleG}Continue with Google</button>
    <p class="foot">Already have an account?<button data-go="login">Log In</button></p>
    ${auth.cloud() ? "" : `<p class="muted center" style="font-size:11px;margin-top:14px">Your account is stored on this device.</p>`}`);
  bindReveal();
  $("#f").addEventListener("submit", async (e) => {
    e.preventDefault();
    if ($("#pw").value !== $("#pw2").value) { $("#err").textContent = "Passwords don't match."; return; }
    const btn = $("#submit"); busy(btn, true, "Creating account…"); $("#err").textContent = "";
    try { await auth.signUp($("#name").value, $("#email").value, $("#pw").value); afterAuth(); }
    catch (err) { $("#err").textContent = err.message; busy(btn, false, "Create Account"); }
  });
  $("#google").addEventListener("click", googleSignIn);
}
const googleG = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

async function googleSignIn() {
  try { await auth.google(); afterAuth(); } catch (e) { toast(e.message, 4500); }
}
async function forgotPassword() {
  const email = $("#email").value;
  try {
    const mode = await auth.resetPassword(email);
    if (mode === "cloud") return toast("Password reset email sent. Check your inbox.");
    sheet(`<h2>Reset password</h2><p>Set a new password for ${esc(email)} on this device.</p>
      <form id="rf">${passwordField("npw", "New password", "At least 8 characters", "new-password")}
      <p class="form-error" id="rerr"></p><button class="btn">Save new password</button></form>`, (bd) => {
      bindReveal();
      bd.querySelector("#rf").addEventListener("submit", async (e) => {
        e.preventDefault();
        try { await auth.setPassword(email, bd.querySelector("#npw").value); closeSheet(); toast("Password updated. You can log in now."); }
        catch (err) { bd.querySelector("#rerr").textContent = err.message; }
      });
    });
  } catch (e) { $("#err").textContent = e.message; }
}
const afterAuth = () => go(prefs.get("onboarded") ? "home" : "onboarding");

const slides = [
  ["Scan any product", "Verify your skincare authenticity in seconds by scanning any barcode or QR code on the packaging.", "Next", "assets/onboarding-1.jpg", "center 60%"],
  ["Instant verification", "Our engine cross-references brand records and global product databases to check the code matches the original product.", "Next", "assets/onboarding-2.jpg", "center 30%"],
  ["Stay protected", "Get alerts for counterfeit batches and report suspicious products to help keep the community safe.", "Get Started", "assets/onboarding-3.jpg", "center 35%"],
];
slides.forEach(([, , , src]) => { new Image().src = src; }); // preload so slides switch instantly
function onboarding(i = 0) {
  const [title, body, cta, photo, focus] = slides[i];
  app.innerHTML = `<main class="screen onb">${logo()}
    <div class="art"><img src="${photo}" alt="" style="object-position:${focus}"></div>
    <div class="copy">
      ${i > 0 ? `<button class="icon-btn" id="prev" aria-label="Previous" style="margin-left:-10px">${icon.back}</button>` : `<div style="height:40px"></div>`}
      <h1>${title}</h1><p>${body}</p>
      <button class="btn small" id="next" style="align-self:flex-start">${cta}</button>
      <div class="pager">${slides.map((_, j) => `<i class="${i === j ? "on" : ""}"></i>`).join("")}</div>
    </div></main>`;
  $("#next").addEventListener("click", () => {
    if (i < slides.length - 1) return onboarding(i + 1);
    prefs.set("onboarded", true);
    splash(() => go("home"));
  });
  $("#prev")?.addEventListener("click", () => onboarding(i - 1));
  // swipe support
  let x0 = null;
  $(".onb").addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  $(".onb").addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - x0;
    if (dx < -50 && i < slides.length - 1) onboarding(i + 1);
    if (dx > 50 && i > 0) onboarding(i - 1);
  });
}

function home() {
  render(`
    ${topbar({ theme: true })}
    <p class="home-copy">Verify your products in seconds. Protect your skin from counterfeits.</p>
    <div class="scan-ring"><button data-go="scan" aria-label="Start scan">${icon.camera}</button></div>
    <p class="tap-label">TAP TO START SCAN</p>
    <div class="alt-actions">
      <button class="chip" id="upload">${icon.image}Upload photo</button>
      <button class="chip" id="manual">${icon.keyboard}Enter code</button>
    </div>
    <input type="file" id="file" accept="image/*" hidden><div id="file-reader" class="sr-only"></div>`, { tabs: "home" });
  bindAltInputs();
}

function bindAltInputs(beforeStart) {
  $("#upload").addEventListener("click", () => $("#file").click());
  $("#file").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    await beforeStart?.();
    toast("Reading barcode from photo…", 1500);
    try { await handleCode(await scanImageFile(file, "file-reader")); }
    catch { toast("No barcode found in that photo. Try a sharper, closer photo, or type the code.", 4500); beforeStart && scanScreen(); }
  });
  $("#manual").addEventListener("click", manualEntry);
}
function manualEntry() {
  sheet(`<h2>Enter code</h2><p>Type the barcode number under the bars (8–14 digits), or paste a PROOFIX code (starts with PFX1).</p>
    <form id="mf"><input class="input" id="code" placeholder="e.g. 4785632104604" autocomplete="off" inputmode="text">
    <p class="form-error" id="merr"></p><button class="btn">Verify</button></form>`, (bd) => {
    bd.querySelector("#mf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = bd.querySelector("#code").value.trim();
      if (!v) { bd.querySelector("#merr").textContent = "Enter a code first."; return; }
      closeSheet();
      await currentScanner?.stop();
      handleCode(v);
    });
  });
}

/* ---------- scanning ---------- */
let currentScanner = null;
async function scanScreen() {
  render(`
    ${topbar({ theme: true })}
    <h2 class="scan-title">Point at Barcode</h2>
    <div class="viewfinder" id="vf">
      <div id="reader"></div>
      <div class="frame"></div><div class="laser"></div>
      <div class="status" id="status">Starting camera…</div>
    </div>
    <div class="scan-tools">
      <button class="btn outline" id="upload">${icon.image}Photo</button>
      <button class="btn outline" id="manual">${icon.keyboard}Type code</button>
      <button class="btn outline" id="torch" hidden aria-pressed="false">${icon.flash}</button>
    </div>
    <p class="muted center" style="font-size:12px;margin-top:12px">Hold the barcode or QR code inside the frame, 10–20 cm away.</p>
    <input type="file" id="file" accept="image/*" hidden><div id="file-reader" class="sr-only"></div>`, { tabs: "home" });
  bindAltInputs(() => currentScanner?.stop());

  const sc = (currentScanner = new Scanner("reader"));
  try {
    await sc.start(async (text) => {
      $("#vf").classList.add("found");
      $("#vf").insertAdjacentHTML("beforeend", `<div class="check-pop">${icon.tick}</div>`);
      $("#status").textContent = "Analyzing…";
      await sc.stop();
      handleCode(text);
    });
    if (currentScanner !== sc) return sc.stop(); // user navigated away while camera was starting
    $("#status").textContent = "Scanning…";
    if (sc.torchSupported()) {
      const t = $("#torch"); t.hidden = false;
      t.addEventListener("click", async () => { const on = t.getAttribute("aria-pressed") !== "true"; if (await sc.torch(on)) t.setAttribute("aria-pressed", on); });
    }
  } catch (err) {
    if (currentScanner !== sc) return;
    $("#vf").innerHTML = `<div class="msg"><div>${esc(cameraProblem(err))}<br><br><button class="btn small" id="retry" style="margin:0 auto">Try again</button></div></div>`;
    $("#retry").addEventListener("click", scanScreen);
  }
}

async function handleCode(raw) {
  const vf = $("#vf");
  if (vf && !vf.querySelector(".spinner")) {
    vf.innerHTML = `<div class="msg"><div><div class="spinner"></div>Analyzing…</div></div>`;
  } else if (!vf) {
    sheet(`<div class="center" style="padding:20px 0"><div class="spinner" style="border-color:rgba(0,0,0,.15);border-top-color:var(--ink)"></div>Analyzing…</div>`);
  }
  let r = await verifyCode(raw);
  if (r.needsBatch) {
    const batch = await askBatch(r);
    r = await verifyCode(raw, { batch });
  }
  r = await withCommunity(r);
  closeSheet();
  const item = history.add({ result: r });
  if (r.status === "counterfeit") notifyCounterfeit(r);
  go("result/" + item.id);
}

// Add what other users have seen (copied serials, reports). Skipped silently when offline or signed out of the cloud.
async function withCommunity(r) {
  const key = communityKey(r);
  if (!community.available() || !key) return r;
  const [scanners, reports] = await Promise.all([
    r.kind === "signed" && r.status === "authentic" ? community.serialScanners(key).catch(() => 0) : 0,
    community.reportCount(key).catch(() => 0),
  ]);
  return applyCommunity(r, { scanners, reports });
}

function askBatch(r) {
  return new Promise((resolve) => {
    sheet(`<h2>${esc(r.details.brand)}</h2><p style="margin-bottom:2px">${esc(r.details.product)}</p>
      <p>The barcode is registered. To confirm this item is genuine, type the <b>batch / lot code</b>. It's printed or stamped on the bottom, the crimp of a tube, or the side of the box (often after "LOT" or "B").</p>
      <form id="bf"><input class="input" id="batch" placeholder="e.g. A24980-SV" autocomplete="off" autocapitalize="characters">
      <button class="btn">Verify batch</button></form>
      <button class="btn outline" id="skip">Skip (less reliable)</button>`, (bd) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };
      bd.querySelector("#bf").addEventListener("submit", (e) => { e.preventDefault(); finish(bd.querySelector("#batch").value); });
      bd.querySelector("#skip").addEventListener("click", () => finish(""));
      bd.addEventListener("click", (e) => { if (e.target === bd) finish(""); });
    });
  });
}

function notifyCounterfeit(r) {
  if (!prefs.get("notify", false) || !("Notification" in window) || Notification.permission !== "granted") return;
  try { new Notification("PROOFIX: counterfeit detected", { body: `${r.details.product || "This product"}: ${r.reason || "verification failed"}`, icon: "assets/icon.svg" }); } catch { /* some mobile browsers need a service worker */ }
}

/* ---------- result ---------- */
async function resultScreen(id) {
  const item = await history.get(id);
  if (!item) { toast("That scan isn't available on this device."); return go("history"); }
  const r = item.result;
  const d = r.details || {};
  const photo = d.photo ? `<img src="${esc(d.photo)}" alt="${esc(d.product || "Product photo")}" referrerpolicy="no-referrer" onerror="this.parentNode.remove()">`
    : d.image && productArt[d.image] ? productArt[d.image] : "";
  const rows = [["Brand", d.brand], ["Product", d.product], ["Batch #", d.batch], ["Serial #", d.serial], ["Expiry", d.expiry],
    ["Region", d.region], ["Barcode", d.gtin], ["Barcode origin", d.origin]].filter(([, v]) => v && v !== "—");
  const badge = { authentic: icon.shieldCheck, counterfeit: icon.alert, unverified: icon.question }[r.status];
  const when = new Date(item.at).toLocaleString("en", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  render(`
    ${topbar({ back: true })}
    <section class="${r.status}">
      <div class="verdict">
        <div class="badge-ic">${badge}</div>
        <p class="sub">${esc(r.subtitle)}</p>
        <h1>${esc(r.title)}</h1>
        ${r.reason ? `<p class="reason">${esc(r.reason)}</p>` : ""}
      </div>
      ${photo ? `<div class="prod-photo">${photo}</div>` : ""}
      ${rows.length ? `<div class="spec"><div class="spec-head"><span>Product specifications</span><span>${esc(when)}</span></div>
        ${rows.map(([k, v]) => `<div class="spec-row"><span>${k}</span><span>${esc(v)}</span></div>`).join("")}</div>` : ""}
      <ul class="checks" aria-label="Checks performed">
        ${r.checks.map((c) => `<li><span class="${c.ok === true ? "ok" : c.ok === false ? "bad" : "neutral"}">${c.ok === true ? icon.check : c.ok === false ? icon.x : icon.dot}</span>${esc(c.label)}</li>`).join("")}
      </ul>
      <div class="result-actions">
        ${r.status === "authentic"
          ? `<button class="btn" data-go="home">Done</button>`
          : `<button class="btn ${r.status === "counterfeit" ? "danger" : ""}" id="report">${icon.flag}Report this product</button><button class="btn outline" data-go="home">Back to scan</button>`}
      </div>
    </section>`, {});
  $("#report")?.addEventListener("click", () => reportSheet(r));
}

function reportSheet(r) {
  const key = communityKey(r) || r.code.slice(0, 500);
  sheet(`<h2>Report suspicious product</h2><p>Your report warns other PROOFIX users who scan the same product. Tell us where you bought it.</p>
    <form id="rf">
      <div class="field"><label for="where">Store or seller</label><input class="input" id="where" maxlength="200" placeholder="e.g. Online shop name, market stall" required></div>
      <div class="field"><label for="notes">What looked wrong? (optional)</label><input class="input" id="notes" maxlength="500" placeholder="Smell, packaging, price…"></div>
      <p class="form-error" id="rerr"></p>
      <button class="btn" id="send">Send report</button></form>`, (bd) => {
    bd.querySelector("#rf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const where = bd.querySelector("#where").value.trim(), notes = bd.querySelector("#notes").value.trim();
      if (!where) { bd.querySelector("#rerr").textContent = "Tell us where you bought it."; return; }
      const btn = bd.querySelector("#send"); busy(btn, true, "Sending…");
      try {
        const where_ = await community.report({ code: key, status: r.status, where, notes,
          brand: r.details.brand || "", product: r.details.product || "", batch: r.details.batch || "" });
        closeSheet();
        toast(where_ === "cloud" ? "Thanks. Your report is now visible to other shoppers who scan this product." : "Report saved on this device.");
      } catch {
        bd.querySelector("#rerr").textContent = "Couldn't send the report. Check your connection and try again.";
        busy(btn, false, "Send report");
      }
    });
  });
}

/* ---------- history ---------- */
async function historyScreen() {
  render(`${topbar()}<div class="list-head"><h2>Recent Scans</h2></div><div class="empty"><div class="spinner dark"></div>Loading your scans…</div>`, { tabs: "history" });
  const items = await history.all();
  if (!location.hash.startsWith("#/history")) return; // user moved on while loading
  const art = (r) => r.details?.photo ? `<img src="${esc(r.details.photo)}" alt="" referrerpolicy="no-referrer">` : productArt[r.details?.image] || productArt[r.status === "counterfeit" ? "lotion" : "unknown"];
  const label = { authentic: "Authentic", counterfeit: "Counterfeit", unverified: "Unverified" };
  render(`
    ${topbar()}
    <div class="list-head"><h2>Recent Scans</h2><span class="pill">${items.length} Scan${items.length === 1 ? "" : "s"}</span></div>
    ${items.length ? items.map((h) => {
      const r = h.result;
      const t = new Date(h.at).toLocaleString("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      return `<button class="scan-card" data-open="${h.id}">
        <div class="thumb">${art(r)}</div>
        <div class="meta"><b>${esc(r.details?.brand || "Unknown brand")}</b><span class="line">${esc(r.details?.product || r.code)}</span>
          <span class="tag ${r.status}">${label[r.status]}</span><span class="when">${t}</span></div>
        <span class="chev">${icon.chevron}</span></button>`;
    }).join("") + `<button class="btn outline" id="clear" style="margin-top:8px">Clear history</button>`
      : `<div class="empty">No scans yet.<br>Scan a product and it will show up here.<br><br><button class="btn small" data-go="scan" style="margin:0 auto">Start scanning</button></div>`}`,
  { tabs: "history" });
  $$("[data-open]").forEach((b) => b.addEventListener("click", () => go("result/" + b.dataset.open)));
  $("#clear")?.addEventListener("click", () => sheet(`<h2>Clear history?</h2><p>This permanently removes all ${items.length} scans from your account${community.available() ? " on every device" : ""}.</p>
    <button class="btn danger" id="yes">Clear history</button><button class="btn outline" data-close>Cancel</button>`,
    (bd) => bd.querySelector("#yes").addEventListener("click", async () => {
      busy(bd.querySelector("#yes"), true, "Clearing…");
      try { await history.clear(); toast("History cleared."); }
      catch { toast("Couldn't clear history. Check your connection and try again."); }
      historyScreen();
    })));
}

/* ---------- settings ---------- */
function settingsScreen() {
  const u = auth.current();
  const dark = document.documentElement.dataset.theme === "dark";
  const notify = prefs.get("notify", false);
  const needsVerify = auth.cloud() && u && !u.verified && u.provider === "password";
  render(`
    ${topbar()}
    <h2 style="margin-bottom:16px">Settings</h2>
    <div class="user-card"><div class="avatar">${esc((u?.name || "?")[0].toUpperCase())}</div><div class="grow"><b>${esc(u?.name)}</b><div class="muted" style="font-size:12px">${esc(u?.email)}</div></div>
      <span class="pill">${auth.cloud() ? (community.available() ? "Synced" : "Offline") : "This device"}</span></div>
    ${needsVerify ? `<div class="notice">${icon.alert}<div class="grow"><b>Verify your email</b><br>We sent a link to ${esc(u.email)}. Verifying helps you recover your account.</div><button class="link" id="resend">Resend</button></div>` : ""}
    <ul class="settings-list">
      <li><label>${icon.moon}<span class="grow">Dark Mode</span><span class="toggle"><input type="checkbox" id="dark" ${dark ? "checked" : ""}><i></i></span></label></li>
      <li><button data-s="profile">${icon.user}<span class="grow">Personal Information</span>${icon.chevron}</button></li>
      <li><button data-s="language">${icon.globe}<span class="grow">Language</span><span class="val">English</span>${icon.chevron}</button></li>
      <li><label>${icon.bell}<span class="grow">Counterfeit alerts</span><span class="toggle"><input type="checkbox" id="notify" ${notify ? "checked" : ""}><i></i></span></label></li>
      <li><button data-s="privacy">${icon.shield}<span class="grow">Privacy Policy</span>${icon.chevron}</button></li>
      <li><button data-s="help">${icon.help}<span class="grow">Help &amp; Support</span>${icon.chevron}</button></li>
      <li><button data-s="about">${icon.info}<span class="grow">About PROOFIX</span>${icon.chevron}</button></li>
      <li><button data-s="logout">${icon.logout}<span class="grow">Log Out</span>${icon.chevron}</button></li>
      <li><button data-s="delete" style="color:var(--red)">${icon.trash}<span class="grow">Delete Account</span>${icon.chevron}</button></li>
    </ul>`, { tabs: "settings" });

  if (needsVerify) {
    // They may have just clicked the link in another tab: refresh quietly.
    auth.refresh().then((s) => { if (s?.verified && location.hash === "#/settings") settingsScreen(); });
    $("#resend").addEventListener("click", async () => {
      try { await auth.resendVerification(); toast("Verification email sent. Check your inbox and spam folder."); }
      catch { toast("Couldn't send it right now. Try again in a few minutes."); }
    });
  }
  $("#dark").addEventListener("change", (e) => { const t = e.target.checked ? "dark" : "light"; prefs.set("theme", t); applyTheme(t); });
  $("#notify").addEventListener("change", async (e) => {
    if (!e.target.checked) return prefs.set("notify", false);
    if (!("Notification" in window)) { e.target.checked = false; return toast("This browser doesn't support notifications."); }
    const p = await Notification.requestPermission();
    prefs.set("notify", p === "granted");
    e.target.checked = p === "granted";
    toast(p === "granted" ? "You'll be alerted when a counterfeit is detected." : "Notifications are blocked in your browser settings.");
  });
  const pages = {
    profile: () => sheet(`<h2>Personal Information</h2>
      <form id="pf"><div class="field"><label for="pname">Name</label><input class="input" id="pname" maxlength="60" value="${esc(u.name)}"></div>
      <div class="field"><label>Email</label><input class="input" value="${esc(u.email)}" disabled></div>
      <p class="form-error" id="perr"></p><button class="btn" id="psave">Save</button></form>`, (bd) => bd.querySelector("#pf").addEventListener("submit", async (e) => {
        e.preventDefault();
        const n = bd.querySelector("#pname").value.trim();
        if (!n) return;
        busy(bd.querySelector("#psave"), true, "Saving…");
        try { await auth.rename(n); settingsScreen(); toast("Saved."); }
        catch { bd.querySelector("#perr").textContent = "Couldn't save. Check your connection."; busy(bd.querySelector("#psave"), false, "Save"); }
      })),
    language: () => sheet(`<h2>Language</h2><p>PROOFIX is available in English. More languages are coming soon. Tell us which one you need via Help &amp; Support.</p><button class="btn" data-close>OK</button>`),
    privacy: () => sheet(`<h2>Privacy Policy</h2>
      <p><b>Your account:</b> your name and email are stored by Google Firebase to sign you in.</p>
      <p><b>Scan history:</b> saved to your account so it's available on all your devices, and on this device for offline use. Only you can see it.</p>
      <p><b>Camera:</b> the camera feed is processed on your device only to read barcodes. No images are uploaded.</p>
      <p><b>Lookups:</b> when a barcode isn't in the PROOFIX registry, the barcode number (only) is sent to Open Beauty Facts to identify the product.</p>
      <p><b>Community data:</b> when you scan a signed PROOFIX code, we record that your account scanned that serial number so copied codes can be detected. Reports you send (product, store and notes) are shared with other PROOFIX users to warn them; the app shows them as a number of reports. Your name and email are never attached to them.</p>
      <p><b>Your control:</b> clear your history or delete your account at any time in Settings.</p><button class="btn" data-close>Close</button>`),
    help: () => sheet(`<h2>Help &amp; Support</h2>
      <p><b>How to scan:</b> tap the camera button, allow camera access, and hold the barcode inside the frame in good light.</p>
      <p><b>Camera not working?</b> Make sure you opened PROOFIX on its https:// link and allowed camera access. You can always upload a photo or type the code.</p>
      <p><b>What the results mean</b><br>
      <span class="ok">Authentic</span>: the brand's signature or batch records confirm it.<br>
      <span class="bad">Counterfeit</span>: forged or copied code, invalid barcode, or a batch the brand never made.<br>
      <span class="neutral">Not verified</span>: the brand doesn't publish data to PROOFIX yet, so we can't prove it either way.</p>
      <p><b>Try it:</b> open <a href="tools/test-codes.html" target="_blank" rel="noopener">test codes</a> on another screen and scan them.</p>
      ${community.available() ? `<form id="ff"><div class="field"><label for="fb">Send us feedback</label><textarea class="input textarea" id="fb" maxlength="2000" placeholder="A bug, a product we should add, a language you need…"></textarea></div>
      <p class="form-error" id="ferr"></p><button class="btn" id="fsend">Send feedback</button></form>` : `<button class="btn" data-close>Close</button>`}`, (bd) => {
      bd.querySelector("#ff")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const text = bd.querySelector("#fb").value.trim();
        if (!text) { bd.querySelector("#ferr").textContent = "Write a message first."; return; }
        busy(bd.querySelector("#fsend"), true, "Sending…");
        try { await community.feedback(text); closeSheet(); toast("Thanks! We read every message."); }
        catch { bd.querySelector("#ferr").textContent = "Couldn't send. Check your connection."; busy(bd.querySelector("#fsend"), false, "Send feedback"); }
      });
    }),
    about: () => sheet(`<div class="center">${logo("logo-lg", true).replace('class="logo-lg"', 'style="width:200px;margin:6px auto 14px"')}</div>
      <p>PROOFIX helps shoppers spot counterfeit cosmetics. It checks brand-signed QR codes, brand batch records, barcode validity, counterfeit watch-lists, public product databases and reports from other shoppers.</p>
      <p class="muted">Version 1.1.0</p><button class="btn" data-close>Close</button>`),
    logout: async () => { await auth.logOut(); go("login"); },
    delete: () => sheet(`<h2>Delete account?</h2><p>This permanently removes your account and scan history. It can't be undone.</p>
      <button class="btn danger" id="yes">Delete my account</button><button class="btn outline" data-close>Cancel</button>`,
      (bd) => bd.querySelector("#yes").addEventListener("click", async () => {
        busy(bd.querySelector("#yes"), true, "Deleting…");
        try { await auth.deleteAccount(); go("login"); toast("Your account was deleted."); }
        catch (e) { closeSheet(); toast(e.message, 5000); }
      })),
  };
  $$("[data-s]").forEach((b) => b.addEventListener("click", () => pages[b.dataset.s]()));
}

/* ---------- router ---------- */
const publicRoutes = ["login", "signup"];
async function route() {
  if (currentScanner) { const s = currentScanner; currentScanner = null; await s.stop(); }
  const [name, arg] = location.hash.replace(/^#\/?/, "").split("/");
  const user = auth.current();
  if (!user && !publicRoutes.includes(name)) return go("login");
  if (user && publicRoutes.includes(name)) return go("home");
  switch (name) {
    case "login": return login();
    case "signup": return signup();
    case "onboarding": return onboarding(0);
    case "scan": return scanScreen();
    case "result": return resultScreen(arg);
    case "history": return historyScreen();
    case "settings": return settingsScreen();
    case "home": return home();
    default: return go(user ? (prefs.get("onboarded") ? "home" : "onboarding") : "login");
  }
}

// Signed out elsewhere (another tab, account deleted, session expired): back to login.
onAuthChange((s) => { if (!s && !publicRoutes.includes(location.hash.replace(/^#\/?/, "").split("/")[0])) go("login"); });

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

applyTheme();
window.addEventListener("hashchange", route);
splash(() => ready().then(route));
