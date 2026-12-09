/**
 * Keeps core's "Always open List View" preference from opening the document
 * panel when an editor mounts.
 *
 * Core's `EditorInterface` opens its Document Overview, the panel the document
 * rail opens here, whenever an editor enters edit mode, if that preference is
 * on. The site canvas mounts core's editor in edit mode on every visit, so the
 * panel popped open on load for anyone who had turned it on in wp-admin. Here
 * the panel is opened from the rail. Turning the preference off would save it
 * for wp-admin's editors too, so an open nobody asked for is closed instead,
 * in the same dispatch, before it paints.
 *
 * An open is asked for when it comes from the rail, which marks it with
 * `requestDocumentPanelOpen()`, or from a key press, which is core's Document
 * Overview shortcut. The flag is kept on `window` because the rail and the
 * editor layer are built into separate bundles.
 *
 * See "Core's 'Always open List View' preference" in
 * `docs/editor-workarounds.md`.
 */

/**
 * WordPress dependencies
 */
import { useRegistry } from '@wordpress/data';
import { useEffect } from '@wordpress/element';

const EDITOR_STORE = 'core/editor';
const REQUEST_FLAG = '__easelDocumentPanelOpenRequested';

/**
 * Mark the next open of core's List View as one the person asked for.
 */
export function requestDocumentPanelOpen() {
	window[ REQUEST_FLAG ] = true;
}

/**
 * Close core's List View whenever something opens it unasked.
 *
 * @param {Object}   registry The data registry the editor uses.
 * @param {Document} doc      Where key presses are heard. Injectable for tests.
 * @return {Function} Stops guarding.
 */
export function guardListViewOpen( registry, doc = document ) {
	let isKeyPress = false;
	let timeout;
	const onKeyDown = () => {
		isKeyPress = true;
		window.clearTimeout( timeout );
		timeout = window.setTimeout( () => ( isKeyPress = false ) );
	};
	doc.addEventListener( 'keydown', onKeyDown, true );

	const isOpened = () =>
		Boolean( registry.select( EDITOR_STORE )?.isListViewOpened?.() );
	let wasOpen = isOpened();

	const unsubscribe = registry.subscribe( () => {
		const isOpen = isOpened();
		if ( isOpen === wasOpen ) {
			return;
		}
		wasOpen = isOpen;

		if ( ! isOpen ) {
			return;
		}

		const isRequested = Boolean( window[ REQUEST_FLAG ] );
		delete window[ REQUEST_FLAG ];
		if ( isRequested || isKeyPress ) {
			return;
		}

		wasOpen = false;
		registry.dispatch( EDITOR_STORE ).setIsListViewOpened( false );
	}, EDITOR_STORE );

	return () => {
		unsubscribe();
		doc.removeEventListener( 'keydown', onKeyDown, true );
		window.clearTimeout( timeout );
	};
}

export function useListViewOpenGuard() {
	const registry = useRegistry();

	useEffect( () => guardListViewOpen( registry ), [ registry ] );
}
