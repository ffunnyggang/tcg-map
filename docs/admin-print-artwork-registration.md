# Admin print artwork registration

The default for a new Christmas illustration is a **trim-only** source at
**63.5 × 88.5 mm**. Match the full source to that trim rectangle, without a
cover zoom or crop. The printable image footprint remains **68 × 93 mm**.
Generate the missing rim outside the source only. The compact trim has
**2.25 mm** bleed on every side; the standard **64 × 89 mm** trim still has
**2 mm** bleed inside the same 68 × 93 mm artwork.

For a source with real overscan, first verify its authored trim rectangle
from the source/project, then specify it in source pixels. Use its existing
artwork outside that rectangle before generating any missing rim. Do not
infer the bleed or trim from the raster aspect ratio. In particular, the
04 Christmas overscan option uses the verified central 874 × 1216 px
rectangle of its 956 × 1298 px source. Do not treat it as trim-only.

When adding any new source to the admin print page, distinguish trim-only
from verified overscan at registration. Trim-only compact sources use
the compact-trim placement, not the legacy full-bleed cover path.
Add new Christmas options to the seasonal source specs; the default
automatically applies to them. Nonseasonal legacy options keep their
existing placement unless explicitly migrated. Keep option IDs stable
and preserve intentionally saved zoom/pan relative to the corrected base.
Verify the alignment editor, preview and A4/A2 exports agree.
