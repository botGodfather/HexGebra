# HexGebra

HexGebra is an offline GeoGebra Classic (Norwegian) with a sidebar for Matte 1P del 2 tasks.

**Personal use only.** Not for sale and not for distribution.

## Build

```
npm install
npm run dist
```

The Windows exe ends up in `dist/`: the portable `HexGebra-*-portable.exe`, and the unpacked app in `dist/win-unpacked/HexGebra.exe`.

GeoGebra is downloaded at build time (`vendor/geogebra/`, not part of this repository) and is used under GeoGebra's non-commercial license.
