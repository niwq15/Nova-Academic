// Reads the content folder (site.yaml, *.bib, blog/*.md, files/) at build time
// and turns it into one plain object for the page. Every problem is reported
// with the file and, where possible, the line it comes from.
import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import { Marked } from "marked";
import { entriesToPapers, parseBibtex, titleKey } from "./bibtex.js";
import { ContentError, failOnErrors } from "./report.js";

export const PRESETS = ["phd-student", "job-market", "new-pi"];
export const LANGUAGES = ["en"];

const LIST_FIELDS = [
  "ongoing", "news", "education", "experience", "teaching", "talks", "awards",
  "service", "referees", "topics", "group", "funding", "papers", "highlight_names"
];
const TEXT_FIELDS = [
  "name", "role", "email", "location", "avatar", "bio", "status", "cv",
  "research_statement", "research_plan", "recruiting"
];
const KNOWN_FIELDS = new Set([
  "preset", "language", "links", "show", "site", ...LIST_FIELDS, ...TEXT_FIELDS
]);
const SHOW_KEYS = [
  "stars", "news", "talks", "teaching", "metrics", "education", "experience", "awards",
  "service", "blog", "ongoing", "group", "funding", "referees", "topics"
];

/**
 * @param {string} contentDir absolute path of the content folder
 * @param {{ drafts?: boolean }} options drafts: include draft posts (dev only)
 */
