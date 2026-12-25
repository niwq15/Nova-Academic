import { t } from "./i18n.js";

const chartColors = ["#245a96", "#5c9ec6", "#7a8f36", "#b66f36", "#7b6fb3", "#3f8b78", "#b75d69"];

// Paper counts from your .bib file. Off by default (show.metrics: true turns
// it on) and never shown with four papers or fewer.
export function MetricsDashboard({ papers }) {
  const years = papers.map((paper) => Number(paper.year)).filter(Boolean);
  const byYear = countBy(papers, (paper) => paper.year).sort((a, b) => b.label.localeCompare(a.label));
  const byType = countBy(papers, (paper) => paper.type).sort((a, b) => b.value - a.value);
  const firstAuthor = papers.filter((paper) => paper.authors[0]?.me).length;
  const venues = new Set(papers.map((paper) => paper.venue).filter(Boolean)).size;

  return (
    <div className="metrics-dashboard">
      <div className="metric-card-grid">
        <MetricCard label={t("metricPapers")} value={papers.length} />
        <MetricCard label={t("metricFirstAuthor")} value={firstAuthor} />
        <MetricCard label={t("metricYears")} value={years.length ? Math.max(...years) - Math.min(...years) + 1 : 0} />
        <MetricCard label={t("metricVenues")} value={venues} />
      </div>
      <div className="chart-grid">
        <BarChart title={t("byYear")} data={byYear} />
        <BarChart title={t("byType")} data={byType} />
      </div>
    </div>
  );
}

function MetricCard({ label, value }) {
  return (
    <div className="metric-card">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function BarChart({ title, data }) {
  const max = Math.max(...data.map((item) => item.value), 1);
  return (
    <article className="chart-card">
      <h3>{title}</h3>
      <div className="bar-chart">
        {data.map((item, index) => (
          <div className="bar-row" key={item.label}>
            <span className="bar-label">{item.label}</span>
            <span
              className="bar-track"
              style={{ "--bar-value": `${Math.max((item.value / max) * 100, 4)}%`, "--chart-color": chartColors[index % chartColors.length] }}
            >
              <span className="bar-fill" />
            </span>
            <span className="bar-value">{item.value}</span>
          </div>
        ))}
      </div>
    </article>
  );
}

function countBy(items, getLabel) {
  const counts = new Map();
  for (const item of items) {
    const label = getLabel(item) || "Other";
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts, ([label, value]) => ({ label, value }));
}
