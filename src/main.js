import "@fontsource-variable/archivo/wdth.css";
import { loadAreas, toggleArea } from "./areas.js";
import { CONTACT, LIVE, adminSet, deleteMyData, emailLogin, getPhoto, isAdmin, reportAd, setAd, signOut } from "./backend.js";
import { createDemoData } from "./demo-data.js";
import { disablePush, enablePush, initPush, pushState } from "./push.js";
import { currentView, goTo, render } from "./router.js";
import { copyLink, shareOther, showShare } from "./share.js";
import { app, draftKey, emptyFilters, findAd, load, photos, prepareRoutes, refresh, save } from "./state.js";
import { $, daysAgo, escapeHtml, toast } from "./utils.js";
import { otherEmail, renderMine, submitAccount } from "./views/account.js";
import { renderAdmin, showAdminCode } from "./views/admin.js";
import { openAd } from "./views/ad-dialog.js";
import { renderAds, renderChips, renderResults, romaniaMap, toggleFilters, toggleSteps, updateNearby } from "./views/ads.js";
import { renderChat, sendMessage, startChat } from "./views/chat.js";
import { editAd, publishDraft, renderForm, renderFormAside } from "./views/form.js";
import { HAS_POLICY } from "./views/privacy.js";

// Fiecare adresă are memoria ei în browser, deci „www” ar însemna alt cont pentru același om.
if (location.hostname === "www.regasit.ro") location.replace("https://regasit.ro" + location.pathname + location.search + location.hash);

