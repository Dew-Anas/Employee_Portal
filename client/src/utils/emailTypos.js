// client/src/utils/emailTypos.js
// WHY: Catches a mistyped e-mail domain (for example "anas@gamail.com") while the person is still on the Register form,
//      so they can fix it with one tap. The server (utils/emailCheck.js) checks the same list again.
// KEEP IN SYNC: the TYPOS list is the same as in server/src/utils/emailCheck.js.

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

// "anas@gamail.com" -> "anas@gmail.com". Returns "" when the address looks fine.
export const suggestEmail = (email) => {
  const value = String(email || "").trim().toLowerCase();
  const at = value.lastIndexOf("@");

  if (at < 1) return "";

  const fixed = TYPOS[value.slice(at + 1)];
  return fixed ? `${value.slice(0, at)}@${fixed}` : "";
};