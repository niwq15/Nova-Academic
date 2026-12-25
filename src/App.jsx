import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import content from "virtual:nova-content";
import { setLanguage, t } from "./i18n.js";
import { HOME_POSTS, groupPapers, planPage } from "./layout.js";
import { fallbackTitleIcon, getActionIcon, profileLinkIcons, sectionIconMap, venueIcon } from "./icons.js";
import { MetricsDashboard } from "./Metrics.jsx";
import { formatStars, githubRepo, starsEnabled, useGithubStars } from "./githubStars.js";

setLanguage(content.language);

const BASE = import.meta.env.BASE_URL;
const { profile } = content;
const StarsContext = createContext({});

export default function App() {
  const route = useMemo(getRoute, []);
  const [theme, setTheme] = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const plan = useMemo(() => planPage(content), []);
  const onHome = route.page === "home";

  const navItems = [
    ...plan.sections
      .filter((section) => section.id !== "blog" && section.id !== "metrics")
      .map((section) => ({
        href: `${onHome ? "" : BASE}#${section.id}`,
        label: t(`nav.${section.id}`) !== `nav.${section.id}` ? t(`nav.${section.id}`) : t(`sections.${section.id}`)
      })),
    ...(content.posts.length ? [{ href: `${BASE}blog/`, label: t("sections.blog") }] : [])
  ];

  useEffect(() => {
    if (route.page === "post") document.title = `${route.post.title} · ${content.site.title}`;
    else if (route.page === "blog") document.title = `${t("sections.blog")} · ${content.site.title}`;
  }, [route]);

  return (
    <>
      <a className="skip-link" href="#main-content">{t("skip")}</a>
      <header className="site-header">
        <a className="brand" href={onHome ? "#about" : BASE}>
          <span className="brand-mark" aria-hidden="true">{getInitials(profile.name)}</span>
          <span>{profile.name}</span>
        </a>
        <nav className={`primary-nav ${menuOpen ? "is-open" : ""}`} aria-label="Primary navigation">
          {navItems.map((item) => (
            <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>{item.label}</a>
          ))}
        </nav>
        <div className="header-actions">
          <button
            className="theme-button"
            type="button"
            aria-label={theme === "dark" ? t("toLight") : t("toDark")}
            aria-pressed={theme === "dark"}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <i className={theme === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon"} aria-hidden="true" />
          </button>
          {navItems.length ? (
            <button
              className="menu-button"
              type="button"
              aria-label={menuOpen ? t("menuClose") : t("menuOpen")}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((value) => !value)}
            >
              <i className={menuOpen ? "fa-solid fa-xmark" : "fa-solid fa-bars"} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </header>

      {onHome ? <HomePage plan={plan} /> : <BlogPage route={route} />}

      <footer className="site-footer">
        <div className="section footer-inner">
          <span>© {new Date().getFullYear()} {profile.name}</span>
          <div className="footer-links">
            {profile.email ? <a href={`mailto:${profile.email}`}>{profile.email}</a> : null}
            <a href="https://github.com/niwq15/Nova-Academic" target="_blank" rel="noreferrer">
              <i className="fa-brands fa-github" aria-hidden="true" />
              <span>{t("builtWith")}</span>
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}

// ── Home ─────────────────────────────────────────────────────────────────────

function HomePage({ plan }) {
  const stars = useGithubStars(content.papers, content.show);
  return (
    <StarsContext.Provider value={stars}>
    <div className="page-shell">
      <aside className="profile-sidebar" aria-label="Profile">
        <SidebarProfile />
      </aside>
      <main className="content-main" id="main-content">
        <section className="section about-section hero" id="about" aria-label={t("about")}>
          {plan.hero.map((block) => <HeroBlock key={block} block={block} />)}
        </section>
        {plan.sections.map((section) => (
          <section className={`section section-${section.id}`} id={section.id} key={section.id}>
            <SectionTitle id={section.id} />
            <SectionBody section={section} />
          </section>
        ))}
      </main>
    </div>
    </StarsContext.Provider>
  );
}

function HeroBlock({ block }) {
  switch (block) {
    case "status":
      return (
        <p className="hero-status">
          <i className="fa-solid fa-briefcase" aria-hidden="true" />
          <span>{content.status}</span>
        </p>
      );
    case "bio":
      return <p className="hero-bio">{content.profile.bio}</p>;
    case "materials":
      return <Materials className="hero-materials" />;
    case "selected":
      return (
        <div className="hero-block">
          <h2 className="hero-label">{t("selectedPapers")}</h2>
          <div className="selected-papers">
            {content.papers.filter((paper) => paper.selected).slice(0, 3).map((paper) => (
              <article className="selected-paper" key={paper.id}>
                <span className="selected-venue">{[shortVenue(paper.venue), paper.year].filter(Boolean).join(" · ")}</span>
                <h3>{paper.title}</h3>
                <p className="authors"><Authors paper={paper} /></p>
                <ActionLinks links={paper.links} />
              </article>
            ))}
          </div>
          <a className="hero-more" href="#publications">{t("allPapers")} →</a>
        </div>
      );
    case "ongoing":
      return (
        <div className="hero-block">
          <h2 className="hero-label">{t("ongoingLabel")}</h2>
          <OngoingList />
        </div>
      );
    case "recruiting":
      return (
        <p className="hero-recruiting">
          <i className="fa-solid fa-user-plus" aria-hidden="true" />
          <span>{content.recruiting}</span>
        </p>
      );
    case "topics":
      return (
        <div className="hero-block">
          <h2 className="hero-label">{t("sections.topics")}</h2>
          <div className="topic-grid">
            {content.topics.map((topic) => (
              <article className="topic-card" key={topic.title}>
                <h3>{topic.title}</h3>
                {topic.summary ? <p>{topic.summary}</p> : null}
              </article>
            ))}
          </div>
        </div>
      );
    default:
      return null;
  }
}

function SectionBody({ section }) {
  switch (section.id) {
    case "research":
      return (
        <div className="research-plan">
          <p>{content.researchPlan}</p>
          {content.ongoing.length ? (
            <>
              <h3 className="sub-label">{t("ongoingLabel")}</h3>
              <OngoingList />
            </>
          ) : null}
        </div>
      );
    case "ongoing":
      return <OngoingList />;
    case "publications":
      return <PaperList papers={content.papers} />;
    case "metrics":
      return <MetricsDashboard papers={content.papers} />;
    case "news":
      return (
        <div className="news-list">
          {content.news.map((item, index) => {
            const body = (
              <>
                <time>{item.date}</time>
                <span className="news-text">{item.text}</span>
              </>
            );
            return item.link ? (
              <a className="news-row" href={item.link} key={index} target="_blank" rel="noreferrer">{body}</a>
            ) : (
              <div className="news-row" key={index}>{body}</div>
            );
          })}
        </div>
      );
    case "blog":
      return (
        <>
          <PostList posts={content.posts.slice(0, HOME_POSTS)} />
          {content.posts.length > HOME_POSTS ? <a className="hero-more" href={`${BASE}blog/`}>{t("allPosts")}</a> : null}
        </>
      );
    case "education":
      return <Timeline items={content.education.map((item) => ({ ...item, title: item.degree }))} />;
    case "experience":
      return <Timeline items={content.experience} />;
    case "teaching":
      return (
        <Timeline
          items={content.teaching.map((item) => ({
            ...item,
            place: [item.role, item.place].filter(Boolean).join(" · ")
          }))}
        />
      );
    case "talks":
      return <Timeline items={content.talks.map((item) => ({ ...item, place: item.venue, period: item.date }))} />;
    case "awards":
    case "service":
      return <SimpleList items={content[section.id]} />;
    case "recognition":
      return (
        <div className="recognition-grid">
          {section.parts.map((part) => (
            <div className="recognition-part" key={part}>
              <h3>{t(`sections.${part}`)}</h3>
              <SimpleList
                items={part === "talks"
                  ? content.talks.map((talk) => ({ text: [talk.title, talk.venue, talk.date].filter(Boolean).join(", "), link: talk.link }))
                  : content[part]}
              />
            </div>
          ))}
        </div>
      );
    case "referees":
      return (
        <div className="referees">
          <ul className="referee-list">
            {content.referees.map((referee) => (
              <li key={referee.name}>
                <strong>{referee.link ? <a href={referee.link} target="_blank" rel="noreferrer">{referee.name}</a> : referee.name}</strong>
                {referee.title ? <span>{referee.title}</span> : null}
              </li>
            ))}
          </ul>
          <p className="referee-note">{t("lettersOnRequest")}</p>
        </div>
      );
    case "group":
      return (
        <div className="group-grid">
          {content.group.map((member) => (
            <article className="group-card" key={member.name}>
              <span className="group-avatar" aria-hidden="true">{getInitials(member.name)}</span>
              <div>
                <strong>{member.link ? <a href={member.link} target="_blank" rel="noreferrer">{member.name}</a> : member.name}</strong>
                {member.role ? <span>{member.role}</span> : null}
              </div>
            </article>
          ))}
        </div>
      );
    case "funding":
      return (
        <Timeline
          items={content.funding.map((item) => ({
            title: item.title,
            place: [item.funder, item.role].filter(Boolean).join(" · "),
            period: item.period
          }))}
        />
      );
    default:
      return null;
  }
}

function SidebarProfile() {
  const links = Object.entries(profile.links);
  return (
    <div className="sidebar-card">
      <div className="sidebar-avatar-frame">
        {profile.avatar ? (
          <img className="sidebar-avatar" src={asset(profile.avatar)} width="192" height="192" alt={profile.name} />
        ) : (
          <div className="sidebar-avatar sidebar-avatar-placeholder" aria-hidden="true">{getInitials(profile.name)}</div>
        )}
      </div>
      <div className="sidebar-identity">
        <h1>{profile.name}</h1>
        {profile.role ? <span>{profile.role}</span> : null}
      </div>
      <div className="sidebar-meta">
        {profile.location ? (
          <span><i className="fa-solid fa-location-dot" aria-hidden="true" />{profile.location}</span>
        ) : null}
        {profile.email ? (
          <a href={`mailto:${profile.email}`}><i className="fa-solid fa-envelope" aria-hidden="true" />{profile.email}</a>
        ) : null}
      </div>
      {links.length ? (
        <div className="profile-links">
          {links.map(([key, href]) => {
            const { icon, label } = profileLinkIcons[key.toLowerCase()] ?? profileLinkIcons.website;
            return (
              <a key={key} href={href} target="_blank" rel="noreferrer" aria-label={label} title={label}>
                <i className={icon} aria-hidden="true" />
              </a>
            );
          })}
        </div>
      ) : null}
      {content.preset !== "job-market" ? <Materials className="sidebar-materials" /> : null}
    </div>
  );
}

function Materials({ className }) {
  const items = [
    content.cv && { label: t("cv"), href: asset(content.cv) },
    content.researchStatement && { label: t("researchStatement"), href: asset(content.researchStatement) }
  ].filter(Boolean);
  if (!items.length) return null;
  return (
    <div className={`materials ${className}`}>
      {items.map((item) => (
        <a key={item.label} className="material-button" href={item.href} target="_blank" rel="noreferrer">
          <i className="fa-solid fa-file-pdf" aria-hidden="true" />
          <span>{item.label}</span>
        </a>
      ))}
    </div>
  );
}

function OngoingList() {
  return (
    <ul className="ongoing-list">
      {content.ongoing.map((item) => (
        <li className="ongoing-card" key={item.text}>
          <span className="ongoing-dot" aria-hidden="true" />
          {item.link ? <a href={item.link} target="_blank" rel="noreferrer">{item.text}</a> : <span>{item.text}</span>}
        </li>
      ))}
    </ul>
  );
}

// Highlighted papers get a large card with a picture at the top of the
// section; the rest follow as compact rows (grouped by year above 4 papers).
function PaperList({ papers }) {
  const highlighted = papers.filter((paper) => paper.highlight);
  const rest = papers.filter((paper) => !paper.highlight);
  const groups = groupPapers(rest, papers.length);
  return (
    <>
      {highlighted.length ? (
        <div className="highlight-list">
          {highlighted.map((paper) => <FeaturedPaper key={paper.id} paper={paper} />)}
        </div>
      ) : null}
      {groups.map((group) => (
        <div className="paper-group" key={group.label || "all"}>
          {group.label ? <h3 className="year-heading">{group.label}</h3> : null}
          <div className="compact-paper-list">
            {group.papers.map((paper) => <CompactPaper key={paper.id} paper={paper} hideYear={Boolean(group.label)} />)}
          </div>
        </div>
      ))}
    </>
  );
}

function FeaturedPaper({ paper }) {
  return (
    <article className="featured-paper">
      <div className={`paper-figure${paper.image ? "" : " paper-figure-fallback"}`}>
        {paper.image ? (
          <img src={asset(paper.image)} alt={`${paper.title}: overview figure`} loading="lazy" decoding="async" />
        ) : (
          <span>{paper.type}</span>
        )}
      </div>
      <div className="featured-paper-copy">
        <span className="paper-venue-line">
          <Icon className="semantic-icon" icon={venueIcon} aria-hidden="true" />
          <span>{paper.venue}</span>
          <time>{paper.year}</time>
          <span>{paper.type}</span>
        </span>
        <h4>
          {paper.title}
          {paper.note ? <span className="paper-note">{paper.note}</span> : null}
        </h4>
        <p className="authors"><Authors paper={paper} /></p>
        {paper.summary ? <p>{paper.summary}</p> : null}
        {paper.tags.length ? (
          <div className="paper-tags">{paper.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
        ) : null}
        <ActionLinks links={paper.links} />
      </div>
    </article>
  );
}

function CompactPaper({ paper, hideYear }) {
  return (
    <article className="compact-paper-row">
      <span className="compact-venue">
        <span>{paper.type}</span>
        {hideYear ? null : <time>{paper.year}</time>}
      </span>
      <div className="compact-main">
        <h4>
          {paper.title}
          {paper.note ? <span className="paper-note">{paper.note}</span> : null}
        </h4>
        <p className="authors"><Authors paper={paper} /></p>
        {paper.venue ? <p className="paper-venue">{paper.venue}</p> : null}
        {paper.summary ? <p className="paper-summary">{paper.summary}</p> : null}
      </div>
      <ActionLinks links={paper.links} />
    </article>
  );
}

function Authors({ paper }) {
  return (
    <>
      {paper.authors.map((author, index) => (
        <span key={`${author.name}-${index}`}>
          {index ? ", " : ""}
          {author.me ? <strong>{author.name}</strong> : author.name}
        </span>
      ))}
      {paper.authorsTruncated ? `, ${t("andOthers")}` : ""}
    </>
  );
}

function ActionLinks({ links }) {
  const liveStars = useContext(StarsContext);
  if (!links?.length) return <span />;
  return (
    <div className="action-links">
      {links.map((link) => {
        const showStars = starsEnabled(link, content.show);
        const count = showStars ? liveStars[githubRepo(link.href)] ?? link.stars : undefined;
        return (
          <a key={`${link.label}-${link.href}`} href={asset(link.href)} target="_blank" rel="noreferrer">
            <i className={getActionIcon(link)} aria-hidden="true" />
            <span>{link.label}</span>
            {typeof count === "number" ? (
              <span className="repo-stats">
                <span className="repo-stat" title={`${count.toLocaleString("en")} GitHub stars`}>
                  <i className="fa-solid fa-star" aria-hidden="true" />
                  {formatStars(count)}
                </span>
              </span>
            ) : null}
          </a>
        );
      })}
    </div>
  );
}

function Timeline({ items }) {
  return (
    <div className="timeline">
      {items.map((item, index) => (
        <div className="timeline-item" key={`${item.title}-${index}`}>
          <div className="timeline-main">
            <strong>{item.link ? <a href={item.link} target="_blank" rel="noreferrer">{item.title}</a> : item.title}</strong>
            {item.place ? <span className="timeline-place">{item.place}</span> : null}
            {item.detail ? <p>{item.detail}</p> : null}
          </div>
          {item.period ? <time>{item.period}</time> : <span />}
        </div>
      ))}
    </div>
  );
}

function SimpleList({ items }) {
  return (
    <ul className="simple-list">
      {items.map((item, index) => (
        <li key={`${item.text}-${index}`}>
          {item.link ? <a href={item.link} target="_blank" rel="noreferrer">{item.text}</a> : item.text}
        </li>
      ))}
    </ul>
  );
}

function SectionTitle({ id }) {
  return (
    <div className="section-title">
      <h2>
        <span className="title-icon" aria-hidden="true">
          <Icon className="semantic-icon" icon={sectionIconMap[id] ?? fallbackTitleIcon} aria-hidden="true" />
        </span>
        <span>{t(`sections.${id}`)}</span>
      </h2>
    </div>
  );
}

// ── Blog ─────────────────────────────────────────────────────────────────────

function BlogPage({ route }) {
  return (
    <main className="blog-shell" id="main-content">
      {route.page === "blog" ? (
        <>
          <a className="back-link" href={BASE}>{t("backHome")}</a>
          <h1 className="blog-title">{t("sections.blog")}</h1>
          <PostList posts={content.posts} />
        </>
      ) : route.page === "post" ? (
        <article className="post">
          <a className="back-link" href={`${BASE}blog/`}>{t("backToBlog")}</a>
          <h1 className="post-title">{route.post.title}</h1>
          <p className="post-meta">
            <time dateTime={route.post.date}>{formatDate(route.post.date)}</time>
            <span aria-hidden="true">·</span>
            <span>{t("minRead")(route.post.readingMinutes)}</span>
          </p>
          {route.post.draft ? <p className="draft-flag">{t("draft")}</p> : null}
          <div className="prose" dangerouslySetInnerHTML={{ __html: route.post.html }} />
        </article>
      ) : (
        <div className="not-found">
          <h1 className="blog-title">404</h1>
          <p>{t("notFound")}</p>
          <a className="back-link" href={BASE}>{t("backHome")}</a>
        </div>
      )}
    </main>
  );
}

function PostList({ posts }) {
  return (
    <div className="post-list">
      {posts.map((post) => (
        <a className="post-row" key={post.slug} href={`${BASE}blog/${post.slug}/`}>
          <span className="post-row-meta">
            <time dateTime={post.date}>{formatDate(post.date)}</time>
            <span aria-hidden="true">·</span>
            <span>{t("minRead")(post.readingMinutes)}</span>
            {post.draft ? <span className="draft-chip">Draft</span> : null}
          </span>
          <strong>{post.title}</strong>
          {post.summary ? <span className="post-row-summary">{post.summary}</span> : null}
        </a>
      ))}
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function getRoute() {
  let path = window.location.pathname;
  if (path.startsWith(BASE)) path = path.slice(BASE.length);
  path = path.replace(/^\/+|\/+$/g, "").replace(/(^|\/)index\.html$/, "");
  if (!path) return { page: "home" };
  const parts = path.split("/");
  if (parts[0] === "blog" && content.posts.length) {
    if (parts.length === 1) return { page: "blog" };
    const post = content.posts.find((item) => item.slug === decodeURIComponent(parts[1]));
    if (post && parts.length === 2) return { page: "post", post };
  }
  return { page: "missing" };
}

function useTheme() {
  const [theme, setThemeState] = useState(() => document.documentElement.dataset.theme || "light");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  const setTheme = (value) => {
    setThemeState(value);
    try {
      localStorage.setItem("nova-theme", value);
    } catch {
      // Private browsing: the choice just isn't remembered.
    }
  };
  return [theme, setTheme];
}

function asset(href = "") {
  if (/^(https?:|mailto:|data:|#|\/)/i.test(href)) return href;
  return `${BASE}${href.replace(/^\.?\//, "")}`;
}

function shortVenue(venue = "") {
  return venue.length > 60 ? `${venue.slice(0, 57)}…` : venue;
}

function formatDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  });
}

function getInitials(value = "") {
  return value
    .split(/\s+/)
    .filter((part) => /^\p{L}/u.test(part))
    .filter((part, index, parts) => index === 0 || index === parts.length - 1)
    .map((part) => part[0].toUpperCase())
    .join("") || "?";
}
