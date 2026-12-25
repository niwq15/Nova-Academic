// Readable errors and warnings for content problems. Inside GitHub Actions they
// also become annotations that point at the file and line.

export class ContentError extends Error {
  constructor(message) {
    super(message);
    this.name = "ContentError";
  }
}

const inActions = process.env.GITHUB_ACTIONS === "true";

export function reportProblems(problems) {
  for (const problem of problems) {
    const where = problem.file ? `${problem.file}${problem.line ? ` line ${problem.line}` : ""}: ` : "";
    const text = `${where}${problem.message}`;
    if (inActions) {
      const level = problem.level === "error" ? "error" : problem.level === "notice" ? "notice" : "warning";
      const props = [
        problem.file ? `file=${problem.file}` : "",
        problem.line ? `line=${problem.line}` : ""
      ].filter(Boolean).join(",");
      console.log(`::${level}${props ? ` ${props}` : ""}::${escapeAnnotation(problem.message)}`);
    } else {
      const label = problem.level === "error" ? "✖ error" : problem.level === "notice" ? "ℹ note" : "⚠ warning";
      console.warn(`[nova] ${label}  ${text}`);
    }
  }
}

/** Throw one error that lists every error-level problem. */
export function failOnErrors(problems) {
  const errors = problems.filter((problem) => problem.level === "error");
  if (!errors.length) return;
  const lines = errors.map((problem) => {
    const where = problem.file ? `${problem.file}${problem.line ? ` line ${problem.line}` : ""}: ` : "";
    return `  • ${where}${problem.message}`;
  });
  const error = new ContentError(
    `Your content has ${errors.length === 1 ? "a problem" : `${errors.length} problems`} to fix before the site can be built:\n${lines.join("\n")}`
  );
  error.problems = problems;
  throw error;
}

/** Print a content error in a way people (and GitHub Actions) can read. */
export function printContentError(error) {
  if (error.problems) {
    reportProblems(error.problems);
  } else if (inActions) {
    const match = /^([\w./-]+\.(?:yaml|bib|md))(?: line (\d+))?: ([\s\S]*)$/.exec(error.message);
    const props = match ? ` file=${match[1]}${match[2] ? `,line=${match[2]}` : ""}` : "";
    console.log(`::error${props}::${escapeAnnotation(match ? match[3] : error.message)}`);
  }
  console.error(`\n\u274C ${error.message}\n`);
}

function escapeAnnotation(value) {
  return value.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}
