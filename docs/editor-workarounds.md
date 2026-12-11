# Editor workarounds

Some behaviour the prototype needs has no supported extension point in the released Gutenberg, so it is reached by leaning on private APIs, core class names, or editor internals. Everything of that kind is listed here. Each entry says what it depends on and what would let it go away, because each one can break on a Gutenberg update.

## Hiding core's "Edit original" toolbar button

Template parts are edited through this plugin's own "Edit Header" button instead, so core's is redundant. Core renders it whenever the `onNavigateToEntityRecord` editor setting is present, and offers no way to suppress it for one block type. Dropping that setting would work but would also take the button away from synced patterns, which still need it.

Instead `src/editor-extensions/template-part-editing.js` adds an `easel-editor-template-part-selected` class to the admin document body while a template part is the selected block, and `src/style.scss` hides the button's toolbar group in that state.

The whole group is hidden rather than the slot inside it, because a group emptied of its contents still draws its own borders and reads as a broken gap in the toolbar.

Every slot in the toolbar carries the same `block-editor-block-toolbar__slot` class, so the group is picked out as the last one holding a slot, which is where the "other" group is rendered. Earlier slot groups carry controls that should stay, such as block alignment while a part is being edited.

So this depends on three things: the `block-editor-block-toolbar.is-synced` and `block-editor-block-toolbar__slot` class names, the "other" group being rendered last of the slots, and that group holding nothing but "Edit original" for a selected template part.

The replacement is rendered into `__unstableBlockToolbarLastItem`, the slot core's own template part toolbar buttons use, which is what keeps it out of the hidden group.

It also depends on the canvas being portalled into its iframe from the admin document's JavaScript realm, which is what makes `document` there the document the toolbar lives in.

Remove this once the template part block offers a way to opt out of the button.

## Unlocking a template part for in-place editing

The editor sets `disableContentOnlyForTemplateParts` whenever `renderingMode` is `template-locked`, which is the mode pages are edited in. Template parts are therefore not content-only sections there, and `DisableNonPageContentBlocks` additionally locks each part to `contentOnly` and each of its children to `disabled`.

Entering the overlay's edit mode dispatches the private `editContentOnlySection` action, which disables everything outside the part, and then lifts those explicit locks with `setBlockEditingMode( clientId, 'default' )`. Leaving puts them back as `contentOnly` and `disabled`.

The locks are re-read on every change and re-lifted if they come back, because `DisableNonPageContentBlocks` re-applies them whenever a block is added to or removed from the part, which would otherwise strand the author mid-edit.

This assumes the editor keeps locking parts exactly that way. Remove it if template parts become editable in place without the lock, or if the rendering mode stops forcing `disableContentOnlyForTemplateParts`.

## Leaving edit mode by clicking away

`useEditContentOnlySectionExit` in `@wordpress/editor` is meant to handle this, but every block outside the edited section is `inert`, so a click aimed at one never reaches the handler and editing never ends. The same module listens for clicks on the canvas document and ends editing when the click lands outside the part, ignoring popovers so in-canvas UI such as the link editor still works.

Remove it once core's handler fires for clicks on inert blocks.

## Entering edit mode on a second click

A click on an already selected template part enters edit mode. Knowing whether the part was selected *before* the click means reading the store ahead of the editor's own selection handling, so the listener runs in the capture phase on the canvas document, which fires before the editor's handlers at the React root. A first click therefore only ever selects.

Remove it if the editor gains its own click-into-section behaviour for template parts.

## Direct package imports in editor extensions

`src/editor-extensions/` imports each `@wordpress/*` package directly rather than through `src/wordpress-packages.js`, which is the convention everywhere else. The barrel reaches `@wordpress/lazy-editor`, and these modules are registered from app init, so going through it would make the editor a static dependency of page boot and stop it loading lazily.

## Core's block bindings sources

The lazy editor doesn't register the editor half of core's block bindings sources, what reads and writes a bound value, so `src/editor-extensions/block-bindings.js` calls `registerCoreBlockBindingsSources()` whenever a core source is there without it. Gutenberg 24.5 made the function a public export of `@wordpress/editor` and took it out of the private APIs, and from then on registers it itself once the editor's assets load. The module calls the public export when there is one and falls back to the private API before 24.5. Drop the fallback once the minimum Gutenberg is 24.5, and the module once app init no longer needs the sources before the editor's assets load.

## The active theme, before the editor mounts

