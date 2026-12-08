# Block settings

The site canvas's editor has no sidebar (`src/site-canvas/`), so until now a block's settings, everything core shows in the sidebar's Block tab, could only be reached by opening the advanced editor. This puts them beside the block instead, as [Nevelson](https://github.com/Automattic/site-editing-experiments/tree/trunk/nevelson) does in Automattic/site-editing-experiments.

- **Settings** (a cog) in the block toolbar, before the options menu, opens a card beside the selected block, headed with the block's icon and name, with the block's description as its title text. Below is core's own block inspector, moved, not a copy: every panel, tab and control, including those plugins add.
- **Beside the block**: on the right if there's room, on the left if not, and over the canvas's right edge for full-width blocks like most sections. Its top is level with the block's, or its toolbar's, unless that would take it off the canvas, so it rises for a block low on the page and stays in view as the block scrolls away. It keeps clear of the toolbar and the parent selector.
- **It follows the block** as the page scrolls, as someone types, and as things above it change size. Over words being typed, it fades until typing stops.
- **It stays open from block to block**, sections included, until it is closed with ×, Settings again, or Escape, which hands focus back to Settings. Exit, Compose and the advanced editor close it, and every visit starts with it closed.
- **Dragged by its heading**, it stays where it's put for every block, until **Follow block** puts it back.
- **Pop-outs** from the panel, like a colour picker, open to its side, level with what opened them, not over it.
- **On a narrow canvas**, under 720px, it is a sheet along the foot of the canvas, up to half its height, and a block selected under the sheet is scrolled up above it.
- **Several blocks** selected share one panel.

Only in the site canvas's Edit. The full-screen editor keeps core's sidebar, so Settings isn't shown there, and Compose has its own tools for sections.

Nevelson also moved the toolbar's other tools into the panel and put the page's settings in the Document overview. Neither is here: the reworked toolbar (`src/block-toolbar/`) already has its options menu, and the canvas's page status opens the page's settings (`src/site-canvas/page-settings.jsx`).

## Files

| File | What it does |
| --- | --- |
| `index.jsx` | `registerBlockSettings()`, called from app init: a plugin in boot's plugin area, inside the editor's slot providers, so every `InspectorControls` fill reaches the panel. Says where the panel can open, and keeps core's hidden sidebar off its Block tab while it's open. Start here. |
| `panel.jsx` | The panel, placed every frame by writing to its style, so following the block doesn't re-render the inspector. |
| `place.js` | Where it goes, from Nevelson unchanged, with its unit tests in `test/`. |
| `button.jsx` | Settings, filled into the toolbar's end group from `src/block-toolbar/index.jsx`. |
| `store.js` | Whether it can open, is open, and where it has been dragged. |
| `_style.scss` | The card, drawn as the design system's overlays are, like the toolbar. |

What it relies on in core is in "Block settings beside the block" in `docs/editor-workarounds.md`.

## Questions it raises

- Most blocks have so many settings that the card is taller than the space beside them, and rises above the block. Should it show only the most-used, with the rest a click away?
- The options menu already has a block's colours, alignment and size. With both, do people know which to use?
- The canvas's zoom controls sit over the card's bottom corner when it's over the canvas's right edge.
- Keyboard: nothing moves focus between the block and the card yet, and nothing announces the card when it opens.
