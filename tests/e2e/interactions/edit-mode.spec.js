/**
 * The site canvas's Edit mode: a section is worked on a click at a time.
 * The first click picks it, with core's block toolbar for its tools, a click
 * on a row of cards opens the row, and the next reaches a block, the caret
 * in its text. A double click goes straight to the text. A section's blocks
 * aren't locked, its toolbar's Layout opens its layouts under it and its
 * Colour a menu of its colours.
 */
const {
	clickIntoSection,
	expect,
	getCanvasEditor,
	pickSectionMode,
	pickSectionTemplate,
	pointAtSection,
	setCanvasMode,
	test,
	visitEditor,
} = require( '../utils' );

// Near the start of some words, clear of "Add section" in the middle of a
// short section's edges.
const START = { position: { x: 8, y: 8 } };

// A page with no blocks. The REST helper fills in a paragraph for no content.
const EMPTY_PAGE = ' ';

async function openPage( page, rest, options = {} ) {
	const testPage = await rest.createPage( options );

	await visitEditor(
		page,
		`/types/page/list/all?previewId=${ testPage.id }`
	);
	await expect(
		page.locator( '.easel-editor-homepage-document__title' )
	).toHaveText( testPage.title, { timeout: 15000 } );

	return testPage;
}

/**
 * The selected block's name and editing mode, from the block editor.
 *
 * @param {import('@playwright/test').Page} page
 * @return {Promise<string>} `name mode`.
 */
function getSelection( page ) {
	return page.evaluate( () => {
		const store = window.wp.data.select( 'core/block-editor' );
		const clientId = store.getSelectedBlockClientId();

		return clientId
			? `${ store.getBlockName( clientId ) } ${ store.getBlockEditingMode(
					clientId
				) }`
			: '';
	} );
}

function getBlockToolbar( page ) {
	return page.locator( '.block-editor-block-contextual-toolbar' );
}

/**
 * Click a section until it is picked, its block selected in core.
 *
 * @param {import('@playwright/test').Page}    page
 * @param {import('@playwright/test').Locator} target Something in it.
 */
async function pickSection( page, target ) {
	const layer = page.locator( '.easel-section-modes' );

	await expect( async () => {
		await target.click( START );
		await expect( layer ).toHaveAttribute( 'data-level', 'section', {
			timeout: 1000,
		} );
		await expect( getBlockToolbar( page ) ).toBeVisible( {
			timeout: 1000,
		} );
	} ).toPass( { timeout: 15000 } );
}

