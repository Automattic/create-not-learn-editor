/**
 * External dependencies
 */
import { describe, expect, test, vi } from 'vitest';

vi.mock( '@wordpress/core-data', () => ( { store: {} } ) );
vi.mock( '@wordpress/data', () => ( {
	createReduxStore: vi.fn( () => ( {} ) ),
	dispatch: vi.fn(),
	register: vi.fn(),
	select: vi.fn(),
	useSelect: vi.fn(),
} ) );
vi.mock( '@wordpress/element', () => ( { useMemo: vi.fn() } ) );

/**
 * Internal dependencies
 */
import { getRecordId, getUnsavedBeforeEditSession } from '../edit-session';

const page = getRecordId( { kind: 'postType', name: 'page', key: 12 } );
const styles = getRecordId( {
	kind: 'root',
	name: 'globalStyles',
	key: 3,
} );

describe( 'getUnsavedBeforeEditSession', () => {
	test( 'is null with no session', () => {
		expect( getUnsavedBeforeEditSession( null, page ) ).toBeNull();
	} );

	test( 'keeps what was unsaved elsewhere out of the session', () => {
		const unsavedBefore = new Set( [ styles ] );

		expect( getUnsavedBeforeEditSession( unsavedBefore, page ) ).toBe(
			unsavedBefore
		);
	} );

	test( 'always counts the page being edited as the session’s', () => {
		const kept = getUnsavedBeforeEditSession(
			new Set( [ page, styles ] ),
			page
		);

		expect( [ ...kept ] ).toEqual( [ styles ] );
	} );

	test( 'matches the page whether its id is a number or a string', () => {
		expect(
			getUnsavedBeforeEditSession(
				new Set( [ page ] ),
				getRecordId( { kind: 'postType', name: 'page', key: '12' } )
			).size
		).toBe( 0 );
	} );
} );
