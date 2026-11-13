// Persistence and accounts.
// With CONFIG.firebase set: Firebase Auth for accounts and Firestore for scan history, community
// reports and serial-scan counts (with an on-device mirror so history still works offline).
// Without it: accounts live on this device only (passwords are PBKDF2-hashed).
import { CONFIG } from "./config.js";

const KEY = "proofix:v1";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ } };
const update = (fn) => { const s = read(); fn(s); write(s); return s; };
const clean = (o) => JSON.parse(JSON.stringify(o)); // Firestore rejects `undefined`
const withTimeout = (p, ms = 6000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);

export const prefs = {
  get: (k, d) => (read().prefs || {})[k] ?? d,
  set: (k, v) => update((s) => { (s.prefs ||= {})[k] = v; }),
};

/* ---------- Firebase bootstrap ---------- */
const SDK = "https://www.gstatic.com/firebasejs/10.12.2";
let fb = null;          // { A: auth module, F: firestore module, auth, db }
let fbError = null;     // set when Firebase is configured but could not load (e.g. first visit while offline)
let session = null;
const listeners = new Set();
export const onAuthChange = (fn) => listeners.add(fn);

function setSession(u) {
  session = u ? {
    uid: u.uid, email: u.email, name: u.displayName || (u.email || "").split("@")[0],
    verified: u.emailVerified, provider: u.providerData?.[0]?.providerId || "password",
  } : null;
  listeners.forEach((fn) => fn(session));
}

