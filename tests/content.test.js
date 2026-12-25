import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { entriesToPapers, parseBibtex } from "../scripts/content/bibtex.js";
import { latexToUnicode } from "../scripts/content/latex.js";
import { loadContent } from "../scripts/content/load.js";
import { groupPapers, planPage } from "../src/layout.js";

const papersFrom = (bib) => entriesToPapers(parseBibtex(bib, "papers.bib"));

test("LaTeX accents and symbols become Unicode", () => {
  assert.equal(latexToUnicode("M{\\\"u}ller"), "Müller");
  assert.equal(latexToUnicode("Garc{\\'\\i}a"), "García");
  assert.equal(latexToUnicode("\\v{S}koda and Erd\\H{o}s"), "Škoda and Erdős");
  assert.equal(latexToUnicode("{BERT}: pre-training --- \\& more"), "BERT: pre-training — & more");
});

test("authors are reordered, others is flagged, venue and links are read", () => {
  const { papers, problems } = papersFrom(`
    @inproceedings{a, title={Paper A}, author={Name, Researcher and Collaborator, A. and others},
      booktitle={Example Workshop}, year={2026}, doi={10.1/abc}}`);
  assert.deepEqual(papers[0].authors.map((a) => a.name), ["Researcher Name", "A. Collaborator"]);
  assert.equal(papers[0].authorsTruncated, true);
  assert.equal(papers[0].type, "Workshop");
  assert.equal(papers[0].links[0].href, "https://doi.org/10.1/abc");
  assert.ok(problems.some((p) => p.level === "warning" && /and others/.test(p.message)));
});

test("missing year is an error naming the entry", () => {
  const { problems } = papersFrom(`@article{researcher2026, title={X}, author={A, B}, journal={J}}`);
  assert.equal(problems[0].level, "error");
  assert.equal(problems[0].message, 'entry "researcher2026" is missing "year"');
});

test("missing venue is a warning", () => {
  const { problems } = papersFrom(`@misc{k, title={X}, author={A, B}, year={2025}}`);
  assert.ok(problems.some((p) => p.level === "warning" && /no venue/.test(p.message)));
});

test("arXiv and published versions are merged, keeping the published one", () => {
  const { papers } = papersFrom(`
    @article{pre, title={Same Paper}, author={A, B}, journal={arXiv preprint arXiv:2501.00001}, year={2025}}
    @inproceedings{pub, title={Same paper}, author={A, B}, booktitle={ICML}, year={2025}}`);
  assert.equal(papers.length, 1);
  assert.equal(papers[0].venue, "ICML");
  assert.ok(papers[0].links.some((l) => l.label === "arXiv"));
});

test("an unclosed entry gives a readable error", () => {
  assert.throws(() => parseBibtex("@article{k, title={X}, year={2020}\n@article{j, title={Y}}", "papers.bib"), /entry "k"/);
});

function makeSite(yaml, bib = "", posts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nova-"));
  fs.writeFileSync(path.join(dir, "site.yaml"), yaml);
  if (bib) fs.writeFileSync(path.join(dir, "papers.bib"), bib);
  if (Object.keys(posts).length) {
    fs.mkdirSync(path.join(dir, "blog"));
    for (const [name, text] of Object.entries(posts)) fs.writeFileSync(path.join(dir, "blog", name), text);
  }
  return loadContent(dir).content;
}

test("the default content loads and fits the small-record layout", () => {
  const { content } = loadContent(path.resolve("content"));
  assert.equal(content.papers.length, 3);
  assert.equal(content.ongoing.length, 1);
  assert.equal(content.service.length, 2);
  const plan = planPage(content);
  assert.deepEqual(plan.hero, ["bio", "ongoing"]);
  assert.ok(!plan.sections.some((s) => s.id === "metrics"));
  assert.equal(groupPapers(content.papers).length, 1);
});

test("zero papers, no blog: empty sections and Blog disappear without errors", () => {
  const content = makeSite("name: Test Person\n");
  const plan = planPage(content);
  assert.deepEqual(plan.sections, []);
  assert.equal(content.posts.length, 0);
});

test("small service, awards and talks lists merge into one section", () => {
  const content = makeSite("name: T P\nservice: [a]\nawards: [b, c]\ntalks: [{ title: t }]\n");
  const ids = planPage(content).sections.map((s) => s.id);
  assert.deepEqual(ids, ["recognition"]);
});

test("show: false beats the preset, and the preset changes the first screen", () => {
  const content = makeSite("preset: job-market\nname: T P\nstatus: On the market\ncv: https://x/cv.pdf\nnews: [{ text: n }]\nshow: { news: false }\n");
  const plan = planPage(content);
  assert.deepEqual(plan.hero, ["status", "materials"]);
  assert.ok(!plan.sections.some((s) => s.id === "news"));
});

test("dates keep their trailing zero", () => {
  const content = makeSite("name: T P\nnews:\n  - { date: 2026.10, text: x }\n");
  assert.equal(content.news[0].date, "2026.10");
});

test("bilingual fields fall back to English", () => {
  const content = makeSite("name: { en: Researcher, zh: 研究者 }\nbio: { en: Hello }\n");
  assert.equal(content.profile.name, "Researcher");
});

test("YAML mistakes are reported with file and line", () => {
  assert.throws(() => makeSite("name: A\nbio: Interests: A, B\n"), /site\.yaml line 2/);
});

test("blog posts: drafts hidden, missing date is an error", () => {
  const content = makeSite("name: T P\n", "", {
    "a.md": "---\ntitle: A\ndate: \"2026-01-02\"\n---\nHello",
    "b.md": "---\ntitle: B\ndate: \"2026-01-03\"\ndraft: true\n---\nHidden"
  });
  assert.deepEqual(content.posts.map((p) => p.slug), ["a"]);
  assert.throws(() => makeSite("name: T P\n", "", { "c.md": "---\ntitle: C\n---\nx" }), /YYYY-MM-DD/);
});

test("highlighted papers: picture, summary, tags and buttons in a fixed order", () => {
  const bib = `@article{p, title={Paper P}, author={Name, Researcher}, journal={arXiv preprint arXiv:2501.00001}, year={2025}}`;
  const content = makeSite(
    `name: Researcher Name
papers:
  - title: Paper P
    highlight: true
    image: https://example.com/fig.png
    summary: One sentence.
    tags: [a, b]
    slides: https://example.com/slides.pdf
    code: https://github.com/someone/repo
    stars: 128
`, bib);
  const [paper] = content.papers;
  assert.equal(paper.highlight, true);
  assert.deepEqual(paper.tags, ["a", "b"]);
  assert.deepEqual(paper.links.map((link) => link.label), ["arXiv", "Code", "Slides"]);
  assert.equal(paper.links[1].stars, 128);
});

test("stars: false hides the star count for one paper", () => {
  const bib = `@article{p, title={Paper P}, author={Name, Researcher}, journal={J}, year={2025}}`;
  const content = makeSite("name: Researcher Name\npapers:\n  - { title: Paper P, code: \"https://github.com/a/b\", stars: false }\n", bib);
  assert.equal(content.papers[0].links[0].stars, false);
});

test("highlighted papers count towards the four-paper rule", () => {
  const papers = Array.from({ length: 5 }, (_, i) => ({ id: String(i), year: String(2020 + i), highlight: i === 0 }));
  assert.equal(groupPapers(papers.slice(1), 5).length, 4); // grouped by year
  assert.equal(groupPapers(papers.slice(1, 3), 3).length, 1); // one plain list
});
