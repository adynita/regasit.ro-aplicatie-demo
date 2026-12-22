export const $ = (s) => document.querySelector(s),
  escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
export const toIso = (d) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join(
    "-",
  );
export const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toIso(d);
};
export const parseDay = (s) => {
  const [a, b, c] = s.split("-").map(Number);
  return new Date(a, b - 1, c);
};
export const formatDate = (s) => parseDay(s).toLocaleDateString("ro-RO", { day: "numeric", month: "long" });
export const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
export const fold = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export const countLabel = (n, a, b) =>
  n === 1 ? "1 " + a : n + (n === 0 || (n % 100 > 0 && n % 100 < 20) ? " " : " de ") + b;
let toastTimer;
export const toast = (t) => {
  $("#toast").textContent = t;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").textContent = ""), 4500);
};
