# WorkspaceX 2.0 — Brand & Logo Design System

## Logo Exploration (3 Directions)

1. **Direction 1 — Geometric W+X Interlock** (`assets/brand/concepts/concept-1-wx-monogram.svg`)
   - Interlocking W and X geometric blades. Strong typographic recognition, but loses fine inner negative space at `16×16` Windows System Tray sizes.
2. **Direction 2 — Overlapping Workspace Windows + Kinetic X Nexus** (`assets/brand/concepts/concept-2-overlapping-windows-x.svg`) **[SELECTED]**
   - Two precision-offset rounded workspace window frames unified by a bold kinetic X axis with a central specular nexus.
   - Immediately communicates **multiple workspaces**, **window arrangement**, **speed**, and **organization**.
   - Crisp and legible down to `16×16` (tray icon focuses cleanly on the high-contrast X nexus inside the obsidian squircle).
   - Works identically in full color, monochrome white, and monochrome dark.
3. **Direction 3 — Abstract Kinetic Launch Prism** (`assets/brand/concepts/concept-3-kinetic-orbit.svg`)
   - Clean diamond launch prism, though less specific to Windows multi-workspace orchestration than Direction 2.

## Generated Deliverables (`assets/brand/` & `build/`)

- **Master Vector:** `logo.svg`, `logo-mark.svg`
- **Monochrome Vectors & PNGs:** `logo-monochrome-light.svg/.png`, `logo-monochrome-dark.svg/.png`
- **Transparent PNG:** `logo-transparent.png` (512×512)
- **App Icons:** `app-icon-512.png`, `app-icon-256.png`, `app-icon.ico` (multi-resolution 16/24/32/48/64/128/256)
- **System Tray Icons:** `tray-icon.svg`, `tray-icon-16.png`, `tray-icon-32.png`, `tray-listening.svg`, `tray-listening-32.png`
- **Installer Icon:** `installer-icon.ico`, `build/icon.ico`, `build/installer-icon.ico`
- **Horizontal & Splash Lockups:** `logo-horizontal.svg/.png`, `logo-splash.svg/.png`
- **Developer Mark:** `hatem-emblem.svg` (Hatem Alharbi's Kinetic H-Slash mark, used exclusively on the About screen)

## Color Palette Tokens

| Token | Dark (Default) | Light |
| :--- | :--- | :--- |
| `--bg-canvas` | `#080C16` | `#F8FAFC` |
| `--bg-surface` | `#0D1321` | `#FFFFFF` |
| `--bg-elevated` | `#131B2E` | `#F1F5F9` |
| `--border-default` | `#1D283A` | `#E2E8F0` |
| `--accent-primary` | `#6A63E9` | `#5B54D6` |
| `--accent-secondary` | `#9560F0` | `#7C3AED` |
| `--text-primary` | `#F8FAFC` | `#0F172A` |
| `--text-secondary` | `#94A3B8` | `#475569` |
