/**
 * External dependencies
 */
import { describe, expect, it } from 'vitest';

/**
 * Internal dependencies
 */
import { TOOLS } from '../declarations';

describe( 'TOOLS', () => {
	it( 'names every tool once, each starting easel-', () => {
		const names = TOOLS.map( ( tool ) => tool.name );

		expect( new Set( names ).size ).toBe( names.length );
		names.forEach( ( name ) =>
			expect( name ).toMatch( /^easel-[a-z-]+$/ )
		);
	} );

	it( 'describes each tool and its input as WebMCP expects', () => {
		TOOLS.forEach( ( tool ) => {
			expect( tool.description.length ).toBeGreaterThan( 40 );
			expect( tool.inputSchema.type ).toBe( 'object' );
			expect( typeof tool.annotations.readOnlyHint ).toBe( 'boolean' );
			( tool.inputSchema.required || [] ).forEach( ( key ) =>
				expect( tool.inputSchema.properties ).toHaveProperty( key )
			);
		} );
	} );

	it( 'marks only the reading tools as read-only', () => {
		const readOnly = TOOLS.filter(
			( tool ) => tool.annotations.readOnlyHint
		).map( ( tool ) => tool.name );

		expect( readOnly ).toEqual( [
			'easel-connect',
			'easel-start-task',
			'easel-list-pages',
			'easel-open-page',
			'easel-get-page',
			'easel-get-designs',
			'easel-get-site-style',
			'easel-get-changes',
		] );
	} );
} );
