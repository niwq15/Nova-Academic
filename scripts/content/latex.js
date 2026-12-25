// Turns the LaTeX that Google Scholar and other tools put in BibTeX fields
// into plain Unicode text: accents, escaped symbols, dashes and braces.

const ACCENTS = {
  "'": "́", // acute
  "`": "̀", // grave
  "^": "̂", // circumflex
  '"': "̈", // diaeresis
  "~": "̃", // tilde
  "=": "̄", // macron
  ".": "̇", // dot above
  u: "̆", // breve
  v: "̌", // caron
  H: "̋", // double acute
  c: "̧", // cedilla
  k: "̨", // ogonek
  d: "̣", // dot below
  r: "̊" // ring above
};

const SYMBOLS = {
  aa: "å", AA: "Å", ae: "æ", AE: "Æ", oe: "œ", OE: "Œ", o: "ø", O: "Ø",
  ss: "ß", l: "ł", L: "Ł", i: "ı", j: "ȷ", dh: "ð", DH: "Ð", th: "þ", TH: "Þ",
  ng: "ŋ", NG: "Ŋ", textendash: "–", textemdash: "—", textquoteright: "’",
  textquoteleft: "‘", textquotedblleft: "“", textquotedblright: "”",
  ldots: "…", dots: "…", textellipsis: "…", S: "§", P: "¶", copyright: "©",
  textregistered: "®", texttrademark: "™", pounds: "£", euro: "€",
  textasciitilde: "~", textbackslash: "\\", alpha: "α", beta: "β", gamma: "γ",
  delta: "δ", epsilon: "ε", lambda: "λ", mu: "μ", pi: "π", sigma: "σ",
  theta: "θ", tau: "τ", phi: "φ", omega: "ω", ell: "ℓ", infty: "∞",
  times: "×", pm: "±", leq: "≤", geq: "≥", neq: "≠", approx: "≈", rightarrow: "→",
  to: "→", LaTeX: "LaTeX", TeX: "TeX"
};

// Commands whose argument is kept and the command itself dropped.
const WRAPPERS = new Set([
  "textit", "textbf", "emph", "textsc", "texttt", "textrm", "textsf", "textup",
  "textnormal", "mathrm", "mathbf", "mathit", "mathcal", "mathbb", "mathsf",
  "mathtt", "text", "url", "uppercase", "lowercase", "mbox", "hbox", "boldsymbol",
  "bm", "operatorname"
]);

export function latexToUnicode(input) {
  if (input == null) return "";
  let text = String(input);

  // Accents written as \'{e}, {\'e}, \'e, \c{c}, \v s, \'\i ...
  text = text.replace(
    /\{?\\(['`^"~=.]|[uvHckdr](?=[\s{]))\s*(?:\{\s*(\\[ij]|[A-Za-z])\s*\}|(\\[ij]|[A-Za-z]))\}?/g,
    (match, accent, braced, bare) => {
      const base = (braced ?? bare).replace("\\i", "i").replace("\\j", "j");
      // Braces are stripped at the end anyway, so balance does not matter here.
      return (base + ACCENTS[accent]).normalize("NFC");
    }
  );

  // Escaped special characters.
  text = text
    .replace(/\\&/g, "&")
    .replace(/\\%/g, "%")
    .replace(/\\\$/g, "\u0000DOLLAR\u0000")
    .replace(/\\_/g, "_")
    .replace(/\\#/g, "#")
    .replace(/\\\{/g, "\u0000LBRACE\u0000")
    .replace(/\\\}/g, "\u0000RBRACE\u0000");

  // Named symbols such as \ss, \o, \aa (optionally followed by {}).
  text = text.replace(/\\([A-Za-z]+)(?:\{\})?/g, (match, name) => {
    if (Object.hasOwn(SYMBOLS, name)) return SYMBOLS[name];
    if (WRAPPERS.has(name)) return "";
    return match;
  });

  // Inline math: drop the dollar signs, keep the content.
  text = text.replace(/\$([^$]*)\$/g, "$1");

  // Any remaining unknown command: drop the backslash and name.
  text = text.replace(/\\[A-Za-z]+\*?/g, "");

  text = text
    .replace(/---/g, "—")
    .replace(/--/g, "–")
    .replace(/``/g, "“")
    .replace(/''/g, "”")
    .replace(/~/g, " ")
    .replace(/[{}]/g, "")
    .replace(/\u0000DOLLAR\u0000/g, "$")
    .replace(/\u0000LBRACE\u0000/g, "{")
    .replace(/\u0000RBRACE\u0000/g, "}")
    .replace(/\\\\/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return text.normalize("NFC");
}