let readyPromise = null;
export const ready = () => (readyPromise ||= init());
async function init() {
  if (!CONFIG.firebase) { session = read().session || null; return; }
  try {
    const [{ initializeApp }, A, F] = await Promise.all([
      import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-firestore.js`),
    ]);
    const app = initializeApp(CONFIG.firebase);
    let db;
    try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
    catch { db = F.getFirestore(app); }
    fb = { A, F, auth: A.getAuth(app), db };
    await fb.A.getRedirectResult(fb.auth).catch(() => {});
    await new Promise((resolve) => { const stop = A.onAuthStateChanged(fb.auth, (u) => { setSession(u); stop(); resolve(); }); });
    A.onAuthStateChanged(fb.auth, (u) => { if ((u?.uid || null) !== (session?.uid || null)) setSession(u); });
  } catch (e) {
    console.warn("Firebase unavailable", e);
    fbError = e;
  }
}
const cloud = () => !!(fb && session);
const needFirebase = () => {
  if (fbError) throw new Error("Can't reach the sign-in service. Check your internet connection and reload.");
};
const firebaseMessage = (e) => ({
  "auth/invalid-credential": "Incorrect email or password.",
  "auth/wrong-password": "Incorrect email or password.",
  "auth/user-not-found": "Incorrect email or password.",
  "auth/email-already-in-use": "An account with this email already exists. Log in instead.",
  "auth/weak-password": "Password must be at least 8 characters.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "No internet connection. Try again when you're online.",
  "auth/popup-closed-by-user": "Google sign-in was cancelled.",
  "auth/requires-recent-login": "For your security, log out and log back in, then try again.",
}[e.code] || (e.code || "").replace("auth/", "").replace(/-/g, " ") || e.message);

/* ---------- scan history ---------- */
// The on-device mirror is always written, so history survives offline use and a missing database.
const localKey = () => session?.uid || session?.email || "guest";
const local = {
  all: () => read().history?.[localKey()] || [],
  add: (item) => update((s) => { const h = ((s.history ||= {})[localKey()] ||= []); h.unshift(item); s.history[localKey()] = h.slice(0, 200); }),
  clear: () => update((s) => { if (s.history) delete s.history[localKey()]; }),
};
const scans = () => fb.F.collection(fb.db, "users", session.uid, "scans");

export const history = {
  add(entry) {
    const item = clean({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: new Date().toISOString(), ...entry });
    local.add(item);
    if (cloud()) fb.F.setDoc(fb.F.doc(scans(), item.id), item).catch((e) => console.warn("Scan not synced", e));
    return item;
  },
  async all() {
    if (!cloud()) return local.all();
    try {
      const { F } = fb;
      const snap = await withTimeout(F.getDocs(F.query(scans(), F.orderBy("at", "desc"), F.limit(100))));
      const remote = snap.docs.map((d) => d.data());
      const ids = new Set(remote.map((r) => r.id));
      return [...remote, ...local.all().filter((l) => !ids.has(l.id))].sort((a, b) => b.at.localeCompare(a.at));
    } catch (e) {
      console.warn("Using on-device history", e);
      return local.all();
    }
  },
  async get(id) {
    const hit = local.all().find((h) => h.id === id);
    if (hit || !cloud()) return hit || null;
    const snap = await withTimeout(fb.F.getDoc(fb.F.doc(scans(), id))).catch(() => null);
    return snap?.exists() ? snap.data() : null;
  },
  async clear() {
    if (cloud()) {
      const { F } = fb;
      const snap = await withTimeout(F.getDocs(scans()), 10000);
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = F.writeBatch(fb.db);
        snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
    local.clear();
  },
};

/* ---------- community: reports, serial scan counts, feedback ---------- */
export const community = {
  available: () => cloud(),
  // How many different accounts have scanned this unique serial (registers this account too).
  async serialScanners(key) {
    const { F } = fb;
    await withTimeout(F.setDoc(F.doc(fb.db, "serials", key, "scanners", session.uid), { at: F.serverTimestamp() }));
    const res = await withTimeout(F.getCountFromServer(F.collection(fb.db, "serials", key, "scanners")));
    return res.data().count;
  },
  async reportCount(code) {
    const { F } = fb;
    const res = await withTimeout(F.getCountFromServer(F.query(F.collection(fb.db, "reports"), F.where("code", "==", code))));
    return res.data().count;
  },
  async report(r) {
    if (!cloud()) { update((s) => { (s.reports ||= []).push({ ...r, at: new Date().toISOString() }); }); return "local"; }
    const { F } = fb;
    await withTimeout(F.addDoc(F.collection(fb.db, "reports"), clean({ ...r, uid: session.uid, at: F.serverTimestamp() })), 10000);
    return "cloud";
  },
  async feedback(text) {
    const { F } = fb;
    await withTimeout(F.addDoc(F.collection(fb.db, "feedback"), { text, uid: session.uid, at: F.serverTimestamp() }), 10000);
  },
};

/* ---------- auth ---------- */
async function hash(password, salt) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 120000, hash: "SHA-256" }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const startLocalSession = (email, name) => { update((s) => { s.session = { email, name: name || email.split("@")[0], verified: true }; }); session = read().session; };

export const auth = {
  current: () => session,
  cloud: () => !!CONFIG.firebase,

  async signUp(name, email, password) {
    email = email.trim().toLowerCase();
    if (!name.trim()) throw new Error("Please enter your name.");
    if (!emailOk(email)) throw new Error("Please enter a valid email address.");
    if (password.length < 8) throw new Error("Password must be at least 8 characters.");
    if (CONFIG.firebase) {
      needFirebase();
      try {
        const { user } = await fb.A.createUserWithEmailAndPassword(fb.auth, email, password);
        await fb.A.updateProfile(user, { displayName: name.trim() });
        fb.A.sendEmailVerification(user).catch(() => {});
        setSession(user);
      } catch (e) { throw new Error(firebaseMessage(e)); }
      return;
    }
    if (read().users?.[email]) throw new Error("An account with this email already exists. Log in instead.");
    const salt = crypto.getRandomValues(new Uint32Array(4)).join("-");
    const pw = await hash(password, salt);
    update((s) => { (s.users ||= {})[email] = { name: name.trim(), salt, pw, created: new Date().toISOString() }; });
    startLocalSession(email, name.trim());
  },

  async logIn(email, password) {
    email = email.trim().toLowerCase();
    if (!emailOk(email)) throw new Error("Please enter a valid email address.");
    if (!password) throw new Error("Please enter your password.");
    if (CONFIG.firebase) {
      needFirebase();
      try { setSession((await fb.A.signInWithEmailAndPassword(fb.auth, email, password)).user); }
      catch (e) { throw new Error(firebaseMessage(e)); }
      return;
    }
    const u = read().users?.[email];
    if (!u || (await hash(password, u.salt)) !== u.pw) throw new Error("Incorrect email or password.");
    startLocalSession(email, u.name);
  },

  async google() {
    if (!CONFIG.firebase) throw new Error("Google sign-in needs Firebase. Add your Firebase config in js/config.js (see README).");
    needFirebase();
    const provider = new fb.A.GoogleAuthProvider();
    try { setSession((await fb.A.signInWithPopup(fb.auth, provider)).user); }
    catch (e) {
      // Some mobile browsers block pop-ups: fall back to a full-page redirect.
      if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") {
        await fb.A.signInWithRedirect(fb.auth, provider);
        return;
      }
      throw new Error(firebaseMessage(e));
    }
  },

  async resetPassword(email) {
    email = email.trim().toLowerCase();
    if (!emailOk(email)) throw new Error("Enter your email address above first.");
    if (CONFIG.firebase) {
      needFirebase();
      try { await fb.A.sendPasswordResetEmail(fb.auth, email); } catch (e) { throw new Error(firebaseMessage(e)); }
      return "cloud";
    }
    if (!read().users?.[email]) throw new Error("No account with that email on this device.");
    return "local";
  },

  async setPassword(email, password) {
    if (password.length < 8) throw new Error("Password must be at least 8 characters.");
    const salt = crypto.getRandomValues(new Uint32Array(4)).join("-");
    const pw = await hash(password, salt);
    update((s) => { Object.assign(s.users[email.trim().toLowerCase()], { salt, pw }); });
  },

  async resendVerification() {
    await fb.A.sendEmailVerification(fb.auth.currentUser);
  },
  async refresh() {
    if (!fb?.auth.currentUser) return session;
    await fb.A.reload(fb.auth.currentUser).catch(() => {});
    setSession(fb.auth.currentUser);
    return session;
  },

  async rename(name) {
    if (fb?.auth.currentUser) {
      await fb.A.updateProfile(fb.auth.currentUser, { displayName: name });
      setSession(fb.auth.currentUser);
      return;
    }
    update((s) => { s.session.name = name; if (s.users?.[s.session.email]) s.users[s.session.email].name = name; });
    session = read().session;
  },

  async logOut() {
    if (fb) await fb.A.signOut(fb.auth).catch(() => {});
    update((s) => { delete s.session; });
    setSession(null);
  },

  async deleteAccount() {
    if (fb?.auth.currentUser) {
      await history.clear().catch(() => {});
      try { await fb.A.deleteUser(fb.auth.currentUser); } catch (e) { throw new Error(firebaseMessage(e)); }
      local.clear();
      setSession(null);
      return;
    }
    update((s) => {
      const e = s.session?.email;
      if (s.users) delete s.users[e];
      if (s.history) delete s.history[e];
      delete s.session;
    });
    session = null;
  },
};
