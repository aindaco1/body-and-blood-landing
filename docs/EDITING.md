# Content editing

For the owner, editors, and future coding agents. Use this guide for copy and link changes; use [Design](DESIGN.md) for sources and visual decisions.

## Publish in the dashboard

1. Open [Admin](https://bodyandbloodbook.com/admin/) and enter an approved address. Complete Turnstile, then open the one-time email link within 15 minutes to open the dashboard directly. Edit in the tab that opens from the email. Reloading restores the session for up to 12 hours. A new tab may require a new link. Sign out on shared devices.
2. Under **Account**, either original owner can add or revoke other admins. Share the sign-in URL after adding someone. No invitation goes out automatically. Added admins can edit and publish. Only owners manage access.
3. Choose a section. Use the calendar for excerpt and podcast dates, or clear an optional date. On the website dates appear as month, day and year. Source dates keep their existing format.
4. Save the draft, then preview the page at phone and desktop widths. Check links and sourced text. Saving leaves the public site unchanged. Coordinate edits with other admins. Reload after a conflict and compare the latest copy before reapplying edits.
5. Approve publication after preview. Use Publish within 15 minutes of previewing the saved revision. The scheduled publisher checks for approved work every 15 minutes. Allow time for checks and deployment, then verify the public page. See [Operations](OPERATIONS.md#hosted-editor).

## Review in the website editor

After [local setup](../README.md#local-setup), run `npm run preview:content`
and visit [Website content](http://127.0.0.1:18816/). The eight tabs cover the
introduction, metadata, praise, excerpt, essays, audio, film and retailers.
In **Film**, paste the YouTube link or its eleven-character ID. Choose **Preview trailer on YouTube** to check it. The site saves only the ID. Under **Listening**, duration is elapsed time. Enter minutes and seconds or hours, minutes and seconds. Leave uncertain dates and durations blank. The section preview updates
as you type. Choose **Preview** to check the whole Jekyll page in desktop
and phone layouts. Preview disables scripts and links.

**Save draft** keeps a private copy under `~/.cache/dust-wave/body-and-blood/`.
**Undo edits** restores the last save. **Discard draft** returns to the
checked-out source. A newer save or source revision blocks a stale write.
Copy unsaved edits before reloading. If the source itself changed, compare
the saved text with the current site before discarding and reapplying it.

**Export YAML** downloads the saved version as `book.yml` for a reviewed Git
change. Inspect the diff against `_data/book.yml` and follow the
[release checks](OPERATIONS.md#validate-a-change). No local editor action writes to
the checkout or publishes. Praise and author order are protected. Corrections
to sourced material still need source review. The editor has no upload control.

## Edit the source

Most public copy lives in [`_data/book.yml`](../_data/book.yml). Keep it as plain text and HTTPS URLs; do not add HTML or markdown formatting to content fields. Templates render much of this text directly.

| Field | Used for |
| --- | --- |
| `title`, `subtitle`, `description` | Book metadata, accessible title, social description, structured data |
| `publisher`, `publisher_url`, `isbn` | Publisher links and structured data; keep ISBN quoted as a string |
| `publication_label` | Availability label in the hero and purchase section |
| `authors[].name` | Four author names, in the existing order |
| `intro` | About-section label, heading, and paragraphs |
| `praise[]` | Complete endorsements, reviewer names, and attribution lines |
| `excerpt` | Featured CrimeReads link, headline, summary, and date |
| `reading[]` | Three related Revealer essays |
| `podcasts[]` | Listening cards in display order, with source labels, summaries, URLs, and link labels; dates and durations are optional |
| `film` | Film title, YouTube ID, production companies, cast and crew, and Freesound attributions |
| `retailers[]` | Store names, secondary labels, and purchase URLs |

Preserve YAML indentation. Quote values containing punctuation such as `: `, and use the existing entries as the format reference. Run `npm test` after editing.

Both editors use the same [fields](../_admin/fields.json). Edit protected metadata in YAML with source review. Keep private assets outside the project.

Some text is intentionally in templates: the visual hero title/subtitle, button labels, CrimeReads label, edition note, displayed publication year, and footer. The document title is in `_config.yml`. If changing a book identity or publication detail, search those files too; editing one YAML field does not update every visual label.

## Preserve sourced material

Keep endorsement wording, article and book titles, names, dates, and URLs faithful to their sources. Do not humanize or paraphrase endorsements. Use NYU Press to verify book facts and praise, and the linked publications to verify article or podcast details. Record any source correction in [Design](DESIGN.md).

The intro, metadata description, and supporting summaries are assistant-authored. Apply the Humanizer skill, with constrained editing where appropriate, only to such prose. Keep changes concrete and restrained; do not introduce claims, ratings, bestseller status, or new availability promises. Humanization must not alter sourced material.

The CrimeReads feature links to the published adapted excerpt. Do not replace that link with the private book file or reproduce interior manuscript text. The three Revealer essays, Revealer podcast, and NPR segment are related coverage, not new book reviews.

Keep the latest listening item first in `podcasts[]`. Each entry needs `title`, `label`, `description`, `url`, and `link_label`. Add `date` and `duration` only when verified; quote durations such as `"4:12"` in YAML. Use the source's actual program name and credit. Do not describe a segment as an author interview unless the source confirms it. Listening cards link directly to the publication and work without JavaScript.

## Film

Use the 11-character ID from the YouTube watch URL for `film.youtube_id`. Both playback options use that ID. If the film changes, replace `assets/media/film-still.webp` with a public 16:9 still from the new film.

Keep the production companies in billing order. Each `credits` row pairs a role with the names as billed on screen. In particular, the story credit reads “Matthew Cressler.” Preserve the sound titles, filenames, and contributor handles in `sounds`, one attribution per entry. The page displays these under “Freesound attributions.”

## Praise format

Keep all three endorsements complete, in their existing order. The data and template have separate responsibilities:

- `quote` contains the full text without enclosing opening/closing quotation marks. Preserve quotation marks and apostrophes inside the original wording.
- `name` contains the reviewer's name.
- `credit` must use the exact prefix `Author of ` followed by the book title. The template removes that prefix from the title, renders it once in regular type, and puts the title in an italic `<cite>` element. A different attribution format needs a corresponding template change.

Quote bodies are italic. Each card keeps its large decorative opening quote above the body. Reviewer names and `Author of` remain regular type. Do not shorten the text to solve layout problems; adjust spacing or layout using the [praise layout rules](DESIGN.md#praise-layout).

The full quotes are stored only in the YAML file. Documentation should refer to them rather than maintain another copy.

## Decisions to retain

The footer says **Body + Blood**, matching the cover treatment. The formal book title in metadata remains **Body and Blood: Catholic Horror in America**.

The owner deliberately removed these assistant-authored lines. Do not restore them during redesigns or copy refreshes:

- “A new way to see the films you love.”
- “A history you won’t soon forget.”
- “Enter the conversation.”
- “For horror fans, curious readers, and anyone willing to look a little closer.”
- “A history of what haunts us.”

Keep CrimeReads prominent, the page short, and retailer navigation usable without JavaScript. Do not add third-party players, document embeds, signup forms, or tracking as a routine content edit.

## Review an edit

Compare the diff with the source and check the rendered page at phone, tablet, and desktop sizes. Confirm that all endorsement text and attribution survived, all four authors remain, and the intended links work. The browser suite checks structure and navigation but does not authenticate quote wording or test the external stores' availability.

Use [Operations](OPERATIONS.md) to validate and publish. The private reference restrictions in [AGENTS.md](../AGENTS.md) apply to documentation, commits, and temporary files inside this repository as well as to the site.
