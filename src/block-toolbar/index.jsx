/**
 * The block toolbar, reworked along the lines of Gutenberg's proposal for it
 * (https://github.com/WordPress/gutenberg/issues/85204), from outside core's
 * toolbar rather than as a toolbar of our own.
 *
 * Core's toolbar stays, with its slots, keyboard handling and focus. Its own
 * pieces are restyled or hidden by the stylesheet, and what replaces them is
 * filled into its slots:
 *
 * - The block's name beside its icon, as the way to transform it, or as a
 *   label when there is nothing to turn it into.
 * - Full-size movers.
 * - A Layout menu and "+" for containers, in the block group. A section of
 *   the page has "+", its design choices and Layers instead.
 * - Settings, which opens the block's settings beside it in the site
 *   canvas, an options menu standing in for core's "⋮", with the style
 *   controls the toolbar used to show, and a trash button, at the end.
 * - Every block it sits in, beside core's select-parent button.
 * - Formatting with a text selection, next to it.
 *
 * Imported package by package rather than through `src/wordpress-packages`,
 * for the same reason as `src/editor-extensions/template-part-editing.js`.
 */

/**
 * WordPress dependencies
 */
import {
	BlockControls,
	store as blockEditorStore,
	useBlockEditingMode,
} from '@wordpress/block-editor';
import { ToolbarButton, ToolbarGroup } from '@wordpress/components';
import { useDispatch, useSelect } from '@wordpress/data';
import { addFilter } from '@wordpress/hooks';
import { __ } from '@wordpress/i18n';
import { trash } from '@wordpress/icons';

/**
 * Internal dependencies
 */
import { BlockSettingsButton } from '../block-settings/button';
import { useSectionTools } from '../site-canvas/mode';
import { CoreMenuItemsHost, useCoreMenuItems } from './core-menu-items';
import { ContainerControls, isContainerBlock } from './layout-menu';
import { registerNameMenu, useNameMenu } from './name-menu';
import { OptionsMenu } from './options-menu';
import { ParentSelector } from './parent-selector';
import { SectionControls } from './section-controls';
import { useBlockShortcuts } from './shortcuts';
import { registerToolbarKeyboard } from './toolbar-keyboard';
import { useFloatingFormatToolbar } from './use-floating-format-toolbar';
import { useParentSelectorFit } from './use-parent-selector-fit';

/**
 * Delete, at the end of the toolbar, now there is room for it. Where Edit
 * content adds its own Remove (`src/site-canvas/section-modes/`), which also
 * keeps the section's layout and offers Restore, the stylesheet hides this.
 *
 * @param {Object} props
 * @param {string} props.clientId Block client ID.
 * @return {?Element} The button.
 */
function TrashButton( { clientId } ) {
	const canRemove = useSelect(
		( select ) => select( blockEditorStore ).canRemoveBlock( clientId ),
		[ clientId ]
	);
	const { removeBlocks } = useDispatch( blockEditorStore );
	const { remove } = useBlockShortcuts();

	if ( ! canRemove ) {
		return null;
	}

	return (
		<ToolbarButton
			className="easel-block-toolbar__trash"
			icon={ trash }
			label={ __( 'Delete', 'easel' ) }
			shortcut={ remove?.displayShortcut }
			onClick={ () => removeBlocks( [ clientId ], true ) }
		/>
	);
}

/**
 * What the selected block adds to core's toolbar.
 *
 * @param {Object}   props
 * @param {string}   props.clientId      Block client ID.
 * @param {string}   props.name          Block name.
 * @param {Object}   props.attributes    Block attributes.
 * @param {Function} props.setAttributes Block attribute setter.
 * @return {Element} The fills.
 */
function BlockToolbarFills( { clientId, name, attributes, setAttributes } ) {
	const { hostRef, read, observe } = useCoreMenuItems();
	const isDefaultEditingMode = useBlockEditingMode() === 'default';
	const isContainer = isDefaultEditingMode && isContainerBlock( name );
	// Its design choices, when it is the section the site canvas has picked.
	const sectionViews = useSectionTools( clientId );

	useFloatingFormatToolbar( clientId );
	// A section is called that, unless it has been given a name.
	const sectionTitle = sectionViews
		? attributes?.metadata?.name || __( 'Section', 'easel' )
		: null;

	useNameMenu( clientId, sectionTitle, isContainer );
	useParentSelectorFit( clientId );

	return (
		<>
			{ /* A section is the outermost thing to pick, so has no parent
			     to offer. */ }
			{ ! sectionViews && (
				<BlockControls group="parent">
					<ParentSelector clientId={ clientId } />
				</BlockControls>
			) }
			{ sectionViews && (
				<BlockControls group="block">
					<SectionControls
						clientId={ clientId }
						title={ sectionTitle }
						views={ sectionViews }
						isContainer={ isContainer }
					/>
				</BlockControls>
			) }
			{ isContainer && ! sectionViews && (
				<BlockControls group="block">
					<ContainerControls
						clientId={ clientId }
						name={ name }
						attributes={ attributes }
						setAttributes={ setAttributes }
					/>
				</BlockControls>
			) }
			<BlockControls group="other">
				<ToolbarGroup className="easel-block-toolbar__end">
					{ /* The block's settings, beside it, where the editor has
					     no sidebar for them (`src/block-settings/`). */ }
					<BlockSettingsButton />
					<OptionsMenu
						clientId={ clientId }
						name={ name }
						attributes={ attributes }
						setAttributes={ setAttributes }
						isContainer={ isContainer }
						title={ sectionTitle }
						sectionViews={ sectionViews }
						readCoreItems={ read }
						observeCoreItems={ observe }
					/>
					{ /* A section's Delete is in its options menu. */ }
					{ ! sectionViews && <TrashButton clientId={ clientId } /> }
				</ToolbarGroup>
			</BlockControls>
			<CoreMenuItemsHost clientId={ clientId } hostRef={ hostRef } />
		</>
	);
}

function withBlockToolbar( BlockEdit ) {
	return function BlockToolbarBlockEdit( props ) {
		return (
			<>
				<BlockEdit { ...props } />
				{ props.isSelected && (
					<BlockToolbarFills
						clientId={ props.clientId }
						name={ props.name }
						attributes={ props.attributes }
						setAttributes={ props.setAttributes }
					/>
				) }
			</>
		);
	};
}

/**
 * Register the reworked block toolbar with the editor.
 */
export function registerBlockToolbar() {
	document.documentElement.classList.add( 'easel-has-block-toolbar' );
	registerToolbarKeyboard();
	registerNameMenu();

	addFilter( 'editor.BlockEdit', 'easel/block-toolbar', withBlockToolbar );
}
