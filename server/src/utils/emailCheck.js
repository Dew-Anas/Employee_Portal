// server/src/utils/emailCheck.js
// WHY: Stops fake / mistyped e-mail addresses at registration (for example "anas@gamail.com").
// STEPS: 1) proper format  2) well-known typo domains (gamail.com, gmial.com ...) -> "Did you mean ...?"
//        3) the domain must really exist and accept mail (DNS MX lookup).
// SAFE: if the DNS lookup itself fails (no internet, timeout) the address is NOT blocked, so a network problem never stops a real person.
// NOTE: only an activation e-mail can prove that the mailbox really exists. This check removes typos and fake domains.

const dns = require("dns").promises;

// local part @ domain.tld  (no spaces, one @, a dot in the domain, 2+ letters at the end)
const FORMAT = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

// Common mistakes -> the domain people meant.
const TYPOS = {
  "gamail.com": "gmail.com",
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmal.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gmali.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmil.com": "gmail.com",
  "gimail.com": "gmail.com",
  "gmeil.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmail.comm": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "yahho.com": "yahoo.com",
  "hotmial.com": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "hotnail.com": "hotmail.com",
  "outlok.com": "outlook.com",
  "outlook.con": "outlook.com",
  "icloud.con": "icloud.com",
  "iclod.com": "icloud.com",
};

const DNS_TIMEOUT_MS = 4000;

const withTimeout = (promise) =>
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), DNS_TIMEOUT_MS)),
  ]);

// Is DNS working at all on this server? (resolves a domain that surely exists; result kept for 5 minutes)
let dnsProbe = { at: 0, working: true };

const dnsIsWorking = async () => {
  if (Date.now() - dnsProbe.at < 5 * 60 * 1000) return dnsProbe.working;

  let working = true;
  try {
    const records = await withTimeout(dns.resolveMx("gmail.com"));
    working = records.length > 0;
  } catch {
    working = false;
  }

  dnsProbe = { at: Date.now(), working };
  return working;
};

// Returns { ok: true } or { ok: false, message }.
const checkEmail = async (rawEmail) => {
  const email = String(rawEmail || "").trim().toLowerCase();

  if (!FORMAT.test(email) || email.includes("..")) {
    return { ok: false, message: "Enter a valid email address, e.g. name@example.com" };
  }

  const [name, domain] = email.split("@");

  if (TYPOS[domain]) {
    return { ok: false, message: `Did you mean ${name}@${TYPOS[domain]}? Please check your email address.` };
  }

  try {
    const records = await withTimeout(dns.resolveMx(domain));

    if (!records || records.length === 0) {
      return { ok: false, message: "This email domain cannot receive mail. Please check your email address." };
    }
  } catch (err) {
    // The domain does not exist (or has no mail record).
    // Trust "not found" only when DNS works on this server (a test lookup succeeds).
    if ((err.code === "ENOTFOUND" || err.code === "ENODATA") && (await dnsIsWorking())) {
      return { ok: false, message: "This email domain does not exist. Please check your email address." };
    }
    // Any other DNS problem (timeout, offline): do not block the person.
    console.warn("Email DNS check skipped:", err.code || err.message);
  }

  return { ok: true };
};

module.exports = { checkEmail, TYPOS };