# Architecture

For developers maintaining the site. The linked source files describe the current implementation.

## Build and hosting

```text
YAML content + Liquid templates + SCSS + static assets
                       |
                 Jekyll build
                       |
                     _site
                       |
          publication guard + browser tests
                       |
             GitHub Pages deployment
                       |
             bodyandbloodbook.com
```

Cloudflare supplies DNS. GitHub Pages serves the site and its HTTPS certificate. The public page has no dependency on the private editor. Its separate Worker handles sign-in, drafts and publication approvals. Retailer links lead to external stores.

The project follows Zema's architecture but is an independent repository. The editor pins Dust Wave Platform independently of Zema. All fonts, artwork, and the film poster are served from this repository. YouTube serves the film on request.

## Source map

| File | Responsibility |
| --- | --- |
| [`_data/book.yml`](../_data/book.yml) | Public book metadata, authors, intro, praise, article/podcast summaries, film credits, retailers |
| [`index.html`](../index.html) | Hero, about, praise, reading/listening, film, and purchase sections |
| [`_layouts/default.html`](../_layouts/default.html) | Page shell, background, navigation, footer, motion button |
| [`_includes/head.html`](../_includes/head.html) | Metadata, canonical URL, social cards, Book JSON-LD, asset loading |
| [`assets/css/main.scss`](../assets/css/main.scss) | Typography, color, layout, responsive rules, cursor, focus styles |
| [`assets/js/main.js`](../assets/js/main.js) | Decorative background motion and the film's Play control |
| [`_config.yml`](../_config.yml) | Site URL, compressed SCSS, build exclusions |
| [`fields.json`](../_admin/fields.json) | Shared dashboard fields for editing the YAML file |
| [`CNAME`](../CNAME), [`robots.txt`](../robots.txt), [`sitemap.xml`](../sitemap.xml) | Domain, crawling, and homepage discovery |
| [`scripts/check-publish.js`](../scripts/check-publish.js) | Publication checks and size budgets |
| [`tests/e2e/site.spec.js`](../tests/e2e/site.spec.js) | Browser behavior and automated accessibility checks |
| [`.github/actions/verify-site/action.yml`](../.github/actions/verify-site/action.yml) | Shared CI dependency setup and verification |
| [`.github/workflows/check.yml`](../.github/workflows/check.yml) | Pull-request checks; no deployment |
| [`.github/workflows/pages.yml`](../.github/workflows/pages.yml) | Build and Pages deployment on `main` or manual dispatch |

Dependencies are locked in `Gemfile.lock` and `package-lock.json`. `Gemfile` uses the `github-pages` gem. npm dependencies validate the book site and bundle the admin interface separately.

The `private: true` field in `package.json` prevents npm package publication. It does not change the GitHub repository's public visibility.

## Local editorial tools

The [review server](../_admin/preview.mjs) binds to loopback. Exact host,
origin and session checks protect draft operations. The [book adapter](../_admin/book.mjs)
reads the existing schema and edits only changed top-level YAML ranges. It checks
the parsed result against the proposed fields and the original protected values.
The server uses a temporary Jekyll source directory for the scriptless preview.

The dashboard reuses tabs, dirty controls, text escaping and the unsaved-change
guard from the pinned Platform Admin Shell. GitHub Pages serves the sign-in form
and static editor at `/admin/`. The build includes only trusted interface
templates, scripts, styles and a snapshot of published content. The browser
renders previews from the bundled Liquid templates after sign-in.

Sign-in links return directly to the same path. Admin Shell clears the link
fragment and exchanges it once for a tab session. Worker Core checks the exact
site origin, session and current grants before reading private data. Changes
also require the CSRF token. The separate Worker keeps drafts and approvals
in D1. A main-branch workflow
uses GitHub OIDC to read approved changes, verifies the source revision and
writes the reviewed YAML before starting the normal checked deployment.
The Pages CMS installation and configuration have been retired.

## Rendering contracts

Liquid renders content during the build. Links, navigation, purchase options, and readable content work without JavaScript. Existing section targets are `#main`, `#about`, `#read`, `#film`, and `#buy`. The praise heading has `id="praise-title"`; there is no `#praise` section target.

Book JSON-LD uses the YAML title, subtitle, description, ISBN, publisher, and four authors. The browser title uses `_config.yml`. Some visual labels remain in templates; see [Content editing](EDITING.md) before renaming the book or changing credits.

Listening cards render from the ordered `podcasts` array in `_data/book.yml`. The editor schema exposes the same list, and the publication guard checks every podcast URL. Dates and durations are optional. Audio stays on the source publication's page; no player or audio file loads on this site.

The film initially renders a local poster, credits, and a direct YouTube watch link. Pressing Play creates one privacy-enhanced YouTube iframe and moves keyboard focus to it. The watch link remains available if the embed is blocked. The sound credits use native `details` and work without JavaScript.

## Motion lifecycle

The HTML initially loads `pool-still.webp`. After page load, JavaScript switches to the GIF only when motion is allowed, the user has not paused it, and the document is visible.

- Reduced-motion or Save-Data preferences keep the still image and hide the motion control.
- Pause switches back to the still. The choice lasts for the page session; it is not stored across reloads.
- Visibility and page navigation events update the image. A hidden tab displays the still.
- A GIF load failure falls back to the still and hides the control until readiness is restored.
- Without JavaScript, the still remains and the button stays hidden.

The background is decorative and hidden from assistive technology. Text never animates. The crucifix cursor is CSS-only and applies only to hovering, fine pointers; touch behavior and text-input cursors remain native.

## Publication checks

The build guard scans repository files outside its excluded dependency/cache directories for PDF filenames, PDF signatures in the first 1,024 bytes, and symlinks. It checks generated HTML for document embeds, PDF links, missing referenced assets, and known leftover template integrations.

Allowed output is limited to named root files and flat `assets/css`, `assets/js`, `assets/media`, and `assets/fonts` paths. Each output file must be below 8,000,000 bytes; compressed CSS below 20,000 bytes and JavaScript below 8,000 bytes. Retailer and reading URLs must use HTTPS, and four authors must be present.

These are bounded checks, not a manuscript detector or a guarantee that all content is appropriate. Review staged files and generated output before release. Build exclusions keep docs and tooling off the website; they do not make committed files private.

## Public sharing

The home page shares its canonical address. Instagram prepares artwork locally and keeps a separate copy action. Run `git submodule update --init` after cloning. Jekyll includes only four Site Shell 0.11.0 assets from the Platform gitlink under `_includes`. Keep the rest of that tree out of the published site.
