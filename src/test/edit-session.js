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
import {
	getEditsBeforeEditSession,
	getRecordId,
	getUnsavedBeforeEditSession,
} from '../edit-session';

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

describe( 'getEditsBeforeEditSession', () => {
	const record = { kind: 'postType', name: 'page', key: 12 };
	const saved = { id: 12, modified: '2026-12-01T10:00:00' };
	const edits = { title: 'Changed in its settings' };
	const editsBefore = new Map( [
		[ page, { edits, savedVersion: saved.modified } ],
	] );

	test( 'is nothing with no session', () => {
		expect( getEditsBeforeEditSession( null, record, saved ) ).toBeNull();
	} );

	test( 'is nothing for a record unchanged before Edit', () => {
		expect(
			getEditsBeforeEditSession(
				editsBefore,
				{ ...record, key: 13 },
				saved
			)
		).toBeNull();
	} );

	test( 'keeps what the page had unsaved before Edit', () => {
		expect( getEditsBeforeEditSession( editsBefore, record, saved ) ).toBe(
			edits
		);
	} );

	test( 'is nothing once the page has been saved since Edit', () => {
		expect(
			getEditsBeforeEditSession( editsBefore, record, {
				...saved,
				modified: '2026-12-01T10:05:00',
			} )
		).toBeNull();
	} );

	test( 'tells a record without a modified time by the record', () => {
		const layout = { kind: 'postType', name: 'wp_template', key: 'x//y' };
		const savedLayout = { id: 'x//y' };
		const before = new Map( [
			[ getRecordId( layout ), { edits, savedVersion: savedLayout } ],
		] );

		expect( getEditsBeforeEditSession( before, layout, savedLayout ) ).toBe(
			edits
		);
		expect(
			getEditsBeforeEditSession( before, layout, { id: 'x//y' } )
		).toBeNull();
	} );
} );
