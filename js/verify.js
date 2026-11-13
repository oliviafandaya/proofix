// Authenticity engine. Turns a scanned code into a verdict:
//   authentic   – proven genuine (valid brand signature, or registered barcode + valid batch)
//   counterfeit – proven fake (forged signature, broken barcode, flagged barcode/batch, unknown batch)
//   unverified  – cannot be proven either way (product not registered with PROOFIX)
import { CONFIG } from "./config.js";

let registryCache = null;
export async function loadRegistry(fetcher = fetch) {
  if (!registryCache) {
    const res = await fetcher(CONFIG.registryUrl, { cache: "no-cache" });
    if (!res.ok) throw new Error("Registry unavailable");
    registryCache = await res.json();
  }
  return registryCache;
}
export function setRegistry(r) { registryCache = r; }

/* ---------- barcode helpers ---------- */
export function normalizeGtin(raw) {
  const d = String(raw).replace(/\D/g, "");
  if (![8, 12, 13, 14].includes(d.length)) return null;
  return d.length === 12 ? "0" + d : d; // UPC-A -> EAN-13
}
export function validCheckDigit(gtin) {
  const digits = [...gtin].map(Number);
  const check = digits.pop();
  let sum = 0;
  digits.reverse().forEach((n, i) => (sum += n * (i % 2 === 0 ? 3 : 1)));
  return (10 - (sum % 10)) % 10 === check;
}
export function gs1Origin(gtin) {
  const p = +gtin.padStart(13, "0").slice(0, 3);
  const table = [
    [0, 139, "USA / Canada"], [300, 379, "France"], [380, 380, "Bulgaria"], [400, 440, "Germany"],
    [450, 459, "Japan"], [460, 469, "Russia"], [471, 471, "Taiwan"], [480, 480, "Philippines"],
    [489, 489, "Hong Kong"], [490, 499, "Japan"], [500, 509, "United Kingdom"], [540, 549, "Belgium / Luxembourg"],
    [570, 579, "Denmark"], [590, 590, "Poland"], [690, 699, "China"], [729, 729, "Israel"],
    [740, 745, "Central America"], [750, 750, "Mexico"], [760, 769, "Switzerland"], [770, 771, "Colombia"],
    [779, 779, "Argentina"], [789, 790, "Brazil"], [800, 839, "Italy"], [840, 849, "Spain"],
    [868, 869, "Türkiye"], [870, 879, "Netherlands"], [880, 880, "South Korea"], [885, 885, "Thailand"],
    [888, 888, "Singapore"], [890, 890, "India"], [893, 893, "Vietnam"], [899, 899, "Indonesia"],
    [930, 939, "Australia"], [940, 949, "New Zealand"], [955, 955, "Malaysia"],
  ];
  if (p >= 200 && p <= 299) return { restricted: true, label: "In-store / restricted number" };
  const hit = table.find(([a, b]) => p >= a && p <= b);
  return { restricted: false, label: hit ? hit[2] : "Other GS1 member" };
}

/* ---------- signed QR (PFX1.<payload>.<signature>) ---------- */
const b64uToBytes = (s) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
async function verifySigned(raw) {
  const [, payloadB64, sigB64] = raw.trim().split(".");
  let payload;
  try { payload = JSON.parse(new TextDecoder().decode(b64uToBytes(payloadB64))); }
  catch { return { ok: false, malformed: true }; }
  const keys = CONFIG.trustedKeys.filter((k) => !payload.k || k.kid === payload.k);
  for (const jwk of keys) {
    try {
      const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key,
        b64uToBytes(sigB64), new TextEncoder().encode(payloadB64));
      if (ok) return { ok: true, payload };
    } catch { /* try next key */ }
  }
  return { ok: false, payload };
}

const isExpired = (ym) => {
  if (!ym) return false;
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m, 1) <= new Date(); // valid through the end of month m
};
export const fmtExpiry = (ym) => {
  if (!ym) return "—";
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en", { month: "short", year: "numeric" }).toUpperCase();
};

// Returns product info, null when the database doesn't know the barcode, or { offline: true } when it can't be reached.
async function lookupOpenBeautyFacts(gtin, fetcher) {
  try {
    const res = await fetcher(`${CONFIG.openBeautyFacts}${gtin}.json?fields=product_name,brands,image_front_small_url,image_front_url,countries`);
    if (res.status === 404) return null;
    if (!res.ok) return { offline: true };
    const j = await res.json();
    if (j.status !== 1 || !j.product) return null;
    return { product: j.product.product_name || "Unnamed product", brand: (j.product.brands || "").split(",")[0] || "Unknown brand",
      image: j.product.image_front_url || j.product.image_front_small_url || null, countries: j.product.countries || "" };
  } catch { return { offline: true }; }
}

