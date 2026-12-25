// Builds the three demo sites into dist/demos/<name>/ plus a picker page at
// dist/demos/. The workflow runs this only in the original Nova-Academic
// repository, so sites made from the template never contain the demos.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const demos = ["phd-student", "job-market", "new-pi"];
const out = path.resolve("dist/demos");

for (const name of demos) {
  console.log(`\n▶ Building demo: ${name}`);
  execFileSync("npx", ["vite", "build", "--outDir", path.join(out, name), "--emptyOutDir"], {
    stdio: "inherit",
    env: { ...process.env, NOVA_CONTENT_DIR: `demos/${name}`, NOVA_SUBPATH: `demos/${name}` }
  });
}

fs.copyFileSync("demos/index.html", path.join(out, "index.html"));
fs.cpSync("demos/screenshots", path.join(out, "screenshots"), { recursive: true });
console.log(`\n✓ Demos written to ${path.relative(process.cwd(), out)}/`);
