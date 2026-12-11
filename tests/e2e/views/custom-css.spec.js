/**
 * Easel offers no global styles CSS editing, as WordPress.org's plugin review
 * asked, while the Site Editor keeps its own. See `includes/custom-css.php`.
 */
const { expect, test, visitEditor } = require( '../utils' );

const SITE_EDITOR_STYLES = '/wp-admin/site-editor.php?p=%2Fstyles';

/**
 * Wait for the editor to load the site's global styles, which decide whether
 * the CSS editor is offered. Start waiting before the page loads.
 *
 * @param {import('@playwright/test').Page} page
 * @return {Promise<import('@playwright/test').Response>} The record's response.
 */
function waitForGlobalStyles( page ) {
	return page.waitForResponse(
		( response ) =>
			response.request().method() === 'GET' &&
			/\/wp\/v2\/global-styles\/\d+(\?|$)/.test(
				decodeURIComponent( response.url() )
			)
	);
}

/**
 * Open the styles editor's More menu.
 *
 * @param {import('@playwright/test').Page} page
 */
async function openStylesMenu( page ) {
	await page
		.getByRole( 'button', { name: 'More', exact: true } )
		.click( { timeout: 20000 } );
	// The menu is open once its one item every editor has shows.
	await expect(
		page.getByRole( 'menuitem', { name: 'Reset styles' } )
	).toBeVisible();
}

test.describe( 'Custom CSS', () => {
	test( "Easel's Styles screen has no CSS editor", async ( { page } ) => {
		const globalStyles = waitForGlobalStyles( page );
		await visitEditor( page, '/styles' );
		const { _links: links } = await ( await globalStyles ).json();

		expect( links ).not.toHaveProperty( [ 'wp:action-edit-css' ] );

		await openStylesMenu( page );

		await expect(
			page.getByRole( 'menuitem', { name: 'Additional CSS' } )
		).toHaveCount( 0 );
	} );

	test( 'the Site Editor keeps its CSS editor', async ( { page } ) => {
		await page.goto( SITE_EDITOR_STYLES );
		await openStylesMenu( page );

		await page.getByRole( 'menuitem', { name: 'Additional CSS' } ).click();

		await expect(
			page.getByRole( 'textbox', { name: 'Additional CSS' } )
		).toBeVisible();
	} );

	test( 'opening Easel first leaves the Site Editor its CSS editor', async ( {
		page,
	} ) => {
		await visitEditor( page, '/styles' );
		await openStylesMenu( page );
		await page.keyboard.press( 'Escape' );

		await page.goto( SITE_EDITOR_STYLES );
		await openStylesMenu( page );

		await expect(
			page.getByRole( 'menuitem', { name: 'Additional CSS' } )
		).toBeVisible();
	} );
} );