/**
 * Verify a scanned/typed code.
 * @param {string} raw  decoded barcode or QR text
 * @param {{batch?: string, fetcher?: Function}} opts  batch = lot code the user typed from the pack
 * @returns verdict object; if `needsBatch` is true the UI should ask for the batch code and call again.
 */
export async function verifyCode(raw, opts = {}) {
  const fetcher = opts.fetcher || fetch;
  const text = String(raw || "").trim();
  const checks = [];
  const base = { code: text, checks, details: {} };

  // 1. Brand-signed PROOFIX QR — strongest proof.
  if (/^PFX1\.[\w-]+\.[\w-]+$/.test(text)) {
    const r = await verifySigned(text);
    if (r.ok) {
      const p = r.payload;
      checks.push({ label: "Digital signature matches the brand", ok: true });
      const expired = isExpired(p.e);
      checks.push({ label: expired ? "Product is past its expiry date" : "Within expiry date", ok: !expired });
      return { ...base, status: "authentic", kind: "signed",
        title: "Authentic Product", subtitle: expired ? "Genuine, but expired. Do not use." : "Verification success",
        details: { brand: p.n, product: p.p, batch: p.b, serial: p.s, expiry: fmtExpiry(p.e), region: p.r, gtin: p.g }, expired };
    }
    checks.push({ label: r.malformed ? "Code is damaged or malformed" : "Digital signature does not match any brand", ok: false });
    const p = r.payload || {};
    return { ...base, status: "counterfeit", kind: "signed", title: "Counterfeit Detected", subtitle: "Verification failed",
      reason: "This PROOFIX code was not issued by the brand. Someone copied or forged it.",
      details: { brand: p.n, product: p.p, batch: p.b, serial: p.s, expiry: fmtExpiry(p.e), region: p.r, gtin: p.g } };
  }

  // 2. Retail barcode (EAN/UPC).
  const gtin = normalizeGtin(text);
  if (!gtin) {
    return { ...base, status: "unverified", kind: "unknown", title: "Unrecognised Code", subtitle: "Cannot verify",
      reason: "This is not a product barcode or a PROOFIX code. Scan the barcode on the box or bottle." };
  }
  base.details.gtin = gtin;
  if (!validCheckDigit(gtin)) {
    checks.push({ label: "Barcode check digit is invalid", ok: false });
    return { ...base, status: "counterfeit", kind: "barcode", title: "Counterfeit Detected", subtitle: "Verification failed",
      reason: "The barcode number is mathematically invalid. Genuine manufacturers never print invalid barcodes." };
  }
  checks.push({ label: "Barcode check digit is valid", ok: true });
  const origin = gs1Origin(gtin);
  base.details.origin = origin.label;

  const reg = await loadRegistry(fetcher).catch(() => ({ products: [], flaggedGtins: [] }));
  const flagged = (reg.flaggedGtins || []).find((f) => f.gtin === gtin);
  if (flagged) {
    checks.push({ label: "Barcode is on the counterfeit watch-list", ok: false });
    return { ...base, status: "counterfeit", kind: "barcode", title: "Counterfeit Detected", subtitle: "Verification failed",
      reason: flagged.reason, details: { ...base.details, brand: flagged.brand, product: flagged.product } };
  }

  const prod = (reg.products || []).find((p) => p.gtin === gtin);
  if (prod) {
    checks.push({ label: "Barcode registered by the brand", ok: true });
    const details = { ...base.details, brand: prod.brand, product: prod.product, region: prod.region, image: prod.image };
    if (opts.batch === undefined) {
      return { ...base, status: "pending", needsBatch: true, product: prod, details };
    }
    const batch = String(opts.batch).trim().toUpperCase();
    if (!batch) {
      checks.push({ label: "Batch code not checked (skipped)", ok: null });
      return { ...base, status: "unverified", kind: "barcode", title: "Partly Verified", subtitle: "Barcode genuine, batch not checked",
        reason: "The barcode belongs to a registered product, but barcodes are easy to copy. Enter the batch code on the pack for a full check.",
        details };
    }
    details.batch = batch;
    const bad = (prod.flaggedBatches || []).find((b) => b.code.toUpperCase() === batch);
    if (bad) {
      checks.push({ label: "Batch is a reported counterfeit batch", ok: false });
      return { ...base, status: "counterfeit", kind: "barcode", title: "Counterfeit Detected", subtitle: "Verification failed",
        reason: bad.reason, details };
    }
    const good = prod.batches.find((b) => b.code.toUpperCase() === batch);
    if (!good) {
      checks.push({ label: "Batch code was never produced by the brand", ok: false });
      return { ...base, status: "counterfeit", kind: "barcode", title: "Counterfeit Detected", subtitle: "Verification failed",
        reason: `${prod.brand} has no batch "${batch}" for this product. Check you typed it correctly; otherwise treat it as fake.`, details };
    }
    checks.push({ label: "Batch code matches the brand's records", ok: true });
    const expired = isExpired(good.expiry);
    checks.push({ label: expired ? "Product is past its expiry date" : "Within expiry date", ok: !expired });
    return { ...base, status: "authentic", kind: "barcode", title: "Authentic Product",
      subtitle: expired ? "Genuine, but expired. Do not use." : "Verification success", expired,
      details: { ...details, expiry: fmtExpiry(good.expiry) } };
  }

  // 3. Not registered: look the barcode up in the public database. This can identify, not authenticate.
  checks.push({ label: "Brand has not registered this product with PROOFIX", ok: null });
  if (origin.restricted) checks.push({ label: "Uses a store-internal barcode range (unusual for brands)", ok: false });
  const obf = await lookupOpenBeautyFacts(gtin, fetcher);
  if (obf?.offline) {
    checks.push({ label: "Couldn't reach the public product database", ok: null });
    return { ...base, status: "unverified", kind: "barcode", title: "Not Verified", subtitle: "Check needs internet",
      reason: "This barcode isn't in the PROOFIX registry and we couldn't look it up online. Connect to the internet and scan again for a full check." };
  }
  if (obf) checks.push({ label: "Found in Open Beauty Facts product database", ok: true });
  else checks.push({ label: "Not found in any public product database", ok: false });
  return { ...base, status: "unverified", kind: "barcode",
    title: obf ? "Not Verified" : "Unknown Product", subtitle: "Proceed with caution",
    reason: obf
      ? "We recognise this product, but its brand doesn't publish authenticity data, so we can't confirm this item is genuine. Buy from authorised sellers and check the packaging."
      : "No brand or public database knows this barcode. That is a common sign of counterfeit or unregulated products.",
    details: { ...base.details, brand: obf?.brand, product: obf?.product, photo: obf?.image } };
}

