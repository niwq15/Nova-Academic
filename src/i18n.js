// Every piece of interface text in one place. Only English is filled in for
// now; a "zh" block with the same keys is all a second language needs.
const strings = {
  en: {
    skip: "Skip to content",
    about: "About",
    home: "Home",
    menuOpen: "Open navigation",
    menuClose: "Close navigation",
    toDark: "Switch to dark mode",
    toLight: "Switch to light mode",
    sections: {
      research: "Research Plan",
      ongoing: "Ongoing Work",
      publications: "Publications",
      metrics: "Publication Record",
      news: "News",
      blog: "Blog",
      education: "Education",
      experience: "Experience",
      teaching: "Teaching",
      talks: "Talks",
      awards: "Awards",
      service: "Service",
      recognition: "Service & Recognition",
      referees: "References",
      group: "Group",
      funding: "Funding",
      topics: "Research Topics"
    },
    nav: {
      research: "Research",
      publications: "Papers",
      recognition: "Service",
      referees: "References"
    },
    ongoingLabel: "Ongoing",
    selectedPapers: "Selected papers",
    allPapers: "All publications",
    cv: "CV",
    researchStatement: "Research statement",
    recruiting: "Join us",
    lettersOnRequest: "Letters available on request.",
    availableOnRequest: "Available on request",
    andOthers: "et al.",
    selectedBadge: "Selected",
    metricPapers: "Papers",
    metricFirstAuthor: "First-author",
    metricYears: "Years active",
    metricVenues: "Venues",
    byYear: "Papers by year",
    byType: "Paper types",
    minRead: (minutes) => `${minutes} min read`,
    latestPosts: "Latest posts",
    allPosts: "All posts →",
    backToBlog: "← All posts",
    backHome: "← Back to home",
    draft: "Draft (only visible in local preview)",
    notFound: "This page does not exist.",
    builtWith: "Built with Nova-Academic"
  }
};

let current = strings.en;

export function setLanguage(language) {
  current = strings[language] ?? strings.en;
}

export function t(key) {
  return key.split(".").reduce((value, part) => value?.[part], current) ?? key;
}
