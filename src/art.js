import { escapeHtml, fold } from "./utils.js";

export const PAPER = {
  acte: "#cfe0f7",
  animale: "#ffd9a8",
  electronice: "#d9d0f5",
  chei: "#ffe680",
  portofele: "#f7c9b8",
  altele: "#c5e8d3",
};
export const ART = {
  cat: (c) =>
    `<path d="M250 236q62-6 48-62-8-24-24-12" fill="none" stroke="${c}" stroke-width="20" stroke-linecap="round"/><path d="M140 262q-8-94 60-98 68 4 62 98z" fill="${c}"/><path d="M142 60l34 24h50l34-24 4 72q-6 48-62 50-58-2-64-50z" fill="${c}"/><path d="M152 76l18 16-16 14zM250 76l-18 16 16 14z" fill="#ffd0c4"/><path d="M192 84l8 24 8-24zM144 122l24 4-22 8zM258 122l-24 4 22 8z" fill="#0003"/><ellipse cx="178" cy="122" rx="8" ry="11" fill="#241018"/><ellipse cx="224" cy="122" rx="8" ry="11" fill="#241018"/><circle cx="181" cy="118" r="3" fill="#fff"/><circle cx="227" cy="118" r="3" fill="#fff"/><path d="M194 140h14l-7 8z" fill="#c4475c"/><path d="M201 148q-9 14-18 5M201 148q9 14 18 5" fill="none" stroke="#241018" stroke-width="3"/><path d="M158 174q43 24 86 0l3 14q-46 24-92 0z" fill="#1b5fd1"/><circle cx="201" cy="202" r="10" fill="#ffd34a"/><path d="M178 262v-34M224 262v-34" stroke="#0003" stroke-width="4"/>`,
  dog: (c) =>
    `<path d="M128 262q0-88 72-92 74 4 72 92z" fill="${c}"/><path d="M168 262q-4-70 32-80 36 10 32 80z" fill="#fff"/><rect x="142" y="56" width="116" height="122" rx="50" fill="${c}"/><path d="M150 66q-44 0-40 74 22 16 38-12zM250 66q44 0 40 74-22 16-38-12z" fill="${c}"/><path d="M150 66q-44 0-40 74 22 16 38-12zM250 66q44 0 40 74-22 16-38-12z" fill="#0003"/><path d="M190 60h20l6 60q28 10 18 40-34 30-68 0-10-30 18-40z" fill="#fff"/><circle cx="172" cy="112" r="8" fill="#150c10"/><circle cx="228" cy="112" r="8" fill="#150c10"/><circle cx="175" cy="109" r="3" fill="#fff"/><circle cx="231" cy="109" r="3" fill="#fff"/><ellipse cx="200" cy="134" rx="14" ry="10" fill="#241018"/><path d="M200 144v10M184 154q16 14 32 0" fill="none" stroke="#241018" stroke-width="3"/><path d="M192 160h16v12q-8 10-16 0z" fill="#e8657c"/>`,
  phones: (c) =>
    `<path d="M116 170v-22a84 84 0 01168 0v22" fill="none" stroke="${c}" stroke-width="20"/><path d="M132 118a72 72 0 01136 0" fill="none" stroke="#fff4" stroke-width="5"/><rect x="92" y="150" width="50" height="92" rx="24" fill="${c}"/><rect x="258" y="150" width="50" height="92" rx="24" fill="${c}"/><rect x="132" y="156" width="22" height="80" rx="11" fill="#7d7788"/><rect x="246" y="156" width="22" height="80" rx="11" fill="#7d7788"/><path d="M102 176v40M298 176v40" stroke="#fff5" stroke-width="4" stroke-linecap="round"/>`,
  phone: (c) =>
    `<g transform="rotate(-10 200 150)"><rect x="138" y="36" width="124" height="232" rx="22" fill="${c}"/><rect x="148" y="46" width="104" height="212" rx="13" fill="#1f1a2b"/><path d="M148 190l104-70v125q0 13-13 13h-78q-13 0-13-13z" fill="#4a3a78"/><circle cx="200" cy="60" r="5" fill="#000"/><text x="200" y="112" text-anchor="middle" font-size="32" font-weight="700" fill="#fff" font-family="Arial">12:40</text><path d="M252 46l-20 22 6 14-24 18M238 82l14 8" fill="none" stroke="#fffb" stroke-width="2"/></g>`,
  watch: (c) =>
    `<path d="M166 34h68l10 62h-88zM156 204h88l-10 62h-68z" fill="${c}"/><path d="M200 44v40M200 216v40" stroke="#fff4" stroke-width="4" stroke-dasharray="6 7"/><rect x="268" y="138" width="14" height="26" rx="5" fill="#8b8f99"/><circle cx="200" cy="150" r="72" fill="#8b8f99"/><circle cx="200" cy="150" r="60" fill="#fff"/><path d="M200 98v10M200 192v10M148 150h10M242 150h10" stroke="#241018" stroke-width="5" stroke-linecap="round"/><path d="M200 150v-34M200 150l26 16" fill="none" stroke="#241018" stroke-width="7" stroke-linecap="round"/><circle cx="200" cy="150" r="6" fill="#c8102e"/>`,
  key: (c) =>
    `<circle cx="164" cy="98" r="40" fill="none" stroke="#8b8f99" stroke-width="8"/><g transform="rotate(28 164 134)"><circle cx="164" cy="158" r="26" fill="#d5a021"/><circle cx="164" cy="150" r="8" fill="#ffe680"/><path d="M155 180h18v82l-9 10-9-10zM173 206h12v12h-12zM173 228h16v12h-16z" fill="#d5a021"/><path d="M160 184v76" stroke="#8d6508" stroke-width="3"/></g><g transform="rotate(-8 180 134)"><circle cx="180" cy="160" r="26" fill="#aeb4bf"/><circle cx="180" cy="152" r="8" fill="#ffe680"/><path d="M171 182h18v78l-9 10-9-10zM189 212h14v12h-14z" fill="#aeb4bf"/></g><path d="M200 112l42 28" stroke="#8b8f99" stroke-width="6"/><rect x="232" y="124" width="54" height="86" rx="16" fill="${c}" transform="rotate(-28 259 167)"/><rect x="240" y="132" width="38" height="70" rx="10" fill="none" stroke="#fff7" stroke-width="2.5" stroke-dasharray="6 5" transform="rotate(-28 259 167)"/>`,
  wallet: (c) =>
    `<path d="M112 100l150-34q12-2 14 10l6 40z" fill="#e9dcc3"/><rect x="92" y="96" width="216" height="146" rx="18" fill="${c}"/><rect x="101" y="105" width="198" height="128" rx="12" fill="none" stroke="#fff7" stroke-width="2.5" stroke-dasharray="7 6"/><path d="M308 144h-64a25 25 0 000 50h64z" fill="${c}"/><path d="M308 144h-64a25 25 0 000 50h64z" fill="#0004"/><circle cx="250" cy="169" r="9" fill="#ffd34a"/>`,
  bag: (c) =>
    `<path d="M168 72q0-34 32-34t32 34" fill="none" stroke="#1c2c55" stroke-width="12"/><path d="M116 256V140q0-76 84-76t84 76v116q0 10-10 10H126q-10 0-10-10z" fill="${c}"/><path d="M236 70q48 14 48 70v116q0 10-10 10h-38z" fill="#0002"/><path d="M134 128q66-26 132 0" fill="none" stroke="#fff9" stroke-width="4"/><rect x="138" y="166" width="124" height="78" rx="14" fill="#1c2c55"/><path d="M150 184h100" stroke="#fff9" stroke-width="4"/><rect x="236" y="182" width="7" height="22" rx="3" fill="#ffd34a"/>`,
  umb: (c) =>
    `<path d="M200 70v154q0 26 24 26t24-22" fill="none" stroke="#8a5230" stroke-width="11" stroke-linecap="round"/><path d="M76 164Q92 56 200 52q108 4 124 112-20-20-42 0-20-22-41 0-20-22-41 0-20-22-41 0-20-22-41 0-22-20-42 0z" fill="${c}"/><path d="M200 52q-38 40-41 112M200 52q38 40 41 112M200 52v-14" stroke="#0004" stroke-width="4" fill="none"/>`,
  gls: (c) =>
    `<g fill="#fff9" stroke="${c}" stroke-width="13"><rect x="78" y="120" width="104" height="80" rx="32"/><rect x="218" y="120" width="104" height="80" rx="32"/></g><path d="M182 148q18-16 36 0M78 146L56 96M322 146l22-50" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round"/><path d="M102 176l28-34M242 176l28-34" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`,
  id: (c) =>
    `<g transform="rotate(-5 200 150)"><rect x="76" y="72" width="248" height="158" rx="14" fill="${c}"/><rect x="84" y="80" width="232" height="142" rx="9" fill="#fff"/><rect x="84" y="80" width="232" height="26" rx="9" fill="${c}"/><rect x="100" y="120" width="66" height="86" rx="6" fill="#cfd6e2"/><circle cx="133" cy="150" r="15" fill="#8b95a8"/><path d="M106 206q0-34 27-34t27 34z" fill="#8b95a8"/><g fill="#241018"><rect x="182" y="122" width="118" height="17" rx="3"/><rect x="182" y="150" width="86" height="17" rx="3"/><rect x="182" y="178" width="106" height="17" rx="3"/></g></g>`,
  box: (c) =>
    `<path d="M100 122l100-44 100 44v104l-100 44-100-44z" fill="${c}"/><path d="M200 166l100-44v104l-100 44z" fill="#0003"/><path d="M100 122l100-44 100 44-100 44z" fill="#fff5"/>`,
};
// Ceasul se alege doar la afișare: baza de date acceptă o listă fixă de desene, fără el.
export const artOf = (a) =>
  ["phone", "box"].includes(a.pic) && /\bceas(ul|uri)?\b|smartwatch/.test(fold(a.title)) ? "watch" : a.pic;
export const picture = (a) =>
  a.hasPhoto
    ? `<img class="pic" data-photo="${escapeHtml(a.id)}" alt="Fotografie: ${escapeHtml(a.title)}" style="background:${PAPER[a.cat]}">`
    : a.photo
    ? `<img class="pic" src="${escapeHtml(a.photo)}" alt="Fotografie: ${escapeHtml(a.title)}">`
    : `<svg class="pic" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Ilustrație: ${escapeHtml(a.title)}"><path d="M0 0h400v300H0z" fill="${PAPER[a.cat]}"/><ellipse cx="200" cy="264" rx="130" ry="11" fill="#24101a22"/>${(ART[artOf(a)] || ART.box)(escapeHtml(a.col))}</svg>`;
export const DEFAULT_ART = {
  acte: ["id", "#7ba7d9"],
  animale: ["dog", "#a8682f"],
  electronice: ["phone", "#33303a"],
  chei: ["key", "#c9283e"],
  portofele: ["wallet", "#8a5230"],
  altele: ["box", "#c98d4b"],
};
