import fs from "node:fs";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { loadContent } from "./scripts/content/load.js";
import { ContentError, printContentError, reportProblems } from "./scripts/content/report.js";

// NOVA_CONTENT_DIR lets the demo build point at demos/<name>/ instead of content/.
const contentDir = path.resolve(process.env.NOVA_CONTENT_DIR || "content");
const VIRTUAL_ID = "virtual:nova-content";
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

export default defineConfig(({ command, isPreview }) => {
  const isDev = command === "serve" && !isPreview;
  let loaded;
  try {
    loaded = loadContent(contentDir, { drafts: isDev });
  } catch (error) {
    if (!(error instanceof ContentError)) throw error;
    printContentError(error);
    process.exit(1);
  }
  reportProblems(loaded.problems);
  const siteUrl = getSiteUrl(loaded.content.site.url);
  let templateHtml = "";

  const novaContent = {
    name: "nova-content",
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    load(id) {
      if (id !== RESOLVED_ID) return null;
      return `export default ${JSON.stringify(loaded.content)};`;
    },
    configureServer(server) {
      server.watcher.add(contentDir);
      const reload = (file) => {
        if (!path.resolve(file).startsWith(contentDir)) return;
        try {
          loaded = loadContent(contentDir, { drafts: true });
          reportProblems(loaded.problems);
          const module = server.moduleGraph.getModuleById(RESOLVED_ID);
          if (module) server.moduleGraph.invalidateModule(module);
          server.ws.send({ type: "full-reload" });
        } catch (error) {
          server.config.logger.error(error.message);
          server.ws.send({ type: "error", err: { message: error.message, stack: "" } });
        }
      };
      server.watcher.on("change", reload);
      server.watcher.on("add", reload);
      server.watcher.on("unlink", reload);
      // Serve content/files/* at /files/* while previewing locally.
      server.middlewares.use("/files", (req, res, next) => {
        const file = path.join(contentDir, "files", decodeURIComponent((req.url ?? "").split("?")[0]));
        if (!file.startsWith(path.join(contentDir, "files")) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return next();
        fs.createReadStream(file).pipe(res);
      });
    },
    transformIndexHtml: {
      order: "post",
      handler(html) {
        templateHtml = html;
        return fillPage(html, homeMeta(loaded.content, siteUrl));
      }
    },
    generateBundle: {
      // "post" so that Vite has already turned index.html into its final form.
      order: "post",
      handler() {
        const { content } = loaded;
        for (const file of loaded.files) {
          this.emitFile({
            type: "asset",
            fileName: `files/${file}`,
            source: fs.readFileSync(path.join(contentDir, "files", file))
          });
        }
        if (!templateHtml) return;
        // One real page per blog post, so shared links get their own title and preview.
        if (content.posts.length) {
          this.emitFile({
            type: "asset",
            fileName: "blog/index.html",
            source: fillPage(templateHtml, {
              ...homeMeta(content, siteUrl),
              title: `Blog · ${content.site.title}`,
              url: new URL("blog/", siteUrl).href
            })
          });
        }
        for (const post of content.posts) {
          this.emitFile({
            type: "asset",
            fileName: `blog/${post.slug}/index.html`,
            source: fillPage(templateHtml, {
              ...homeMeta(content, siteUrl),
              type: "article",
              title: `${post.title} · ${content.site.title}`,
              description: post.summary,
              url: new URL(`blog/${post.slug}/`, siteUrl).href
            })
          });
        }
        this.emitFile({
          type: "asset",
          fileName: "404.html",
          source: fillPage(templateHtml, { ...homeMeta(content, siteUrl), title: `Page not found · ${content.site.title}` })
        });
      }
    }
  };

  return {
    base: isDev ? "/" : siteUrl.pathname,
    plugins: [react(), novaContent]
  };
});

function homeMeta(content, siteUrl) {
  const image = content.site.image || content.profile.avatar;
  return {
    type: "website",
    title: content.site.title,
    description: content.site.description,
    url: siteUrl.href,
    image: image ? new URL(image, siteUrl).href : ""
  };
}

function fillPage(html, meta) {
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<link rel="canonical" href="${escapeHtml(meta.url)}" />`,
    `<meta property="og:type" content="${meta.type}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(meta.url)}" />`,
    meta.image ? `<meta property="og:image" content="${escapeHtml(meta.image)}" />` : "",
    `<meta name="twitter:card" content="${meta.image ? "summary_large_image" : "summary"}" />`
  ].filter(Boolean);
  return html.replace("<!--nova-meta-->", tags.join("\n    "));
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

// GitHub Pages address: USERNAME.github.io/ or USERNAME.github.io/REPO/.
// NOVA_SUBPATH (used for the demos) adds a folder below that.
function getSiteUrl(customUrl) {
  let url;
  if (customUrl) {
    url = new URL(customUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error("site.url in site.yaml must start with https:// or http://");
    }
  } else {
    const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? "").split("/");
    if (!owner || !repo) {
      url = new URL("http://127.0.0.1:4173/");
    } else {
      const base = repo.toLowerCase() === `${owner.toLowerCase()}.github.io` ? "/" : `/${repo}/`;
      url = new URL(`https://${owner.toLowerCase()}.github.io${base}`);
    }
  }
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  const sub = (process.env.NOVA_SUBPATH ?? "").replace(/^\/+|\/+$/g, "");
  if (sub) url.pathname += `${sub}/`;
  return url;
}
