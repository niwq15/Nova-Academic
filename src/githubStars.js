// Live GitHub star counts for "Code" buttons. Counts are fetched in the
// browser after the page has loaded and cached for an hour, so a visitor makes
// at most one request per repository. Turn them off with show: { stars: false }
// in site.yaml, or for one paper with stars: false.
import { useEffect, useState } from "react";

const CACHE_HOURS = 1;

export function githubRepo(href = "") {
  try {
    const url = new URL(href);
    if (url.hostname !== "github.com") return null;
    const [owner, repo] = url.pathname.split("/").filter(Boolean);
    return owner && repo ? `${owner}/${repo.replace(/\.git$/, "")}` : null;
  } catch {
    return null;
  }
}

export function starsEnabled(link, show) {
  return show?.stars !== false && link.stars !== false && link.label === "Code" && Boolean(githubRepo(link.href));
}

export function useGithubStars(papers, show) {
  const [stars, setStars] = useState({});

  useEffect(() => {
    const repos = [...new Set(
      papers.flatMap((paper) => paper.links)
        .filter((link) => starsEnabled(link, show))
        .map((link) => githubRepo(link.href))
        // The template's placeholder repositories only show their fallback number.
        .filter((repo) => repo.split("/")[0].toLowerCase() !== "example")
    )];
    if (!repos.length) return undefined;

    let cancelled = false;
    const cached = {};
    const stale = [];
    for (const repo of repos) {
      const entry = readCache(repo);
      if (entry) cached[repo] = entry.stars;
      if (!entry || Date.now() - entry.at > CACHE_HOURS * 3600e3) stale.push(repo);
    }
    if (Object.keys(cached).length) setStars(cached);

    const load = async () => {
      const results = await Promise.all(stale.map(async (repo) => {
        try {
          const response = await fetch(`https://api.github.com/repos/${repo}`, { headers: { Accept: "application/vnd.github+json" } });
          if (!response.ok) return null;
          const count = Number((await response.json()).stargazers_count);
          if (!Number.isFinite(count)) return null;
          writeCache(repo, count);
          return [repo, count];
        } catch {
          return null;
        }
      }));
      const fresh = Object.fromEntries(results.filter(Boolean));
      if (!cancelled && Object.keys(fresh).length) setStars((current) => ({ ...current, ...fresh }));
    };

    const timer = window.setTimeout(load, 800);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [papers, show]);

  return stars;
}

export function formatStars(value) {
  if (value >= 1000) return `${(Math.round(value / 100) / 10).toString().replace(/\.0$/, "")}k`;
  return String(value);
}

function readCache(repo) {
  try {
    const entry = JSON.parse(localStorage.getItem(`nova-stars:${repo}`));
    return Number.isFinite(entry?.stars) && Number.isFinite(entry?.at) ? entry : null;
  } catch {
    return null;
  }
}

function writeCache(repo, stars) {
  try {
    localStorage.setItem(`nova-stars:${repo}`, JSON.stringify({ stars, at: Date.now() }));
  } catch {
    // Storage full or blocked: counts are simply fetched again next time.
  }
}
