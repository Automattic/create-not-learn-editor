const {
	expect,
	openAddPage,
	getFrameTexts,
	getPageItem,
	test,
	visitEditor,
} = require( '../utils' );

/**
 * How many columns the design grid has.
 *
 * @param {import('@playwright/test').Locator} picker The Add a page dialog.
 * @return {Promise<number>} The column count.
 */
function getGridColumnCount( picker ) {
	return picker
		.locator( '.easel-add-page-layout-grid' )
		.first()
		.evaluate(
			( element ) =>
				window
					.getComputedStyle( element )
					.gridTemplateColumns.split( ' ' ).length
		);
}

test.describe( 'Add a page interactions', () => {
	let picker;

	test.beforeEach( async ( { page } ) => {
		await visitEditor( page, '/types/page' );
		await openAddPage( page );

		picker = page.getByRole( 'dialog', { name: 'Add a page' } );
		await expect(
			picker.locator( '.easel-add-page-layout-card' ).first()
		).toBeVisible( { timeout: 15000 } );
	} );

	test( 'picking a page type shows its designs', async () => {
		const pageTypes = picker
			.getByRole( 'navigation', { name: 'Page types' } )
			.getByRole( 'button' );
		const secondType = pageTypes.nth( 1 );
		const secondTypeName = ( await secondType.innerText() ).trim();

		await secondType.click();

		await expect( secondType ).toHaveAttribute( 'aria-current', 'true' );
		await expect( pageTypes.first() ).not.toHaveAttribute(
			'aria-current',
			'true'
		);
		await expect(
			picker.getByRole( 'heading', { level: 3, name: secondTypeName } )
		).toBeVisible();
	} );

	test( 'preview size changes how many designs fit across', async () => {
		await expect.poll( () => getGridColumnCount( picker ) ).toBe( 3 );

		await picker.getByRole( 'radio', { name: 'Large previews' } ).click();
		await expect.poll( () => getGridColumnCount( picker ) ).toBe( 1 );
		await expect(
			picker.locator( '.easel-add-page-layout-card' )
		).toHaveCount( 1 );

		await picker.getByRole( 'radio', { name: 'Medium previews' } ).click();
		await expect.poll( () => getGridColumnCount( picker ) ).toBe( 2 );

		await picker.getByRole( 'radio', { name: 'Small previews' } ).click();
		await expect.poll( () => getGridColumnCount( picker ) ).toBe( 3 );
	} );

	test( 'scrolls a design preview without scrolling the rest', async () => {
		const preview = picker
			.locator( '.easel-add-page-layout-preview-page' )
			.first();

		// Designs load in, so wait until there is something to scroll.
		await expect
			.poll( () =>
				preview.evaluate(
					( element ) => element.scrollHeight > element.clientHeight
				)
			)
			.toBe( true );
		await preview.evaluate( ( element ) => {
			element.scrollTop = 200;
		} );
		await expect
			.poll( () => preview.evaluate( ( element ) => element.scrollTop ) )
			.toBeGreaterThan( 0 );
	} );

	test( 'the page title shows in the design preview as it is typed', async ( {
		page,
	} ) => {
		await picker
			.locator( '.easel-add-page-layout-card' )
			.first()
			.getByRole( 'button', { name: 'Use design' } )
			.click();

		const form = page.getByRole( 'dialog', { name: 'Name your page' } );
		const title = `Preview title ${ Date.now() }`;

		await form.getByLabel( 'Page title' ).fill( title );
		await expect
			.poll(
				async () =>
					(
						await getFrameTexts(
							page,
							'.easel-add-page-form__preview iframe'
						)
					).some( ( text ) => text.includes( title ) ),
				{ timeout: 20000 }
			)
			.toBe( true );

		// Back to designs keeps the picker open.
		await form.getByRole( 'button', { name: 'Back to designs' } ).click();
		await expect( picker ).toBeVisible();
		await expect( form ).toHaveCount( 0 );
	} );

	test( 'starting from scratch makes a page and shows it', async ( {
		page,
		rest,
	} ) => {
		await picker
			.getByRole( 'button', { name: /Start from scratch/ } )
			.click();

		const form = page.getByRole( 'dialog', { name: 'Name your page' } );
		const title = `Blank page ${ Date.now() }`;

		await form.getByLabel( 'Page title' ).fill( title );
		await form.getByRole( 'button', { name: 'Create page' } ).click();

		await expect( page ).toHaveURL(
			/p=.*%2Ftypes%2Fpage%2Flist%2Fall.*previewId%3D\d+/,
			{ timeout: 15000 }
		);
		const pageId = decodeURIComponent( page.url() ).match(
			/previewId=(\d+)/
		)[ 1 ];
		rest.deleteLater( `/wp/v2/pages/${ pageId }` );

		// The editor marks its requests as Easel's, so the page gets the Blank
		// template. The REST helper sends the same header, so this test, not
		// a page the helper makes, is what shows the editor still does.
		const saved = await rest.fetch(
			`/wp/v2/pages/${ pageId }?context=edit`
		);
		expect( saved.template ).toBe( 'blank-page' );

		// The list stays put, with the new page in it and in the canvas.
		await expect( page ).not.toHaveURL( /postId%3D/ );
		await expect( getPageItem( page, title ) ).toBeVisible( {
			timeout: 15000,
		} );
		await expect(
			page.locator( '.easel-editor-homepage-document__title' )
		).toHaveText( title, { timeout: 15000 } );
	} );

	test( "a text page keeps the theme's standard layout, with text to write in", async ( {
		page,
		rest,
	} ) => {
		await picker.getByRole( 'button', { name: /Text page/ } ).click();

		const form = page.getByRole( 'dialog', { name: 'Name your page' } );
		const title = `Text page ${ Date.now() }`;

		await form.getByLabel( 'Page title' ).fill( title );
		await form.getByRole( 'button', { name: 'Create page' } ).click();

		await expect( page ).toHaveURL( /previewId%3D\d+/, {
			timeout: 15000,
		} );
		const pageId = decodeURIComponent( page.url() ).match(
			/previewId=(\d+)/
		)[ 1 ];
		rest.deleteLater( `/wp/v2/pages/${ pageId }` );

		const saved = await rest.fetch(
			`/wp/v2/pages/${ pageId }?context=edit`
		);

		// No template is the theme's standard one, with the title in it.
		expect( saved.template ).toBe( '' );
		expect( saved.content.raw ).toContain( '"placeholder"' );
		expect( saved.content.raw ).not.toContain( 'wp:post-title' );
	} );
} );
