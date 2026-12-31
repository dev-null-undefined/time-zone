# Next midnight of the New Year

A countdown to every midnight of New Year's Eve, one place after another: <https://ny.dev-null.me>

- `#with=Tokyo-JP~London-GB` keeps friends' cities (up to four)
- `#say=Happy%20New%20Year` writes it in the sky, when the page opens and at the visitor's own midnight
- `#toast=…` keeps whose toast each midnight is (made by the Party button)
- `?at=2026-12-31T22:59:54Z` shows the page as it is at another moment

It is plain HTML, CSS and JavaScript with nothing to build: open `index.html`.

Each December, `tools/build-data.py` renews `data.js`, because countries change their clocks. After a change to
`greetings.js`, run `tools/build-fonts.py`, which cuts out the letters it needs.

## Sources

- When each clock reaches midnight: the [IANA time zone database](https://www.iana.org/time-zones)
- Which clock a city is on, and the globe's borders: [timezone-boundary-builder](https://github.com/evansiroky/timezone-boundary-builder), © OpenStreetMap contributors, ODbL
- Coasts, cities and populations: [Natural Earth](https://www.naturalearthdata.com), scaled to the UN's world population. How many people are in the New Year is an estimate.
- Fonts: Anybody, Hanken Grotesk and Noto Sans, under the [SIL Open Font License](fonts/OFL.txt)