addEventListener("hashchange", () => {
  render();
  scrollTo(0, 0);
  sync();
});
// Trimite o acțiune la server, apoi arată rezultatul.
const remote = async (work, ok) => {
  try {
    await work();
    await refresh();
    render();
    toast(ok);
  } catch (e) {
    toast(e.message);
  }
};
const ACT = {
  open: openAd,
  x: () => $("#dlg").close(),
  go: goTo,
  chat: startChat,
  county: (c) => {
    app.filters.county = app.filters.county === c ? "" : c;
    app.filters.city = app.filters.km = "";
    renderAds();
    $("#res").scrollIntoView({ block: "center" });
  },
  chip: (v, e) => {
    app.filters[e.dataset.k] = v;
    if (e.dataset.k === "city") app.filters.km = "";
    renderChips();
    renderResults();
  },
  filters: toggleFilters,
  steps: toggleSteps,
  clear: () => {
    app.filters = emptyFilters();
    renderAds();
  },
  edit: editAd,
  share: showShare,
  poster: (id) => goTo("afis-" + id),
  print: () => print(),
  copylink: copyLink,
  shareother: shareOther,
  fcat: (c) => {
    app.data.draft[draftKey()].cat = c;
    if (c === "acte") delete app.data.draft[draftKey()].photo;
    save();
    renderForm();
  },
  fmode: (m) => {
    const D = app.data.draft[draftKey()];
    D.via = m ? D.via || "tren" : "";
    save();
    renderForm();
  },
  addstop: () => {
    const D = app.data.draft[draftKey()];
    (D.stops ??= []).push({});
    save();
    renderForm();
    $("#p-county-s" + (D.stops.length - 1)).focus();
  },
  delstop: (n) => {
    app.data.draft[draftKey()].stops.splice(n, 1);
    save();
    renderForm();
  },
  fplace: (p) => {
    app.data.draft[draftKey()].place = p;
    save();
    renderForm();
  },
  nophoto: () => {
    const D = app.data.draft[draftKey()];
    if (app.editing) Object.assign(D, { photo: "", hasPhoto: false });
    else delete D.photo;
    save();
    renderForm();
  },
  fact: (id) => {
    const a = findAd(id);
    app.data.draft.f = { cat: "acte", doc: a.title, ini: a.ini, ...(a.via ? {} : { county: a.county, city: a.city }), date: daysAgo(0) };
    save();
    goTo("gasit");
  },
  handed: (id) => {
    if (LIVE) return remote(() => setAd(id, "handed"), "Mulțumim! Am notat că actul a fost predat.");
    findAd(id).done = true;
    save();
    render();
    toast("Mulțumim! Am notat că actul a fost predat.");
  },
  close: (id) => {
    if (LIVE) return remote(() => setAd(id, "close"), "Anunț închis. Ne bucurăm!");
    findAd(id).closed = true;
    save();
    render();
    toast("Anunț închis. Ne bucurăm!");
  },
  del: (id) => {
    if (LIVE) return remote(() => setAd(id, "delete"), "Anunț șters.");
    const a = findAd(id);
    app.data.ads = app.data.ads.filter((x) => x !== a);
    save();
    render();
    toast("Anunț șters.");
  },
  rep: () => {
    if (LIVE) return remote(() => reportAd($("#dlg").dataset.id), "Mulțumim. Raportarea a fost trimisă.");
    const a = findAd($("#dlg").dataset.id);
    a.rep = true;
    save();
    openAd(a.id);
    toast("Mulțumim. Anunțul ar ajunge la moderare.");
  },
  cur: (id) => {
    app.currentChat = id;
    renderChat();
  },
  say: (_, e) => sendMessage(e.textContent),
  // Două apăsări, ca să nu ștergi din greșeală.
  push: async (_, e) => {
    e.disabled = true;
    try {
      await enablePush();
      toast("Gata. Te anunțăm la potriviri și mesaje noi.");
    } catch (err) {
      toast(err.message);
    }
    render();
  },
  area: async (c, e) => {
    e.disabled = true;
    try {
      toast((await toggleArea(c)) ? "Gata. Te anunțăm la fiecare anunț nou de acolo." : "Am oprit alertele pentru acest județ.");
    } catch (err) {
      toast(err.message);
      // Pașii pentru Brave și iPhone sunt acolo.
      if (pushState === "brave" || pushState === "ios") return goTo("potriviri");
    }
    if (["potriviri", "cont"].includes(currentView())) render();
    else if ($("#ch")) renderChips();
  },
  unpush: async () => {
    await disablePush().catch((err) => toast(err.message));
    render();
  },
  otheremail: otherEmail,
  signout: async () => {
    // Altfel, notificările contului ar continua să vină pe acest dispozitiv.
    await disablePush(true).catch(() => {});
    await signOut();
    location.reload();
  },
  admincode: () => showAdminCode().catch((err) => toast(err.message)),
  admin: async (id, e) => {
    const action = e.dataset.do;
    if (action === "delete" && !e.dataset.sure) {
      e.dataset.sure = 1;
      e.textContent = "Sigur? Apasă din nou ca să ștergi";
      return;
    }
    e.disabled = true;
    try {
      await adminSet(id, action);
      toast(action === "hide" ? "Anunț ascuns." : action === "show" ? "Anunț afișat din nou." : "Anunț șters.");
      await refresh();
      await renderAdmin();
    } catch (err) {
      e.disabled = false;
      toast(err.message);
    }
  },
  wipe: (_, e) => {
    if (!e.dataset.sure) {
      e.dataset.sure = 1;
      e.textContent = "Sigur? Apasă din nou ca să ștergi anunțurile și conversațiile tale";
      return;
    }
    remote(async () => {
      await disablePush(true).catch(() => {});
      app.admin = false;
      await deleteMyData();
      await loadAreas();
      Object.assign(app.data, { draft: {}, seen: [], read: {} });
      save();
    }, "Datele tale au fost șterse.");
  },
  reset: () => {
    app.data = createDemoData();
    app.currentChat = null;
    app.filters = emptyFilters();
    save();
    toast("Datele demo au fost resetate.");
    goTo("anunturi");
  },
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-a]");
  if (b) ACT[b.dataset.a](b.dataset.id, b);
  else if (e.target === $("#dlg")) $("#dlg").close();
});
document.addEventListener("keydown", (e) => {
  const g = e.target.closest?.("#map g");
  if (g && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    ACT.county(g.dataset.id);
  }
});
document.addEventListener("input", (e) => {
  const d = e.target.dataset;
  if (d.f) {
    app.filters[d.f] = e.target.value;
    if (d.f === "county") {
      app.filters.city = app.filters.km = "";
      $("#map-box").outerHTML = romaniaMap();
      renderChips();
    }
    if (d.f === "city") {
      if (!e.target.value) app.filters.km = "";
      renderChips();
      $("#f-city").focus();
    }
    updateNearby();
    renderResults();
  } else if (d.d) {
    const o = d.s === undefined ? app.data.draft[draftKey()] : app.data.draft[draftKey()].stops[d.s];
    o[d.d] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    save();
    if (d.d === "county" || d.d === "county2") {
      const city = d.d.replace("county", "city");
      delete o[city];
      save();
      renderForm();
      $("#p-" + city + (d.s === undefined ? "" : "-s" + d.s))?.focus();
    } else renderFormAside();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id !== "p-photo") return;
  const f = e.target.files[0];
  if (!f) return;
  const i = new Image(),
    u = URL.createObjectURL(f);
  i.onload = () => {
    const k = Math.min(1, 640 / Math.max(i.width, i.height)),
      c = document.createElement("canvas");
    c.width = i.width * k;
    c.height = i.height * k;
    c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
    URL.revokeObjectURL(u);
    app.data.draft[draftKey()].photo = c.toDataURL("image/jpeg", 0.75);
    save();
    renderForm();
  };
  i.onerror = () => toast("Fotografia nu a putut fi citită. Încearcă JPG sau PNG.");
  i.src = u;
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id === "fm") publishDraft();
  else if (e.target.id === "cf") sendMessage($("#c-in").value);
  else if (e.target.id.startsWith("acc-")) submitAccount(e.target);
});
// După închiderea unui anunț deschis din link, scoate-l din adresă, ca să nu se redeschidă.
$("#dlg").addEventListener("close", () => {
  if (!$("#dlg").open && currentView().startsWith("anunt-")) {
    history.replaceState(null, "", location.pathname);
    render();
  }
});
load();
render();
$("#foot").innerHTML = LIVE
  ? "Anunțurile sunt publice. Nu trimite bani înainte să vezi obiectul."
  : 'Mod demonstrativ: anunțurile și persoanele sunt exemple inventate. Tot ce adaugi rămâne doar în browserul tău. <button class="lnk" data-a="reset">Resetează datele demo</button>';

