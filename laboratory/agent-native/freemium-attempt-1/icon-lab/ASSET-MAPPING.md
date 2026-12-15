# Applied Chrome artwork

- Toolbar/pinned extension action: `tray-new.png` → `redown-mini/src/icons/toolbar-{16,32,48,128}.png`.
- Chrome general extension icon (including browser-managed side-panel icon where Chrome uses it): `sidepanel-new.png` → `icons/extension-{16,32,48,128}.png`.
- Internal Shelf header: existing `icon.png`, unchanged.

Original 1254×1254 RGBA PNGs remain unchanged. Derivatives use area-weighted RGBA downsampling with alpha premultiplication and retain the entire original canvas; no generated artwork or crop. PNGs decoded and dimensions checked before writing. Only manifest icon paths changed; browser-native icon surface and cache refresh require an installed Chrome check. No OS tray/taskbar integration is introduced.
