/**
 * External dependencies
 */
import { describe, expect, test } from 'vitest';

/**
 * Internal dependencies
 */
import { getDescription } from '../descriptions';
import { DETAILS_TAB, LAYERS_TAB, OUTLINE_TAB } from '../state';

describe( 'getDescription', () => {
	test( 'says what a page’s Details can change', () => {
		expect( getDescription( DETAILS_TAB, 'page' ) ).toBe(
			'See and change this page’s title, status, address and layout.'
		);
	} );

	test( 'promises no more than a name and length for anything else', () => {
		for ( const postType of [
			'post',
			'wp_template',
			'wp_template_part',
			'book',
			undefined,
		] ) {
			expect( getDescription( DETAILS_TAB, postType ) ).not.toMatch(
				/status|address|layout/
			);
		}
	} );

	test( 'describes every panel for every kind of document', () => {
		for ( const postType of [ 'page', 'post', 'wp_template', null ] ) {
			for ( const tab of [ DETAILS_TAB, LAYERS_TAB, OUTLINE_TAB ] ) {
				expect( getDescription( tab, postType ) ).toEqual(
					expect.any( String )
				);
			}
		}
	} );
} );
