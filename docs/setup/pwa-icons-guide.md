# SIGURA PWA icons

The active [manifest](../../public/manifest.json) defines installation assets and [DESIGN](../../DESIGN.md) defines visual identity. Do not replace the incumbent brand with a placeholder logo.

## Assets

Purpose `any` PNGs in `public/` use `icon-SIZExSIZE.png` at 72, 96, 128, 144, 152, 192, 384 and 512 pixels. Maskable assets are `icon-maskable-192x192.png` and `icon-maskable-512x512.png`. Export approved SIGURA source artwork at those sizes and preserve the maskable safe area.

## Change process

1. Check paths against the manifest and existing assets.
2. Derive sizes from an adequately resolved source, preserving the incumbent navy/amber identity and appropriate transparency.
3. Inspect any/maskable icons on test devices and both themes.
4. Check the manifest, service-worker registration/cache and install on a production build over test HTTPS. Development disables next-pwa and is not install evidence.
5. Review manifest color changes separately. Current `theme_color` `#FE6D00` differs from the CSS amber token; this document records the drift without changing assets.

## References

[README](../../README.md), [DESIGN](../../DESIGN.md), [local HTTPS](https-setup.md), [development](../development.md).