The editor sidebar's Design panel for a layout or template part (`PostTransformPanel`), and the pattern picker for an empty layout (`StartTemplateOptions`), read `getCurrentTheme().stylesheet` on their first render with no check for a theme still loading. Boot's own canvas waits for the theme before it mounts the editor on the homepage. The Easel site canvas mounted it straight away, and with Gutenberg's trunk of December 2026 the editor started rendering before the theme arrived: the canvas on Home, which edits the home layout, crashed into "This view stopped working". So the lazy editor's compat wrapper (`packages/lazy-editor-compat`) renders nothing until `getCurrentTheme` has resolved. Remove the wait once both components handle a missing theme.

## Dragging a block from anywhere on it

`src/editor-layer/drag-from-anywhere.js` lets a block that isn't being edited be dragged from anywhere on it, its text included. Core has no option for this, but it already drags the selected block by its body, in `useBlockProps`'s event handlers, so the layer arranges for core's handler to accept the press rather than running a drag of its own.

Core's handler only drags when the block has focus, its element isn't editable, and the drag starts on the block's own draggable element. So, for the length of a press on a block that isn't being edited, the layer:

- sets the block's fields, and the canvas body while it is the editing host, to `contenteditable="false"`;
- gives the block `draggable="true"`, which rich text unsets on a block that is itself the field, such as a Paragraph, and a `tabindex` if it has none, so it can take focus;
- selects it with `selectBlock( clientId, null )`, which doesn't move the caret, and focuses it.

At `dragstart`, in the capture phase, so before core's handler on the block, it sets the fields out of editing again and refocuses the block, because selecting a text block makes the canvas body the editing host again. Everything is put back on `mouseup` or `dragend`. If the press didn't drag, the caret is put where it was with `caretPositionFromPoint`.

