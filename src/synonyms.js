// Sinonime pe categorii, pentru potriviri. Fiecare rând e un grup; prima formă îi dă numele.
// Se trec toate formele întâlnite (cu articol, plural), de cel puțin 4 litere. Ca să adaugi unul, completează grupul
// sau adaugă un rând la categoria potrivită. Categoriile nu se amestecă: potrivirea cere oricum aceeași categorie.
import { fold } from "./utils.js";

const CEAS = "ceas ceasul ceasuri smartwatch smartwatchul";
const PORTOFEL = "portofel portofelul portofele portmoneu portmoneul";
const RUCSAC = "rucsac rucsacul rucsacuri ghiozdan ghiozdanul ghiozdane";
const GEANTA = "geantă geanta genți poșetă poșeta poșete";

export const SYNONYMS = {
  electronice: [
    "telefon telefonul telefoane smartphone mobil mobilul",
    CEAS,
    "laptop laptopul laptopuri notebook",
    "căști căștile headphones earbuds airpods",
    "tabletă tableta tablete ipad",
  ],
  portofele: [PORTOFEL, RUCSAC, GEANTA],
  animale: ["câine câinele câini cățel cățelul cățeluș cățelușul", "pisică pisica pisici motan motanul pisoi pisoiul"],
  chei: ["cartelă cartela cartele badge"],
  altele: [CEAS, PORTOFEL, RUCSAC, GEANTA, "bicicletă bicicleta biciclete bike"],
};
const lookup = Object.fromEntries(
  Object.entries(SYNONYMS).map(([cat, groups]) => [
    cat,
    new Map(groups.flatMap((g) => g.split(" ").map((w) => [fold(w), fold(g.split(" ")[0])]))),
  ]),
);
// Numele grupului pentru un cuvânt deja fără diacritice, sau undefined.
export const synonym = (cat, word) => lookup[cat]?.get(word);
