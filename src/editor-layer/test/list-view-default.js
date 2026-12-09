/**
 * External dependencies
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * Internal dependencies
 */
import {
	guardListViewOpen,
	requestDocumentPanelOpen,
} from '../list-view-default';

// A stand-in for the registry, holding only core's List View flag.
function createRegistry() {
	const listeners = new Set();
	const state = { isOpen: false };
	const registry = {
		state,
		select: () => ( { isListViewOpened: () => state.isOpen } ),
		dispatch: () => ( {
			setIsListViewOpened: ( isOpen ) => {
				state.isOpen = isOpen;
				listeners.forEach( ( listener ) => listener() );
			},
		} ),
		subscribe: ( listener ) => {
			listeners.add( listener );
			return () => listeners.delete( listener );
		},
	};
	return registry;
}

describe( 'guardListViewOpen', () => {
	let registry;
	let stop;

	beforeEach( () => {
		registry = createRegistry();
		stop = guardListViewOpen( registry );
	} );

	afterEach( () => stop() );

	it( 'closes the List View core opens on its own, as on mount', () => {
		registry.dispatch().setIsListViewOpened( true );

		expect( registry.state.isOpen ).toBe( false );
	} );

	it( 'leaves an open the rail asked for', () => {
		requestDocumentPanelOpen();
		registry.dispatch().setIsListViewOpened( true );

		expect( registry.state.isOpen ).toBe( true );
	} );

	it( 'leaves an open from the keyboard shortcut', () => {
		document.dispatchEvent( new window.KeyboardEvent( 'keydown' ) );
		registry.dispatch().setIsListViewOpened( true );

		expect( registry.state.isOpen ).toBe( true );
	} );

	it( 'asks once per open', () => {
		requestDocumentPanelOpen();
		registry.dispatch().setIsListViewOpened( true );
		registry.dispatch().setIsListViewOpened( false );
		registry.dispatch().setIsListViewOpened( true );

		expect( registry.state.isOpen ).toBe( false );
	} );
} );