Whether a block is being edited is read from the caret, not from focus, because while a text block is selected the canvas body holds focus as the editing host (core's `useEditableRoot`).

On a page, the section layer keeps presses off every section but the one being edited, and in Edit content a section's blocks are locked in place, so only blocks in a section opened with More control can be dragged. The layer publishes that section, and the rows of cards in it a press goes into first, as `getEditableSection()` in `src/site-canvas/mode.js`; the drag reads it and leaves every other block alone. A section that is a single block isn't dragged here, as sections move in Compose. Dropping onto the first or last block of a section with no padding lands outside the section, which the page refuses; that is core's drop zone, and its own drag handle does the same.

So this depends on core's conditions for dragging the selected block, on `selectBlock` with a `null` initial position leaving the caret alone, on rich text's handling of `draggable` and `tabindex`, and on the canvas body becoming the editing host. If core changes any of these, presses on text go back to placing the caret, which is core's default, and nothing breaks.

The hover outline is an `outline` on the block rather than a pseudo-element, since the block's `::before` and `::after` are taken by its name label and an agent's change (`includes/block-canvas-styles.php`).

Remove this once core drags blocks from anywhere itself: [Gutenberg #86915](https://github.com/WordPress/gutenberg/issues/86915) proposes it, and [#86911](https://github.com/WordPress/gutenberg/pull/86911) adds it behind an experiment.

## Block name label on hover

`includes/block-canvas-styles.php` styles the block wrapper's `data-title` attribute to show a block's name on hover. It depends on that attribute and on the `block-editor-block-list__block` class.

The label normally sits above its block. The topmost block has nothing above it, so the label would be drawn outside the canvas and clipped, which is what hid it on a site header. That one block gets the label just inside its top edge instead, matched through `.is-root-container > .block-editor-block-list__block:first-child`.

Template parts and synced patterns get the label in `--wp-block-synced-color` rather than the admin colour, since they are shared across the site rather than owned by the page. They are matched by `.wp-block-template-part` and `.is-reusable`, the same two selectors core uses to colour its own outline around them.

Both of those rules repeat the base rule's `:not()` chain. Without it the base rule wins on specificity and the override silently does nothing.

## Document Overview's List View, for a page built from sections

Core's `ListViewSidebar` hard-codes its List View tab, with no slot or filter for another list. The site canvas shows a list of the page's sections there instead (`src/site-canvas/section-modes/canvas-overview.jsx`), portalled into the tab's `.editor-list-view-sidebar__list-view-panel-content` panel, which `src/site-canvas/section-modes/_canvas-overview.scss` uses to hide core's list view beside it. Core's list still mounts, and its focus on opening lands on nothing, so ours moves focus into itself as it opens.

This depends on that class name and on core's `isListViewOpened` selector. Core's own tabs are hidden, so its Outline tab is never picked: the rail's Outline panel renders core's `DocumentOutline` itself. Remove it once the editor lets the List View tab's content be replaced.

## A section's block toolbar, and its unlocked blocks

A section of the page is worked on with core's own block toolbar (`src/site-canvas/section-modes/use-section-toolbar.js`, `src/block-toolbar/section-controls.jsx`). Two things lean on core:

- Core treats a block carrying `metadata.patternName` as a content-only section. A section's blocks are meant to be changed directly, so the site canvas sets the editor setting `disableContentOnlyForUnsyncedPatterns` while it edits something built from sections (`src/site-canvas/site-canvas.jsx`), as the layout canvas already did. The setting isn't documented, and is read by core's private `isSectionBlock` selector.
- Layers lists only the section's blocks, with core's private `PrivateListView` and its `rootClientId` (`src/site-canvas/section-modes/section-tool-popover.jsx`). The public `__experimentalListView` sets `rootClientId` to null, so always lists the whole page.
- A section's name on the toolbar reads "Section": the stylesheet draws the name from core's `aria-label` on the block switcher's button, which says Group, so `src/block-toolbar/name-menu.js` hands it other words to draw.
- Core puts a block's toolbar above it, and has no setting to put it anywhere else. A section's is laid over its top instead (`src/site-canvas/section-modes/use-section-toolbar-place.js`): every frame, the popover's content is moved, with `translate`, from wherever core has placed the popover to where it should be. It finds the popover by core's classes, `block-editor-block-list__block-popover`, `components-popover__content` and `block-editor-block-contextual-toolbar`, and relies on core not setting `translate` on the content itself.

Remove the first once core has a public way to say patterns aren't locked, move the second to a public List View once one takes a root, and drop the last if core's toolbar can be told where to sit.

## Layers' nested rows

Layers for a page built from sections (`src/site-canvas/section-modes/canvas-overview.jsx`) draws its own rows with core's list view class names (`block-editor-list-view-leaf`, `block-editor-list-view-block-contents`, `block-editor-list-view__expander` and the rest), so core's list view styles draw them, and reads the blocks inside each section from the private `getListViewClientIdsTree` selector, so it lists what core's list view would. A change to either in Gutenberg can change how the rows look or what they list. Remove this once core's ListView can be given its own top-level rows.

## The document rail's icon

The rail down the canvas's left edge (`src/site-canvas/document-panel/rail.jsx`) shows Details with the icon of the kind of document being edited. It asks core's private `getPostIcon` selector on `core/editor`, through `unlock`, so it picks the same icon as core's editor: a page's, a post's, a template part's area, or a custom post type's dashicon.

This depends on that private selector and its arguments. Remove it once the editor offers the icon publicly, or copy its few lines if it goes.

## Showing a section's layout while it is pointed at

Pointing at one of a section's layouts puts it in the section's place on the canvas, and pointing away puts the section back (`src/site-canvas/section-modes/use-layout-choice.js`). Both swaps are marked with core's `__unstableMarkNextChangeAsNotPersistent` first, so the block editor hands them to the entity as a passing change: only its `blocks`, which core-data treats as a transient edit, so they make no undo level and don't count as unsaved. This relies on that action, on the post's `blocks` and `selection` staying transient edits, and on core-data's undo manager folding passing changes into the last undo level, which is why the section is always put back before a pick goes in. Replace it if core gets a public way to preview a change to the blocks.

## Autosaves and post locks outside edit-post

Boot and the lazy editor mount none of core's `AutosaveMonitor`, `LocalAutosaveMonitor` or `PostLockedModal`, and the Easel page has no heartbeat, so `PostSafety` (`src/editor-layer/post-safety.jsx`, mounted from `packages/lazy-editor-compat`) mounts them, and `includes/post-safety.php` mirrors `wp-admin/edit-form-blocks.php`. See "Autosaves and post locks" in `docs/architecture.md`. It leans on these:

- **The `postLock` editor setting.** The editor provider dispatches `updatePostLock( settings.postLock )` on mount, and the lock selectors throw on the `undefined` the block editor settings endpoint leaves. The compat wrapper gives every editor `{ isLocked: false }`, and `PostSafety` dispatches the real lock once the server answers.
- **The heartbeat's request and hooks.** Rather than load `heartbeat.js`, which needs jQuery and polls on every page, `src/editor-layer/post-heartbeat.js` sends what it sends: a POST to `admin-ajax.php` with `action=heartbeat`, `_nonce` (a `heartbeat-nonce`), `screen_id` and `data` in PHP's bracket notation, and fires `heartbeat.send` before and `heartbeat.tick` after, as `PostLockedModal` expects. The request has been the same since WordPress 3.6. If it changes, locks stop being kept or taken over, and nothing else breaks.
- **Core's local backup key.** Discarding removes `wp-autosave-block-editor-post-<id>` (and `-auto-draft` for an auto-draft) from session storage, the key `@wordpress/editor`'s `store/local-autosave.js` uses, which isn't exported. If it changes, a discarded post's backup is offered back once, and core's own check clears it when it matches the post.
- **The lock dialog's links.** Its Exit editor is an `edit.php` link, caught with a click listener on `.editor-post-locked-modal` while the dialog is open, so it leaves editing instead. Its Take over is a `post.php?get-post-lock=1` link, and `post.php` redirects to `get_edit_post_link()`, which `easel_editor_return_after_post_lock_takeover()` filters for that one request when the referrer is this editor.
- **The autosave notice.** Core shows "There is an autosave of this post that is more recent" from the provider's `settings.autosave`, read only on mount, so an editor boot has already mounted never sees it. `PostSafety` shows the notice itself, with the same ID and words. It also sets `settings.autosave`, which `LocalAutosaveMonitor` reads to defer to it.

Remove these once boot or the lazy editor mounts core's monitors and lock dialog for post types, and its settings include the lock. The Gutenberg issue drafted in the pull request that added this asks for that.

## Block settings beside the block

The site canvas's editor hides core's sidebar, so `src/block-settings/` renders core's `BlockInspector` in a card of its own beside the selected block, from a plugin registered with `registerPlugin` (boot's plugin area is inside the slot fill provider the editor's slots use). It leans on:

- **One inspector at a time.** `InspectorControls` slots are registered by name, and two inspectors on the page would fight over them. While the panel is open, core's hidden sidebar is kept off its Block tab by switching `core/interface`'s active area in the `core` scope from `edit-post/block` to `edit-post/document`, ids that are core's, not an API.
- **Core's markup for placing it.** Each frame it reads the canvas iframe (`iframe[name="editor-canvas"]`), the selected blocks' `#block-<clientId>` elements, the toolbar's `.block-editor-block-popover .block-editor-block-contextual-toolbar` and the parent selector, and portals into `.interface-interface-skeleton__content`.
- **Core's popovers' inline styles.** A pop-out opened from the panel, like a colour picker, is moved beside the panel by overriding its position with `!important` rules on `.components-popover`.
- **The inspector's markup.** The block card is hidden by `.block-editor-block-card`, and the tabs' names are read from their `aria-label`s.

Remove it if the site canvas gets a sidebar for the block, or if core offers its inspector in a popover.

## Core's "Always open List View" preference

Core's `EditorInterface` opens its Document Overview whenever an editor enters edit mode, if the `core`/`showListViewByDefault` preference is on. The site canvas mounts core's editor in edit mode on every visit, so the document panel popped open on load for anyone who had turned the preference on in wp-admin. Turning it off would save it for wp-admin's editors too, so the editor layer closes an open nobody asked for in the same dispatch, before it paints (`src/editor-layer/list-view-default.js`). Opens from the document rail are marked with `requestDocumentPanelOpen()`, and opens during a key press, core's shortcut, are left alone. Remove it if core lets an editor opt out of the preference.

## No global styles CSS editor in Easel

WordPress.org's plugin review asked that Easel not offer arbitrary CSS, and Gutenberg's Styles screen, which Easel mounts at `/styles`, has a CSS editor. Gutenberg has no setting to turn that editor off for one screen, so `includes/custom-css.php` does it from outside, in Easel's own requests (those carrying the `X-Easel-Editor` header). It leans on three things:

- **The `action-edit-css` link.** Every way into the CSS editor, the Styles screen's More menu (`editor`'s `global-styles/menu.jsx`) and the CSS panels for each block and element (`useCanEditCSS()` in `global-styles-ui`), asks whether the global styles record has the `wp:action-edit-css` link. The REST response drops that link for Easel. If a way in stops asking for it, the editor comes back.
- **The Styles route's `section`.** The route keeps the screen it's on in a `section` search parameter, and the CSS editor's screen is `/css`. Easel writes the route's own query inside `p`, as in `p=%2Fstyles%3Fsection%3D%252Fcss`, so an address could still open the screen. Loading the editor on such an address redirects to `/styles` before it renders. If the parameter or the path is renamed, the screen can be opened again.
- **No `rest_pre_insert_*` filter on global styles.** Gutenberg's global styles controller doesn't fire one, so CSS in a save from Easel is replaced with the CSS already stored in `rest_request_before_callbacks`, before the callback runs. This is the backstop: even if the editor shows up again, a save from Easel can't change the site's CSS. Restoring an old global styles revision in Easel therefore keeps the site's current CSS, not the revision's.

The block inspector's Additional CSS panel, which asks the block editor setting `canEditCSS`, is left alone, as the review named only the global styles editor.

Remove this if Gutenberg lets an editor turn the global styles CSS editor off, or if WordPress.org no longer asks for it.
