/**
 * External dependencies
 */
import { describe, expect, test } from 'vitest';

/**
 * Internal dependencies
 */
import {
	getEditRoute,
	getLiveUrl,
	getPreviewFrameUrl,
	isPreviewFrameUrl,
	isSameLocation,
} from '../urls';

const ORIGIN = window.location.origin;

describe( 'site canvas URLs', () => {
	test( 'previews only pages on this site', () => {
		expect( getPreviewFrameUrl( '/about/' ) ).toBe(
			`${ ORIGIN }/about/?easel-editor-preview=1`
		);
		expect( getPreviewFrameUrl( 'https://wordpress.org/' ) ).toBe( '' );
		expect( getPreviewFrameUrl( 'mailto:hi@example.com' ) ).toBe( '' );
		expect( getPreviewFrameUrl( '' ) ).toBe( '' );
	} );

	test( 'tells a preview URL from a live one', () => {
		expect( isPreviewFrameUrl( '/about/?easel-editor-preview=1' ) ).toBe(
			true
		);
		expect( isPreviewFrameUrl( '/about/' ) ).toBe( false );
	} );

	test( 'gives the live URL for a preview', () => {
		expect(
			getLiveUrl(
				`${ ORIGIN }/about/?easel-editor-preview=1&easel-editor-preview-refresh=2`
			)
		).toBe( `${ ORIGIN }/about/` );
	} );

	test( 'leaves an unsaved layout out of the live URL', () => {
		expect(
			getLiveUrl(
				`${ ORIGIN }/about/?easel-editor-preview=1&easel-editor-template=page-no-title`
			)
		).toBe( `${ ORIGIN }/about/` );
	} );

	test( 'leaves a previewed layout out of the live URL', () => {
		expect(
			getLiveUrl(
				`${ ORIGIN }/hello/?easel-editor-preview=1&easel-editor-layout=single`
			)
		).toBe( `${ ORIGIN }/hello/` );
	} );

	test( 'leaves an unsaved homepage choice out of the live URL', () => {
		expect(
			getLiveUrl(
				`${ ORIGIN }/?easel-editor-preview=1&easel-editor-show-on-front=posts`
			)
		).toBe( `${ ORIGIN }/` );
	} );

	test( 'treats an unsaved homepage choice as a different view to load', () => {
		expect(
			isSameLocation(
				`${ ORIGIN }/?easel-editor-preview=1`,
				`${ ORIGIN }/?easel-editor-show-on-front=posts`
			)
		).toBe( false );
	} );

	test( 'treats an unsaved layout as a different view to load', () => {
		expect(
			isSameLocation(
				`${ ORIGIN }/about/?easel-editor-preview=1`,
				`${ ORIGIN }/about/?easel-editor-template=page-no-title`
			)
		).toBe( false );
	} );

	test( 'matches a page however it is viewed', () => {
		expect(
			isSameLocation(
				'/about',
				`${ ORIGIN }/about/?easel-editor-preview=1`
			)
		).toBe( true );
		expect(
			isSameLocation(
				'/?page_id=3&preview=true',
				'/?easel-editor-preview=1&page_id=3'
			)
		).toBe( true );
		expect( isSameLocation( '/about/', '/contact/' ) ).toBe( false );
		expect( isSameLocation( '', '' ) ).toBe( false );
	} );

	test( 'routes templates and posts to the full-screen editor', () => {
		expect(
			getEditRoute( { postId: 'theme//home', postType: 'wp_template' } )
		).toEqual( { search: { postId: 'theme//home' }, to: '/wp_template' } );
		expect( getEditRoute( { postId: 2, postType: 'page' } ) ).toEqual( {
			to: '/types/page/edit/2',
		} );
		expect( getEditRoute( null ) ).toBeNull();
	} );
} );