export function loadContent(contentDir, { drafts = false } = {}) {
  const rel = (file) => path.relative(process.cwd(), file).split(path.sep).join("/");
  const problems = [];

  if (!fs.existsSync(contentDir)) {
    throw new ContentError(`The content folder "${rel(contentDir)}" does not exist.`);
  }

  // ── site.yaml ────────────────────────────────────────────────────────────
  const sitePath = path.join(contentDir, "site.yaml");
  const siteFile = rel(sitePath);
  if (!fs.existsSync(sitePath)) {
    throw new ContentError(`${siteFile} is missing. Every site needs this file; copy it from the template.`);
  }
  const siteSource = fs.readFileSync(sitePath, "utf8");
  const doc = YAML.parseDocument(siteSource, { prettyErrors: true, uniqueKeys: true });
  if (doc.errors.length) {
    const error = doc.errors[0];
    const line = error.linePos?.[0]?.line;
    throw new ContentError(
      `${siteFile}${line ? ` line ${line}` : ""}: ${yamlHint(error)}`
    );
  }
  const lineOf = (key) => {
    const node = doc.contents?.items?.find((pair) => pair.key?.value === key);
    const offset = node?.key?.range?.[0];
    return offset == null ? undefined : siteSource.slice(0, offset).split("\n").length;
  };
  // Keep numbers as written: "date: 2026.10" must not become 2026.1.
  YAML.visit(doc, {
    Scalar(_, node) {
      if (typeof node.value === "number" && typeof node.source === "string") node.value = node.source;
    }
  });
  const raw = doc.toJS() ?? {};
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new ContentError(`${siteFile}: the file should be a list of "field: value" lines.`);
  }
  const language = raw.language ?? "en";
  const site = localize(raw, language);
  const siteProblem = (level, key, message) =>
    problems.push({ level, file: siteFile, line: lineOf(key), message });

  for (const key of Object.keys(site)) {
    if (!KNOWN_FIELDS.has(key)) {
      const guess = closest(key, KNOWN_FIELDS);
      siteProblem("warning", key, `unknown field "${key}" is ignored${guess ? ` — did you mean "${guess}"?` : ""}`);
    }
  }

  const preset = site.preset ?? "phd-student";
  if (!PRESETS.includes(preset)) {
    siteProblem("error", "preset", `"preset" must be one of ${PRESETS.join(", ")} (it is "${preset}")`);
  }
  if (!LANGUAGES.includes(language)) {
    siteProblem("warning", "language", `language "${language}" is not available yet; the site is shown in English.`);
  }
  if (!site.name || typeof site.name !== "string") {
    siteProblem("error", "name", `"name" is required, for example: name: Your Name`);
  }
  for (const key of TEXT_FIELDS) {
    if (site[key] != null && typeof site[key] !== "string" && typeof site[key] !== "number") {
      siteProblem("error", key, `"${key}" should be text. If it contains a colon, wrap it in quotes.`);
    }
  }
  for (const key of LIST_FIELDS) {
    if (site[key] == null || site[key] === "") site[key] = [];
    if (!Array.isArray(site[key])) {
      siteProblem("error", key, `"${key}" should be a list: put each item on its own line starting with "- ", or use [] for none.`);
      site[key] = [];
    }
  }
  if (site.links != null && (typeof site.links !== "object" || Array.isArray(site.links))) {
    siteProblem("error", "links", `"links" should look like { scholar: "https://...", github: "https://..." }`);
    site.links = {};
  }
  if (site.show != null && (typeof site.show !== "object" || Array.isArray(site.show))) {
    siteProblem("error", "show", `"show" should look like { news: true, metrics: false }`);
    site.show = {};
  }
  for (const key of Object.keys(site.show ?? {})) {
    if (!SHOW_KEYS.includes(key)) {
      const guess = closest(key, SHOW_KEYS);
      siteProblem("warning", "show", `show.${key} is not a section${guess ? ` — did you mean "${guess}"?` : ""}`);
    }
  }

  // ── *.bib ────────────────────────────────────────────────────────────────
  const bibFiles = fs.readdirSync(contentDir).filter((name) => name.toLowerCase().endsWith(".bib")).sort();
  const entries = [];
  for (const name of bibFiles) {
    const file = rel(path.join(contentDir, name));
    entries.push(...parseBibtex(fs.readFileSync(path.join(contentDir, name), "utf8"), file));
  }
  const { papers: bibPapers, problems: bibProblems } = entriesToPapers(entries);
  problems.push(...bibProblems);

  // ── per-paper settings from site.yaml (matched by title) ────────────────
  const overrides = new Map();
  site.papers.forEach((item, index) => {
    if (!item || typeof item !== "object" || !item.title) {
      siteProblem("error", "papers", `papers item ${index + 1} needs a "title" that matches a title in your .bib file`);
      return;
    }
    overrides.set(titleKey(String(item.title)), item);
  });
  const used = new Set();
  const imagePaths = [];
  const names = [site.name, ...site.highlight_names].filter(Boolean).map(String);

  const papers = bibPapers
    .map((paper) => {
      const key = titleKey(paper.title);
      const extra = overrides.get(key) ?? {};
      if (overrides.has(key)) used.add(key);
      const links = buildLinks(paper.links, extra);
      if (extra.image) imagePaths.push(String(extra.image));
      return {
        id: paper.id,
        title: paper.title,
        authors: paper.authors.map((author) => ({ ...author, me: isMe(author.name, names) })),
        authorsTruncated: paper.authorsTruncated,
        venue: extra.venue ? String(extra.venue) : paper.venue,
        year: paper.year,
        month: paper.month,
        order: paper.order,
        type: paper.type,
        note: extra.note ? String(extra.note) : "",
        summary: extra.summary ? String(extra.summary) : "",
        image: extra.image ? String(extra.image) : "",
        tags: toList(extra.tags).map(String).filter(Boolean),
        highlight: extra.highlight === true,
        selected: extra.selected === true,
        hidden: extra.hide === true,
        links
      };
    })
    .filter((paper) => !paper.hidden)
    .sort((a, b) => Number(b.year) - Number(a.year) || b.month - a.month || a.order - b.order)
    .map(({ hidden, order, ...paper }) => paper);

  const bibBroken = bibProblems.some((problem) => problem.level === "error");
  for (const [key, item] of overrides) {
    if (!used.has(key) && !bibBroken) {
      siteProblem("warning", "papers", `papers: no paper in your .bib file has the title "${item.title}" — check the spelling.`);
    }
  }
  if (bibPapers.length && !papers.some((paper) => paper.authors.some((author) => author.me))) {
    problems.push({
      level: "warning",
      file: siteFile,
      line: lineOf("name"),
      message: `your name "${site.name}" was not found in any author list, so nothing is bold. Add other spellings to highlight_names.`
    });
  }

  // ── blog ─────────────────────────────────────────────────────────────────
  const posts = loadPosts(path.join(contentDir, "blog"), rel, problems, drafts);

  // ── files/ (CV, avatar, images) ──────────────────────────────────────────
  const filesDir = path.join(contentDir, "files");
  const files = fs.existsSync(filesDir) ? listFiles(filesDir).filter((file) => !path.basename(file).startsWith(".")) : [];
  const fileSet = new Set(files.map((file) => `files/${file}`));
  for (const image of imagePaths) {
    if (!/^(https?:|\/)/i.test(image) && !fileSet.has(image.replace(/^\.\//, ""))) {
      siteProblem("warning", "papers", `papers: image "${image}" was not found. Upload it to content/files/ and write files/<name>.`);
    }
  }
  for (const key of ["avatar", "cv", "research_statement"]) {
    const value = site[key];
    if (value && !/^(https?:|mailto:|\/)/i.test(value) && !fileSet.has(String(value).replace(/^\.\//, ""))) {
      siteProblem("warning", key, `${key}: "${value}" was not found. Upload the file to content/files/ and write files/<name>, or paste a full https:// link.`);
    }
  }

  failOnErrors(problems);

  return {
    content: buildSiteObject(site, preset, language, papers, posts),
    problems,
    watchFiles: [sitePath, ...bibFiles.map((name) => path.join(contentDir, name))],
    files
  };
}

function buildSiteObject(site, preset, language, papers, posts) {
  const text = (value) => (value == null ? "" : String(value).trim());
  const list = (value) => toList(value).filter((item) => item != null && item !== "");
  const entry = (item, keys) => {
    if (typeof item === "string") return { [keys[0]]: item };
    const out = {};
    for (const key of keys) if (item[key] != null) out[key] = text(item[key]);
    return out;
  };

  return {
    preset,
    language,
    profile: {
      name: text(site.name),
      role: text(site.role),
      email: text(site.email),
      location: text(site.location),
      avatar: text(site.avatar),
      bio: text(site.bio),
      links: Object.fromEntries(
        Object.entries(site.links ?? {}).filter(([, href]) => href).map(([key, href]) => [key, text(href)])
      )
    },
    status: text(site.status),
    cv: text(site.cv),
    researchStatement: text(site.research_statement),
    researchPlan: text(site.research_plan),
    recruiting: text(site.recruiting),
    ongoing: list(site.ongoing).map((item) => entry(item, ["text", "link"])),
    topics: list(site.topics).map((item) => entry(item, ["title", "summary"])),
    news: list(site.news).map((item) => entry(item, ["text", "date", "link"])),
    education: list(site.education).map((item) => entry(item, ["degree", "period", "place", "detail", "link"])),
    experience: list(site.experience).map((item) => entry(item, ["title", "period", "place", "detail", "link"])),
    teaching: list(site.teaching).map((item) => entry(item, ["title", "period", "place", "role", "link"])),
    talks: list(site.talks).map((item) => entry(item, ["title", "date", "venue", "link"])),
    awards: list(site.awards).map((item) => entry(item, ["text", "link"])),
    service: list(site.service).map((item) => entry(item, ["text", "link"])),
    referees: list(site.referees).map((item) => entry(item, ["name", "title", "link"])),
    group: list(site.group).map((item) => entry(item, ["name", "role", "link"])),
    funding: list(site.funding).map((item) => entry(item, ["title", "funder", "period", "role"])),
    show: Object.fromEntries(Object.entries(site.show ?? {}).map(([key, value]) => [key, value !== false])),
    site: {
      title: text(site.site?.title) || text(site.name),
      description: text(site.site?.description) || firstSentence(text(site.bio)) || text(site.role),
      url: text(site.site?.url),
      image: text(site.site?.image)
    },
    papers,
    posts
  };
}

function loadPosts(blogDir, rel, problems, drafts) {
  if (!fs.existsSync(blogDir)) return [];
  const marked = new Marked({ gfm: true });
  const seen = new Set();
  const posts = [];

  for (const name of fs.readdirSync(blogDir).sort()) {
    if (!name.toLowerCase().endsWith(".md") || name.startsWith("_") || name.toLowerCase() === "readme.md") continue;
    const fullPath = path.join(blogDir, name);
    const file = rel(fullPath);
    const source = fs.readFileSync(fullPath, "utf8").replace(/^﻿/, "");
    const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
    if (!match) {
      problems.push({ level: "error", file, line: 1, message: `the post must start with a "---" block holding title and date (see the example post).` });
      continue;
    }
    let meta;
    try {
      meta = YAML.parse(match[1]) ?? {};
    } catch (error) {
      problems.push({ level: "error", file, line: (error.linePos?.[0]?.line ?? 0) + 1, message: yamlHint(error) });
      continue;
    }
    const body = match[2];
    const title = meta.title ? String(meta.title).trim() : "";
    const date = meta.date instanceof Date ? meta.date.toISOString().slice(0, 10) : String(meta.date ?? "").trim();
    if (!title) problems.push({ level: "error", file, line: 2, message: `the post needs a title, for example: title: "My first post"` });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      problems.push({ level: "error", file, line: 2, message: `the post needs a date written as "YYYY-MM-DD", for example: date: "2027-01-15"` });
    }
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;

    const isDraft = meta.draft === true;
    if (isDraft && !drafts) continue;

    const base = name.replace(/\.md$/i, "");
    const slug = base.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    if (!slug) {
      problems.push({ level: "error", file, message: `the file name gives an empty web address; use letters and numbers, e.g. my-first-post.md` });
      continue;
    }
    if (slug !== base) {
      problems.push({ level: "notice", file, message: `this post's address is /blog/${slug}/ (file names become addresses; lowercase-with-dashes keeps them tidy).` });
    }
    if (seen.has(slug)) {
      problems.push({ level: "error", file, message: `another post already uses the address /blog/${slug}/; rename one of the files.` });
      continue;
    }
    seen.add(slug);

    const words = body.replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter(Boolean).length;
    const html = marked.parse(body);
    posts.push({
      slug,
      title,
      date,
      summary: meta.summary ? String(meta.summary).trim() : firstSentence(stripMarkdown(body)),
      draft: isDraft,
      readingMinutes: Math.max(1, Math.round(words / 220)),
      html
    });
  }

  return posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

// v0.2 bilingual form: any field may be { en: "...", zh: "..." }.
function localize(value, language) {
  if (Array.isArray(value)) return value.map((item) => localize(item, language));
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const keys = Object.keys(value);
    if (keys.length && keys.every((key) => key === "en" || key === "zh")) {
      return value[language] ?? value.en ?? value.zh ?? "";
    }
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, localize(item, language)]));
  }
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value;
}

