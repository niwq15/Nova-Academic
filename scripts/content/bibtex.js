// A small BibTeX reader written for Google Scholar exports, plus the step
// that turns entries into the paper objects the site renders.
import { latexToUnicode } from "./latex.js";
import { ContentError } from "./report.js";

const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
};

/**
 * Parse BibTeX source into raw entries:
 * { type, key, fields: { name: rawValue }, line }.
 */
export function parseBibtex(source, file) {
  const entries = [];
  const strings = { ...Object.fromEntries(Object.keys(MONTHS).map((m) => [m, m])) };
  let pos = 0;
  const length = source.length;

  const lineAt = (index) => source.slice(0, index).split("\n").length;
  const fail = (message, index) => {
    throw new ContentError(`${file} line ${lineAt(index)}: ${message}`);
  };

  while (pos < length) {
    const at = source.indexOf("@", pos);
    if (at === -1) break;
    const typeMatch = /^@\s*([A-Za-z]+)\s*([{(])/.exec(source.slice(at));
    if (!typeMatch) {
      pos = at + 1;
      continue;
    }
    const type = typeMatch[1].toLowerCase();
    const open = typeMatch[2];
    const close = open === "{" ? "}" : ")";
    let cursor = at + typeMatch[0].length;
    const entryLine = lineAt(at);

    if (type === "comment" || type === "preamble") {
      cursor = skipBalanced(source, cursor - 1, open, close);
      if (cursor < 0) fail(`@${type} is never closed`, at);
      pos = cursor;
      continue;
    }

    if (type === "string") {
      const end = skipBalanced(source, cursor - 1, open, close);
      if (end < 0) fail("@string is never closed", at);
      const body = source.slice(cursor, end - 1);
      const eq = body.indexOf("=");
      if (eq > 0) {
        const name = body.slice(0, eq).trim().toLowerCase();
        strings[name] = readValue(body, eq + 1, strings, () => fail("could not read @string value", at)).value;
      }
      pos = end;
      continue;
    }

    // Citation key.
    const keyMatch = /^\s*([^,\s]+)\s*,/.exec(source.slice(cursor));
    if (!keyMatch) {
      fail(`@${type} entry has no citation key (expected "@${type}{key, ...")`, at);
    }
    const key = keyMatch[1];
    cursor += keyMatch[0].length;
    const fields = {};

    while (cursor < length) {
      // Skip whitespace and commas.
      while (cursor < length && /[\s,]/.test(source[cursor])) cursor += 1;
      if (source[cursor] === close) {
        cursor += 1;
        break;
      }
      const nameMatch = /^([A-Za-z][\w\-:.+]*)\s*=\s*/.exec(source.slice(cursor));
      if (!nameMatch) {
        if (source[cursor] === "@" || cursor >= length) {
          fail(`entry "${key}" is not closed — is a "}" missing at the end?`, at);
        }
        fail(`entry "${key}" has text that is not a field (expected name = {value})`, cursor);
      }
      const name = nameMatch[1].toLowerCase();
      cursor += nameMatch[0].length;
      const result = readValue(source, cursor, strings, () =>
        fail(`entry "${key}", field "${name}": the value has unbalanced braces or quotes`, cursor)
      );
      fields[name] = result.value;
      cursor = result.end;
    }

    entries.push({ type, key, fields, line: entryLine, file });
    pos = cursor;
  }

  return entries;
}

function skipBalanced(source, index, open, close) {
  let depth = 0;
  for (let i = index; i < source.length; i += 1) {
    if (source[i] === open) depth += 1;
    else if (source[i] === close) {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

// Reads `{...}`, `"..."`, numbers and macros joined with `#`.
function readValue(source, start, strings, onError) {
  let cursor = start;
  let value = "";

  for (;;) {
    while (/\s/.test(source[cursor] ?? "")) cursor += 1;
    const char = source[cursor];
    if (char === "{") {
      const end = skipBalanced(source, cursor, "{", "}");
      if (end < 0) onError();
      value += source.slice(cursor + 1, end - 1);
      cursor = end;
    } else if (char === '"') {
      let depth = 0;
      let i = cursor + 1;
      for (; i < source.length; i += 1) {
        if (source[i] === "{") depth += 1;
        else if (source[i] === "}") depth -= 1;
        else if (source[i] === '"' && depth === 0 && source[i - 1] !== "\\") break;
      }
      if (i >= source.length) onError();
      value += source.slice(cursor + 1, i);
      cursor = i + 1;
    } else {
      const match = /^[^\s,#}){]+/.exec(source.slice(cursor));
      if (!match) onError();
      const word = match[0];
      value += /^\d+$/.test(word) ? word : strings[word.toLowerCase()] ?? word;
      cursor += word.length;
    }
    while (/\s/.test(source[cursor] ?? "")) cursor += 1;
    if (source[cursor] === "#") {
      cursor += 1;
      continue;
    }
    return { value, end: cursor };
  }
}

/** Split an author field on top-level " and ". */
export function splitAuthors(raw) {
  const parts = [];
  let depth = 0;
  let current = "";
  const words = raw.replace(/\s+/g, " ").trim();
  for (let i = 0; i < words.length; i += 1) {
    const char = words[i];
    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;
    if (depth === 0 && /^ and /i.test(words.slice(i, i + 5))) {
      parts.push(current);
      current = "";
      i += 4;
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** "Name, Researcher" -> "Researcher Name"; "Researcher Name" stays. */
export function formatAuthorName(raw) {
  const parts = splitTopLevel(raw, ",");
  let name;
  if (parts.length === 1) name = parts[0];
  else if (parts.length === 2) name = `${parts[1]} ${parts[0]}`;
  else name = `${parts[2]} ${parts[0]} ${parts[1]}`; // von Last, Jr, First
  return latexToUnicode(name);
}

function splitTopLevel(value, separator) {
  const out = [];
  let depth = 0;
  let current = "";
  for (const char of value) {
    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;
    if (char === separator && depth === 0) {
      out.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  out.push(current.trim());
  return out.filter(Boolean);
}

/** Normalise a title for matching: lowercase letters and digits only. */
export function titleKey(title) {
  return latexToUnicode(title)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

const PREPRINT_PATTERN = /\b(arxiv|corr|preprint|biorxiv|medrxiv|ssrn|openreview)\b/i;

export function isPreprintVenue(venue) {
  return !venue || PREPRINT_PATTERN.test(venue);
}

/**
 * Convert raw entries into papers. Returns { papers, problems } where problems
 * are { level: "error" | "warning", file, line, message }.
 */
export function entriesToPapers(entries) {
  const problems = [];
  const papers = [];

  entries.forEach((entry, order) => {
    const { fields, key, file, line } = entry;
    const where = { file, line };
    const title = latexToUnicode(fields.title ?? "");
    if (!title) {
      problems.push({ level: "error", ...where, message: `entry "${key}" is missing "title"` });
      return;
    }
    const yearMatch = /\d{4}/.exec(fields.year ?? fields.date ?? "");
    if (!yearMatch) {
      problems.push({ level: "error", ...where, message: `entry "${key}" is missing "year"` });
      return;
    }

    const rawAuthors = splitAuthors(fields.author ?? "");
    const truncated = rawAuthors.some((name) => /^others$/i.test(name.trim()));
    const authors = rawAuthors.filter((name) => !/^others$/i.test(name.trim())).map(formatAuthorName);
    if (!authors.length) {
      problems.push({ level: "warning", ...where, message: `entry "${key}" has no authors` });
    } else if (truncated) {
      problems.push({
        level: "warning",
        ...where,
        message: `entry "${key}": the author list ends in "and others" (Google Scholar cuts long lists). Add the missing names to the .bib file if you want them shown.`
      });
    }

    const venue = getVenue(entry);
    if (!venue) {
      problems.push({
        level: "warning",
        ...where,
        message: `entry "${key}" has no venue (booktitle, journal or publisher). It will be listed without one.`
      });
    }

    papers.push({
      id: key,
      title,
      authors: authors.map((name) => ({ name })),
      authorsTruncated: truncated,
      venue,
      year: yearMatch[0],
      month: getMonth(fields.month),
      type: getType(entry, venue),
      links: getLinks(fields),
      order,
      source: where
    });
  });

  return { papers: mergeDuplicates(papers, problems), problems };
}

function getVenue({ type, fields }) {
  const raw =
    fields.booktitle ??
    fields.journal ??
    fields.journaltitle ??
    fields.howpublished ??
    fields.school ??
    fields.institution ??
    fields.publisher ??
    (fields.archiveprefix || fields.eprinttype
      ? `${fields.archiveprefix ?? fields.eprinttype} preprint${fields.eprint ? ` ${fields.eprint}` : ""}`
      : "");
  const venue = latexToUnicode(raw);
  if (!venue && (type === "phdthesis" || type === "mastersthesis")) {
    return type === "phdthesis" ? "PhD thesis" : "Master's thesis";
  }
  return venue;
}

function getMonth(raw) {
  if (!raw) return 0;
  const number = Number.parseInt(raw, 10);
  if (number >= 1 && number <= 12) return number;
  return MONTHS[String(raw).trim().slice(0, 3).toLowerCase()] ?? 0;
}

function getType({ type }, venue) {
  if (/workshop/i.test(venue)) return "Workshop";
  if (isPreprintVenue(venue) && venue) return "Preprint";
  switch (type) {
    case "inproceedings":
    case "conference":
    case "proceedings":
      return "Conference";
    case "article":
      return "Journal";
    case "book":
    case "inbook":
    case "incollection":
      return "Book";
    case "phdthesis":
    case "mastersthesis":
      return "Thesis";
    case "techreport":
      return "Report";
    default:
      return venue ? "Other" : "Preprint";
  }
}

function getLinks(fields) {
  const links = [];
  const url = (fields.url ?? "").trim();
  const doi = (fields.doi ?? "").trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
  const eprint = (fields.eprint ?? "").trim();
  const arxivId =
    (fields.archiveprefix ?? fields.eprinttype ?? "").toLowerCase() === "arxiv" && eprint
      ? eprint
      : /arxiv[:\s]*(\d{4}\.\d{4,5})/i.exec(`${fields.journal ?? ""} ${fields.note ?? ""}`)?.[1];

  if (url && /^https?:\/\//i.test(url)) {
    links.push({ label: /\.pdf($|\?)/i.test(url) ? "PDF" : "Paper", href: url });
  }
  if (arxivId && !links.some((link) => link.href.includes(arxivId))) {
    links.push({ label: "arXiv", href: `https://arxiv.org/abs/${arxivId}` });
  }
  if (doi) links.push({ label: "DOI", href: `https://doi.org/${doi}` });
  return links;
}

// Google Scholar often lists the arXiv version and the published version of
// the same paper. Keep the published one and carry over the arXiv link.
function mergeDuplicates(papers, problems) {
  const byTitle = new Map();
  for (const paper of papers) {
    const key = titleKey(paper.title);
    const existing = byTitle.get(key);
    if (!existing) {
      byTitle.set(key, paper);
      continue;
    }
    const [keep, drop] = pickPublished(existing, paper);
    for (const link of drop.links) {
      if (!keep.links.some((own) => own.href === link.href)) keep.links.push(link);
    }
    if (keep.authorsTruncated && !drop.authorsTruncated) {
      keep.authors = drop.authors;
      keep.authorsTruncated = false;
    }
    problems.push({
      level: "notice",
      ...drop.source,
      message: `"${shorten(paper.title)}" appears twice; kept the ${keep.venue || "first"} version (entry "${keep.id}") and merged entry "${drop.id}" into it.`
    });
    byTitle.set(key, keep);
  }
  return Array.from(byTitle.values());
}

function pickPublished(a, b) {
  const aPre = isPreprintVenue(a.venue);
  const bPre = isPreprintVenue(b.venue);
  if (aPre && !bPre) return [b, a];
  if (!aPre && bPre) return [a, b];
  return Number(b.year) > Number(a.year) ? [b, a] : [a, b];
}

function shorten(text) {
  return text.length > 60 ? `${text.slice(0, 57)}…` : text;
}
