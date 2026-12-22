# External verification notes

The samples below used development-mode public services and synthetic coordinates. No dispatch integration was contacted. Measurements from distinct requests are kept separate. The public providers can change responses or be unavailable.

## Earlier independent comparison

A direct Open-Meteo forecast call and the app returned the same values at the rounded request cell 20.30, 85.82. The valid time was 18:15 UTC, with 20 °C, 0 mm over 900 seconds, and wind at 1.8 km/h. The application expressed the interval as 15 minutes. The response included three daily forecasts and grid elevation of 54 m. An initial attempt returned 502 after approximately 23.6 seconds. A retry succeeded in 11,422 ms. The five GloFAS model values were 1.39, 1.32, 1.26, 1.22 and 1.18 m³/s. The day-to-day change was −0.06 m³/s.

A reviewer recorded three OSRM source and destination pairs returning distinct alternatives of 4,207.9 / 4,216.3 m, 8,621.1 / 7,616.1 m, and 3,445.4 / 3,874.6 m. These are observation notes. The earlier raw payloads and full coordinate pairs were not retained. Repeatable browser evidence follows.

## Final app runs

- [Integrated log](final-browser.log) and [browser test](../../e2e/intelligence.spec.ts) cover direct endpoint selection, line drawing, model disclosure, returned grid point, change, repeated retrieval and offline weather. The forecast UI used 20.2961, 85.8245 rounded to two decimals by the API. The later GloFAS grid was 20.275002, 85.82501 and the displayed change was −0.04 m³/s. The first combined request took 2,417.63 ms at the server. The two warm requests took 5.75 and 4.45 ms. No live flood-depth inference was attempted.
- [Extended log](extended.log) and [browser test](../../e2e/extended.spec.ts) cover a route from 20.31, 85.84 to 20.2961, 85.8245. The first and recalculated distances were both 3,111.6 m with distinct retrieval timestamps. Changing the start longitude to 85.85 returned 5,767.4 and 8,073.6 m.
- [Model measurements](perf.log) contain genuine CPU inference on the upstream dog photograph and a blank JPEG. [Build log](clean-build.log) records the verified YOLOX Nano download. The main browser run also made two successful image requests and rejected a corrupted upload with 415.
- [Provider conditions](../PROVIDERS.md) document data sharing, limitations, model identity and licensing. Failure fixtures in the Python suite exercise error paths only.
