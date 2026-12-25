import { pushBox } from "../push.js";
import { LIVE, sendRemote, startRemoteChat } from "../backend.js";
import { RUDE_MESSAGE, isRude, maskPersonalData } from "../moderation.js";
import { currentView, goTo } from "../router.js";
import { app, findAd, refresh, save } from "../state.js";
import { $, escapeHtml, fold, toast } from "../utils.js";

export async function startChat(id) {
  if (LIVE) {
    try {
      app.currentChat = await startRemoteChat(id);
      await refresh();
    } catch (e) {
      return toast(e.message);
    }
    return goTo("mesaje");
  }
  const a = findAd(id);
  let c = app.data.chats.find((c) => c.ad === id);
  if (!c) {
    c = {
      id: "k" + Date.now(),
      ad: id,
      who: a.by,
      ms: [
        [
          "sys",
          a.t === "f"
            ? "Întrebare de verificare de la găsitor: " + a.q
            : "Nu spune toate detaliile obiectului. Cere-i proprietarului să descrie ceva ce nu apare în anunț.",
        ],
      ],
      wait: a.t === "f",
    };
    app.data.chats.unshift(c);
  }
  app.currentChat = c.id;
  save();
  goTo("mesaje");
}
export function renderChat() {
  const c = app.data.chats.find((c) => c.id === app.currentChat) || app.data.chats[0];
  app.currentChat = c?.id;
  const a = c && findAd(c.ad);
  if (LIVE && c) {
    app.data.read[c.id] = c.ms.length;
    save();
  }
  $("#app").innerHTML =
    `<h2>Mesaje</h2>${pushBox()}` +
    (!c
      ? '<div class="empty" style="margin-top:18px"><h3>Niciun mesaj</h3><p>Aici vorbești cu cel care a găsit sau a pierdut un obiect. Deschide anunțul altcuiva și apasă „Cred că e al meu” sau „Cred că l-am găsit”.</p><p>La acte nu există mesaje: locul unde a fost predat actul apare la Potriviri.</p><a class="b k" href="#anunturi">Vezi anunțurile</a></div>'
      : `<div class="chat"><div class="cl">${app.data.chats.map((k) => `<button data-a="cur" data-id="${k.id}"${k === c ? ' aria-current="true"' : ""}><b>${escapeHtml(k.who)}</b><span class="mut">${findAd(k.ad)?.demo ? "EXEMPLU · " : ""}${escapeHtml(findAd(k.ad)?.title || "Anunț șters")}</span></button>`).join("")}</div><section class="cv"><header><b>${escapeHtml(c.who)}</b><br>${a ? `<button class="lnk" data-a="open" data-id="${a.id}">${escapeHtml(a.title)}</button>${a.demo ? ' <span class="tag demo">Exemplu</span>' : ""}` : "Anunț șters"}</header><div class="ms" id="ms" aria-live="polite">${c.ms.map(([w, t]) => `<div class="m ${w}">${escapeHtml(t)}</div>`).join("")}</div>${c.blocked ? "" : c.wait && LIVE ? `<p class="q mut">Răspunde scurt. Ai cel mult trei încercări.</p>` : c.wait ? `<p class="q mut">Demo: răspunsul corect este „${escapeHtml(a?.ans)}”.</p>` : `<div class="q">${["Ne putem vedea la o secție de poliție?", "Ne putem vedea într-un loc public, ziua?"].map((t) => `<button class="chip" data-a="say">${t}</button>`).join("")}</div>`}${c.blocked ? "" : `<form id="cf"><input id="c-in" aria-label="Mesaj" placeholder="${c.wait ? "Răspunde la întrebare" : "Scrie un mesaj"}" autocomplete="off" maxlength="500"><button class="b k">Trimite</button></form>`}<p class="q mut">Telefoanele, e-mailurile și CNP-urile sunt ascunse automat.</p></section></div>`);
  const m = $("#ms");
  if (m) m.scrollTop = m.scrollHeight;
}
export async function sendMessage(t) {
  t = t.trim();
  if (!t) return;
  if (isRude(t)) return toast(RUDE_MESSAGE);
  if (LIVE) {
    const b = $("#cf button");
    if (b.disabled) return;
    b.disabled = true;
    try {
      await sendRemote(app.currentChat, t);
      await refresh();
    } catch (e) {
      b.disabled = false;
      return toast(e.message);
    }
    if (currentView() === "mesaje") {
      renderChat();
      $("#c-in")?.focus();
    }
    return;
  }
  const c = app.data.chats.find((c) => c.id === app.currentChat),
    a = findAd(c.ad),
    s = maskPersonalData(t);
  c.ms.push(["me", s]);
  if (s !== t) c.ms.push(["sys", "Am ascuns datele personale din mesaj. Continuați discuția aici."]);
  let r;
  if (c.wait && a) {
    if (fold(t).includes(fold(a.ans))) {
      c.wait = false;
      r = [
        ["sys", "Răspuns corect. Acum puteți stabili predarea."],
        ["x", "Da, asta e! Când și unde ne putem vedea?"],
      ];
    } else {
      c.tries = (c.tries || 0) + 1;
      r = [
        [
          "sys",
          c.tries >= 3
            ? "Trei răspunsuri greșite. În aplicația reală conversația s-ar bloca și ar ajunge la moderare."
            : "Răspunsul nu se potrivește. Mai încearcă.",
        ],
      ];
    }
  } else
    r = [
      [
        "x",
        /vedea|intalni/.test(fold(t))
          ? "Da, e bine așa. Mâine la ora 17 îți convine?"
          : "Am înțeles, mulțumesc! Îți răspund imediat ce pot.",
      ],
    ];
  save();
  renderChat();
  $("#c-in").focus();
  setTimeout(() => {
    c.ms.push(...r);
    save();
    if (currentView() === "mesaje" && app.currentChat === c.id) {
      const d = $("#c-in")?.value || "";
      renderChat();
      $("#c-in").value = d;
      $("#c-in").focus();
    }
  }, 900);
}
