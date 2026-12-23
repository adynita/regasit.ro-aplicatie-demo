// Verificarea Cloudflare Turnstile, înainte de crearea contului anonim. De obicei nu cere nimic utilizatorului.
let script;
const loadScript = () =>
  (script ??= new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.onload = ok;
    s.onerror = () => {
      script = null;
      s.remove();
      fail(new Error("scriptul nu s-a încărcat"));
    };
    document.head.append(s);
  }));

export async function captchaToken(sitekey) {
  await loadScript();
  const box = document.createElement("div");
  box.className = "captcha";
  // O fereastră deschisă blochează restul paginii, deci verificarea trebuie să apară în ea.
  (document.querySelector("dialog[open]") || document.body).append(box);
  let id, timer;
  try {
    return await new Promise((ok, fail) => {
      const limit = (s) => {
        clearTimeout(timer);
        timer = setTimeout(() => fail(new Error("a durat prea mult")), s * 1000);
      };
      limit(25);
      id = turnstile.render(box, {
        sitekey,
        appearance: "interaction-only",
        language: "ro",
        callback: ok,
        "before-interactive-callback": () => limit(120),
        "error-callback": (code) => {
          fail(new Error("eroare " + code));
          return true;
        },
      });
    });
  } finally {
    clearTimeout(timer);
    if (id) turnstile.remove(id);
    box.remove();
  }
}
