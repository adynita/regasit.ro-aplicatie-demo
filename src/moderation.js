import { fold } from "./utils.js";

// Reguli de moderare: ce nu are voie să apară în anunțuri și mesaje.
export const CNP = /(?<!\d)[1-9](?:[ .-]?\d){12}(?!\d)/,
  TEL = /(?:\+|00)?\d(?:[ .\-/()]{0,2}\d){8,13}/g,
  MAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/gi,
  SER = /\b[A-Z]{2}[ .-]?\d{6}\b/i;
// Cuvinte obscene sau jignitoare, inclusiv scrise cu cifre, puncte sau litere repetate. Serverul are aceeași listă
// (private.is_rude în supabase/007). Nu include cuvinte cu sens obișnuit într-un anunț, cum ar fi „prost” sau „cioară”.
const RUDE =
  /\b(pul[ae]|sugipula|mui[ea]|muist\w*|pizd\w*|fut(u|ui|e|ai|ut\w*|uti)|(in|din|la) cur|curul(ui)?|cacat\w*|coai(e|ele)|curv(a|e|ele|ar|arie|istin\w*)|tarf(a|e|ele)|labagi\w*|bulangi\w*|poponar\w*|gaoz\w*|jidan\w*|bozgor\w*|retardat\w*|idiot\w*|cretin\w*|imbecil\w*|dobitoc\w*|morti(i)? ma[ -]?ti|fuck\w*|bitch\w*|porno?)\b/;
const LOOKALIKE = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", _: " " };
export const isRude = (t) =>
  RUDE.test(
    fold(t)
      .replace(/[013457@$_]/g, (c) => LOOKALIKE[c])
      .replace(/\b([a-z])[ .*-]+(?=[a-z]\b)/g, "$1")
      .replace(/([a-z])\1+/g, "$1"),
  );
export const RUDE_MESSAGE = "Mesajul conține cuvinte obscene sau jignitoare. Reformulează-l.";
export function checkText(txt, cat) {
  if (CNP.test(txt)) return "Pare că ai scris un CNP. Șterge-l ca să poți publica.";
  if (cat === "acte" && (SER.test(txt) || /\d{6,}/.test(txt)))
    return "Pare că ai scris seria sau numărul actului. Șterge-le ca să poți publica.";
  if (txt.search(TEL) >= 0 || txt.search(MAIL) >= 0)
    return "Nu pune telefonul sau e-mailul în anunț. Vei fi contactat prin mesaje în aplicație.";
  if (isRude(txt)) return "Anunțul conține cuvinte obscene sau jignitoare. Reformulează-l ca să poți publica.";
  return "";
}
export const maskPersonalData = (t) =>
  t
    .replace(new RegExp(CNP, "g"), "[CNP ascuns]")
    .replace(TEL, "[telefon ascuns]")
    .replace(MAIL, "[e-mail ascuns]");
