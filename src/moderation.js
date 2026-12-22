// Reguli de moderare: ce nu are voie să apară în anunțuri și mesaje.
export const CNP = /(?<!\d)[1-9](?:[ .-]?\d){12}(?!\d)/,
  TEL = /(?:\+|00)?\d(?:[ .\-/()]{0,2}\d){8,13}/g,
  MAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/gi,
  SER = /\b[A-Z]{2}[ .-]?\d{6}\b/i;
export function checkText(txt, cat) {
  if (CNP.test(txt)) return "Pare că ai scris un CNP. Șterge-l ca să poți publica.";
  if (cat === "acte" && (SER.test(txt) || /\d{6,}/.test(txt)))
    return "Pare că ai scris seria sau numărul actului. Șterge-le ca să poți publica.";
  if (txt.search(TEL) >= 0 || txt.search(MAIL) >= 0)
    return "Nu pune telefonul sau e-mailul în anunț. Vei fi contactat prin mesaje în aplicație.";
  return "";
}
export const maskPersonalData = (t) =>
  t
    .replace(new RegExp(CNP, "g"), "[CNP ascuns]")
    .replace(TEL, "[telefon ascuns]")
    .replace(MAIL, "[e-mail ascuns]");