test.describe( 'Edit mode', () => {
	test( 'the first click picks a section, the next reaches its words', async ( {
		page,
		rest,
	} ) => {
		await openPage( page, rest, {
			content:
				'<!-- wp:group {"layout":{"type":"constrained"}} --><div class="wp-block-group"><!-- wp:paragraph --><p>Inside a section</p><!-- /wp:paragraph --></div><!-- /wp:group -->' +
				'<!-- wp:paragraph --><p>A section of its own</p><!-- /wp:paragraph -->',
		} );
		await setCanvasMode( page, 'Edit' );

		const canvas = getCanvasEditor( page ).contentFrame();
		const inside = canvas.getByText( 'Inside a section' );
		const layer = page.locator( '.easel-section-modes' );
		const bar = page.locator( '.easel-section-modes__bar' );

		// The first click picks the section, its own block selected, so it
		// has core's toolbar, with no bar of the layer's over it.
		await pickSection( page, inside );
		await expect
			.poll( () => getSelection( page ) )
			.toBe( 'core/group default' );
		await expect( bar ).toHaveCount( 0 );

		// The next reaches its words, with all their tools: a section's
		// blocks aren't locked.
		await clickIntoSection( page, inside );
		await expect
			.poll( () => getSelection( page ) )
			.toBe( 'core/paragraph default' );
		await page.keyboard.press( 'End' );
		await page.keyboard.type( ' changed' );
		await expect(
			canvas.getByText( 'Inside a section changed' )
		).toBeVisible();

		// Core's toolbar offers Remove for a block in the section, and undo
		// puts it back. Core hides its toolbar while typing, until the
		// pointer moves over the page.
		const typed = await canvas
			.getByText( 'Inside a section changed' )
			.boundingBox();

		await page.mouse.move( typed.x + 5, typed.y + 5 );
		await page.mouse.move( typed.x + 15, typed.y + 8 );
		await getBlockToolbar( page )
			.getByRole( 'button', { name: 'Remove' } )
			.click();
		await expect(
			canvas.getByText( 'Inside a section changed' )
		).toHaveCount( 0 );
		await page.keyboard.press( 'ControlOrMeta+z' );
		await expect(
			canvas.getByText( 'Inside a section changed' )
		).toBeVisible();

		// A click on another section picks it instead.
		const own = canvas.getByText( 'A section of its own' );

		await own.click( START );
		await expect( layer ).toHaveAttribute( 'data-level', 'section' );
		await expect.poll( () => getSelection( page ) ).toBe( '' );

		// A section that is a single block keeps all its tools.
		await clickIntoSection( page, own );
		await expect
			.poll( () => getSelection( page ) )
			.toBe( 'core/paragraph default' );
		// Formatting floats by selected text, so select some.
		await page.keyboard.press( 'Shift+Home' );
		await expect(
			page.getByRole( 'button', { name: 'Bold' } )
		).toBeVisible();
		await page.keyboard.press( 'End' );

		// Escape steps back to the section, still picked, its bar showing
		// with the pointer away, then Escape again un-picks it.
		await page.keyboard.press( 'Escape' );
		await expect( layer ).toHaveAttribute( 'data-level', 'section' );
		await page.mouse.move( 0, 0 );
		await expect( bar ).toBeVisible();
		await expect(
			page.locator( '.easel-section-modes__tint' )
		).toHaveClass( /is-picked/ );
		await page.keyboard.press( 'Escape' );
		await expect( bar ).toHaveCount( 0 );
	} );

	test( 'a row of cards opens on the second click, its words on the third', async ( {
		page,
		rest,
	} ) => {
		const card = ( words ) =>
			`<!-- wp:column --><div class="wp-block-column"><!-- wp:heading {"level":3} --><h3 class="wp-block-heading">${ words }</h3><!-- /wp:heading --><!-- wp:paragraph --><p>About ${ words }</p><!-- /wp:paragraph --></div><!-- /wp:column -->`;

		await openPage( page, rest, {
			content: `<!-- wp:group {"style":{"spacing":{"padding":{"top":"120px","bottom":"120px"}}},"layout":{"type":"constrained"}} --><div class="wp-block-group" style="padding-top:120px;padding-bottom:120px"><!-- wp:columns --><div class="wp-block-columns">${ [
				'Card one',
				'Card two',
				'Card three',
			]
				.map( card )
				.join(
					''
				) }</div><!-- /wp:columns --></div><!-- /wp:group -->`,
		} );
		await setCanvasMode( page, 'Edit' );

		const canvas = getCanvasEditor( page ).contentFrame();
		const words = canvas.getByText( 'Card two', { exact: true } );
		const layer = page.locator( '.easel-section-modes' );
		// The page's own section, not the theme's header and footer.
		const getSection = () =>
			page.evaluate( () => {
				const store = window.wp.data.select( 'core/block-editor' );
				const [ root ] = store.getBlocksByName( 'core/post-content' );
				const [ section ] = store.getBlocks( root );
				const [ row ] = section.innerBlocks;

				return {
					columnCount: row.attributes.layout?.columnCount,
					count: row.innerBlocks.length,
					name: row.name,
				};
			} );

		// First the section, then the row of cards, with its tools.
		await expect( async () => {
			await words.click();
			await expect( layer ).toHaveAttribute( 'data-level', 'section', {
				timeout: 1000,
			} );
		} ).toPass( { timeout: 15000 } );
		await expect(
			page.locator( '.easel-section-modes__per-row' )
		).toHaveCount( 0 );
		await words.click();
		await expect( layer ).toHaveAttribute( 'data-level', 'cards' );
		await expect(
			page.locator( '.easel-section-modes__per-row' )
		).toBeVisible();

		// The row is full, so the + on the right of the last card adds a copy
		// of it beside it, the columns growing to four.
		await expect(
			page.getByRole( 'button', { name: 'Add card' } )
		).toHaveCount( 0 );
		await page.getByRole( 'button', { name: 'Add another card' } ).click();
		await expect.poll( getSection ).toEqual( {
			columnCount: undefined,
			count: 4,
			name: 'core/columns',
		} );
		await expect(
			canvas.getByText( 'Card three', { exact: true } )
		).toHaveCount( 2 );

		// Then the words, with the row still open.
		await words.click();
		await expect( layer ).toHaveAttribute( 'data-level', 'blocks' );
		await expect
			.poll( () => getSelection( page ) )
			.toBe( 'core/heading default' );
		await expect(
			page.locator( '.easel-section-modes__per-row' )
		).toBeVisible();

		// Escape steps back a level at a time.
		await page.keyboard.press( 'Escape' );
		await expect( layer ).toHaveAttribute( 'data-level', 'cards' );
		await page.keyboard.press( 'Escape' );
		await expect( layer ).toHaveAttribute( 'data-level', 'section' );

		// Two per row puts two side by side, the rest wrapping.
		await words.click();
		await page.getByRole( 'button', { name: '2 per row' } ).click();
		await expect.poll( getSection ).toEqual( {
			columnCount: 2,
			count: 4,
			name: 'core/group',
		} );
		await expect( layer ).toHaveAttribute( 'data-level', 'cards' );

		// Three per row leaves a gap beside the last card, which a
		// placeholder fills.
		await page.getByRole( 'button', { name: '3 per row' } ).click();
		await page.getByRole( 'button', { name: 'Add card' } ).click();
		await expect.poll( getSection ).toEqual( {
			columnCount: 3,
			count: 5,
			name: 'core/group',
		} );
	} );

	test( 'a double click goes straight to the words, the caret there', async ( {
		page,
		rest,
	} ) => {
		await openPage( page, rest, {
			content:
				'<!-- wp:group {"style":{"spacing":{"padding":{"top":"160px","bottom":"160px"}}},"layout":{"type":"constrained"}} --><div class="wp-block-group" style="padding-top:160px;padding-bottom:160px"><!-- wp:paragraph --><p>Double click me</p><!-- /wp:paragraph --></div><!-- /wp:group -->',
		} );
		await setCanvasMode( page, 'Edit' );

		const canvas = getCanvasEditor( page ).contentFrame();
		const words = canvas.getByText( 'Double click me' );

		await expect( words ).toBeVisible( { timeout: 15000 } );

		// On the words themselves, clear of the bar at the section's top.
		const box = await words.boundingBox();

		// Pointed at until the section lights up, once the canvas is ready.
		await expect( async () => {
			await page.mouse.move( 0, 0 );
			await page.mouse.move( box.x + 10, box.y + box.height / 2 );
			await expect(
				page.locator( '.easel-section-modes__tint' )
			).toBeVisible( { timeout: 1000 } );
		} ).toPass( { timeout: 15000 } );

		// Measured again, as the page may have settled since.
		const settled = await words.boundingBox();

		await page.mouse.dblclick(
			settled.x + 10,
			settled.y + settled.height / 2
		);
		await expect( page.locator( '.easel-section-modes' ) ).toHaveAttribute(
			'data-level',
			'blocks'
		);
		await expect
			.poll( () => getSelection( page ) )
			.toBe( 'core/paragraph default' );
		await page.keyboard.press( 'End' );
		await page.keyboard.type( ', then type' );
		await expect(
			canvas.getByText( 'Double click me, then type' )
		).toBeVisible();
	} );

	test( "the toolbar's Add puts a block last in the section, ready to type in", async ( {
		page,
		rest,
	} ) => {
		await openPage( page, rest, {
			content:
				'<!-- wp:group {"style":{"spacing":{"padding":{"top":"160px","bottom":"160px"}}},"layout":{"type":"constrained"}} --><div class="wp-block-group" style="padding-top:160px;padding-bottom:160px"><!-- wp:group {"layout":{"type":"constrained"}} --><div class="wp-block-group"><!-- wp:paragraph --><p>First words</p><!-- /wp:paragraph --></div><!-- /wp:group --></div><!-- /wp:group -->',
		} );
		await setCanvasMode( page, 'Edit' );

		const canvas = getCanvasEditor( page ).contentFrame();
		const words = canvas.getByText( 'First words' );

		await expect( words ).toBeVisible( { timeout: 15000 } );
		await pickSection( page, words );
		await getBlockToolbar( page )
			.getByRole( 'button', { name: 'Add block to Section' } )
			.click();
		await page
			.locator( '.block-editor-inserter__quick-inserter' )
			.getByRole( 'searchbox' )
			.fill( 'Heading' );
		// The block, not the pattern of the same name.
		await page
			.locator( '.block-editor-inserter__quick-inserter' )
			.getByRole( 'listbox', { name: 'Blocks' } )
			.getByRole( 'option', { name: 'Heading', exact: true } )
			.click();

		// Straight into the section's blocks, the caret in the new heading.
		await expect( page.locator( '.easel-section-modes' ) ).toHaveAttribute(
			'data-level',
			'blocks'
		);
		await page.keyboard.type( 'Added last' );
		await expect( canvas.getByText( 'Added last' ) ).toBeVisible();

		// Last in the section's own block.
		await expect
			.poll( () =>
				page.evaluate( () => {
					const store = window.wp.data.select( 'core/block-editor' );
					const [ root ] =
						store.getBlocksByName( 'core/post-content' );
					const [ section ] = store.getBlocks( root );

					return section.innerBlocks.map( ( block ) => block.name );
				} )
			)
			.toEqual( [ 'core/group', 'core/heading' ] );
	} );

	test( 'a section added from the picker is picked', async ( {
		page,
		rest,
	} ) => {
		await openPage( page, rest, {
			content:
				'<!-- wp:group {"style":{"spacing":{"padding":{"top":"160px","bottom":"160px"}}},"layout":{"type":"constrained"}} --><div class="wp-block-group" style="padding-top:160px;padding-bottom:160px"><!-- wp:paragraph --><p>Existing section</p><!-- /wp:paragraph --></div><!-- /wp:group -->',
		} );
		await setCanvasMode( page, 'Edit' );

		const words = getCanvasEditor( page )
			.contentFrame()
			.getByText( 'Existing section' );
		const addSection = page.locator( '.easel-section-modes__add-section' );

		await expect( words ).toBeVisible( { timeout: 15000 } );
		await expect( async () => {
			await page.mouse.move( 0, 0 );
			await words.hover( { force: true } );
			await expect( addSection.last() ).toBeVisible( { timeout: 1000 } );
		} ).toPass( { timeout: 15000 } );
		await addSection.last().click();

		await pickSectionTemplate( page, 'Image left, text right' );

		// Picked: outlined, with core's toolbar, which names it in place of
		// the layer's tab, the pointer elsewhere.
		await page.mouse.move( 0, 0 );
		await expect(
			page.locator( '.easel-section-modes__tint' )
		).toHaveClass( /is-picked/ );
		await expect( getBlockToolbar( page ) ).toBeVisible();
		await expect( page.locator( '.easel-section-modes__tab' ) ).toHaveCount(
			0
		);
	} );

	test( "the toolbar's Layout opens the section's layouts under it", async ( {
		page,
		rest,
	} ) => {
		await openPage( page, rest, { content: EMPTY_PAGE } );
		await setCanvasMode( page, 'Edit' );

		// Add a layout from the empty page's placeholder.
		await page
			.locator( '.easel-section-modes__empty' )
			.getByRole( 'button', { name: 'Add a section' } )
			.click( { timeout: 15000 } );

		await pickSectionTemplate( page, 'Image left, text right' );

		// Saved, so what is pointed at later can be seen not to need saving.
		await page.evaluate( () =>
			window.wp.data.dispatch( 'core/editor' ).savePost()
		);
		await expect
			.poll( () =>
				page.evaluate( () =>
					window.wp.data.select( 'core/editor' ).isEditedPostDirty()
				)
			)
			.toBe( false );

		const section = getCanvasEditor( page )
			.contentFrame()
			.locator( '.is-root-container .wp-block-post-content > *' )
			.first();
		const popover = page.locator( '.easel-section-tool-popover' );
		const options = popover.locator( '.easel-section-modes__option' );

		await pickSection( page, section );

		// Layout opens the layouts under the toolbar, and a pick goes in at
		// once, the toolbar staying.
		await getBlockToolbar( page )
			.getByRole( 'button', { name: 'Layout', exact: true } )
			.click();
		await expect( options.nth( 1 ) ).toBeVisible();

		const other = popover.locator(
			'.easel-section-modes__option[aria-pressed="false"]'
		);
		const otherName = await other.first().getAttribute( 'title' );
		const getNames = () =>
			options.evaluateAll( ( nodes ) =>
				nodes.map( ( node ) => node.title )
			);
		const getTop = async () =>
			Math.round( ( await popover.boundingBox() ).y );
		const names = await getNames();
		const top = await getTop();
		const getBlocks = () =>
			page.evaluate( () => {
				const store = window.wp.data.select( 'core/block-editor' );

				return window.wp.blocks.serialize(
					store.getBlock( store.getSelectedBlockClientId() )
				);
			} );
		const isDirty = () =>
			page.evaluate( () =>
				window.wp.data.select( 'core/editor' ).isEditedPostDirty()
			);
		const blocks = await getBlocks();

		// Pointing at a layout shows it on the canvas as a passing change,
		// nothing to save, and pointing away puts the section back.
		await other.first().hover();
		await expect.poll( getBlocks ).not.toBe( blocks );
		expect( await isDirty() ).toBe( false );
		await expect(
			options.filter( { hasText: otherName } )
		).toHaveAttribute( 'aria-pressed', 'false' );
		await page.mouse.move( 0, 0 );
		await expect.poll( getBlocks ).toBe( blocks );
		await expect( popover ).toBeVisible();

		await other.first().click();
		await expect(
			options.filter( { hasText: otherName } )
		).toHaveAttribute( 'aria-pressed', 'true' );
		await expect( getBlockToolbar( page ) ).toBeVisible();

		// The pick moves nothing: the same layouts, in the same place.
		expect( await getNames() ).toEqual( names );
		await expect
			.poll( async () => Math.abs( ( await getTop() ) - top ) )
			.toBeLessThanOrEqual( 2 );

		// Escape closes them.
		await page.keyboard.press( 'Escape' );
		await expect( popover ).toHaveCount( 0 );

		// There is no More control: the section's blocks have core's full
		// tools once reached.
		await expect(
			page.getByRole( 'button', { name: 'More control' } )
		).toHaveCount( 0 );
		await clickIntoSection( page, section.locator( 'p' ).first() );
		await expect
			.poll( () => getSelection( page ) )
			.toBe( 'core/paragraph default' );
	} );

	test( "the toolbar's Colour lists the section's colours, by keyboard too", async ( {
		page,
		rest,
	} ) => {
		await openPage( page, rest, { content: EMPTY_PAGE } );
		await setCanvasMode( page, 'Edit' );
		await page
			.locator( '.easel-section-modes__empty' )
			.getByRole( 'button', { name: 'Add a section' } )
			.click( { timeout: 15000 } );
		await pickSectionTemplate( page, 'Image left, text right' );
		await pickSection(
			page,
			getCanvasEditor( page )
				.contentFrame()
				.locator( '.is-root-container .wp-block-post-content > *' )
				.first()
		);

		const colourButton = getBlockToolbar( page ).getByRole( 'button', {
			name: 'Colour',
			exact: true,
		} );
		const popover = page.locator( '.easel-section-tool-popover' );
		const menu = popover.getByRole( 'menu', { name: 'Colour' } );
		const choices = menu.getByRole( 'menuitemradio' );
		const custom = menu.getByRole( 'menuitemradio', {
			name: 'Custom colours',
		} );

		// The menu opens on the colour in use, the theme's own, named.
		await colourButton.click();
		await expect( choices.first() ).toHaveAccessibleName( /Default/ );
		await expect( choices.first() ).toHaveAttribute(
			'aria-checked',
			'true'
		);
		await expect( choices.first() ).toBeFocused();

		// Arrow keys move through the colours, and Enter picks one, the
		// menu staying open on it. It is one tab stop, on the one in use.
		await page.keyboard.press( 'ArrowDown' );
		await expect( choices.nth( 1 ) ).toBeFocused();
		await page.keyboard.press( 'Enter' );
		await expect( choices.nth( 1 ) ).toHaveAttribute(
			'aria-checked',
			'true'
		);
		await expect( choices.first() ).toHaveAttribute(
			'aria-checked',
			'false'
		);
		await expect( menu.locator( '[tabindex="0"]' ) ).toHaveCount( 1 );
		await expect( choices.nth( 1 ) ).toHaveAttribute( 'tabindex', '0' );

		// The arrow pointing forward drills into Custom colours, Back focused.
		// Up from the second wraps past the first to the last, Custom.
		await page.keyboard.press( 'ArrowUp' );
		await page.keyboard.press( 'ArrowUp' );
		await expect( custom ).toBeFocused();
		await page.keyboard.press( 'ArrowRight' );
		await expect(
			popover.getByRole( 'heading', { name: 'Custom colours' } )
		).toBeVisible();
		await expect(
			popover.getByRole( 'button', { name: 'Back', exact: true } )
		).toBeFocused();
		const wells = popover.getByRole( 'group', { name: 'Custom colours' } );
		await expect( wells.getByRole( 'button' ) ).toHaveText( [
			'Background',
			'Text',
			'Button',
		] );

		// Escape goes back to the list, on Custom colours, then closes it,
		// back on the toolbar's Colour.
		await page.keyboard.press( 'Escape' );
		await expect( custom ).toBeFocused();
		await page.keyboard.press( 'Escape' );
		await expect( popover ).toHaveCount( 0 );
		await expect( colourButton ).toBeFocused();

		// A colour of its own makes Custom colours the one in use.
		await colourButton.click();
		await custom.click();
		await wells.getByRole( 'button', { name: 'Background' } ).click();
		await page
			.locator( '.easel-color-well__popover' )
			.getByRole( 'option' )
			.nth( 2 )
			.click();
		await page.keyboard.press( 'Escape' );
		await popover
			.getByRole( 'button', { name: 'Back', exact: true } )
			.click();
		await expect( custom ).toHaveAttribute( 'aria-checked', 'true' );
		await expect( choices.nth( 1 ) ).toHaveAttribute(
			'aria-checked',
			'false'
		);
	} );

	test( 'Edit header unlocks the header, for its content and design', async ( {
		page,
		rest,
	} ) => {
		await openPage( page, rest );
		await setCanvasMode( page, 'Edit' );

		const header = getCanvasEditor( page )
			.contentFrame()
			.locator( 'header.wp-block-template-part' )
			.first();
		const bar = page.locator( '.easel-section-modes__bar' );
		const designBar = page.locator( '.easel-section-modes__design' );
		const tint = page.locator( '.easel-section-modes__tint' );

		// Locked until it is opened, but darkened only while pointed at, as
		// any section is: its bar has Edit header alone.
		await expect( header ).toBeVisible( { timeout: 15000 } );
		await expect( tint ).toHaveCount( 0 );
		await expect( async () => {
			await pointAtSection( page, header, { timeout: 1000 } );
			await expect(
				bar.getByRole( 'button', { name: 'Edit header' } )
			).toBeVisible( { timeout: 1000 } );
		} ).toPass( { timeout: 20000 } );
		await expect(
			bar.getByRole( 'button', { name: 'Edit design' } )
		).toHaveCount( 0 );

		// Edit header opens Edit design's bar, with Done editing at its end.
		await pickSectionMode( page, header, 'Edit header' );
		await expect(
			designBar.getByRole( 'button', { name: 'Layout', exact: true } )
		).toBeVisible();
		await expect(
			designBar.getByRole( 'button', { name: 'Done editing' } )
		).toBeVisible();

		// Only its content can be picked, not the groups laying it out.
		await expect
			.poll( () =>
				page.evaluate( () => {
					const store = window.wp.data.select( 'core/block-editor' );
					const part = store
						.getBlocksByName( 'core/template-part' )
						.find( ( clientId ) =>
							store
								.getBlockAttributes( clientId )
								.slug?.includes( 'header' )
						);

					return [
						...new Set(
							store
								.getClientIdsOfDescendants( part )
								.filter(
									( clientId ) =>
										store.getBlockName( clientId ) ===
										'core/group'
								)
								.map( ( clientId ) =>
									store.getBlockEditingMode( clientId )
								)
						),
					];
				} )
			)
			.toEqual( [ 'disabled' ] );
		await header.locator( '.wp-block-site-title' ).click();
		await expect
			.poll( () => getSelection( page ) )
			.toBe( 'core/site-title contentOnly' );

		// A menu listing the pages is picked as the menu, its Navigation
		// block, not the Page List in it.
		// Clicked where it is, as it can't take a click of its own.
		const item = await header
			.locator( '.wp-block-pages-list__item' )
			.first()
			.boundingBox();

		await page.mouse.click( item.x + 4, item.y + item.height / 2 );
		await expect
			.poll( () => getSelection( page ) )
			.toBe( 'core/navigation contentOnly' );

		// A design choice lets go of the block, and Escape steps back to
		// the choices, the header still open.
		await designBar
			.getByRole( 'button', { name: 'Layout', exact: true } )
			.click();
		await expect.poll( () => getSelection( page ) ).toBe( '' );
		await page.keyboard.press( 'Escape' );
		await expect(
			designBar.getByRole( 'button', { name: 'Layout', exact: true } )
		).toBeVisible();

		// Done editing locks it again.
		await designBar.getByRole( 'button', { name: 'Done editing' } ).click();
		await expect( designBar ).toHaveCount( 0 );
	} );

	test( 'bound values, like a menu link address, can be read', async ( {
		page,
		rest,
	} ) => {
		await openPage( page, rest );
		await setCanvasMode( page, 'Edit' );

		/*
		 * Core's editors register what reads a bound value as they start,
		 * and the lazy editor's scripts replace it as they load. Without it
		 * a menu link added from a page search reads "Link is empty".
		 */
		await expect
			.poll( () =>
				page.evaluate( () =>
					Object.entries( window.wp.blocks.getBlockBindingsSources() )
						.filter( ( [ name ] ) => name.startsWith( 'core/' ) )
						.map(
							( [ name, source ] ) =>
								`${ name }: ${ typeof source.getValues }`
						)
				)
			)
			.toEqual( [
				'core/pattern-overrides: function',
				'core/post-data: function',
				'core/post-meta: function',
				'core/term-data: function',
			] );
	} );

	test( 'an empty page offers a section or a blank start', async ( {
		page,
		rest,
	} ) => {
		await openPage( page, rest, { content: EMPTY_PAGE } );
		await setCanvasMode( page, 'Edit' );

		const placeholder = page.locator( '.easel-section-modes__empty' );

		await expect( placeholder ).toBeVisible( { timeout: 15000 } );

		// Add a section opens the picker.
		await placeholder
			.getByRole( 'button', { name: 'Add a section' } )
			.click();

		const picker = page.getByRole( 'dialog', { name: 'Add a section' } );

		await expect( picker ).toBeVisible();
		await page.keyboard.press( 'Escape' );
		await expect( picker ).toBeHidden();

		// Start blank adds a section to type into straight away.
		await placeholder
			.getByRole( 'button', { name: 'Start blank' } )
			.click();
		await expect( placeholder ).toHaveCount( 0 );
		await expect( page.locator( '.easel-section-modes' ) ).toHaveAttribute(
			'data-level',
			'blocks'
		);
		// Typed once the cursor is in the new block, which can trail the
		// section opening on a slow machine.
		await expect(
			getCanvasEditor( page )
				.contentFrame()
				.locator( '[contenteditable="true"]:focus' )
		).toHaveCount( 1 );
		await page.keyboard.type( 'Words on a blank page' );
		await expect(
			getCanvasEditor( page )
				.contentFrame()
				.getByText( 'Words on a blank page' )
		).toBeVisible();

		// It has no design to keep, so it isn't locked to its content: "/"
		// adds any block, and Enter after a heading starts a new line.
		await page.keyboard.press( 'Enter' );
		await page.keyboard.type( '/heading' );
		await expect(
			page.getByRole( 'option', { name: 'Heading', exact: true } )
		).toBeVisible();
		await page.keyboard.press( 'Enter' );
		await page.keyboard.type( 'A heading of my own' );
		await page.keyboard.press( 'Enter' );
		await page.keyboard.type( 'More words' );

		const canvas = getCanvasEditor( page ).contentFrame();

		await expect(
			canvas.locator( '[data-type="core/heading"]', {
				hasText: 'A heading of my own',
			} )
		).toBeVisible();
		await expect( canvas.getByText( 'More words' ) ).toBeVisible();
	} );

	test( "a section's blocks aren't locked, in Edit or out of it", async ( {
		page,
		rest,
	} ) => {
		await openPage( page, rest, {
			content:
				'<!-- wp:group {"layout":{"type":"constrained"}} --><div class="wp-block-group"><!-- wp:paragraph --><p>Inside a section</p><!-- /wp:paragraph --></div><!-- /wp:group -->',
		} );

		const getLocks = () =>
			page.evaluate( () => {
				const store = window.wp.data.select( 'core/block-editor' );
				const [ root ] = store.getBlocksByName( 'core/post-content' );

				return store
					.getBlockOrder( root )
					.map( ( clientId ) =>
						store.getBlockEditingMode( clientId )
					);
			} );

		await setCanvasMode( page, 'Edit' );
		await expect.poll( getLocks ).toEqual( [ 'default' ] );

		await setCanvasMode( page, 'Compose' );
		await setCanvasMode( page, 'Edit' );
		await expect.poll( getLocks ).toEqual( [ 'default' ] );

		// Nothing here counts as a change to the page.
		await expect( page.getByText( /unsaved change/ ) ).toHaveCount( 0 );
	} );
} );
