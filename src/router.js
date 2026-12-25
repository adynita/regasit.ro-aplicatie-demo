import { LIVE } from "./backend.js";
import { app, findAd, myMatches, unreadChats } from "./state.js";
import { $, toast } from "./utils.js";
import { renderAccount } from "./views/account.js";
import { openAd } from "./views/ad-dialog.js";
import { renderAdmin } from "./views/admin.js";
import { renderAds, renderPublish } from "./views/ads.js";
import { renderChat } from "./views/chat.js";
import { renderForm } from "./views/form.js";
import { renderMatches } from "./views/matches.js";
import { renderPoster } from "./views/poster.js";
import { HAS_POLICY, renderPrivacy } from "./views/privacy.js";
import { renderRules } from "./views/rules.js";

// Afișează ecranul din hash-ul adresei, de exemplu #potriviri.
export const currentView = () => location.hash.slice(1) || "anunturi",
  goTo = (h) => {
    if (currentView() === h) render();
    else location.hash = h;
  };
// Link direct spre un anunț: #anunt-<id>. În modul live, anunțurile pot sosi după prima afișare.
function openLinked(id) {
  if (findAd(id)) openAd(id);
  else if (!LIVE || app.loaded) {
    history.replaceState(null, "", location.pathname);
    toast("Anunțul nu mai există.");
  }
}
export function render() {
  const v = currentView();
  $("#hero").innerHTML = "";
  if ($("#dlg").open) $("#dlg").close();
  app.editing = false;
  if (v === "potriviri") renderMatches();
  else if (v === "mesaje") renderChat();
  else if (v.startsWith("afis-")) renderPoster(v.slice(5));
  else if (v === "reguli") renderRules();
  else if (v === "admin") renderAdmin();
  else if (v === "cont") renderAccount();
  else if (v === "publica") renderPublish();
  else if (v === "confidentialitate" && HAS_POLICY) renderPrivacy();
  else if (v === "editare" && app.data.draft.edit) {
    app.editing = true;
    app.type = app.data.draft.edit.t;
    renderForm();
  } else if (v === "pierdut" || v === "gasit") {
    app.type = v === "gasit" ? "f" : "l";
    renderForm();
  } else {
    renderAds();
    if (v.startsWith("anunt-")) openLinked(v.slice(6));
  }
  const n = myMatches().filter((m) => !app.data.seen.includes(m.id)).length;
  $("#nav").innerHTML = [
    ["anunturi", "Anunțuri"],
    ["publica", "Publică"],
    ["potriviri", "Potriviri", n],
    ["mesaje", "Mesaje", unreadChats()],
    ["cont", "<span>Cont<i>ul meu</i></span>"], // pe telefon rămâne „Cont”
    ...(app.admin ? [["admin", "Admin"]] : []),
  ]
    .map(
      ([h, t, n]) =>
        `<a href="#${h}"${(v.startsWith("anunt-") ? "anunturi" : v === "pierdut" || v === "gasit" ? "publica" : v) === h ? ' aria-current="page"' : ""}>${t}${n ? `<span class="n">${n}</span>` : ""}</a>`,
    )
    .join("");
}