function isMe(author, names) {
  const normalize = (value) =>
    value.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
  const candidate = normalize(author);
  if (!candidate) return false;
  const [candidateFirst, ...candidateRest] = candidate.split(" ");
  const candidateLast = candidateRest.at(-1);
  return names.some((name) => {
    const target = normalize(name);
    if (target === candidate) return true;
    const [first, ...rest] = target.split(" ");
    const last = rest.at(-1);
    // "R. Name" or "R Name" matches "Researcher Name".
    return Boolean(last && candidateLast === last && candidateFirst[0] === first[0] && (candidateFirst.length === 1 || first.length === 1));
  });
}

// Buttons under a paper, always in the same order. Links from the .bib file
// come first; anything set in site.yaml adds to them or replaces them.
const LINK_FIELDS = [
  ["pdf", "PDF"],
  ["arxiv", "arXiv"],
  ["code", "Code"],
  ["data", "Dataset"],
  ["slides", "Slides"],
  ["video", "Video"],
  ["poster", "Poster"],
  ["project", "Project page"]
];

function buildLinks(bibLinks, extra) {
  const links = [];
  const add = (label, href, more = {}) => {
    if (!href || links.some((link) => link.href === href)) return;
    links.push({ label, href, ...more });
  };
  const fromBib = (label) => bibLinks.filter((link) => link.label === label);

  for (const link of fromBib("Paper")) add(link.label, link.href);
  for (const [field, label] of LINK_FIELDS) {
    const own = extra[field] ? String(extra[field]).trim() : "";
    if (own) {
      const more = field === "code" ? githubStarsOption(extra.stars) : {};
      add(label, own, more);
    } else {
      for (const link of fromBib(label)) add(link.label, link.href);
    }
  }
  for (const link of fromBib("DOI")) add(link.label, link.href);
  for (const link of toList(extra.links)) {
    if (link?.href) add(String(link.label ?? "Link"), String(link.href));
  }
  return links;
}

