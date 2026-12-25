// Decides what appears on the home page and in what order. This is where the
// "looks complete with three papers" rules live; it has no React in it.
import { presets } from "./presets/index.js";

export const SMALL_LIST = 2; // service / awards / talks with ≤ 2 items get merged
export const FEW_PAPERS = 4; // ≤ 4 papers: one plain list, no grouping, no charts
export const HOME_POSTS = 2; // newest posts shown on the home page
const MERGEABLE = ["service", "awards", "talks"];

/** Number of items each home section would show. */
export function sectionSizes(content) {
  return {
    research: content.researchPlan ? 1 : 0,
    ongoing: content.ongoing.length,
    publications: content.papers.length,
    metrics: content.papers.length > FEW_PAPERS ? content.papers.length : 0,
    news: content.news.length,
    blog: content.posts.length,
    education: content.education.length,
    experience: content.experience.length,
    teaching: content.teaching.length,
    talks: content.talks.length,
    awards: content.awards.length,
    service: content.service.length,
    referees: content.referees.length,
    group: content.group.length,
    funding: content.funding.length,
    topics: content.topics.length
  };
}

/**
 * Returns { hero: string[], sections: Array<{ id, parts? }> }.
 * show.<id>: false always hides a section; show.metrics must be true to
 * show metrics. Sections with nothing in them disappear with their nav link.
 */
export function planPage(content) {
  const preset = presets[content.preset] ?? presets["phd-student"];
  const show = content.show ?? {};
  const sizes = sectionSizes(content);
  const visible = (id) => {
    if (show[id] === false) return false;
    if (id === "metrics") return show.metrics === true && sizes.metrics > 0;
    return sizes[id] > 0;
  };

  const hero = preset.hero.filter((block) => {
    switch (block) {
      case "bio":
        return Boolean(content.profile.bio);
      case "ongoing":
        return visible("ongoing");
      case "topics":
        return visible("topics");
      case "status":
        return Boolean(content.status);
      case "recruiting":
        return Boolean(content.recruiting);
      case "materials":
        return Boolean(content.cv || content.researchStatement);
      case "selected":
        return content.papers.some((paper) => paper.selected);
      default:
        return false;
    }
  });

  // Anything shown in the hero is not repeated as a section. Job-market keeps
  // ongoing work inside the research-plan section.
  const inHero = new Set(hero);
  let ids = preset.sections.filter((id) => !inHero.has(id) && visible(id));
  if (content.preset === "job-market" && !content.researchPlan && visible("ongoing")) {
    ids = ids.map((id) => (id === "research" ? "ongoing" : id));
    if (!ids.includes("ongoing")) ids.unshift("ongoing");
  }
  if (!inHero.has("ongoing") && visible("ongoing") && !ids.includes("ongoing") && !ids.includes("research")) {
    ids.push("ongoing");
  }

  // Merge small service / awards / talks lists into one compact section.
  const small = ids.filter((id) => MERGEABLE.includes(id) && sizes[id] <= SMALL_LIST);
  const sections = [];
  let merged = false;
  for (const id of ids) {
    if (small.length >= 2 && small.includes(id)) {
      if (!merged) sections.push({ id: "recognition", parts: small });
      merged = true;
      continue;
    }
    sections.push({ id });
  }

  return { hero, sections };
}

/**
 * ≤ 4 papers in total: one list. More: grouped by year, newest first.
 * `total` counts highlighted papers too, which are shown separately.
 */
export function groupPapers(papers, total = papers.length) {
  if (!papers.length) return [];
  if (total <= FEW_PAPERS) return [{ label: "", papers }];
  const groups = new Map();
  for (const paper of papers) {
    if (!groups.has(paper.year)) groups.set(paper.year, []);
    groups.get(paper.year).push(paper);
  }
  return Array.from(groups, ([label, items]) => ({ label, papers: items }));
}
