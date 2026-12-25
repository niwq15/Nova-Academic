<div align="center">
  <img src="public/images/nova-mark.svg" width="72" alt="" />
  <h1>Nova-Academic</h1>
  <p>An academic homepage for PhD students and early career researchers that looks complete with a few papers.</p>
  <p>
    <a href="https://niwq15.github.io/Nova-Academic/demos/job-market/"><strong>View the live demo ↗</strong></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/new?template_name=Nova-Academic&template_owner=niwq15"><strong>Use this template ↗</strong></a>
  </p>
</div>

<a href="https://niwq15.github.io/Nova-Academic/demos/job-market/">
  <img src="demos/screenshots/job-market.png" width="100%" alt="Demo site in the job-market stage: job-market status, CV and research statement buttons, and three selected papers on the first screen" />
</a>
<p align="center"><sub>The <code>job-market</code> stage: status, CV and research-statement buttons, and three selected papers on the first screen.</sub></p>

## Quickstart (~ 15 mins)

Everything happens on github.com. You do not need to install anything.

1. Click **[Use this template](https://github.com/new?template_name=Nova-Academic&template_owner=niwq15)** → **Create a new repository**. Name it `USERNAME.github.io` (your GitHub username) and make it **Public**.
2. In your new repository, open **Settings → Pages** and set **Source** to **GitHub Actions**. Do this first: new repositories have Pages switched off, and only you can switch it on.
3. Edit the following files on GitHub (click the file, then the pencil icon) and click **Commit changes**. About a minute later your site is live at `https://USERNAME.github.io/`.

| Edit this | To change |
| --- | --- |
| [`content/site.yaml`](content/site.yaml) | Your information, what to show |
| [`content/papers.bib`](content/papers.bib) | Papers: export from Google Scholar |
| [`content/blog/*.md`](content/blog/) | Blog posts (optional) |

Every field is explained by the notes inside `site.yaml`. Progress and any problems show up under the **Actions** tab.

> If the first run fails with *"GitHub Pages is not switched on yet"*, do step 2, then open the failed run and click **Re-run all jobs**.

## Pick your stage

```yaml
preset: phd-student   # or job-market, or new-pi
```

| Preset | First screen | Then |
| --- | --- | --- |
| `phd-student` | One-line research direction, ongoing projects | Papers → News → Education → Service and the rest |
| `job-market` | Job-market status, **CV** and **Research statement** buttons, 3 selected papers | Research plan → All papers → Talks → Teaching → References |
| `new-pi` | Recruiting notice, research topics | Group → Papers → Teaching → Funding |

References list names only, with "Letters available on request": letters are confidential and are never uploaded.

## Built for a short record

The page adapts to how much you have, so it never looks empty:

- A section with nothing in it disappears together with its menu link.
- Four papers or fewer: one plain list, no grouping, no charts. More: grouped by year.
- One or two items each in service, awards and talks: merged into one compact **Service & Recognition** box.
- Ongoing projects are one-line cards with no target venue, so double-blind review is safe.
- Paper counts and charts are off by default (`show: { metrics: true }` turns them on from five papers).
- No blog posts: no Blog link anywhere. With posts, the home page shows the newest two.
- No photo: your initials. No CV file: no CV button.

## Papers from Google Scholar

On your Google Scholar profile, tick the box above your papers to select all, click **Export → BibTeX**, and upload the downloaded file into `content/` (**Add file → Upload files**). Any `.bib` name works; delete the example `papers.bib`.

- Your name is bolded automatically; add other spellings to `highlight_names`.
- Papers are sorted newest first. LaTeX accents (`M{\"u}ller` → Müller) and braces are handled.
- When Scholar lists both the arXiv and the published version, the published one is kept and gets an arXiv link.
- Truncated author lists (`and others`) and missing venues are reported as warnings in the Actions run.

Everything else about a paper is set in `site.yaml` under `papers:`, matched by title, so re-importing never loses it:

```yaml
papers:
  - title: Robust Battery Scheduling with Learned Price Forecasts
    highlight: true                    # large card with a picture, top of the list
    image: files/battery-schedule.png  # upload to content/files/
    summary: One or two sentences about the paper.
    tags: [scheduling, uncertainty]
    code: https://github.com/you/repo  # Code button with live GitHub stars
    slides: https://example.com/slides.pdf
```

- Buttons: `arxiv` (added automatically when the `.bib` entry has one), `pdf`, `code`, `data`, `slides`, `video`, `poster`, `project`, plus `links:` for anything else.
- GitHub stars appear on Code buttons. Hide them for one paper with `stars: false`, or everywhere with `show: { stars: false }`.
- `selected: true` puts a paper on the first screen in the job-market preset; `note: Oral` adds a badge; `hide: true` leaves a paper off the site.

Nova-Academic never fetches Google Scholar itself: Scholar blocks automated requests.

## Blog

Add a Markdown file to `content/blog/`; the file name becomes the address (`my-first-post.md` → `/blog/my-first-post/`). Each post gets its own page, so a shared link shows the post's own title and summary. `draft: true` keeps a post off the site, but your repository is public, so the draft file itself can still be read on GitHub. The [example post](content/blog/how-to-write-your-first-research-blog-post.md) shows the format and doubles as a short writing guide.

## Your files

Put your CV, photo or figures in `content/files/` and refer to them as `files/cv.pdf`, `files/photo.jpg`. Full `https://` links work too.

## How it compares

| Template | Papers come from | Built with | A good fit if you… |
| --- | --- | --- | --- | --- |
| **Nova-Academic** | BibTeX | React / Vite | are just starting out and want a site that looks finished today |
| [al-folio](https://github.com/alshedivat/al-folio) | BibTeX | Jekyll | want a blog, Jupyter notebooks and every feature |
| [academicpages](https://github.com/academicpages/academicpages.github.io) | Markdown (can be generated from TSV) | Jekyll | want the most widely used option with a large community |
| [HugoBlox Academic CV](https://github.com/HugoBlox/theme-academic-cv) | BibTeX | Hugo | want a full CV-style site with many widgets |
| [Athena](https://github.com/AaronZ345/Athena-personal-academic-page) | JavaScript files | React / Vite | have many papers and want large illustrated paper cards |

## Local preview (optional)

Only needed if you want to change the design. With Node.js 20.19 or newer:

```bash
npm ci
npm run dev
```

`npm test` runs the content checks; `npm run build:demos` builds the three demos into `dist/demos/`.

## License

MIT. Adapted from [Athena](https://github.com/AaronZ345/Athena-personal-academic-page) (MIT).