/* ---------- community signals ---------- */
// The key other users' reports are grouped under: the unique serial for signed codes, else the barcode.
export function communityKey(r) {
  const d = r.details || {};
  if (r.kind === "signed" && d.gtin && d.serial) return `${d.gtin}_${d.serial}`.replace(/[^\w-]/g, "_");
  return d.gtin || null;
}

/**
 * Adjust a verdict with what other PROOFIX users have seen.
 * @param {object} r        result from verifyCode
 * @param {{scanners?: number, reports?: number}} s  distinct accounts that scanned this signed serial; reports filed for this code
 */
export function applyCommunity(r, { scanners = 0, reports = 0 } = {}, t = CONFIG.community) {
  const out = { ...r, checks: [...r.checks], community: { scanners, reports } };
  if (r.kind === "signed" && r.status === "authentic" && scanners) {
    if (scanners >= t.cloneCounterfeit) {
      out.checks.push({ label: `This unique code was scanned by ${scanners} different accounts`, ok: false });
      Object.assign(out, { status: "counterfeit", title: "Counterfeit Detected", subtitle: "Copied code",
        reason: `Each PROOFIX code belongs to a single pack, but ${scanners} different people have scanned this one. Counterfeiters copy real codes onto fake products. Treat this item as fake.` });
    } else if (scanners >= t.cloneWarn) {
      out.checks.push({ label: `This unique code was scanned by ${scanners} different accounts`, ok: false });
      Object.assign(out, { status: "unverified", title: "Possible Copied Code", subtitle: "Proceed with caution",
        reason: `The code is genuine, but ${scanners} different people have scanned it. Usually only the shop and the buyer do. It may have been copied onto other packs: check the seller and packaging.` });
    } else {
      out.checks.push({ label: scanners === 1 ? "First scan of this unique code" : `Scanned by ${scanners} accounts so far (normal)`, ok: true });
    }
  }
  if (reports > 0) {
    out.checks.push({ label: `Reported as suspicious by ${reports} PROOFIX user${reports === 1 ? "" : "s"}`, ok: false });
    if (out.status === "unverified" && reports >= t.reportsWarn) {
      Object.assign(out, { title: "Reported by Others", subtitle: "Proceed with caution",
        reason: `${reports} PROOFIX users reported this product as suspicious. We can't prove it's fake, but avoid buying it from this seller.` });
    }
  }
  return out;
}
