# NovaStore: plain HTML/CSS/JS vs HTMA

One sample shop page, built twice. Layout results were measured in headless Chromium at 6 screen sizes: 390×844, 768×1024, 1440×900, 844×390, 1024×768 and 1920×1080. They were re-measured on 2026-12-24.

HTMA has two formats. The `module` format describes the layout by hand. The `app` format fills in ready-made templates.

| | Plain HTML/CSS/JS | HTMA `module` | HTMA `app` |
| --- | ---: | ---: | ---: |
| Source you write | 21.0 KB | 20.2 KB | 2.3 KB |
| Code sent to the browser | 21.0 KB | 59.3 KB | 53.2 KB |
| Sizes with sideways scrolling | 0 of 6 | 0 of 6 | 0 of 6 |
| Touch targets under 44×44 px, added up over 4 touch sizes | 100 | 0 | 0 |
| Sizes where the last product row is uneven | 3 of 6 | 0 of 6 | 0 of 6 |
| Landmarks found (header, nav, main, footer) | 4 of 4 | 2 of 4 | 4 of 4 |
| Working cart, search and filters | Yes | No | Yes |

## How to read this

- **The small `app` source comes from templates.** The compiler supplies the layout, styles and cart code. It only works for page types and sections the templates support. Written by hand in the `module` format, the source is about the same size as plain HTML.
- **HTMA sends more code to the browser,** about 2.5 to 3 times as much here.
- **The touch target and grid results are real, but the comparison is small.** It is one page, and both versions were made for this project. The plain version did not aim for 44 px targets, and a few lines of CSS would add them.
- **The results apply to this content only.** With a long brand name, the `app` version pushes its cart button off a phone screen.
- **The compiler does not check layout for `app` files.** It only calculates text and button contrast. Earlier versions of this page said "9/9 PASS", but most of those checks were fixed text, not measurements. They have been removed.

## Reproduce

```
node htma/cli.mjs build examples/novastore.app.htma --out out/app
node comparison/audit-compare.mjs out/app examples/novastore.app.htma

node htma/cli.mjs build comparison/htma/novastore.htma --out out/module
node comparison/audit-compare.mjs out/module comparison/htma/novastore.htma
```

Each audit overwrites [report.json](report.json), which holds the raw results of the last run.
