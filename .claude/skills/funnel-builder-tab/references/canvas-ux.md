# Canvas and interface

## Layout

- **Top bar:** funnel name (editable), save status, undo, redo, Numbers on/off, Templates, Export.
- **Left:** palette with category tabs, search and recently used. Each item shows icon and name; the hint appears on hover, focus or long press.
- **Centre:** canvas with a light dot grid, snap of 10, optional minimap if the library has one.
- **Right:** inspector for the selection. Hidden when nothing is selected.
- **Bottom:** forecast bar; zoom controls in a corner.

Reuse the host's buttons, dialogs, spacing and fonts. On small screens the palette and inspector become bottom sheets.

First visit: show the template picker with a "Começar do zero" option, not a blank canvas. Build thumbnails with `renderFunnelSvg(doc, { numbers: false })`. Give each SVG marker unique ids if several appear in one page.

## Interactions

| Action | Pointer | Keyboard |
|---|---|---|
| Add | Drag from palette, or click/tap to place at the centre of the view | Enter on a palette item |
| Connect | Drag from a handle on the icon edge to another icon | With a node selected, C, then choose the target |
| Quick next step | "+" on a selected node offers likely next elements and connects them | |
| Select several | Shift+click, or Shift+drag an area | Ctrl/Cmd+A |
| Move | Drag | Arrows; Shift for 10x |
| Duplicate, copy, paste | Toolbar | Ctrl/Cmd+D, C, V |
| Delete | Toolbar | Delete or Backspace, never while typing in a field |
| Undo, redo | Top bar | Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z |
| Pan, zoom | Drag empty space; wheel or pinch zooms at the pointer (0.1 to 2.5) | +, -, 0 to fit |

Details that usually go wrong:

- One drag is one undo step, and so is one burst of typing.
- Deleting a node removes its edges in the same step: use `removeNodes`.
- Dropping position must account for pan and zoom.
- Pasted nodes get new ids, with edges between them remapped.
- Reject connecting a node to itself and exact duplicate edges. Loops between different nodes are allowed, since remarketing needs them.
- Handles need at least a 24 px hit area, 44 px on touch. Edges need an invisible wide stroke to be clickable.

Suggested "quick next step" options: traffic → landing, opt-in, sales, bio; opt-in → lead, thanks, email; sales → checkout, chat; checkout → purchase, abandoned; purchase → upsell, thanks, delivery; abandoned → WhatsApp message, email.

## Nodes

Icon, name below (wraps after about 18 characters), and a dark chip above with the number of people when Numbers is on. Double-click edits the name in place. Draw them as `renderFunnelSvg` does, so the export always matches the screen.

## Edges

Use `edgePath` for the curve and for the chip position. Types: `flow`, `followup`, `no`, `link`. A new edge is `flow` at 100% if it is the first main exit of the node, otherwise it takes what is left to reach 100. `link` has `rate: null`. The chip shows the label and percentage; clicking it edits the percentage.

## Inspector

Show only fields that mean something for the element:

- **All:** name, note, link, colour, own image, "replace with another element" (keeps connections), actual people.
- **Traffic:** visitors, fixed cost, cost per visitor.
- **Purchase and extra purchase:** price.
- **Next funnel:** choose a saved funnel and open it. If that funnel was deleted, say so.
- **Edge:** type, percentage, label, reverse direction.

Accept comma and dot decimals. Keep the last valid value if the entry is invalid, and show why.

## Stages and notes

Stages are named bands above the canvas (Atrair, Captar, Vender) that can be renamed, resized, added and removed. Notes are free text. Both are saved in the document and need to appear in the export.

## Export and import

- **PNG and SVG:** from `renderFunnelSvg`. For PNG draw the SVG on a canvas at 2x. Remote images would block this, so inline them as data URLs, or leave them out and tell the user.
- **JSON:** the raw document. Import validates first and opens a new funnel instead of replacing the current one.
- **Presentation mode:** hides panels and steps through the stages. Optional, after everything else works.
