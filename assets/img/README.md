# Illustration assets

The two illustrations in the Claude Design project could not be imported:

- `uploads/pasted-1787644381616-0.png`  (635×899, mobile moon-frame background)
- `uploads/img_v3_0214h_f9d255dd-…-chu.png` (1480×996, rabbits / pampas scene)

`DesignSync.get_file` caps responses at 256 KiB, so both came back truncated at
exactly 196608 bytes with no PNG `IEND` chunk — unusable.

Until the real files are dropped in here, the night sky, moon, hills, pampas
grass and rabbits are all drawn in CSS/SVG (see `assets/css/scene.css` and the
`<svg>` blocks in the pages). To swap in the real artwork later:

1. Save the exports as `assets/img/moon-bg.png` and `assets/img/rabbits.png`.
2. Set `--img-moon-bg` / `--img-rabbits` in `assets/css/tokens.css`
   (they default to `none`; `scene.css` falls back to the CSS scene when unset).
