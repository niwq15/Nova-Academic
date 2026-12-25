import barChartIcon from "@iconify-icons/twemoji/bar-chart";
import booksIcon from "@iconify-icons/twemoji/books";
import bookmarkTabsIcon from "@iconify-icons/twemoji/bookmark-tabs";
import briefcaseIcon from "@iconify-icons/twemoji/briefcase";
import chartIncreasingIcon from "@iconify-icons/twemoji/chart-increasing";
import classicalBuildingIcon from "@iconify-icons/twemoji/classical-building";
import clipboardIcon from "@iconify-icons/twemoji/clipboard";
import graduationCapIcon from "@iconify-icons/twemoji/graduation-cap";
import ledgerIcon from "@iconify-icons/twemoji/ledger";
import lightBulbIcon from "@iconify-icons/twemoji/light-bulb";
import memoIcon from "@iconify-icons/twemoji/memo";
import microscopeIcon from "@iconify-icons/twemoji/microscope";
import newspaperIcon from "@iconify-icons/twemoji/newspaper";
import openBookIcon from "@iconify-icons/twemoji/open-book";
import schoolIcon from "@iconify-icons/twemoji/school";
import speechBalloonIcon from "@iconify-icons/twemoji/speech-balloon";
import telescopeIcon from "@iconify-icons/twemoji/telescope";
import trophyIcon from "@iconify-icons/twemoji/trophy";

// Icons for the links under your name. Keys are the names used in
// site.yaml → links.
export const profileLinkIcons = {
  scholar: { icon: "ai ai-google-scholar", label: "Google Scholar" },
  github: { icon: "fa-brands fa-github", label: "GitHub" },
  linkedin: { icon: "fa-brands fa-linkedin-in", label: "LinkedIn" },
  orcid: { icon: "ai ai-orcid", label: "ORCID" },
  dblp: { icon: "ai ai-dblp", label: "DBLP" },
  semanticscholar: { icon: "fa-solid fa-book", label: "Semantic Scholar" },
  x: { icon: "fa-brands fa-x-twitter", label: "X" },
  twitter: { icon: "fa-brands fa-x-twitter", label: "X" },
  bluesky: { icon: "fa-brands fa-bluesky", label: "Bluesky" },
  mastodon: { icon: "fa-brands fa-mastodon", label: "Mastodon" },
  huggingface: { icon: "fa-brands fa-hugging-face", label: "Hugging Face" },
  website: { icon: "fa-solid fa-globe", label: "Website" },
  lab: { icon: "fa-solid fa-globe", label: "Lab website" },
  email: { icon: "fa-solid fa-envelope", label: "Email" }
};

export const fallbackTitleIcon = openBookIcon;
export const venueIcon = bookmarkTabsIcon;

// Section icons, keyed by section id.
export const sectionIconMap = {
  research: telescopeIcon,
  ongoing: microscopeIcon,
  topics: lightBulbIcon,
  publications: booksIcon,
  metrics: barChartIcon,
  news: newspaperIcon,
  blog: memoIcon,
  education: graduationCapIcon,
  experience: briefcaseIcon,
  teaching: schoolIcon,
  talks: speechBalloonIcon,
  awards: trophyIcon,
  service: clipboardIcon,
  recognition: clipboardIcon,
  referees: ledgerIcon,
  group: classicalBuildingIcon,
  funding: chartIncreasingIcon
};

export function getActionIcon(link) {
  const label = normalize(link.label);
  const href = normalize(link.href);

  if (href.includes("github.com")) return "fa-brands fa-github";
  if (href.includes("huggingface.co")) return "fa-brands fa-hugging-face";
  if (href.includes("doi.org") || label.includes("doi")) return "fa-solid fa-link";
  if (label.includes("paper") || label.includes("pdf")) return "fa-solid fa-file-lines";
  if (label.includes("report") || label.includes("preprint")) return "fa-solid fa-file-lines";
  if (label.includes("code") || label.includes("github") || label.includes("repo")) return "fa-solid fa-code";
  if (label.includes("dataset") || label.includes("data") || label.includes("benchmark")) return "fa-solid fa-database";
  if (label.includes("demo") || label.includes("site") || label.includes("project")) return "fa-solid fa-play";
  if (label.includes("video") || label.includes("recording")) return "fa-solid fa-video";
  if (label.includes("slide") || label.includes("talk")) return "fa-solid fa-chalkboard";
  if (label.includes("poster")) return "fa-solid fa-images";
  if (label.includes("bib") || label.includes("cite")) return "fa-solid fa-quote-right";
  if (label.includes("doc")) return "fa-solid fa-book";
  if (label.includes("download")) return "fa-solid fa-download";
  return "fa-solid fa-arrow-up-right-from-square";
}

function normalize(value = "") {
  return value.toString().toLowerCase();
}
