/**
 * External dependencies
 */
import {
	createRoot,
	flushSync,
	useCallback,
	useEffect,
	useRef,
} from '@wordpress/element';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const store = { dirty: [] };

const select = () => ( {
	__experimentalGetDirtyEntityRecords: () =>
		store.dirty.map( ( key ) => ( {
			kind: 'postType',
			name: 'page',
			key,
		} ) ),
	getEntityRecordNonTransientEdits: () => ( { title: 'Edited' } ),
	getEditedEntityRecord: () => ( { title: 'Edited' } ),
	getEntityRecordEdits: () => ( {} ),
} );

vi.mock( '../../settings', () => ( {
	namespace: 'create-not-learn-editor/v1',
	settings: { previewSession: 'session' },
} ) );

vi.mock( '../../records', () => ( {
	request: vi.fn( async () => ( { changed: false } ) ),
} ) );

vi.mock( '../../wordpress-packages', () => ( {
	coreDataStore: 'core',
	useCallback,
	useEffect,
	useRef,
	useRegistry: () => ( { select } ),
	useSelect: ( mapSelect ) => mapSelect( select ),
} ) );

/**
 * Internal dependencies
 */
import { request } from '../../records';
import {
	KEEP_ALIVE_MS,
	SEND_CHANGED,
	SEND_UNCHANGED,
	usePreviewChanges,
} from '../preview-changes';

let root;
let flush;

function Canvas( { isActive, onChange } ) {
	flush = usePreviewChanges( { isActive, onChange } );
	return null;
}

// Rendered at once, effects included.
function render( props ) {
	flushSync( () => root.render( <Canvas { ...props } /> ) );
}

// Runs timers, and the sends they queue.
async function wait( ms ) {
	await vi.advanceTimersByTimeAsync( ms );
}

beforeEach( () => {
	vi.useFakeTimers();
	store.dirty = [ 1 ];
	request.mockClear();
	request.mockResolvedValue( { changed: false } );
	root = createRoot( document.createElement( 'div' ) );
} );

afterEach( () => {
	flushSync( () => root.unmount() );
	vi.useRealTimers();
} );

describe( 'usePreviewChanges', () => {
	it( 'sends unchanged changes again on showing the preview', async () => {
		const onChange = vi.fn();
		render( { isActive: false, onChange } );

		expect( await flush() ).toBe( SEND_UNCHANGED );

		// The site had forgotten them.
		request.mockResolvedValue( { changed: true } );
		expect( await flush() ).toBe( SEND_CHANGED );
		expect( request ).toHaveBeenCalledTimes( 2 );
		expect( onChange ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'sends no changes only once', async () => {
		store.dirty = [];
		render( { isActive: false } );

		await flush();
		await flush();

		expect( request ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'sends them again now and then while browsing', async () => {
		render( { isActive: true } );
		await wait( 1000 );
		expect( request ).toHaveBeenCalledTimes( 1 );

		await wait( KEEP_ALIVE_MS );
		expect( request ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'sends them on coming back to the tab after a while', async () => {
		render( { isActive: true } );
		await wait( 1000 );

		window.dispatchEvent( new Event( 'focus' ) );
		await wait( 0 );
		expect( request ).toHaveBeenCalledTimes( 1 );

		// The computer slept, and the interval didn't fire.
		vi.setSystemTime( Date.now() + 2 * KEEP_ALIVE_MS );
		window.dispatchEvent( new Event( 'focus' ) );
		await wait( 0 );
		expect( request ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'stops sending when browsing ends', async () => {
		render( { isActive: true } );
		await wait( 1000 );
		render( { isActive: false } );

		await wait( 2 * KEEP_ALIVE_MS );
		expect( request ).toHaveBeenCalledTimes( 1 );
	} );
} );
