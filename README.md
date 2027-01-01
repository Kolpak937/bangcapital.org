# bangcapital.org

One-page website of BANG Capital Kft. Static files served by GitHub Pages, with no runtime dependencies, cookies or analytics.

| Path | What it is |
| --- | --- |
| `index.html` | All text and SEO data |
| `src/style.css` | Layout and both colour themes |
| `src/main.js` | Theme switch, scrolling story, phone menu |
| `src/glass.js` | The bent rim of the glass menu (Chromium only) |
| `src/field.js` | The 3D sliver field (plain WebGL2) |
| `assets/` | Built files that the page loads |
| `approach/`, `contact/` and similar | Redirects from the old WordPress addresses |

## Build

Edit files in `src/`, then:

```sh
npx esbuild src/main.js --bundle --minify --format=esm --target=es2022 --outfile=assets/app.js
npx esbuild src/style.css --minify --target=safari15,chrome100 --outfile=/tmp/style.css
(sed -n '1,2p' assets/style.css; cat /tmp/style.css) > assets/style.new && mv assets/style.new assets/style.css
```

The first two lines of `assets/style.css` hold the embedded font and must stay.

Font: Manrope, SIL Open Font License 1.1, see `assets/OFL.txt`.
