# Asset inventory

Generated 2026-12-26 from the current `reawake/` tree. The full per-file list is in `ASSETS.csv`.

## Uploaded in this batch

Six small PNG icons/images, total 512,654 bytes:

- `assets/android-icon-background.png` — 17,549 bytes — `fb139c2dee362ebf2070e23b96da6fc0d43f8492de38b8af1fd7223e19b5861d`
- `assets/android-icon-foreground.png` — 78,796 bytes — `9e3d0315a33c6799de601dd34cd8bf8cc3a8d16f3bf75592baec2ceb7240b391`
- `assets/android-icon-monochrome.png` — 4,140 bytes — `6371fc2c12e33ad2215a86c281db3d682a81bebe7c957a842c13b8bf00cceb83`
- `assets/favicon.png` — 1,129 bytes — `a4e030697a7571b3e95d31860e4da55d2f98e5e861e2b55e414f45a8556828ba`
- `assets/icon.png` — 393,493 bytes — `119462bb78eb240a65c869fc067ee599639b3cb5a41953f25c07b17d2a8c7e0f`
- `assets/splash-icon.png` — 17,547 bytes — `5f4c0a732b6325bf4071d9124d2ae67e037cb24fcc9c482ef82bea742109a3b8`

## Not uploaded yet: audio

- **95 WAV files** under `assets/sounds/`, total 28,151,500 bytes.
- **95 OGG files** under `modules/restuder-alarm/android/src/main/res/raw/`, total 2,954,560 bytes.
- These are excluded from the upload because of size. Their sizes and SHA-256 values are in `ASSETS.csv`.

## Regeneration

- **All 95 WAV files are regenerable.** Their ids exactly match the four generator scripts:
  - `node scripts/make-sounds.mjs`
  - `node scripts/make-music.mjs`
  - `python3 scripts/make_sounds.py`
  - `python3 scripts/make_more_sounds.py`
  The per-file mapping is in the `regeneration` column of `ASSETS.csv`.
- **All 95 OGG files are regenerable from the WAV set.** The two Python scripts copy every WAV to a lower-case OGG raw resource with `ffmpeg` when it is available. `ffmpeg` is required; it is not a Node dependency.
- **The six PNG files are not script-generated.** No generator exists in this project. Preserve the originals. Some are referenced directly by `app.json`.

## Integrity

`ASSETS.csv` lists path, byte size, SHA-256, upload inclusion and regeneration method for all 196 asset/native-audio files. It includes files not uploaded here so the next transfer can be checked.
