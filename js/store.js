// Persistence (localStorage) and accounts.
// Without Firebase, accounts live on this device only (passwords are PBKDF2-hashed).
// With CONFIG.firebase set, sign-up/log-in/Google/password-reset use Firebase Auth.
import { CONFIG } from "./config.js";

const KEY = "proofix:v1";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ } };
const update = (fn) => { const s = read(); fn(s); write(s); return s; };

export const prefs = {
  get: (k, d) => (read().prefs || {})[k] ?? d,
  set: (k, v) => update((s) => { (s.prefs ||= {})[k] = v; }),
};

/* ---------- scan history (per user) ---------- */
const uid = () => read().session?.email || "guest";
export const history = {
  all: () => (read().history?.[uid()] || []),
  add: (entry) => {
    const item = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: new Date().toISOString(), ...entry };
    update((s) => { ((s.history ||= {})[uid()] ||= []).unshift(item); s.history[uid()] = s.history[uid()].slice(0, 200); });
    return item;
  },
  get: (id) => history.all().find((h) => h.id === id),
  clear: () => update((s) => { if (s.history) delete s.history[uid()]; }),
};
export const reports = {
  add: (r) => update((s) => { (s.reports ||= []).push({ ...r, at: new Date().toISOString(), by: uid() }); }),
};

/* ---------- auth ---------- */
async function hash(password, salt) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 120000, hash: "SHA-256" }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

let fb = null; // lazily loaded Firebase auth module + instance
async function firebase() {
  if (!CONFIG.firebase) return null;
  if (fb) return fb;
  const v = "10.12.2";
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${v}/firebase-app.js`);
  const m = await import(`https://www.gstatic.com/firebasejs/${v}/firebase-auth.js`);
  fb = { m, auth: m.getAuth(initializeApp(CONFIG.firebase)) };
  return fb;
}
const fbError = (e) => (e.code || "").replace("auth/", "").replace(/-/g, " ") || e.message;
const startSession = (email, name) => update((s) => { s.session = { email, name: name || email.split("@")[0] }; });

export const auth = {
  current: () => read().session || null,
  cloud: () => !!CONFIG.firebase,

  async signUp(name, email, password) {
    email = email.trim().toLowerCase();
    if (!name.trim()) throw new Error("Please enter your name.");
    if (!emailOk(email)) throw new Error("Please enter a valid email address.");
    if (password.length < 8) throw new Error("Password must be at least 8 characters.");
    const f = await firebase();
    if (f) {
      try {
        const cred = await f.m.createUserWithEmailAndPassword(f.auth, email, password);
        await f.m.updateProfile(cred.user, { displayName: name.trim() });
      } catch (e) { throw new Error(fbError(e)); }
    } else {
      if (read().users?.[email]) throw new Error("An account with this email already exists. Log in instead.");
      const salt = crypto.getRandomValues(new Uint32Array(4)).join("-");
      const pw = await hash(password, salt);
      update((s) => { (s.users ||= {})[email] = { name: name.trim(), salt, pw, created: new Date().toISOString() }; });
    }
    startSession(email, name.trim());
  },

  async logIn(email, password) {
    email = email.trim().toLowerCase();
    if (!emailOk(email)) throw new Error("Please enter a valid email address.");
    if (!password) throw new Error("Please enter your password.");
    const f = await firebase();
    if (f) {
      try {
        const cred = await f.m.signInWithEmailAndPassword(f.auth, email, password);
        return startSession(email, cred.user.displayName);
      } catch (e) { throw new Error(fbError(e)); }
    }
    const u = read().users?.[email];
    if (!u || (await hash(password, u.salt)) !== u.pw) throw new Error("Incorrect email or password.");
    startSession(email, u.name);
  },

  async google() {
    const f = await firebase();
    if (!f) throw new Error("Google sign-in needs Firebase. Add your Firebase config in js/config.js (see README).");
    try {
      const { user } = await f.m.signInWithPopup(f.auth, new f.m.GoogleAuthProvider());
      startSession(user.email, user.displayName);
    } catch (e) { throw new Error(fbError(e)); }
  },

  async resetPassword(email) {
    email = email.trim().toLowerCase();
    if (!emailOk(email)) throw new Error("Enter your email address above first.");
    const f = await firebase();
    if (f) { await f.m.sendPasswordResetEmail(f.auth, email); return "cloud"; }
    if (!read().users?.[email]) throw new Error("No account with that email on this device.");
    return "local";
  },

  async setPassword(email, password) {
    if (password.length < 8) throw new Error("Password must be at least 8 characters.");
    const salt = crypto.getRandomValues(new Uint32Array(4)).join("-");
    const pw = await hash(password, salt);
    update((s) => { Object.assign(s.users[email.trim().toLowerCase()], { salt, pw }); });
  },

  rename(name) {
    update((s) => { s.session.name = name; if (s.users?.[s.session.email]) s.users[s.session.email].name = name; });
  },

  async logOut() {
    const f = await firebase().catch(() => null);
    if (f) await f.m.signOut(f.auth).catch(() => {});
    update((s) => { delete s.session; });
  },

  async deleteAccount() {
    const f = await firebase().catch(() => null);
    if (f?.auth.currentUser) await f.m.deleteUser(f.auth.currentUser);
    update((s) => {
      const e = s.session?.email;
      if (s.users) delete s.users[e];
      if (s.history) delete s.history[e];
      delete s.session;
    });
  },
};
