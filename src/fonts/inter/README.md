# Inter 600, for the shared upload pill

The upload pill (`src/UploadPill.tsx`) writes its words in Inter, weight 600 (the typeface and weight of the upload animation video I was given, my request, 2026-12-28). Inter is under the SIL Open Font License (OFL.txt here). The file is the Latin cut of weight 600, 24 KB, as it comes in the `@fontsource/inter` package.

The content security policy lets fonts come only from the app itself, so each app serves it from its own `public/fonts/inter/` folder, the way it serves its other fonts:

    inter-latin-600-normal.woff2
    OFL.txt

Each app has a test that its copies are byte for byte these files (they reach the app inside `node_modules/dsp-shared/src/fonts/inter/`), so a font is changed here once and copied three times, never edited in one app. If the file is missing the pill still works, in the app's own heading font.
