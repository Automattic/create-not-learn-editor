/**
 * Block settings beside the block: core's block inspector in a card next to
 * the selected block, opened from Settings in the block toolbar, after
 * Nevelson in Automattic/site-editing-experiments. Only in the site canvas's
 * editor, which has no sidebar. See the folder's README.
 *
 * Imported package by package rather than through `src/wordpress-packages`,
 * as `src/block-toolbar/` is, since app init registers it.
 */

/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { useRegistry, useSelect } from '@wordpress/data';
import { createPortal, useEffect } from '@wordpress/element';
import { registerPlugin } from '@wordpress/plugins';

/**
 * Internal dependencies
 */
import { useIsEditCanvas } from '../editor-layer/canvas-mode';
import { MODE_EDIT, useCanvasMode } from '../site-canvas/mode';
import { TOGGLE_CLASS } from './button';
import { BlockSettingsPanel, EDITOR_SELECTOR } from './panel';
import { STORE_NAME, blockSettingsActions } from './store';

// Core's sidebar's scope and its Block and Page tabs.
const SIDEBAR_SCOPE = 'core';
const SIDEBAR_BLOCK = 'edit-post/block';
const SIDEBAR_DOCUMENT = 'edit-post/document';

/**
 * Keep core's hidden sidebar off its Block tab while the panel is open.
 * Its inspector would render the same slots as the panel's, and only one of
 * them gets the block's settings. Switching tab doesn't change whether the
 * sidebar is open, which is all core saves.
 *
 * @param {boolean} isOpen Whether the panel is open.
 */
function useSidebarOffBlockTab( isOpen ) {
	const registry = useRegistry();

	useEffect( () => {
		if ( ! isOpen ) {
			return;
		}
		const check = () => {
			const area = registry
				.select( 'core/interface' )
				?.getActiveComplementaryArea( SIDEBAR_SCOPE );
			if ( area === SIDEBAR_BLOCK ) {
				registry
					.dispatch( 'core/interface' )
					.enableComplementaryArea( SIDEBAR_SCOPE, SIDEBAR_DOCUMENT );
			}
		};
		check();
		return registry.subscribe( check );
	}, [ isOpen, registry ] );
}

function closePanel( { returnFocus } = {} ) {
	blockSettingsActions().setOpen( false );
	if ( returnFocus ) {
		document.querySelector( `.${ TOGGLE_CLASS }` )?.focus();
	}
}

/**
 * Mounted from boot's plugin area, inside the editor's slot providers, so
 * every block's `InspectorControls` fill reaches the panel's inspector.
 *
 * @return {?Element} The panel, while it is open on a selection.
 */
function BlockSettings() {
	const isEditCanvas = useIsEditCanvas();
	const isAvailable = useCanvasMode() === MODE_EDIT && ! isEditCanvas;

	useEffect( () => {
		blockSettingsActions().setAvailable( isAvailable );
	}, [ isAvailable ] );

	const { clientIds, isOpen, isTyping, offset } = useSelect( ( select ) => {
		const blockEditor = select( blockEditorStore );
		const multi = blockEditor.getMultiSelectedBlockClientIds();
		const one = blockEditor.getSelectedBlockClientId();
		return {
			clientIds: ( multi.length ? multi : [ one ] )
				.filter( Boolean )
				.join(),
			isOpen: select( STORE_NAME ).isOpen(),
			isTyping: blockEditor.isTyping(),
			offset: select( STORE_NAME ).getOffset(),
		};
	}, [] );
	const isShown = isOpen && !! clientIds;

	useSidebarOffBlockTab( isShown );

	// The panel goes in the editor's content area, a stacking context of its
	// own, so the block toolbar and its menus go over it.
	const host = isShown
		? document.querySelector(
				`${ EDITOR_SELECTOR } .interface-interface-skeleton__content`
			)
		: null;

	if ( ! host ) {
		return null;
	}

	return createPortal(
		<BlockSettingsPanel
			clientIds={ clientIds.split( ',' ) }
			isTyping={ isTyping }
			offset={ offset }
			setOffset={ blockSettingsActions().setOffset }
			onClose={ closePanel }
		/>,
		host
	);
}

/**
 * Register the panel with the editor. The toolbar's Settings button is
 * `BlockSettingsButton`, from `button.jsx`.
 */
export function registerBlockSettings() {
	registerPlugin( 'create-not-learn-editor-block-settings', {
		render: BlockSettings,
	} );
}