$("#foot").insertAdjacentHTML(
  "beforeend",
  `<p class="links"><a href="#reguli">Reguli și siguranță</a>${HAS_POLICY ? `<a href="#confidentialitate">Politica de confidențialitate</a><a href="mailto:${escapeHtml(CONTACT)}">${escapeHtml(CONTACT)}</a>` : ""}</p>`,
);

// Doar în modul live: aduce noutățile și fotografiile de pe server.
const showPhoto = new IntersectionObserver((es) => {
  for (const { isIntersecting, target: i } of es) {
    if (!isIntersecting) continue;
    showPhoto.unobserve(i);
    const id = i.dataset.photo;
    if (!photos.has(id)) photos.set(id, getPhoto(id));
    photos
      .get(id)
      .then((src) => src && (i.src = src))
      .catch(() => photos.delete(id));
  }
});
let offline = false;
async function sync(chatsOnly) {
  if (!LIVE) return;
  try {
    const changed = await refresh(chatsOnly && app.loaded);
    offline = false;
    if (changed) redraw();
  } catch (e) {
    if (!offline) toast(e.message);
    offline = true;
    if (!app.loaded && $("#res")) $("#res").textContent = "Anunțurile nu s-au putut încărca. Reîncercăm automat.";
  }
}
// Nu întrerupe pe cineva care scrie sau citește un anunț deschis.
function redraw() {
  const v = currentView(),
    typing = document.activeElement?.matches("input, select, textarea");
  if ($("#dlg").open || v === "pierdut" || v === "gasit" || v === "editare" || v === "reguli" || v === "admin" || v === "publica" || v === "confidentialitate") return;
  if (v === "cont") renderMine();
  else if (v === "mesaje") {
    const d = $("#c-in")?.value || "";
    render();
    if ($("#c-in")) $("#c-in").value = d;
    if (typing) $("#c-in")?.focus();
  } else if (typing) renderResults();
  else {
    const y = scrollY;
    render();
    scrollTo(0, y);
  }
}
if (!LIVE && app.data.ads.some((a) => a.via)) Promise.resolve(prepareRoutes()).then(redraw);
if (LIVE) {
  new MutationObserver(() =>
    document.querySelectorAll("img[data-photo]:not([src])").forEach((i) => showPhoto.observe(i)),
  ).observe(document.body, { childList: true, subtree: true });
  if ($("#res")) $("#res").textContent = "Se încarcă anunțurile…";
  sync();
  const again = () => (currentView() === "admin" ? render() : redraw());
  Promise.all([initPush(), loadAreas().catch(() => {})])
    .then(again)
    .catch((e) => console.error(e));
  navigator.serviceWorker?.addEventListener("message", (e) => {
    sync().then(() => goTo(e.data.view));
  });
  emailLogin()
    .then((yes) => {
      app.emailLogin = yes;
      // Și pe ecranul #cont deschis direct din link.
      if (yes) currentView() === "cont" ? render() : again();
    })
    .catch(() => {});
  isAdmin()
    .then((yes) => {
      app.admin = yes;
      if (yes) again();
    })
    .catch(() => {});
  // Mesajele la 10 secunde, anunțurile la 2 minute: consumă puțin din planul gratuit.
  let tick = 0;
  setInterval(() => document.hidden || sync(++tick % 12 !== 0), 10000);
}
