# sshoji brand files

A sliding paper door, moved aside, opens onto a beach. Sand and sea meet at one straight edge and warm light falls on the floor. Write the name in lowercase: sshoji.

| File | Use |
|---|---|
| `icon-light.svg`, `icon-dark.svg` | App icon, 64 px and larger. Drawn on Apple's 1024 px grid with its margin. |
| `icon-small-light.svg`, `icon-small-dark.svg` | App icon below 64 px. The door has two panes, and the straight edges inside the tile fall on whole pixels at 16 and 32 px. |
| `lockup-light.svg`, `lockup-dark.svg` | Mark and name, for light and dark backgrounds |
| `mark-black.svg`, `mark-white.svg` | One color. The cut-out shapes are transparent and the opening is plain. |
| `mark-small-black.svg`, `mark-small-white.svg` | One color, below 64 px |

## Colors

| Part | Light | Dark |
|---|---|---|
| Wood tile | `#4a2c1a` | `#60402a` |
| Door panes | `#c08f68` | `#cf9f79` |
| Sand | `#ffeed6` | `#ffeed6` |
| Sea | `#5aa5d8` | `#74b9e8` |
| Light on the floor | `#f2b04c` | `#f2b04c` |
| Name | `#1d1d1f` | `#f5f5f7` |

The app's own blue is in `frontend/src/components/styles/tokens/index.css`.

## Space and size

- Keep a quarter of the tile's width clear on every side.
- Show the icon at 16 px or larger and the lockup at 24 px high or larger.
- Do not recolor, stretch or rotate the mark, or add effects to it.

## App icons

The files in `src-tauri/icons/` come from the light icon. Export each PNG with a transparent background:

| File | Drawing | Size |
|---|---|---|
| `32x32.png` | `icon-small-light.svg` | 32 px |
| `128x128.png` | `icon-light.svg` | 128 px |
| `128x128@2x.png` | `icon-light.svg` | 256 px |
| `icon.png` | `icon-light.svg` | 512 px |

`icon.icns` has no 16 or 32 px images on purpose. macOS 27 shrinks images of those sizes onto a gray plate. Without them, it scales the 64 px image and adds no plate.

To rebuild `icon.icns`, export `icon-light.svg` with a transparent background at 64, 128, 256, 512 and 1024 px. Save these names in `icon.iconset/`, then run the command:

| Size | Names |
|---|---|
| 64 | `icon_32x32@2x.png` |
| 128 | `icon_128x128.png` |
| 256 | `icon_128x128@2x.png`, `icon_256x256.png` |
| 512 | `icon_256x256@2x.png`, `icon_512x512.png` |
| 1024 | `icon_512x512@2x.png` |

```sh
iconutil -c icns icon.iconset -o src-tauri/icons/icon.icns
```

## Font

The name is set in [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), weight 630, and saved as outlines. The font uses the SIL Open Font License 1.1, which [allows logos](https://openfontlicense.org/ofl-faq/) without credit. The font itself is not included here.