// stars: false hides the GitHub star count; a number is shown until GitHub answers.
function githubStarsOption(value) {
  if (value === false || value === "false") return { stars: false };
  const number = Number(value);
  return Number.isFinite(number) && value !== true && value !== "" && value != null ? { stars: number } : {};
}

function toList(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function listFiles(dir, prefix = "") {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const relPath = prefix ? `${prefix}/${item.name}` : item.name;
    return item.isDirectory() ? listFiles(path.join(dir, item.name), relPath) : [relPath];
  });
}

function firstSentence(value) {
  const match = /^(.+?[.!?])(\s|$)/.exec(value.replace(/\s+/g, " ").trim());
  return (match ? match[1] : value).slice(0, 200);
}

function stripMarkdown(value) {
  return value
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^#+\s.*$/gm, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>#]/g, "")
    .trim();
}

function yamlHint(error) {
  const message = String(error.message ?? error).split("\n")[0].replace(/ at line \d+, column \d+:?$/, "");
  if (/Nested mappings|Implicit map keys|mapping values/i.test(message)) {
    return `${message}. A value that contains ": " must be wrapped in quotes, e.g. bio: "Interests: A, B".`;
  }
  if (/indent/i.test(message)) {
    return `${message}. Check that this line is indented with spaces exactly like the lines around it.`;
  }
  if (/Map keys must be unique/i.test(message)) {
    return `${message}. The same field appears twice; keep one.`;
  }
  return message;
}

function closest(word, options) {
  let best = "";
  let bestScore = Infinity;
  for (const option of options) {
    const score = distance(word.toLowerCase(), option);
    if (score < bestScore) {
      best = option;
      bestScore = score;
    }
  }
  return bestScore <= Math.max(2, Math.floor(word.length / 3)) ? best : "";
}

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}
