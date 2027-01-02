# Multi-Device Website Screenshots CI

Capture screenshots of any website — desktop **and** dozens of emulated mobile
devices — right inside your GitHub Actions workflow. Save them as build
artifacts, post them straight into a pull-request comment, or send them to a
Telegram chat.

[![Release](https://img.shields.io/github/v/release/Primajin/screenshots-ci-action?sort=semver&label=release)](https://github.com/Primajin/screenshots-ci-action/releases)
[![Action type](https://img.shields.io/badge/action-composite-brightgreen?logo=githubactions&logoColor=white)](action.yml)
[![CI](https://github.com/Primajin/screenshots-ci-action/actions/workflows/ci.yml/badge.svg)](https://github.com/Primajin/screenshots-ci-action/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%3E%3D24-339933?logo=nodedotjs&logoColor=white)](package.json)
[![Playwright](https://img.shields.io/badge/playwright-chromium-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

> **Thank you, flameddd (Jacky Hu).** This action started as a fork of
> [`flameddd/screenshots-ci-action`](https://github.com/flameddd/screenshots-ci-action).
> Jacky created that project, came up with the idea of taking screenshots of
> your pages from CI, and released it under the MIT license, which made this
> version possible. Everything here builds on that foundation.
>
> What this version adds on top:
>
> - **Pre-scripts and scrolling:** log in before capturing, and scroll through
>   a page first so lazy-loaded content is there.
> - **Tall pages split into parts** of a configurable maximum height.
> - **A configurable pull request comment** that is edited in place.
> - **Playwright instead of Puppeteer:** 107 device profiles, no separate
>   headful Chromium step, and viewport-only captures of emulated devices that
>   behave as documented. It runs as a Node 24 composite action.
> - **CI scenarios** that run the action against a local fixture site.
>
> Coming from the original? Replace `flameddd/screenshots-ci-action@master`
> with `Primajin/screenshots-ci-action@v4` (a stable major, kept current with
> [release-please](https://github.com/googleapis/release-please)) and rename the
> inputs; see [Migrating from v3](#migrating-from-v3). The full list is in
> [What v4 does that v3 could not](#what-v4-does-that-v3-could-not).

## Contents

- [Quick start](#quick-start)
- [What v4 does that v3 could not](#what-v4-does-that-v3-could-not)
- [Inputs](#inputs) and [environment variables](#environment-variables)
- [Output files](#output-files)
- [Permissions, tokens and runners](#permissions-tokens-and-runners)
- [Tall pages](#tall-pages) (`full-page`, `full-page-strategy`, `max-image-height`, `scroll-before-capture`)
- [Custom sizes](#custom-sizes) (`sizes`: your own width, height and scale)
- [Page problems](#page-problems) (`report-page-problems`: errors of the page as a warning)
- [HTTP status validation](#http-status-validation) (`validate-status`, `positive-statuses`, `negative-statuses`: fail on a page that answers with an error)
- [Context options](#context-options) (`context-options`: colour scheme, reduced motion, scale factor, viewport, ...)
- [Phone status bar](#phone-status-bar) (`status-bar`: a mock iOS or Android status bar in mobile captures)
- [PR comments](#pr-comments) (`release-id`, `comment-*`)
- [Capturing a page like aktion does](#capturing-a-page-like-aktion-does) (three looks, one comment)
- [Examples](#examples)
- [Devices and desktop sizes](#desktop-sizes)
- [Migrating from v3](#migrating-from-v3)
- [Development](#development)
- [Result examples](#result-examples)

Guides, one file each:

| Guide | What it covers |
| --- | --- |
| [README.PR.md](README.PR.md) | Post the screenshots to a pull request: the release, `release-id`, permissions, forks |
| [README.Telegram.md](README.Telegram.md) | Send the screenshots to a Telegram chat |
| [README.pre-script.md](README.pre-script.md) | Log in, set cookies or dismiss a banner before the capture |
| [README.wait-for-selector.md](README.wait-for-selector.md) | Wait for an element before the capture |
| [README.workflow-dispatch.md](README.workflow-dispatch.md) | Run the workflow by hand with a URL you type in |
| [README.Vercel.md](README.Vercel.md) | Screenshots of Vercel preview deployments |
| [README.Netlify.md](README.Netlify.md) | Screenshots of Netlify preview deployments |
| [README.ci.md](README.ci.md) | How this repository tests itself, and how to run the action locally |

## Quick start

```yaml
name: screenshots
on:
  push:
    branches: [ main ]

permissions:
  contents: read

jobs:
  screenshots:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v7
    - uses: Primajin/screenshots-ci-action@v4
      with:
        url: https://example.com/
        devices: iPhone 13,iPad Pro 11 landscape
    - uses: actions/upload-artifact@v7
      with:
        name: screenshots
        path: screenshots
```

This captures the 7 desktop sizes and two devices into `screenshots/` and
uploads that directory as a workflow artifact (the Artifacts section of the
run). `actions/checkout` is only needed when you use a
[pre-script](README.pre-script.md); the other examples keep it for consistency.

## What v4 does that v3 could not

v4 (Playwright) compared with v3.2.0 (Puppeteer). Every row was checked against
the code of both versions; the capture, device, Telegram and local run rows also
by running both. Changes that can break an existing workflow are listed in
[Migrating from v3](#migrating-from-v3).

| Capability | v3 | v4 | Read more |
| --- | --- | --- | --- |
| Log in or prepare the page first | No hook; the page is captured as it loads. | `pre-script-path`: your script runs once; its cookies and `localStorage` are used for every desktop and device capture. | [README.pre-script.md](README.pre-script.md) |
| Lazy and scroll-reveal content in full page captures | No scrolling. On a 20,276 px test page everything below the first two sections was blank. | Scrolls through the page first (`scroll-before-capture`, on by default; at most 15 s and 150 steps). | [Tall pages](#tall-pages) |
| Very tall pages | One image, whatever the height (40,552 px in the test). | Consecutive `-partN` images of at most `max-image-height` output pixels (default and ceiling `16000`). JPEG parts above about 4.8 MB (GitHub refuses comment images over 5 MB) are captured again at a lower quality. | [Tall pages](#tall-pages) |
| PR comment layout | A heading, a link and a bare `<img>` per file. | `details` (closed accordions, the default), `inline` or `links`; grouping; `width` and `height` on every image so the page does not jump; headline; footer with commit and run link. | [PR comments](#pr-comments) |
| One comment per pull request | A new comment on every run. | One comment per `comment-tag`, edited in place on every push (`comment-mode: new` posts a new one). | [PR comments](#pr-comments) |
| Upload without a pull request | Only on pull request events. | With `comment: false` and a `release-id` the screenshots are uploaded on any event, for example `push`. | [PR comments](#pr-comments) |
| `release-id` | Read by the code, but not declared in `action.yml`; described only in the README. | A declared input; a single long-lived pre-release shared by all pull requests is the documented setup. | [README.PR.md](README.PR.md) |
| Devices | 66 device profiles (131 names with `landscape`). A name with a space after the comma, or in another case, was logged as invalid and skipped. | 107 profiles (207 names). Names are trimmed and matched without regard to case. An unknown name fails the run with "did you mean" suggestions. | [Supported mobile devices](#supported-mobile-devices) |
| Browser setup | The Chrome of the runner; the v3 examples add an install step (`puppeteer-headful`). | The action installs its own Chromium, no extra step, and runs it as full Chromium in new headless mode, so a page behaves closer to a regular Chrome. | [Runners](#permissions-tokens-and-runners) |
| `wait-for-selector-timeout: 0` | Became `30000`, although the description says 0 disables the timeout. | `0` disables the timeout. | [Inputs](#when-to-capture) |
| `wait-until` | `load`, `domcontentloaded`, `networkidle0`, `networkidle2`; any other value silently became `networkidle0`. | Adds `commit`, keeps the two legacy values (both map to `networkidle`), warns about an unknown value. | [Inputs](#when-to-capture) |
| Telegram | One screenshot triggered `sendPhoto` and a one-item `sendMediaGroup`; 11 files ended in a group of one (an album needs 2 to 10). | One `sendPhoto`; 11 files are sent as 9 + 2. | [README.Telegram.md](README.Telegram.md#how-the-files-are-sent) |
| Running on your machine | The `screenshots/` directory was only created when `GITHUB_WORKSPACE` was set (otherwise `ENOENT`), and without `GITHUB_REPOSITORY` the run failed after the capture. | Creates the directory and skips the GitHub steps. | [README.ci.md](README.ci.md#run-the-action-on-your-machine) |
| Tests | Unit tests: none. One workflow asserted anything (the viewport size of device captures); the others only ran the action. | Vitest unit tests and 28 scenario workflows that run the action against a local fixture site and assert on the images. | [README.ci.md](README.ci.md) |

## Inputs

All inputs are optional except `url`. How switches are read differs a little:

- `no-desktop`, `full-page` and `no-commit-hash-file-name` are on only for exactly `true`; any other value is off.
- `wait-for-selector-visible` and `wait-for-selector-hidden` are on for `true` in any case.
- `scroll-before-capture`, `comment` and `comment-footer` are on by default and switched off by `false`, `0`, `no` or `off` (any case); other unknown values keep them on, with a warning for `comment` and `comment-footer`.

### What to capture

| Input | Default | Description |
| --- | --- | --- |
| `url` | **required** | The website to capture. |
| `devices` | `''` | Mobile devices to capture in addition to the desktop sizes. **Separate several names with a comma.** Any name from Playwright's device list, `iPhone 13` or `iPad Pro 11 landscape`; see [Supported mobile devices](#supported-mobile-devices). An unknown name fails the run. |
| `sizes` | `''` | Custom capture sizes, comma separated, each `WIDTHxHEIGHT[@SCALE][:mobile]`: `1440x900`, `1440x900@2`, `390x844@3:mobile`. Each size is captured in its own context, **in addition to** the desktop sizes (set `no-desktop: true` to skip those) and the devices. An invalid entry fails the run. See [Custom sizes](#custom-sizes). |
| `no-desktop` | `false` | Set `true` to skip the 7 desktop sizes and capture only the devices and the [custom sizes](#custom-sizes) (needs at least one device or size, otherwise nothing is captured). |
| `full-page` | `false` | Set `true` to capture the whole scrollable page instead of the viewport. See [Tall pages](#tall-pages). |
| `full-page-strategy` | `scroll` | Only used when `full-page` is `true`. `scroll`: scroll through the page, then use Chromium's own full page capture. `grow-viewport`: grow the viewport to the height of the page and capture it in slices **without** Chromium's full page mode, so a cross-origin iframe (a map embed) renders instead of coming out blank; `scroll-before-capture` is ignored. Any other value fails the run. See [Tall pages](#tall-pages). |
| `scroll-before-capture` | `true` | Only used when `full-page` is `true`. Scrolls through the whole page before the capture, so lazy-loaded images and scroll-reveal (IntersectionObserver) content are rendered. `false`, `0`, `no` and `off` (any case) switch it off, anything else keeps it on. See [Tall pages](#tall-pages). |
| `max-image-height` | `16000` | Only used when `full-page` is `true`. Maximum height in **output pixels** (CSS pixels x device scale factor) of one image: `100` to `16000`, default and ceiling `16000`. A taller page produces `-partN` files instead of one file. Values above `16000` are lowered to it and `1` to `99` are raised to `100`; `0`, a negative or a non-integer value falls back to `16000`, each with a warning. See [Tall pages](#tall-pages). |
| `context-options` | `''` | A JSON object with Playwright browser context options that are applied to **every** capture, desktop and devices: `colorScheme`, `reducedMotion`, `forcedColors`, `deviceScaleFactor`, `isMobile`, `hasTouch`, `viewport`, `locale`, `timezoneId`, `userAgent`. Invalid JSON, an unknown key or a wrong type fails the run. A `viewport` replaces the 7 fixed desktop sizes with that one. See [Context options](#context-options). |
| `status-bar` | `none` | `ios` or `android`: draw a **mock** phone status bar (clock, signal, wifi, battery) into the captures that emulate a mobile device: devices with `isMobile` and [`sizes`](#custom-sizes) entries with `:mobile`. Other captures ignore it (logged). A wrong value fails the run. See [Phone status bar](#phone-status-bar). |
| `status-bar-time` | `9:41` | The clock, `H:MM` or `HH:MM` from `0:00` to `23:59`. An invalid value fails the run. |
| `status-bar-battery` | `100` | The battery level, a whole number from 0 to 100 (red up to 20). An invalid value fails the run. |
| `status-bar-charging` | `false` | `true` draws the battery as charging: green, with a bolt. |
| `status-bar-theme` | `auto` | The colour of the glyphs: `light` (light glyphs for a dark page), `dark` (dark glyphs for a light page) or `auto`: dark glyphs, or light ones when [`context-options`](#context-options) sets `colorScheme: dark`. |
| `status-bar-mode` | `strip` | `strip`: the bar is drawn **above** the capture and the image grows by the height of the bar (47 CSS px for `ios`, 24 for `android`). `overlay`: the bar is drawn **over the top** of the capture and the size does not change. |
| `type` | `jpeg` | The file type, `jpeg` or `png`. |
| `no-commit-hash-file-name` | `false` | Set `true` to leave the commit hash out of the file names. See [Output files](#output-files). |

### When to capture

| Input | Default | Description |
| --- | --- | --- |
| `wait-until` | `networkidle` | When to consider the navigation succeeded (Playwright values). <br> - `load`: the load event was fired.<br> - `domcontentloaded`: the DOMContentLoaded event was fired.<br> - `networkidle`: no network connections for at least `500` ms.<br> - `commit`: the network response was received and the document started loading. <br><br> The values `networkidle0` and `networkidle2` of v3 are still accepted and both map to `networkidle`. Consider `load` or `domcontentloaded` when the website has **long polling requests**, since `networkidle` never settles there. |
| `wait-for-selector` | `''` | Wait for this selector to be attached to the DOM (Playwright state `attached`). If it does not appear within `wait-for-selector-timeout`, the error is logged and the screenshots are taken anyway. See [README.wait-for-selector.md](README.wait-for-selector.md). |
| `wait-for-selector-timeout` | `30000` | Maximum time to wait for the selector in milliseconds. `0` disables the timeout. |
| `wait-for-selector-visible` | `false` | Wait for the element to be in the DOM **and** visible (no `display: none` or `visibility: hidden`), instead of only attached. Wins over `wait-for-selector-hidden`. |
| `wait-for-selector-hidden` | `false` | Wait for the element to be gone from the DOM **or** hidden, instead of only attached. |
| `pre-script-path` | `''` | Path to a JavaScript module, relative to the workspace or absolute, whose default export is an async function receiving `{ browser, context, page, url }`. Use it to log in or prepare the page before the capture, for example to dismiss a cookie banner. It runs once before any screenshot; cookies and `localStorage` it sets are reused for every screenshot. See [README.pre-script.md](README.pre-script.md). |
| `pre-script-timeout` | `30000` | Maximum time in milliseconds the pre-script may run before the action fails. `0` or an invalid value does **not** disable the timeout, it falls back to `30000`. |

### Where the screenshots go

| Input | Default | Description |
| --- | --- | --- |
| `report-page-problems` | `false` | Set `true` to report what the page does wrong while it is captured: uncaught exceptions and console errors (listened to from before the navigation) and a `wait-for-selector` that timed out. They show up as a warning block in the PR comment and as warning annotations of the run. It never fails the run. See [Page problems](#page-problems). |
| `validate-status` | `true` | Validate the HTTP status of every navigation (the final one, after redirects) before the screenshots are taken. A status that is not accepted fails the run, and the PR comment says why instead of showing screenshots. Set `false` to take the screenshots whatever the page answers. See [HTTP status validation](#http-status-validation). |
| `positive-statuses` | `''` | Comma-separated HTTP status codes that count as successful, e.g. `200,201`. `200` when not set. |
| `negative-statuses` | `''` | Comma-separated HTTP status codes that explicitly fail the run, e.g. `404,500`. A code that is not in `positive-statuses` fails as well. |
| `release-id` | `''` | Id of an existing, published GitHub release that the screenshots are uploaded to as assets; the PR comment shows these files. A long-lived pre-release shared by all pull requests works well. Needs the `GITHUB_TOKEN` env. See [README.PR.md](README.PR.md) and [PR comments](#pr-comments). |
| `max-assets` | `''` | Maximum number of assets to keep on the release after uploading. Oldest assets are deleted as needed. Must be a whole number from 1 to 999. Even when unset, the action deletes oldest assets as needed to keep the release at GitHub's 999-asset limit. |
| `max-asset-age-days` | `''` | Delete assets older than this many days before uploading. Must be a non-negative whole number. Empty disables age-based pruning. |
| `comment` | `true` | Post the uploaded screenshots to the pull request. `false`, `0`, `no` and `off` (any case) switch it off: the screenshots are still uploaded to the release (needs `release-id`), nothing is posted. |
| `comment-layout` | `details` | How the comment shows the screenshots: `details` (a collapsible section per group), `inline` (a heading per group, images shown directly) or `links` (only a list of links, no embedded images, the lightest). |
| `comment-open` | `none` | Layout `details` only: which sections start open. `none` (all closed, so the page stays short and does not jump while images load), `first` or `all`. |
| `comment-group-by` | `capture` | `capture`: one group per desktop size or device, with its parts inside. `all`: a single group with everything. `none`: one group per image. |
| `comment-image-width` | `600` | Widest display width in CSS pixels. Every `<img>` gets `width` and `height` from the real pixel size (aspect ratio kept, never enlarged), so the page does not reflow when the images load. Images that would be taller than 2000 px at that width (the parts of a tall page) get only the `width`, see [PR comments](#pr-comments). `0` leaves both attributes out. |
| `comment-image-height` | `auto-ratio` | `auto-ratio`: put `height` (from the aspect ratio) next to `width` on every image. `none`: put only the `width`. Use `none` if images look squashed in a narrow window, see [PR comments](#pr-comments). |
| `comment-mode` | `update` | `update`: edit the comment this action posted earlier on the pull request (found by `comment-tag`), so a pull request keeps one comment that follows every push. `new`: always post a new comment. |
| `comment-tag` | `screenshots` | Names the comment for `update` (a hidden `<!-- screenshots-ci-action:<tag> -->` first line). Use a different tag for every call of the action on the same pull request. |
| `comment-section` | `''` | Let several calls share **one** comment (the one of `comment-tag`): the comment holds one section per name and this call replaces only its own, leaving the others as they are. The section is one group titled with the name; the headline and the footer are shared (the latest call wins). Empty: this call owns the whole comment. Needs `comment-mode: update` (ignored with a warning for `new`). Calls must run one after the other. See [PR comments](#pr-comments). |
| `comment-headline` | `Screenshots` | Headline of the comment. |
| `comment-footer` | `true` | A small footer with the commit and a link to the workflow run. `false`, `0`, `no` and `off` switch it off. |

The action has no `outputs:`. Its result is the files in `screenshots/`, see
[Output files](#output-files).

## Environment variables

Set them with `env:` on the step that uses the action.

| Name | Default | Description |
| --- | --- | --- |
| `GITHUB_TOKEN` | `''` | `${{ secrets.GITHUB_TOKEN }}`. Needed to upload the screenshots to the release and to post the comment. See [README.PR.md](README.PR.md). |
| `TELE_CHAT_ID` | `''` | Telegram chat, group or channel id. Together with `TELE_BOT_TOKEN` it sends the screenshots to Telegram. See [README.Telegram.md](README.Telegram.md). |
| `TELE_BOT_TOKEN` | `''` | Telegram bot token. Keep it, and the chat id, in repository secrets. |

Anything else you put in `env:` is passed to your [pre-script](README.pre-script.md).

## Output files

Screenshots are written to `screenshots/` in the workspace
(`$GITHUB_WORKSPACE/screenshots/`); that directory is what you hand to
`actions/upload-artifact`. The file names are:

| Capture | File name |
| --- | --- |
| desktop | `desktopPage<width>x<height>-<sha>.<type>` (7 sizes, see [below](#desktop-sizes)) |
| device | `<device name, spaces as _>-<sha>.<type>`, for example `iPhone_13-9890851.jpeg` |
| tall page | `-part1`, `-part2`, ... before the `-<sha>`, see [Tall pages](#tall-pages) |

`<sha>` is the first 7 characters of `GITHUB_SHA` (on `pull_request` events this
is the merge commit of the pull request, not the head commit), or a millisecond
timestamp when there is no `GITHUB_SHA`. `no-commit-hash-file-name: true`
leaves it out. A second call of the action in the same job adds to the same
directory, which is never emptied, so remove the files in between if you upload
the directory with `actions/upload-artifact` separately (see
[Example 3](#example-3-two-urls-in-one-job)). The release upload, the PR comment
and Telegram are not affected: **each call publishes only the files it wrote
itself**, so a second call does not upload or post the images of the first one
again. The same goes for files that another step drops into `screenshots/`: they
stay in the directory (and in an artifact of the whole directory) but are **not**
uploaded, posted or sent. The release upload and the Telegram photos are in the
order the call captured them (the desktop sizes, then the custom sizes, then the
devices), not the order of the directory listing.

There are three ways to get the screenshots out:

1. Upload `screenshots/` as a workflow **artifact** (see the examples below).
2. Post them to the **pull request** ([PR comments](#pr-comments)).
3. Send them to a **Telegram** chat ([README.Telegram.md](README.Telegram.md)).

## Permissions, tokens and runners

**Permissions.** Capturing and uploading an artifact needs no more than
`contents: read` (for `actions/checkout`). The release upload and the PR
comment use the `GITHUB_TOKEN` and need more, so a workflow that posts to pull
requests should say so (this is also needed when the default permissions of
your repository or organisation are read-only):

```yaml
permissions:
  contents: write       # upload the screenshots as release assets (release-id)
  pull-requests: write  # post and edit the comment
```

A complete workflow is in [README.PR.md](README.PR.md#2-the-workflow). Telegram
needs no token permissions, only the two secrets.

**Pull requests from forks (and Dependabot).** GitHub gives these workflows a
read-only token and no secrets, whatever `permissions:` says. Capturing
works and the files are in `screenshots/` (so an artifact works), but the
release upload fails, which is logged without failing the action, and no comment
is posted; Telegram is not available either. Guard the PR comment step with
`if: github.event.pull_request.head.repo.full_name == github.repository`, or
accept that forks get an artifact only. See [README.PR.md](README.PR.md#3-pull-requests-from-forks-and-dependabot).

**Runners.** The action is developed and tested on **`ubuntu-latest`**
(GitHub-hosted, Ubuntu) only; that is what its CI runs. It installs Node 24, its npm dependencies and Chromium
(`npx playwright install --with-deps chromium`) on every run through the shared
`Primajin/.github/actions/setup-playwright` action; the browser download
is cached by Playwright version. The browser runs as the full Chromium in new
headless mode (`channel: 'chromium'`), not as Playwright's default
`chromium-headless-shell`, so pages behave closer to a regular Chrome. A page
that paints a gyroscope effect from the first `deviceorientation` event, after
`DeviceOrientationEvent.requestPermission()` was granted, shows it (the headless
shell answers `prompt`). The full browser is heavier than the headless shell
(memory, startup time) and may differ in small rendering details. Known limits:

- `--with-deps` installs system libraries with `apt`, so it needs a Debian or
  Ubuntu runner and `sudo`. On a self-hosted Linux runner without `sudo`,
  install Playwright's dependencies up front.
- macOS and Windows runners are **untested**. Playwright's Chromium supports
  them and the steps use `bash`, but the browser cache path of the action
  (`~/.cache/ms-playwright`) is the Linux one, so there the browser is
  downloaded on every run.
- The container and the runner need network access to the page under test and,
  for the first run, to the Playwright download.

## Tall pages

With `full-page: true` the action first scrolls through the page, then captures it.

**Lazy content.** Long pages often look half empty in a full page capture:
lazy-loaded images and scroll-reveal (IntersectionObserver) sections only render
once they have been scrolled into view, and a capture never scrolled. Before a
full page capture the action therefore scrolls through the document in
viewport-sized steps (at most 15 seconds and 150 steps, so infinite-scroll pages
stop), goes back to the top and waits for the page height to settle. Turn this
off with `scroll-before-capture: false` (accepted off values: `false`, `0`, `no`, `off`).

**Strategy (`full-page-strategy`).** With the default `scroll` the action scrolls
and then uses Chromium's own full page capture. That mode paints what lies
beyond the viewport without ever bringing it on screen, and some content only
paints on screen: a **cross-origin iframe**, such as an OpenStreetMap or Google
Maps embed, comes out as a blank rectangle. `full-page-strategy: grow-viewport`
captures differently:

1. The viewport is grown to the height of the page: up to 5 passes (a taller
   viewport can change the page itself, think of anything sized in `vh`) of
   resizing to the document height and waiting 500 ms, until the height is
   stable. The width stays. The page is never grown beyond **100,000 CSS
   pixels**; a taller page is cut there and the log says so.
2. The action waits, as far as it can, for the network to be idle (at most 5 s)
   and for one more second, so media that only now started loading can arrive.
3. The slices are captured as clips of the viewport without Chromium's full
   page mode (`fullPage` is false), so everything is on screen and the iframe
   renders. `max-image-height` parts, the JPEG size guard and the scale factor
   work as before.
4. The viewport is set back to what it was.

`scroll-before-capture` is ignored in this mode (everything is on screen, so
lazy and scroll-reveal content is triggered by the resize). Things to know:

- **The width is the viewport's.** The clips are as wide as the viewport (the
  grown viewport keeps its width), so a page that overflows horizontally is
  **cropped** at the right edge, where the default strategy captures the scroll
  width of the document.
- **It takes time.** Every capture waits at least about two seconds (500 ms after
  the resize, the network to be idle and one more second), more with several
  passes or a busy network; each desktop size, custom size and device is a
  capture of its own.
- **A page without a fixed viewport** cannot be set back, so such a capture uses
  the `scroll` strategy and logs it (the action's own contexts always have a
  viewport).
- **Other things.** Elements fixed to the viewport (a floating button, a sticky header) end up in
  the corners of the whole page, a page that sizes its height from the viewport
  (`100vh`) is as tall as it makes itself, and very tall viewports at a high
  `deviceScaleFactor` need a lot of memory. Any other value than `scroll` or
  `grow-viewport` fails the run.

**Parts.** A page whose output height (CSS pixels x device scale factor) is
above `max-image-height` is captured as consecutive parts that together cover the page
exactly, without gaps, overlap, cropping or downscaling. `max-image-height` counts
**output pixels** and is between `100` and `16000` (default and ceiling
`16000`); values above are lowered with a warning, `1` to `99` are raised to `100`, and
`0`, negative or non-integer values fall back to the default. Why a ceiling at all:

- Chromium documents a 16,384 device pixel texture limit that can bite on some
  platforms and GPUs (it does not reproduce everywhere).
- GitHub's image proxy refuses comment images over 5 MB.
- JPEG cannot be taller than 65,535 pixels.
- One huge bitmap costs a lot of memory.

What this means:

- **Names:** `-part1`, `-part2`, ... are inserted before the commit hash and the
  extension, for example `iPhone_13-part1-9890851.jpeg`. Pages that fit keep the
  usual single image and name.
- **PR comment:** the parts of one capture are listed together with their total
  size (`part N of M`, and which parts failed to upload), and the images are
  **stacked one below the other** in one column, with only a thin white line
  (the line break) between them; see
  [PR comments](#pr-comments).
- **Telegram:** each part is sent as its own photo. Telegram limits photos to
  10 000 pixels width plus height, so lower `max-image-height` if parts are
  rejected, see [README.Telegram.md](README.Telegram.md#telegrams-limits-for-photos).
- **Size guard (JPEG parts):** a JPEG part above about 4.8 MB is captured again
  with a lower quality (80, 70, 60, 50, 40). A PNG part over 5 MB only logs a
  warning.

**Behaviour change.** Pages taller than `max-image-height` now produce
`-partN` files instead of one file, and `full-page` scrolls first. This can
break workflows, see [Migrating from v3](#migrating-from-v3). Lower
`max-image-height` for more, smaller parts; there is no way to get one image
above `16000` pixels.

## Custom sizes

`sizes` captures your own resolutions, each with its own scale factor and, if
you want, as a mobile device, without picking a device profile. It is a comma
separated list; every entry looks like `WIDTHxHEIGHT[@SCALE][:mobile]`:

| Entry | Viewport | Scale | Mobile | Image | File name |
| --- | --- | --- | --- | --- | --- |
| `1440x900` | 1440 × 900 | 1 | no | 1440 × 900 px | `size1440x900-<sha>.jpeg` |
| `1440x900@2` | 1440 × 900 | 2 | no | 2880 × 1800 px | `size1440x900-2x-<sha>.jpeg` |
| `390x844@3:mobile` | 390 × 844 | 3 | yes | 1170 × 2532 px | `size390x844-3x-mobile-<sha>.jpeg` |

```yaml
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://example.com/
    no-desktop: true
    sizes: 1440x900, 1440x900@2, 390x844@3:mobile
```

- `WIDTH` and `HEIGHT` are whole numbers from 1 to 10000, `SCALE` is the device
  scale factor, a number from 0.1 to 5 (default 1), written with a dot
  (`1.5`, `2.75`). `:mobile` switches `isMobile` and `hasTouch` on, like a phone.
  Whitespace around an entry and empty entries (a trailing comma) are ignored,
  and an entry that is the same after normalising (`1440x900` and `1440X900@1`) is
  captured once.
- **An invalid entry fails the run** before a browser is started, naming every
  invalid entry and the expected form. Nothing is skipped silently: a wrong size
  would give wrong screenshots (v3 skipped an unknown device name, which was a
  pain).
- **No device profile.** A custom size is a plain Chromium context with that
  viewport and scale factor: the user agent is Chromium's own (also for
  `:mobile`, which only turns on the mobile viewport behaviour and touch). Use
  `devices` for a phone's real user agent.
- **With the other inputs.** `sizes` is **added** to the fixed desktop sizes and
  to `devices`, like `devices` is added to the desktop sizes: `sizes: 1440x900`
  alone gives the 7 desktop sizes **and** `size1440x900`. Set `no-desktop: true`
  to get only your sizes. (The action cannot tell an absent `no-desktop` from
  `false`, and a rule that changes when you add or drop a line is harder to read
  than one extra input.) The session of a [pre-script](README.pre-script.md) is
  used like for every other capture, and [`context-options`](#context-options)
  apply as well (colour scheme, reduced motion, locale, ...); the viewport and the
  scale factor of an entry win over a `viewport` or `deviceScaleFactor` in
  `context-options`, and `isMobile` and `hasTouch` of `context-options` stay
  unless the entry is `:mobile`.
- **Full page, parts, comment.** Everything of [Tall pages](#tall-pages) works
  (`full-page`, `max-image-height`, `-partN`). In the PR comment a capture is
  named `Size 1,440 × 900 @2x` (`Size 390 × 844 @3x, mobile`); custom sizes are
  listed after the desktop sizes and before the devices.

## Page problems

A screenshot of a page that broke is exactly the one you want to look at, but a
page can look fine and still have thrown errors. With `report-page-problems:
true` the action reports what went wrong while it captured:

- an **uncaught exception** of the page (`pageerror`),
- an **error in the console** (`console.error`, including the "Failed to load
  resource" errors of the browser for a 404; not the one for a missing
  `/favicon.ico`, which the browser asks for on its own),
- a `wait-for-selector` that **timed out** ("never reached `<selector>`").

The listeners are attached to every page right after it is created and before it
navigates, so the errors of the load itself are caught (desktop sizes share one
page, so they are reported once as `Desktop`; every device and custom size has
its own page and is named like in the comment). Problems are reported in two
places:

- in the **PR comment**, as a `> [!WARNING]` block with one line per problem and
  the capture it belongs to: at most 10 lines, each with at most 300 characters
  of text, then `…and N more`; a problem that repeated is shown once with
  `(3 times)`. The text of the page is shown as an **inline code span**,
  verbatim, so a `[link](https://…)`, an image, an `@mention` or an `#issue`
  reference in it stays plain text. With `comment-section` the block is part of
  the section of that call;
- as **annotations** of the workflow run (`::warning`), titled
  `Page problem (<capture>)`, the first 10; the rest is in the log. They are also
  shown when a capture failed, because then they are the best clue to why.

```yaml
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://example.com/
    devices: iPhone 13
    wait-for-selector: '#app[data-ready]'
    report-page-problems: true
```

It **never fails the run**, and it does not change a single pixel of the
screenshots. Only errors are reported, not `console.log` or `console.warn`; what
the page does after the capture is not seen.

**The text of the page is posted as it is.** What the page prints to its console
or throws goes into the PR comment verbatim: it is not masked like a secret in the
run logs, and everybody who can see the pull request sees it. Do not enable
`report-page-problems` for a page that prints secrets, tokens or personal data to
its console.

## HTTP status validation

A page that answers with an error (a `404` page, a `500`) can still look like a page, and a screenshot of it is misleading. By default the action therefore checks the HTTP status of every navigation, right after `page.goto` and before it waits for `wait-for-selector` or takes a screenshot, and fails the run when the status is not accepted. It works like in [webapp-console-log-action](https://github.com/Primajin/webapp-console-log-action), with the same inputs, rules and messages.

**Precedence rules:**

1. If `validate-status` is `false` (exactly that value), all status codes are accepted and validation is skipped entirely.
2. If the received status code is in `positive-statuses`, the capture continues normally.
3. If the received status code is in `negative-statuses`, the run fails with a reason referencing the negative set.
4. If the received status code is not in either set, the run fails with a reason referencing the positive set.

`positive-statuses` defaults to `200`. Codes not listed in either set are failures, so with the defaults a `204` or a `304` fails too; list the codes you accept. Supported format: comma-separated integers (`200,201`). Codes outside the range 100 to 599 and values that are not integers are silently ignored.

**What is checked:**

- **The final status.** `page.goto` follows redirects, so a `301` to a page that answers `200` passes, and a redirect to a page that answers `404` fails with `404`.
- **Every navigation.** The desktop sizes share one page and are checked once (as `Desktop`); every device and every custom size opens the page in a context of its own, so each is checked as well: a server can answer a phone differently (a redirect to a mobile site that is gone). The run stops at the first one that fails, and the captures before it are not uploaded.
- **Only HTTP responses.** A navigation without a response (`about:blank`, a `data:` URL) has no status and is not validated; `file://` URLs report `200`.
- **Independent of `wait-until`.** The status is the one of the main document, whichever `wait-until` ends the navigation; with `networkidle` the check happens once the page has settled. A navigation that fails without any response (DNS, refused connection, timeout) fails the run as before, with the error of Playwright.
- **Fresh contexts, no cache.** Every context starts without an HTTP cache, so the page is not answered with a `304`.

**When it fails**, the run fails with `HTTP status validation failed for <capture>: <reason>`, and no screenshots are uploaded or sent to Telegram. If the PR comment is on (a `release-id`, `comment` not switched off, a pull request), the comment of this call (the one of `comment-tag`, or only its section with `comment-section`) is posted or updated with a warning block, `No screenshots were taken: <capture>: <reason>`, instead of showing screenshots, so the images of an earlier push do not stay. With `report-page-problems: true`, what the page reported before the failure (for example the console error for the failed request) is listed in that block and annotated as usual.

```yaml
# Default: expect 200 after redirects, fail on anything else
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://example.com/

# Accept both 200 and 404 (a page that is meant to be an error page)
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://example.com/may-not-exist
    positive-statuses: '200,404'

# Take the screenshots whatever the page answers
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://example.com/
    validate-status: 'false'
```

## Context options

`context-options` sets [Playwright browser context options](https://playwright.dev/docs/api/class-browser#browser-new-context)
for **every** capture of the call, the desktop sizes and the devices. It is a
JSON object; only these keys are accepted:

| Key | Value |
| --- | --- |
| `colorScheme` | `light`, `dark` or `no-preference`: what `prefers-color-scheme` reports |
| `reducedMotion` | `reduce` or `no-preference`: what `prefers-reduced-motion` reports |
| `forcedColors` | `active` or `none` |
| `deviceScaleFactor` | a number above 0 and at most 5: `2` makes the images twice as wide and high |
| `isMobile`, `hasTouch` | `true` or `false` |
| `viewport` | `{"width": 1440, "height": 900}`, both whole numbers from 1 to 10000 |
| `locale` | a language tag such as `de-DE` |
| `timezoneId` | an IANA time zone such as `Europe/Berlin` (a UTC offset is not accepted) |
| `userAgent` | a non-empty string |

```yaml
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://example.com/
    no-desktop: true
    devices: iPhone 13
    context-options: '{"colorScheme": "dark", "reducedMotion": "reduce"}'
```

- **Invalid input fails the run** before a browser is started, with a message
  that names the problem: invalid JSON, a value that is not an object, an
  unknown key (the message lists the allowed ones), a value of the wrong type or
  out of range, a `locale` that is not a language tag and a `timezoneId` that is
  not a known time zone (both are checked against the same data the browser has,
  so they cannot fail later).
  Anything else Playwright accepts (`storageState`, `proxy`, headers,
  permissions, ...) is deliberately not offered, so the input cannot change what
  the action itself relies on.
- **Order.** The options are merged over a device's own values (`iPhone 13`
  brings its viewport, scale factor, user agent, `isMobile` and `hasTouch`), so
  they win; the session of a [pre-script](README.pre-script.md) is added last and
  is never overridden. The context the pre-script itself runs in is left as it is.
- **`viewport` and the desktop sizes.** Without a `viewport` the action captures
  the [7 fixed desktop sizes](#desktop-sizes). With one, the desktop capture
  uses **only that viewport** and writes one file, `desktopPage<width>x<height>-<sha>.<type>`
  (use `no-desktop: true` to skip the desktop capture altogether). On a device the
  `viewport` replaces the device's own viewport; the file keeps the device's name.
- **Several looks of one page.** Call the action once per look (one call per
  `context-options`); every call writes its own files.

## Phone status bar

Screenshots for an app store listing or a design review often need the strip
at the top of a phone: the clock, the signal, wifi and battery. With
`status-bar: ios` or `status-bar: android` the action draws one into the
captures that **emulate a mobile device**: the devices with `isMobile` (every
phone and tablet profile) and the `sizes` entries with `:mobile`. A desktop
size or a plain `sizes` entry is left alone (the log says so), so one call can
mix them.

| iOS, light: `status-bar: ios` | Android, dark: `status-bar: android` with `status-bar-theme: light` |
| --- | --- |
| <img src="./asset/status-bar-ios-light.jpg" alt="The top of the demo page captured as an iPhone 13 with an iOS status bar: the clock 9:41 on the left, signal, wifi and a full battery on the right, dark glyphs on white" width="300"> | <img src="./asset/status-bar-android-dark.jpg" alt="The top of the dark demo page captured as a Pixel 7 with an Android status bar: the clock 9:41 on the left, wifi, signal and a full battery on the right, light glyphs on near black" width="300"> |

The snippets that made them (a viewport capture of the demo page of this
repository, 1170 × 2133 and 1082 × 2265 pixels):

```yaml
# iOS, light page, dark glyphs
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://example.com/
    no-desktop: true
    devices: iPhone 13
    status-bar: ios
    status-bar-theme: dark
```

```yaml
# Android, dark page, light glyphs
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://example.com/?theme=dark
    no-desktop: true
    devices: Pixel 7
    status-bar: android
    status-bar-theme: light
```

What you can set:

- **Time and battery.** `status-bar-time` is `H:MM` or `HH:MM` (default `9:41`),
  `status-bar-battery` a whole number from 0 to 100 (default 100; up to 20 the
  level is red), `status-bar-charging: true` draws it green with a bolt.
- **Glyph colour.** `status-bar-theme: dark` draws dark glyphs for a light page,
  `light` light glyphs for a dark page. `auto` (the default) is dark, or light
  when `context-options` sets `"colorScheme": "dark"`.
- **`strip` (default).** The bar is drawn **above** the capture and the image
  grows by the height of the bar: 47 CSS pixels for iOS, 24 for Android (times
  the scale factor: an iPhone 13 capture of 1170 × 1992 pixels becomes
  1170 × 2133). The bar gets the colour of the top edge of the page, so a page that
  starts with a white bar gets a white bar, and the page itself is untouched,
  pixel for pixel. **`overlay`** draws the bar **over the top** of the capture
  and the size does not change, for when you need the exact size of the device;
  the page has to leave room for it.
- **Tall pages in parts** (`full-page` with `max-image-height`): the bar is on the
  **first part** only. In `strip` mode that part holds less of the page, so it
  still stays within `max-image-height`; `overlay` changes no height. The JPEG
  size guard (the 4.8 MB step-down) applies after the bar is drawn, and the
  upload, the comment, Telegram and the artifact get the finished files; the file
  names do not change.
  With a very small `max-image-height` the first part can still **exceed** it: the
  bar alone is 141 pixels high on an iPhone 13 (47 CSS pixels at 3x), so a maximum
  below that cannot be kept, and the first slice then holds one CSS pixel of the page
  next to the bar.
- **Every mobile profile gets the phone bar.** The check is `isMobile`, so a
  landscape profile (`iPhone 13 landscape`) or a tablet (`iPad Pro 11`) also gets
  the bar of the platform you chose, across the top of the wide image. Pick the
  devices you want it on, or put them in another call.
- **PNG files have an alpha channel** (every pixel opaque) when a bar was drawn:
  the browser encodes the canvas that way.
- **A capture too large to draw on** (the browser's canvas has a size limit) fails
  the run with "The image is too large to add a status bar (canvas limit)" and
  its size, instead of writing an empty file; lower `max-image-height` (only the
  first part gets the bar).
- **Mistakes fail the run.** An unknown platform, theme or mode, a time that is
  not `H:MM` or `HH:MM` up to `23:59`, a battery that is not a whole number from
  0 to 100 or a `status-bar-charging` that is not `true` or `false` stops the run
  before a browser is started, also with `status-bar: none`: a wrong screenshot
  is worse than a failed run.

It is a **mock**, drawn for you, and it does not claim to be the system's own:
there is no notch or dynamic island, one geometry per platform (the iOS bar is
the 47 pixel one of the notch era, a phone with a dynamic island has 54), the
signal is always full and the wifi too, and the glyphs use the system fonts of
the machine: `-apple-system` / `SF Pro` on iOS and Roboto on Android where they
exist, otherwise a plain sans-serif (the GitHub runners have no San Francisco, so
the clock is DejaVu Sans there and its shapes differ from a phone's). Nothing is
fetched and no extra dependency is installed: the bar is HTML and inline SVG
drawn in Chromium and combined with the screenshot there.

## PR comments

With `release-id` and a `pull_request` workflow the action uploads every
screenshot to the release and posts them to the pull request (see
[README.PR.md](README.PR.md) for the setup: the release, its id and the
permissions). The `comment-*` inputs decide how the comment looks and whether it
is posted at all.

**The release (`release-id`).** The images live as assets of a GitHub release
that you create once; the common pattern is a single, long-lived **pre-release**
that is never shipped, used by every pull request (create it with
`gh release create ci-screenshots --prerelease --latest=false`, read its id with
`gh api repos/OWNER/REPO/releases/tags/ci-screenshots --jq .id`). Each run adds
its files as new assets named `<ISO timestamp>-<file>` and never overwrites
older ones. A release holds at most **1000 assets** and a run adds one per
screenshot (9 for the Quick start), so prune old assets now and then; a
scheduled workflow is in [README.PR.md](README.PR.md#asset-names-and-the-limit-of-1000-assets),
and [README.ci.md](README.ci.md#pruning) shows the step this repository's CI uses.

**Default: closed accordions, one comment per tag that is updated in place.**
Each capture (a desktop size, a device, all parts of a tall page) is a
collapsed `<details>` section, so the pull request page stays short and does not
jump while the pictures load. The summary shows the name, the pixel size, the
number of parts and the file size. This is the real body of a comment of this
repository's CI, a tall page captured in 3 parts:

```markdown
<!-- screenshots-ci-action:tall -->
### Tall page

<details>
<summary><b>iPad Pro 11</b> · 1,668 × 40,552 px · 3 parts · 3.2 MB</summary>

- [part 1 of 3: open full size](https://github.com/Primajin/screenshots-ci-action/releases/download/ci-screenshots/2026-10-17T08.43.10.275Z-iPad_Pro_11-part1-4b74e9b.jpeg)
- [part 2 of 3: open full size](https://github.com/Primajin/screenshots-ci-action/releases/download/ci-screenshots/2026-10-17T08.43.10.275Z-iPad_Pro_11-part2-4b74e9b.jpeg)
- [part 3 of 3: open full size](https://github.com/Primajin/screenshots-ci-action/releases/download/ci-screenshots/2026-10-17T08.43.10.275Z-iPad_Pro_11-part3-4b74e9b.jpeg)

<img src="https://github.com/Primajin/screenshots-ci-action/releases/download/ci-screenshots/2026-10-17T08.43.10.275Z-iPad_Pro_11-part1-4b74e9b.jpeg" alt="iPad Pro 11, part 1 of 3" width="600"><br><img src="https://github.com/Primajin/screenshots-ci-action/releases/download/ci-screenshots/2026-10-17T08.43.10.275Z-iPad_Pro_11-part2-4b74e9b.jpeg" alt="iPad Pro 11, part 2 of 3" width="600"><br><img src="https://github.com/Primajin/screenshots-ci-action/releases/download/ci-screenshots/2026-10-17T08.43.10.275Z-iPad_Pro_11-part3-4b74e9b.jpeg" alt="iPad Pro 11, part 3 of 3" width="600">

</details>

<sub>Commit 698bebc · [workflow run](https://github.com/Primajin/screenshots-ci-action/actions/runs/39018348861)</sub>
```

This is how it looks on the pull request, closed as posted and with one
section opened (the images are the fixture page of this repository's CI):

![The posted comment: a headline and one closed section per capture with name, pixel size and file size](./asset/pr-comment-closed.jpg)
![The same comment with the Desktop 960 section opened: a link and the image](./asset/pr-comment-open.jpg)

A tall page is one section with its parts **stacked** inside (they read as one
continuous page), and `comment-layout: links` posts only a list of links:

![A Tall page comment: one closed section saying 3 parts](./asset/pr-comment-tall-parts.jpg)
![The Tall page section opened: the links of the parts and the top of part 1, which the other parts follow in one column](./asset/pr-comment-tall-parts-open.jpg)
![The seam between part 1 and part 2: the two parts have the same width and sit in one column, with a thin white line between them](./asset/pr-comment-tall-parts-seam.jpg)
![A links-only comment](./asset/pr-comment-links.jpg)

Every image carries a `width` of at most `comment-image-width` CSS pixels
(default 600) and, with the aspect ratio kept, a `height`, so the browser
reserves the space before the image arrives. GitHub rewrites an image whose
height attribute is above 2000: it cuts the height to 2000 and scales the width
down with it, so a tall part would turn into a narrow strip. Images that would be
taller than 2000 pixels at the display width (the parts of a tall page) therefore
get only the `width`; their height is known once they have loaded. The parts of
one capture always stack, one below the other in one column (a `<br>` between
them leaves a thin white line), and read as one continuous page.

**Squashed images in narrow windows.** GitHub's CSS caps an image at the width of
the comment column. In a very narrow window (a phone, a split screen) an image
that has both `width` and `height` can then be drawn squashed, because the height
stays fixed while the width shrinks. If you see that, set
`comment-image-height: none`: only the `width` is written, the images keep their
proportions, and the browser can only reserve the height after the image has
loaded, so the page may jump a little again. The default keeps both attributes,
because a page that does not jump is what the accordion is for.

```yaml
# the defaults: closed accordions, one accordion per capture
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://www.google.com/
    release-id: 63601424
  env:
    GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}

# the first accordion starts open
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://www.google.com/
    release-id: 63601424
    comment-open: first
  env:
    GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

Other options, each added to the `with:` block of a call like the ones above:

```yaml
    # everything in a single accordion, or one accordion per image
    comment-group-by: all     # or: none

    # images directly under a heading, no accordion (like v3 did)
    comment-layout: inline

    # only a list of links, no embedded images: the lightest comment
    comment-layout: links

    # no width and height on the images
    comment-image-width: 0
```

**Update in place.** The first line of the comment is a hidden marker,
`<!-- screenshots-ci-action:<comment-tag> -->`. On the next run the action lists the
comments of the pull request (all pages), finds the one that starts with that
marker and was written by `github-actions[bot]`, by the owner of a personal
access token, or by any other bot (the login of a GitHub App cannot be looked up
with its installation token, so its comments are recognised by being a bot's and
carrying the marker), and edits the newest such comment. That way a pull request
keeps one screenshot comment that follows every push. Nothing is found: a new
comment is created. A comment that was deleted in the meantime (404): a new one
is created. Any other failure of the edit (no permission, rate limit, server
error) is logged and nothing is posted, instead of adding a duplicate on every
run. `comment-mode: new` always posts a new comment, as v3 did.

**Several calls, several comments.** Every call of the action on one pull
request that should keep its own comment needs its own `comment-tag` (and
usually a `comment-headline`):

```yaml
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://staging.example.com/
    release-id: 63601424
    comment-tag: staging
    comment-headline: Staging
  env:
    GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://staging.example.com/pricing
    release-id: 63601424
    comment-tag: pricing
    comment-headline: Pricing page
  env:
    GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

Calls with the **same** tag must not run in parallel (two jobs of a matrix, or two
pushes in a row without a `concurrency` group): both can see no comment yet and
each creates one. Give parallel jobs different tags, or use a `concurrency`
group per pull request.

**Several calls, one comment: sections.** With `comment-section` the calls
share the comment of one `comment-tag` instead of each owning one. The comment
holds **one section per name**; a call replaces only its own section and leaves
the others exactly as they were, so three looks of one page (light, dark,
mobile) end up in a single comment:

```yaml
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://example.com/
    no-desktop: true
    sizes: 1440x900
    context-options: '{"colorScheme": "light"}'
    release-id: 63601424
    comment-tag: showcase
    comment-headline: Component showcase
    comment-section: Desktop · light theme
    comment-open: first
  env:
    GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
- uses: Primajin/screenshots-ci-action@v4
  with:
    url: https://example.com/
    no-desktop: true
    sizes: 1440x900
    context-options: '{"colorScheme": "dark"}'
    release-id: 63601424
    comment-tag: showcase
    comment-headline: Component showcase
    comment-section: Desktop · dark theme
  env:
    GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

- **What a section is.** The captures of the call as **one** `<details>` group
  titled with the section name (`comment-group-by` has no effect, it is warned
  about; `comment-layout` `inline` and `links` work). Around it two hidden marker
  lines, `<!-- screenshots-ci-action:<tag>:section:<slug> -->` and
  `<!-- /screenshots-ci-action:<tag>:section:<slug> -->`, tell the next call where
  the section is. The `<slug>` is the name in lower case with every run of other
  characters than letters and digits (of any language) turned into one dash, so
  `Desktop · light theme` is `desktop-light-theme` and `Desktop - Light theme` is
  the same section. The name is cut to 80 characters and the slug to 60, so two
  names that share their first 60 slug characters are **one** section. A name
  without a single letter or digit (`!!!`) **fails the run** before anything is
  captured: ignoring it would make the call own the whole comment and wipe the
  other sections.
- **Order and replacing.** A new section goes **after** the existing ones, a
  repeated call replaces its own section **where it is**: the order is the order of
  first insertion, not of the latest run. Everything of the other sections is
  left byte for byte as it was, including their image links.
- **The frame is shared.** The headline and the footer are those of the **latest
  call**; give the calls the same `comment-headline` and `comment-footer`.
  Anything in the earlier comment outside the sections is not kept. A comment
  that was posted without sections (the tag was used before) is replaced by the
  first call that has a section.
- **`comment-open`** counts within the call's own group, so `first` and `all`
  both open the section of that call. To open only one section of the
  comment, set `comment-open: first` on one call only.
- **Length.** Every call checks the merged comment against GitHub's limit
  (65,000 characters used here). If it is too long, **only this section**
  degrades: to links, then to a shortened list, then to a one line note; the
  other sections and their markers are never cut. If the other sections leave no
  room even for the note, nothing is posted (GitHub would answer 422): the run
  shows a `Comment is full` warning annotation that names the section ("shorten
  the other sections or use a different comment-tag"), the images are still
  uploaded to the release, and the step stays green.
- **`comment-mode: new`** cannot merge into an earlier comment: the section is
  ignored with a warning and a whole new comment is posted. That comment starts
  with the same tag marker line, so a later call with `comment-mode: update` finds
  the **newest** comment of the tag, that one, merges its section into it and
  drops what is not in a section.
- **Edited by hand.** The markers must stay as they are. A section whose end
  marker is missing is dropped, and when a slug appears twice (a copied section)
  the first is kept and the second disappears with the next call.
- **Limits.** Calls with the same tag must run **one after the other** (several
  steps of one job are safe). The merge reads the comment and writes it back, so
  **parallel calls (jobs of a matrix, two jobs)** can lose each other's updates:
  both read the same comment and the second write wins. Use a `concurrency`
  group per pull request, or one tag per job. Nothing removes a section: a
  variant that you drop from the workflow **stays in the comment as a stale
  section** until the comment is deleted (the next call creates it again).

**Not posting.** `comment: false` still uploads the screenshots to the release
(when `release-id` is set) and logs their URLs, but posts nothing; the files in
`screenshots/` can go to a workflow artifact as before. The upload then also
happens outside pull request events (for example on `push`), which it never did
before, because without a comment there is no pull request to wait for. With a
comment but without `release-id` nothing is uploaded or posted, and the log says
so.

**Footer.** The footer names the commit under review, which is the head commit
of the pull request. The file names of the screenshots end with the short
`GITHUB_SHA` instead, which on `pull_request` events is the merge commit of the
pull request, so the two shas differ.

**Limits and mistakes.** A comment that would exceed GitHub's 65,536 character
limit is posted with the `links` layout and a warning; if even the links are too
long the list is cut with "…and N more". An unknown value for an enum input
(`comment-layout`, `comment-open`, `comment-group-by`, `comment-image-height`,
`comment-mode`), for a switch (`comment`, `comment-footer`: use `true` or `false`)
or an invalid `comment-image-width` is logged as a warning and the default is
used. Characters of `comment-tag` other than letters, digits (of any language),
space, dot, dash and underscore are replaced with `-`, with a warning.

## Capturing a page like aktion does

[asfand-dev/aktion](https://github.com/asfand-dev/aktion) took the screenshots of
its component showcase with a script of its own: three looks of one tall page
(desktop light, desktop dark, mobile) in **one** pull request comment, the page
grown to its full height so that an embedded map renders, and the errors of the
page as a warning. Five inputs of this action do the same:

| What the script did | Input |
| --- | --- |
| a 1440 × 900 viewport at scale 1, a 390 × 844 phone | [`sizes`](#custom-sizes): `1440x900`, `390x844:mobile` |
| dark theme, reduced motion | [`context-options`](#context-options): `{"colorScheme": "dark", "reducedMotion": "reduce"}` |
| grow the viewport to the page, then take clips | [`full-page-strategy: grow-viewport`](#tall-pages) |
| one comment, one section per look | [`comment-section`](#pr-comments) |
| errors of the page and "never signalled ready" as a warning | [`report-page-problems`](#page-problems) with `wait-for-selector` |

```yaml
name: Screenshots
on:
  pull_request:
    types: [ opened, synchronize, reopened ]

permissions:
  contents: write       # upload the images to a release
  pull-requests: write  # post and edit the comment

concurrency:
  group: screenshots-${{ github.event.number }}
  cancel-in-progress: true

jobs:
  screenshots:
    runs-on: ubuntu-latest
    env:
      GITHUB_TOKEN: ${{ github.token }}
      PAGE: https://example.github.io/app/pr-preview/pr-${{ github.event.number }}/showcase.html
    steps:
    - name: Find the release the images are uploaded to
      id: release
      run: echo "id=$(gh api "repos/$GITHUB_REPOSITORY/releases/tags/image-holder" --jq .id)" >> "$GITHUB_OUTPUT"
      env:
        GH_TOKEN: ${{ github.token }}

    # Calls with the same comment-tag run one after the other, so the sections
    # merge into one comment
    - name: Desktop, light theme
      uses: Primajin/screenshots-ci-action@v4
      with:
        url: ${{ env.PAGE }}?theme=light&capture=1
        no-desktop: true
        sizes: 1440x900
        context-options: '{"colorScheme": "light", "reducedMotion": "reduce"}'
        full-page: true
        full-page-strategy: grow-viewport
        wait-until: load
        wait-for-selector: 'html[data-showcase="ready"]'
        wait-for-selector-timeout: 45000
        report-page-problems: true
        release-id: ${{ steps.release.outputs.id }}
        comment-tag: showcase
        comment-headline: Component showcase
        comment-section: Desktop · light theme
        comment-open: first

    - name: Desktop, dark theme
      uses: Primajin/screenshots-ci-action@v4
      with:
        url: ${{ env.PAGE }}?theme=dark&capture=1
        no-desktop: true
        sizes: 1440x900
        context-options: '{"colorScheme": "dark", "reducedMotion": "reduce"}'
        full-page: true
        full-page-strategy: grow-viewport
        wait-until: load
        wait-for-selector: 'html[data-showcase="ready"]'
        wait-for-selector-timeout: 45000
        report-page-problems: true
        release-id: ${{ steps.release.outputs.id }}
        comment-tag: showcase
        comment-headline: Component showcase
        comment-section: Desktop · dark theme

    - name: Mobile, light theme
      uses: Primajin/screenshots-ci-action@v4
      with:
        url: ${{ env.PAGE }}?theme=light&capture=1
        no-desktop: true
        sizes: 390x844:mobile
        context-options: '{"colorScheme": "light", "reducedMotion": "reduce"}'
        full-page: true
        full-page-strategy: grow-viewport
        wait-until: load
        wait-for-selector: 'html[data-showcase="ready"]'
        wait-for-selector-timeout: 45000
        report-page-problems: true
        release-id: ${{ steps.release.outputs.id }}
        comment-tag: showcase
        comment-headline: Component showcase
        comment-section: Mobile · light theme
```

How it differs from the script, on purpose or not:

- The comment has the headline and a footer with the commit and the run, not
  a paragraph of your own text; the sections are named by `comment-section`.
- Only the first call has `comment-open: first`: with several calls each `first`
  would open its own section.
- A section of a look that you remove from the workflow stays in the comment
  until the comment is deleted; the calls must run one after the other (steps of
  one job do), see [PR comments](#pr-comments).
- The script waited for the page to signal that it was ready and then logged
  when it was not; here the wait for the selector times out after 45 seconds
  and the screenshot is taken anyway, with `report-page-problems` showing
  `never reached html[data-showcase="ready"]` and the page's errors in the
  comment and in the annotations of the run.
- The script switched off CSS animations and the text caret for the capture
  (`animations: disabled`); `reducedMotion` asks the page to, which a page that
  honours `prefers-reduced-motion` does.
- Images are JPEGs from the action's own Chromium (not the system Chrome), taken
  at scale 1 and split into parts of at most 16000 pixels
  (`max-image-height`), like the script did.

## Examples

Every example is a complete workflow. More are in the guides above.

### Example 1: desktop and a few devices, as an artifact

```yaml
name: screenshots ci actions
on:
  push:
    branches:
    - main # Trigger the workflow when something is pushed to main

permissions:
  contents: read

jobs:
  screenshots:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v7
    - name: screenshots-ci-action
      uses: Primajin/screenshots-ci-action@v4
      with:
        url: https://github.com
        devices: iPhone 6,iPhone 6 landscape,Nexus 7,iPad Pro 11,Galaxy S III landscape,iPad Pro 11 landscape
    - uses: actions/upload-artifact@v7 # Upload the screenshots to the Actions Artifacts
      with:
        path: screenshots
        name: Download-screenshots
```

To add the workflow: create `.github/workflows/screenshots-workflow.yml` (any
`.yml` or `.yaml` name) in your repository and commit it, see
[Workflow syntax](https://docs.github.com/en/actions/writing-workflows).

### Example 2: iPhone 6 only, without desktop

```yaml
name: screenshots ci actions
on:
  push:
    branches:
    - main

permissions:
  contents: read

jobs:
  screenshots:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v7
    - name: screenshots-ci-action
      uses: Primajin/screenshots-ci-action@v4
      with:
        url: https://github.com
        devices: iPhone 6,iPhone 6 landscape
        no-desktop: true
    - uses: actions/upload-artifact@v7
      with:
        path: screenshots
        name: Download-screenshots
```

### Example 3: two URLs in one job

- URL 1: https://www.facebook.com/ (desktop)
- URL 2: https://m.facebook.com/ (mobile, iPhone 6)

```yaml
name: screenshots ci actions
on:
  push:
    branches:
    - main

permissions:
  contents: read

jobs:
  screenshots:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v7
    - name: screenshots-desktop-facebook
      uses: Primajin/screenshots-ci-action@v4
      with:
        url: https://www.facebook.com/
    - uses: actions/upload-artifact@v7
      with:
        path: screenshots
        name: Download-desktop-screenshots # URL 1
    - run: rm ./screenshots/* # Remove the files of URL 1, upload-artifact takes the whole directory

    - name: screenshots-mobile-facebook
      uses: Primajin/screenshots-ci-action@v4
      with:
        url: https://m.facebook.com/
        devices: iPhone 6,iPhone 6 landscape
        no-desktop: true
    - uses: actions/upload-artifact@v7
      with:
        path: screenshots
        name: Download-mobile-screenshots # URL 2
```

### Example 4: a pull request comment

See [README.PR.md](README.PR.md) for the release and its id.

```yaml
name: screenshots ci actions
on:
  pull_request:
    types: [ opened, synchronize, reopened ]

permissions:
  contents: write
  pull-requests: write

jobs:
  screenshots:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v7
    - uses: Primajin/screenshots-ci-action@v4
      with:
        url: https://www.google.com/
        devices: iPhone 13
        release-id: 63601424
      env:
        GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

### More guides

- [Post screenshots into a **PR comment**](README.PR.md)
- [Integration with **Telegram**](README.Telegram.md)
- [**Vercel** preview deployments](README.Vercel.md)
- [**Netlify** preview deployments](README.Netlify.md)
- [Run the workflow by hand](README.workflow-dispatch.md)
- [Log in or set up the page first (pre-script)](README.pre-script.md)
- [Wait for an element](README.wait-for-selector.md)

## Download screenshots

The screenshots of a run are in the **Artifacts** section at the bottom of the
run's summary page (here one artifact per scenario of this repository's CI).
Click an artifact name to download it as a zip file; the zip contains the image
files of `screenshots/`.

![The Artifacts section of a workflow run: a list of artifacts with name, size and digest](./asset/run-artifacts.jpg)

## Telegram

![The screenshots in a Telegram chat](./asset/telegram4.jpg)

## Desktop sizes

Unless `no-desktop` is `true`, the page is captured at all of these viewport
sizes (device scale factor 1), one image per size:

- width: 540px, height: 405px
- width: 600px, height: 450px
- width: 720px, height: 540px
- width: 960px, height: 720px
- width: 1140px, height: 640px
- width: 1280px, height: 720px
- width: 1920px, height: 1080px

### Supported mobile devices

The `devices` input accepts any name from
[Playwright's device list](https://github.com/microsoft/playwright/blob/main/packages/isomorphic/deviceDescriptorsSource.json)
(`playwright.devices`). Pass the base name for portrait, or append
` landscape` for the landscape orientation (e.g. `iPad Pro 11 landscape`).
Separate several devices with a comma. Names are matched exactly; a name that
only differs in case is accepted. The list is kept current by upgrading
Playwright.

An **unknown device name fails the run** and the error lists close matches
("did you mean ...") together with the link above.

<details>
<summary>Base devices known to Playwright (as of Playwright 1.64; append ` landscape` for the landscape variant)</summary>

`Blackberry PlayBook`
`BlackBerry Z30`
`Galaxy Note 3`
`Galaxy Note II`
`Galaxy S III`
`Galaxy S5`
`Galaxy S8`
`Galaxy S9+`
`Galaxy S24`
`Galaxy A55`
`Galaxy Tab S4`
`Galaxy Tab S9`
`Galaxy Z Fold 6`
`Galaxy Z Fold 6 Cover`
`Galaxy Z Fold 7`
`Galaxy Z Fold 7 Cover`
`Galaxy Z Flip 6`
`Galaxy Z Flip 6 Cover`
`Galaxy Z Flip 7`
`Galaxy Z Flip 7 Cover`
`iPad (gen 5)`
`iPad (gen 6)`
`iPad (gen 7)`
`iPad (gen 11)`
`iPad Mini`
`iPad Pro 11`
`iPhone 6`
`iPhone 6 Plus`
`iPhone 7`
`iPhone 7 Plus`
`iPhone 8`
`iPhone 8 Plus`
`iPhone SE`
`iPhone SE (3rd gen)`
`iPhone X`
`iPhone XR`
`iPhone 11`
`iPhone 11 Pro`
`iPhone 11 Pro Max`
`iPhone 12`
`iPhone 12 Pro`
`iPhone 12 Pro Max`
`iPhone 12 Mini`
`iPhone 13`
`iPhone 13 Pro`
`iPhone 13 Pro Max`
`iPhone 13 Mini`
`iPhone 14`
`iPhone 14 Plus`
`iPhone 14 Pro`
`iPhone 14 Pro Max`
`iPhone 15`
`iPhone 15 Plus`
`iPhone 15 Pro`
`iPhone 15 Pro Max`
`iPhone 16`
`iPhone 16 Plus`
`iPhone 16 Pro`
`iPhone 16 Pro Max`
`iPhone 16e`
`iPhone 17`
`iPhone Air`
`iPhone 17 Pro`
`iPhone 17 Pro Max`
`iPhone 17e`
`Kindle Fire HDX`
`LG Optimus L70`
`Microsoft Lumia 550`
`Microsoft Lumia 950`
`Nexus 10`
`Nexus 4`
`Nexus 5`
`Nexus 5X`
`Nexus 6`
`Nexus 6P`
`Nexus 7`
`Nokia Lumia 520`
`Nokia N9`
`Pixel 2`
`Pixel 2 XL`
`Pixel 3`
`Pixel 4`
`Pixel 4a (5G)`
`Pixel 5`
`Pixel 6`
`Pixel 6 Pro`
`Pixel 6a`
`Pixel 7`
`Pixel 7 Pro`
`Pixel 7a`
`Pixel 8`
`Pixel 8 Pro`
`Pixel 8a`
`Pixel 9`
`Pixel 9 Pro`
`Pixel 9 Pro XL`
`Pixel 10`
`Pixel 10 Pro`
`Pixel 10 Pro XL`
`Moto G4`
`Desktop Chrome HiDPI`
`Desktop Edge HiDPI`
`Desktop Firefox HiDPI`
`Desktop Safari`
`Desktop Chrome`
`Desktop Edge`
`Desktop Firefox`

The `Desktop ...` entries are desktop browser profiles. The action always
renders with Chromium, so the Firefox and Safari ones only change the
viewport, user agent and scale factor.

</details>

## Migrating from v3

v4 replaces Puppeteer with Playwright. Outputs are the same kind of files, but
six things can change in an existing workflow. What v4 adds on top is in
[What v4 does that v3 could not](#what-v4-does-that-v3-could-not).

1. **Input names are now kebab-case**, matching the GitHub Actions convention.
   The old camelCase names are **not** accepted any more; GitHub only prints an
   `Unexpected input(s)` warning for them and the values are silently ignored,
   so rename them in your workflow. `url`, `devices` and `type` are unchanged.

   | v3 input | v4 input |
   | --- | --- |
   | `noDesktop` | `no-desktop` |
   | `fullPage` | `full-page` |
   | `noCommitHashFileName` | `no-commit-hash-file-name` |
   | `waitUntil` | `wait-until` |
   | `waitForSelector` | `wait-for-selector` |
   | `waitForSelectorHidden` | `wait-for-selector-hidden` |
   | `waitForSelectorVisible` | `wait-for-selector-visible` |
   | `waitForSelectorTimeout` | `wait-for-selector-timeout` |
   | `releaseId` | `release-id` |
   | `preScriptPath` | `pre-script-path` |
   | `preScriptTimeout` | `pre-script-timeout` |

   (`preScriptPath` and `preScriptTimeout` were added after v3; they only
   exist in the kebab-case form in any released version.)
2. **Device names** now come from Playwright's list (see the table below). An
   unknown name now **fails the run** with "did you mean" suggestions instead
   of being logged and skipped.
3. **`wait-until`**: `networkidle0` and `networkidle2` are still accepted but
   both map to Playwright's single `networkidle`. The default is now
   `networkidle`. `commit` is new. Playwright's `networkidle` waits for **no**
   network connection for 500 ms, whereas `networkidle2` allowed up to two. A page
   that settled under `networkidle2` but keeps one or two connections open (long
   polling, websockets, analytics beacons) may now never settle: the navigation
   hits its 30 second timeout, and a navigation timeout **fails the run**. Switch
   such pages to `wait-until: load` or `domcontentloaded` (add `wait-for-selector`
   if you need a specific element).
4. **Composite action**: the action installs its own dependencies and Chromium
   (`npx playwright install --with-deps chromium`) instead of running a bundled
   `dist/` on the Node runtime. You no longer need a Chrome/puppeteer install
   step (e.g. `mujo-code/puppeteer-headful`) in your workflow, and
   `PUPPETEER_EXECUTABLE_PATH` / `CHROME_BIN` are no longer honoured.
5. **The PR comment is updated in place** (behaviour change). v3 posted a new
   comment with plain `<img>` tags for every push. v4 keeps one comment per
   `comment-tag` and edits it on the next push, with a closed `<details>` section
   per capture. To get close to the v3 comment use `comment-mode: new`,
   `comment-layout: inline`, `comment-image-width: 0` and `comment-footer: false`
   (the headline and the hidden marker line remain, and the headings show a
   readable name instead of the asset name); see
   [PR comments](#pr-comments). Several calls of the action on one pull request
   now need different `comment-tag`s, or they overwrite each other's comment.
6. **Tall full page captures are split into parts (breaking for name based
   consumers).** `full-page: true` now first scrolls through the page
   (`scroll-before-capture`, on by default), and a page taller than
   `max-image-height` (default `16000` output pixels) is written as
   `<name>-part1-<sha>.jpeg`, `-part2`, ... instead of one `<name>-<sha>.jpeg`.
   Anything that matches the old single file by name (a script, an artifact
   path, an upload step) finds nothing for tall pages. The files that fit keep
   their name. Details: [Tall pages](#tall-pages).

Also new: `wait-for-selector-timeout: 0` now really disables the timeout (it used
to fall back to 30 seconds) and `release-id` is a declared input.

### Migrating device names from the Puppeteer based versions (v3 and earlier)

Playwright's list differs from Puppeteer's `KnownDevices`. All other devices of
the v3 list exist in Playwright's list under the same name (checked against
Playwright 1.64):

| Puppeteer name (removed) | Use instead |
| ------------- | ------------- |
| `iPad` | `iPad (gen 5)`, `iPad (gen 6)`, `iPad (gen 7)` or `iPad (gen 11)` |
| `iPad Pro` | `iPad Pro 11` |
| `iPhone 4`, `iPhone 5` | no equivalent, closest is `iPhone 6` |
| `JioPhone 2` | no equivalent |

Playwright additionally knows many newer devices (iPhone 16/17 family, Pixel
6-10, Galaxy S24, Galaxy Z Fold/Flip, ...) and the `Desktop Chrome`,
`Desktop Edge`, `Desktop Firefox` and `Desktop Safari` profiles. Names that
exist in both lists (for example `iPhone 13`, `Pixel 5`, `Galaxy S III`) keep
working, but their emulated viewport/user agent may differ slightly between
Puppeteer's and Playwright's data. Each device is rendered in its own browser
context.

## Development

The action is plain ES modules on Node 24 or newer, linted with [xo](https://github.com/xojs/xo)
and tested with [Vitest](https://vitest.dev/).

```bash
npm ci
npm run lint        # xo (npm run lint:fix to auto-fix)
npm test            # unit tests (vitest run), no browser or network needed
npm run coverage    # unit tests with coverage
```

- **Layout.** `action.yml` is a composite action: it installs the npm
  dependencies and Chromium, then runs `index.js`. `capture.js` (scrolling,
  tall pages), `comment.js`, `comment-options.js` and `pr-comment.js` (the PR
  comment), `telegram.js`, `pre-script.js`, `image-size.js` and `utils.js` hold
  the rest; every module has a `*.test.js` next to it.
- **Scenarios.** Every option has a self-test: a reusable workflow
  `.github/workflows/_pass_<scenario>.yml` (or `_fail_...`) that runs the action
  against a local fixture site and asserts on the images. They run on every pull
  request. See [README.ci.md](README.ci.md) for the list, how to add one and
  **how to run the action on your own machine with Playwright**.
- **Commits and releases.** Pull request titles follow
  [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`,
  `docs:`, `feat!:` for a breaking change);
  [release-please](https://github.com/googleapis/release-please) turns them into
  the changelog and the version, and moves the major tag (`v4`) after a release.
- **Changing an input** means changing `action.yml`, the matching env line in its
  `Take screenshots` step, `index.js`, and the Inputs tables above in the same
  pull request.

## Result examples

### desktop (600x450)
![desktop 600x450](./asset/desktopPage600x450-9890851.png)

### desktop (960x720)
![desktop 960x720](./asset/desktopPage960x720-9890851.png)

### desktop (1140x640)
![desktop 1140x640](./asset/desktopPage1140x640-9890851.png)

### desktop (1920x1080)
![desktop 1920x1080](./asset/desktopPage1920x1080-9890851.png)

### mobile (iPhone_6_landscape)
![iPhone 6 landscape](./asset/iPhone_6_landscape-9890851.png)

### mobile (iPhone_6)
![iPhone 6](./asset/iPhone_6-9890851.png)

### mobile (Nexus_7)
![Nexus 7](./asset/Nexus_7-9890851.png)

### mobile (iPhone_6, full-page)
github.com is 27,560 px tall on an iPhone 6 (2x), above the 16,000 px limit of
one image, so the capture is two parts (`iPhone_6-part1-9890851.jpeg` and
`iPhone_6-part2-9890851.jpeg`), shown here side by side (see
[Tall pages](#tall-pages)):

<p align="center">
  <img width="240" align="top" src="asset/iPhone_6-part1-9890851.jpeg" alt="iPhone 6, part 1 of 2" />
  <img width="240" align="top" src="asset/iPhone_6-part2-9890851.jpeg" alt="iPhone 6, part 2 of 2" />
</p>
