/**
 * The block's options menu: one labelled menu for the block tools that were
 * spread along the toolbar, with flyouts to keep it short.
 *
 * Style choices that usually come from the site's styles, like text
 * alignment and size, move here from the toolbar, each showing the value in
 * use. Then the formatting fallback, styles, inserting, the clipboard, and
 * "More" for what is used least, where core's and plugins' own items go.
 *
 * It stands in for core's "⋮" menu, which the stylesheet hides when this is
 * there. See `core-menu-items.jsx` for how core's items get here.
 */

/**
 * WordPress dependencies
 */
import {
	store as blockEditorStore,
	useBlockEditingMode,
	useSettings,
} from '@wordpress/block-editor';
import {
	getBlockType,
	hasBlockSupport,
	store as blocksStore,
} from '@wordpress/blocks';
import { useDispatch, useRegistry, useSelect } from '@wordpress/data';
import {
	Fragment,
	useCallback,
	useEffect,
	useRef,
	useState,
} from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import {
	formatBold,
	formatItalic,
	group,
	lock,
	pencil,
	seen,
	settings as optionsIcon,
	symbol,
	typography,
	ungroup,
	unlock,
	unseen,
} from '@wordpress/icons';
import { Menu } from '@wordpress/ui';

/**
 * Internal dependencies
 */
import {
	getActiveStyle,
	getStyleChoices,
	getStyleClassName,
} from '../editor-extensions/block-style-details';
import { useIsPlacedByLayout } from './layout-placed';
import {
	getActiveFontSizeSlug,
	getFontSizeAttributes,
	getFontSizeHint,
	TEXT_BLOCKS,
} from '../editor-extensions/font-size-details';
import {
	fromRadio,
	getChoiceLabel,
	getTextAlignment,
	NONE,
	useBlockWidths,
} from './alignment';
import {
	copyBlocks,
	copyStyles,
	cutBlocks,
	pasteStyles,
} from './block-actions';
import { ColorPickerPopover, ColorSubmenu, useBlockColors } from './colors';
import { readToolbarTools } from './core-menu-items';
import {
	Flyout,
	MenuSearch,
	MenuSearchProvider,
	useSearchLabel,
} from './menu-search';
import { toShortcut, useBlockShortcuts } from './shortcuts';
import { ToolbarMenu, useLeaveFocus } from './toolbar-menu';
import { toggleSectionTool } from '../site-canvas/mode';

/* eslint-disable @wordpress/i18n-text-domain -- core's own words for its
   controls, which these find them by, so core's translations. */

/**
 * Core's items that sit with Group rather than in More, as the design has
 * them, matched by core's words for them.
 */
const TOP_LEVEL_CORE_ITEMS = new Set( [
	__( 'Group' ),
	__( 'Ungroup' ),
	__( 'Create pattern' ),
] );

/**
 * Icons for core's items, by their words, as the design draws them.
 */
const CORE_ITEM_ICONS = {
	[ __( 'Group' ) ]: group,
	[ __( 'Ungroup' ) ]: ungroup,
	[ __( 'Create pattern' ) ]: symbol,
	[ __( 'Lock' ) ]: lock,
	[ __( 'Unlock' ) ]: unlock,
	[ __( 'Rename' ) ]: pencil,
	[ __( 'Hide' ) ]: unseen,
	[ __( 'Show' ) ]: seen,
};

/**
 * Core's labels for its format buttons, which Format presses.
 */
const CORE_FORMAT_LABELS = {
	bold: __( 'Bold' ),
	italic: __( 'Italic' ),
};

/* eslint-enable @wordpress/i18n-text-domain */

/**
 * A flyout of choices, showing the one in use beside its name.
 *
 * @param {Object}   props
 * @param {string}   props.label         The flyout's name.
 * @param {string}   [props.searchLabel] Its name in search results, where it has no group around it to explain it.
 * @param {Object}   [props.icon]        Its icon.
 * @param {Object[]} props.options       Choices, `{ value, label, icon, hint }`.
 * @param {string}   props.value         The choice in use.
 * @param {Function} props.onChange      Called with the choice picked.
 * @return {Element} The flyout.
 */
function ChoiceSubmenu( {
	label,
	searchLabel = label,
	icon,
	options,
	value,
	onChange,
} ) {
	return (
		<Flyout
			label={ searchLabel }
			trigger={
				<Menu.SubmenuTrigger
					prefix={ icon && <Menu.PrefixIcon icon={ icon } /> }
					suffix={ getChoiceLabel( options, value ) }
				>
					<Menu.ItemLabel>{ label }</Menu.ItemLabel>
				</Menu.SubmenuTrigger>
			}
		>
			<ChoiceItems
				options={ options }
				value={ value }
				onChange={ onChange }
			/>
		</Flyout>
	);
}

/**
 * A flyout's choices.
 *
 * @param {Object}   props
 * @param {Object[]} props.options  Choices, `{ value, label, icon, hint }`.
 * @param {string}   props.value    The choice in use.
 * @param {Function} props.onChange Called with the choice picked.
 * @return {Element} The choices.
 */
function ChoiceItems( { options, value, onChange } ) {
	const searchLabel = useSearchLabel();

	return (
		<Menu.RadioGroup value={ value } onValueChange={ onChange }>
			{ options.map( ( option ) => (
				<Menu.RadioItem
					key={ option.value }
					value={ option.value }
					label={ searchLabel( option.label ) }
					closeOnClick
					prefix={
						option.icon && <Menu.PrefixIcon icon={ option.icon } />
					}
					suffix={ option.hint }
				>
					<Menu.ItemLabel>{ option.label }</Menu.ItemLabel>
				</Menu.RadioItem>
			) ) }
		</Menu.RadioGroup>
	);
}

/**
 * A flyout of plain items.
 *
 * @param {Object}  props
 * @param {string}  props.label    The flyout's name.
 * @param {Element} props.children Its items.
 * @return {Element} The flyout.
 */
function Submenu( { label, children } ) {
	return (
		<Flyout
			label={ label }
			trigger={
				<Menu.SubmenuTrigger>
					<Menu.ItemLabel>{ label }</Menu.ItemLabel>
				</Menu.SubmenuTrigger>
			}
		>
			{ children }
		</Flyout>
	);
}

/**
 * Items that stand for core's own, clicking them when picked.
 *
 * Core's item may open a modal, so the menu leaves focus where the item
 * puts it.
 *
 * @param {Object}   props
 * @param {Object[]} props.items Items read from core's menu.
 * @return {Element[]} Menu items.
 */
function CoreItems( { items } ) {
	const leaveFocus = useLeaveFocus();
	const searchLabel = useSearchLabel();

	return items.map( ( item ) => (
		<Menu.Item
			key={ item.key }
			label={ searchLabel( item.label ) }
			disabled={ item.disabled }
			onClick={ () => {
				leaveFocus();
				item.click();
			} }
			prefix={
				CORE_ITEM_ICONS[ item.label ] && (
					<Menu.PrefixIcon icon={ CORE_ITEM_ICONS[ item.label ] } />
				)
			}
			suffix={ item.shortcut }
		>
			<Menu.ItemLabel>{ item.label }</Menu.ItemLabel>
		</Menu.Item>
	) );
}

/**
 * The block's own icon tools, moved from the toolbar for want of a label,
 * each pressing the button it stands for. A button that toggles shows as
 * checked when on.
 *
 * @param {Object}   props
 * @param {Object[]} props.items Tools read from the toolbar.
 * @return {Element[]} Menu items.
 */
function ToolbarTools( { items } ) {
	return items.map( ( item ) => (
		<Menu.CheckboxItem
			key={ item.key }
			label={ item.label }
			checked={ item.pressed }
			disabled={ item.disabled }
			closeOnClick
			onCheckedChange={ item.click }
		>
			<Menu.ItemLabel>{ item.label }</Menu.ItemLabel>
		</Menu.CheckboxItem>
	) );
}

/**
 * Bold and italic, for formatting without selecting text first. They press
 * the format buttons core keeps on the toolbar, out of sight until text is
 * selected, once the menu has closed, so the text has focus back.
 *
 * @param {Object} props
 * @param {Object} props.toolbarRef Ref to an element in the block's toolbar.
 * @return {Element} The flyout.
 */
function FormatSubmenu( { toolbarRef } ) {
	return (
		<Submenu label={ __( 'Format', 'create-not-learn-editor' ) }>
			<FormatItems toolbarRef={ toolbarRef } />
		</Submenu>
	);
}

/**
 * The Format flyout's items.
 *
 * @param {Object} props
 * @param {Object} props.toolbarRef Ref to an element in the block's toolbar.
 * @return {Element} Bold and italic.
 */
function FormatItems( { toolbarRef } ) {
	const leaveFocus = useLeaveFocus();
	const searchLabel = useSearchLabel();
	const press = ( label ) => () => {
		leaveFocus();
		window.setTimeout( () =>
			toolbarRef.current
				?.closest( '.block-editor-block-toolbar' )
				?.querySelector( `button[aria-label="${ label }"]` )
				?.click()
		);
	};

	return (
		<>
			<Menu.Item
				label={ searchLabel( __( 'Bold', 'create-not-learn-editor' ) ) }
				prefix={ <Menu.PrefixIcon icon={ formatBold } /> }
				shortcut={ toShortcut( 'primary', 'b' ) }
				onClick={ press( CORE_FORMAT_LABELS.bold ) }
			>
				<Menu.ItemLabel>
					{ __( 'Bold', 'create-not-learn-editor' ) }
				</Menu.ItemLabel>
			</Menu.Item>
			<Menu.Item
				label={ searchLabel(
					__( 'Italic', 'create-not-learn-editor' )
				) }
				prefix={ <Menu.PrefixIcon icon={ formatItalic } /> }
				shortcut={ toShortcut( 'primary', 'i' ) }
				onClick={ press( CORE_FORMAT_LABELS.italic ) }
			>
				<Menu.ItemLabel>
					{ __( 'Italic', 'create-not-learn-editor' ) }
				</Menu.ItemLabel>
			</Menu.Item>
		</>
	);
}

/**
 * The Insert flyout: a block before or after this one.
 *
 * @param {Object} props
 * @param {string} props.clientId Block client ID.
 * @return {Element} The flyout.
 */
function InsertSubmenu( { clientId } ) {
	return (
		<Submenu label={ __( 'Insert', 'create-not-learn-editor' ) }>
			<InsertItems clientId={ clientId } />
		</Submenu>
	);
}

/**
 * The Insert flyout's items.
 *
 * @param {Object} props
 * @param {string} props.clientId Block client ID.
 * @return {Element} Block before and Block after.
 */
function InsertItems( { clientId } ) {
	const shortcuts = useBlockShortcuts();
	const searchLabel = useSearchLabel();
	const { insertAfterBlock, insertBeforeBlock } =
		useDispatch( blockEditorStore );

	return (
		<>
			<Menu.Item
				label={ searchLabel(
					__( 'Block before', 'create-not-learn-editor' )
				) }
				shortcut={ shortcuts[ 'insert-before' ] }
				onClick={ () => insertBeforeBlock( clientId ) }
			>
				<Menu.ItemLabel>
					{ __( 'Block before', 'create-not-learn-editor' ) }
				</Menu.ItemLabel>
			</Menu.Item>
			<Menu.Item
				label={ searchLabel(
					__( 'Block after', 'create-not-learn-editor' )
				) }
				shortcut={ shortcuts[ 'insert-after' ] }
				onClick={ () => insertAfterBlock( clientId ) }
			>
				<Menu.ItemLabel>
					{ __( 'Block after', 'create-not-learn-editor' ) }
				</Menu.ItemLabel>
			</Menu.Item>
		</>
	);
}

/**
 * The block's styles, like a button's Fill and Outline, where they can be
 * changed: wherever its content can be, as core's toolbar offers them.
 *
 * @param {string} name        Block name.
 * @param {string} editingMode The block's editing mode.
 * @return {Object[]} The styles, none when there are none to offer.
 */
function useStyleChoices( name, editingMode ) {
	const styles = useSelect(
		( select ) => select( blocksStore ).getBlockStyles( name ),
		[ name ]
	);

	return editingMode === 'default' || editingMode === 'contentOnly'
		? getStyleChoices( styles )
		: [];
}

/**
 * The Styles flyout: the block's styles, taken from the menu on its name so
 * they are found with the rest of its look, then, apart from them, copying
 * and pasting styles between blocks.
 *
 * @param {Object}   props
 * @param {string}   props.clientId  Block client ID.
 * @param {?string}  props.className The block's class name.
 * @param {Object[]} props.styles    The block's styles.
 * @param {boolean}  props.canCopy   Whether styles can be copied and pasted.
 * @return {Element} The flyout.
 */
function StylesSubmenu( { clientId, className, styles, canCopy } ) {
	return (
		<Flyout
			label={ __( 'Styles', 'create-not-learn-editor' ) }
			trigger={
				<Menu.SubmenuTrigger
					suffix={ getActiveStyle( styles, className )?.label }
				>
					<Menu.ItemLabel>
						{ __( 'Styles', 'create-not-learn-editor' ) }
					</Menu.ItemLabel>
				</Menu.SubmenuTrigger>
			}
		>
			<StylesItems
				clientId={ clientId }
				className={ className }
				styles={ styles }
				canCopy={ canCopy }
			/>
		</Flyout>
	);
}

/**
 * The Styles flyout's items.
 *
 * @param {Object}   props
 * @param {string}   props.clientId  Block client ID.
 * @param {?string}  props.className The block's class name.
 * @param {Object[]} props.styles    The block's styles.
 * @param {boolean}  props.canCopy   Whether styles can be copied and pasted.
 * @return {Element} The items.
 */
function StylesItems( { clientId, className, styles, canCopy } ) {
	const registry = useRegistry();
	const { updateBlockAttributes } = useDispatch( blockEditorStore );
	const searchLabel = useSearchLabel();
	const active = getActiveStyle( styles, className );

	return (
		<>
			{ styles.length > 0 && (
				<Menu.RadioGroup
					value={ active?.name }
					onValueChange={ ( value ) =>
						updateBlockAttributes( clientId, {
							className: getStyleClassName(
								className,
								active,
								styles.find( ( style ) => style.name === value )
							),
						} )
					}
				>
					{ styles.map( ( style ) => (
						<Menu.RadioItem
							key={ style.name }
							value={ style.name }
							label={ searchLabel( style.label || style.name ) }
							closeOnClick
						>
							<Menu.ItemLabel>
								{ style.label || style.name }
							</Menu.ItemLabel>
						</Menu.RadioItem>
					) ) }
				</Menu.RadioGroup>
			) }
			{ styles.length > 0 && canCopy && <Menu.Separator /> }
			{ canCopy && (
				<>
					<Menu.Item
						label={ searchLabel(
							__( 'Copy styles', 'create-not-learn-editor' )
						) }
						onClick={ () => copyStyles( registry, [ clientId ] ) }
					>
						<Menu.ItemLabel>
							{ __( 'Copy styles', 'create-not-learn-editor' ) }
						</Menu.ItemLabel>
					</Menu.Item>
					<Menu.Item
						label={ searchLabel(
							__( 'Paste styles', 'create-not-learn-editor' )
						) }
						onClick={ () => pasteStyles( registry, [ clientId ] ) }
					>
						<Menu.ItemLabel>
							{ __( 'Paste styles', 'create-not-learn-editor' ) }
						</Menu.ItemLabel>
					</Menu.Item>
				</>
			) }
		</>
	);
}

/**
 * The text alignment and width flyouts, and the text size and colour
 * flyouts, as sections of the menu, each null when the block has none of it.
 *
 * Text and colour are offered wherever the block's content can be changed,
 * in a locked section too, as a word processor offers them. The block's
 * width, which changes the section's layout, only where it can be moved.
 *
 * @param {Object}   props
 * @param {string}   props.clientId      Block client ID.
 * @param {string}   props.name          Block name.
 * @param {Object}   props.attributes    Block attributes.
 * @param {Function} props.setAttributes Block attribute setter.
 * @param {boolean}  props.isContainer   Whether the block's width is in its Layout menu instead.
 * @param {string}   props.editingMode   The block's editing mode.
 * @param {?Object}  props.colors        The block's colours, from `useBlockColors()`.
 * @param {Function} props.onCustomColor Opens the colour picker, with the kind of colour.
 * @param {boolean}  props.isSearching   Whether the menu is being searched, when the flyouts are named in full instead of under Align.
 * @return {Array<?Element>} The align section and the text section.
 */
function useStyleSections( {
	clientId,
	name,
	attributes,
	setAttributes,
	isContainer,
	editingMode,
	colors,
	onCustomColor,
	isSearching,
} ) {
	const [ fontSizes ] = useSettings( 'typography.fontSizes' );
	const widths = useBlockWidths( clientId, name );

	if ( editingMode !== 'default' && editingMode !== 'contentOnly' ) {
		return [ null, null ];
	}

	const textAlign = getTextAlignment( name, attributes, setAttributes );
	const showWidths =
		editingMode === 'default' && ! isContainer && widths.length > 1;
	const width = attributes.align ?? NONE;
	const sizes =
		TEXT_BLOCKS.has( name ) &&
		hasBlockSupport( name, 'typography.fontSize' ) &&
		fontSizes?.length
			? [
					{
						value: NONE,
						label: __( 'Default', 'create-not-learn-editor' ),
					},
					...fontSizes.map( ( fontSize ) => ( {
						value: fontSize.slug,
						label: fontSize.name || fontSize.slug,
						hint: getFontSizeHint( fontSize ),
					} ) ),
				]
			: [];

	const align = ( textAlign || showWidths ) && (
		<Menu.Group key="align">
			{ ! isSearching && (
				<Menu.GroupLabel>
					{ __( 'Align', 'create-not-learn-editor' ) }
				</Menu.GroupLabel>
			) }
			{ textAlign && (
				<ChoiceSubmenu
					label={ __( 'Text', 'create-not-learn-editor' ) }
					searchLabel={ __(
						'Text alignment',
						'create-not-learn-editor'
					) }
					icon={
						textAlign.options.find(
							( option ) => option.value === textAlign.value
						)?.icon ?? textAlign.options[ 0 ].icon
					}
					options={ [
						{
							value: NONE,
							label: __( 'Default', 'create-not-learn-editor' ),
						},
						...textAlign.options,
					] }
					value={ textAlign.value ?? NONE }
					onChange={ ( value ) =>
						textAlign.onChange( fromRadio( value ) )
					}
				/>
			) }
			{ showWidths && (
				<ChoiceSubmenu
					label={ __( 'Block', 'create-not-learn-editor' ) }
					searchLabel={ __(
						'Block alignment',
						'create-not-learn-editor'
					) }
					icon={
						widths.find( ( option ) => option.value === width )
							?.icon
					}
					options={ widths }
					value={ width }
					onChange={ ( value ) =>
						setAttributes( { align: fromRadio( value ) } )
					}
				/>
			) }
		</Menu.Group>
	);

	const text = ( sizes.length > 0 || colors ) && (
		<Menu.Group key="text">
			{ sizes.length > 0 && (
				<ChoiceSubmenu
					label={ __( 'Text size', 'create-not-learn-editor' ) }
					icon={ typography }
					options={ sizes }
					value={
						getActiveFontSizeSlug( fontSizes, attributes ) ?? NONE
					}
					onChange={ ( value ) =>
						setAttributes(
							getFontSizeAttributes(
								attributes,
								fromRadio( value ) ?? null
							)
						)
					}
				/>
			) }
			{ colors?.kinds.map( ( kind ) => (
				<ColorSubmenu
					key={ kind }
					kind={ kind }
					clientId={ clientId }
					name={ name }
					attributes={ attributes }
					setAttributes={ setAttributes }
					choices={ colors.choices }
					canCustom={ colors.canCustom }
					onCustom={ onCustomColor }
				/>
			) ) }
		</Menu.Group>
	);

	return [ align || null, text || null ];
}

/**
 * What the items read from core's menu and the toolbar are, for telling
 * whether they have changed.
 *
 * @param {Object}   items          Items read.
 * @param {Object[]} items.first    Core's first items.
 * @param {Object[]} items.controls Core's other items.
 * @param {Object[]} items.tools    The toolbar's tools.
 * @return {string} The key.
 */
function getItemsKey( { first, controls, tools } ) {
	return [ ...first, ...controls, ...tools ]
		.map( ( item ) => `${ item.key }:${ item.disabled }:${ item.pressed }` )
		.join();
}

/**
 * The options menu, on the block's toolbar.
 *
 * @param {Object}    props
 * @param {string}    props.clientId         Block client ID.
 * @param {string}    props.name             Block name.
 * @param {Object}    props.attributes       Block attributes.
 * @param {Function}  props.setAttributes    Block attribute setter.
 * @param {boolean}   props.isContainer      Whether the block has a Layout menu.
 * @param {?string}   props.title            A name for the block other than its type's, like Section.
 * @param {?string[]} props.sectionViews     A section's design choices, when it is a section of the page.
 *                                           Its toolbar has no Width or Delete buttons: the menu has
 *                                           them instead.
 * @param {Function}  props.readCoreItems    Reads core's menu items.
 * @param {Function}  props.observeCoreItems Calls back when core's menu items may have changed.
 * @return {Element} The menu.
 */
export function OptionsMenu( {
	clientId,
	name,
	attributes,
	setAttributes,
	isContainer,
	title = null,
	sectionViews = null,
	readCoreItems,
	observeCoreItems,
} ) {
	const registry = useRegistry();
	const triggerRef = useRef();
	const [ trigger, setTrigger ] = useState();
	// Stable, so React doesn't detach and attach it again with every render.
	const setTriggerRef = useCallback( ( node ) => {
		triggerRef.current = node;
		setTrigger( node );
	}, [] );
	const [ pickingColor, setPickingColor ] = useState( null );
	const [ query, setQuery ] = useState( '' );
	const isSearching = !! query.trim();
	const shortcuts = useBlockShortcuts();
	const editingMode = useBlockEditingMode();
	const isDefaultEditingMode = editingMode === 'default';
	/*
	 * How the block looks, where the page's layout places it, like the page's
	 * title, is the layout's: its words or picture can change, its look
	 * can't, so the menu offers none of it.
	 */
	const isPlacedByLayout = useIsPlacedByLayout( clientId );
	const lookEditingMode = isPlacedByLayout ? 'disabled' : editingMode;
	const colors = useBlockColors( name );
	const [ coreItems, setCoreItems ] = useState( {
		first: [],
		controls: [],
		tools: [],
	} );

	const readAllItems = () => ( {
		...readCoreItems(),
		tools: readToolbarTools(
			triggerRef.current?.closest( '.block-editor-block-toolbar' )
		),
	} );

	/*
	 * Core's items and the toolbar's tools are read as they change, not only
	 * as the menu opens, so the button can tell the menu would be empty
	 * before anyone opens it.
	 */
	useEffect( () => {
		if ( ! trigger ) {
			return;
		}

		const refresh = () =>
			setCoreItems( ( current ) => {
				const next = readAllItems();
				return getItemsKey( next ) === getItemsKey( current )
					? current
					: next;
			} );

		refresh();
		return observeCoreItems(
			trigger.closest( '.block-editor-block-toolbar' ),
			refresh
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- Reads through refs and stable readers.
	}, [ trigger, observeCoreItems ] );

	const blockTitle = title ?? getBlockType( name )?.title;
	const { canDuplicate, canInsert, canRemove, hasTextSelection } = useSelect(
		( select ) => {
			const {
				canInsertBlockType,
				canRemoveBlock,
				getBlockRootClientId,
				getSelectionStart,
			} = select( blockEditorStore );
			const rootClientId = getBlockRootClientId( clientId );

			return {
				canDuplicate:
					hasBlockSupport( name, 'multiple', true ) &&
					canInsertBlockType( name, rootClientId ),
				canInsert: canInsertBlockType(
					select( blocksStore ).getDefaultBlockName(),
					rootClientId
				),
				canRemove: canRemoveBlock( clientId ),
				hasTextSelection:
					getSelectionStart().clientId === clientId &&
					!! getSelectionStart().attributeKey,
			};
		},
		[ clientId, name ]
	);
	const { duplicateBlocks, removeBlocks } = useDispatch( blockEditorStore );

	const topLevelCoreItems = coreItems.controls.filter( ( item ) =>
		TOP_LEVEL_CORE_ITEMS.has( item.label )
	);
	const moreCoreItems = coreItems.controls.filter(
		( item ) => ! TOP_LEVEL_CORE_ITEMS.has( item.label )
	);

	const styleChoices = useStyleChoices( name, lookEditingMode );
	// Wherever its look can be changed, in a locked section too.
	const canCopyStyles =
		lookEditingMode === 'default' || lookEditingMode === 'contentOnly';
	const hasStyles = styleChoices.length > 0 || canCopyStyles;

	const [ alignSection, textSection ] = useStyleSections( {
		clientId,
		name,
		attributes,
		setAttributes,
		isContainer,
		editingMode: lookEditingMode,
		colors,
		onCustomColor: setPickingColor,
		isSearching,
	} );

	/*
	 * The menu's sections, each left out when the block has nothing for it,
	 * then joined with separators, so none is left empty or doubled up.
	 */
	const sections = [
		coreItems.first.length > 0 && (
			<Menu.Group key="first">
				<CoreItems items={ coreItems.first } />
			</Menu.Group>
		),
		coreItems.tools.length > 0 && (
			<Menu.Group key="tools">
				<Menu.GroupLabel>{ blockTitle }</Menu.GroupLabel>
				<ToolbarTools items={ coreItems.tools } />
			</Menu.Group>
		),
		alignSection,
		textSection,
		( hasTextSelection || hasStyles || canInsert ) && (
			<Menu.Group key="edit">
				{ hasTextSelection && (
					<FormatSubmenu toolbarRef={ triggerRef } />
				) }
				{ hasStyles && (
					<StylesSubmenu
						clientId={ clientId }
						className={ attributes.className }
						styles={ styleChoices }
						canCopy={ canCopyStyles }
					/>
				) }
				{ canInsert && <InsertSubmenu clientId={ clientId } /> }
			</Menu.Group>
		),
		( isDefaultEditingMode || canDuplicate ) && (
			<Menu.Group key="clipboard">
				{ isDefaultEditingMode && (
					<Menu.Item
						label={ __( 'Copy', 'create-not-learn-editor' ) }
						shortcut={ toShortcut( 'primary', 'c' ) }
						onClick={ () => copyBlocks( registry, [ clientId ] ) }
					>
						<Menu.ItemLabel>
							{ __( 'Copy', 'create-not-learn-editor' ) }
						</Menu.ItemLabel>
					</Menu.Item>
				) }
				{ isDefaultEditingMode && canRemove && (
					<Menu.Item
						label={ __( 'Cut', 'create-not-learn-editor' ) }
						shortcut={ toShortcut( 'primary', 'x' ) }
						onClick={ () => cutBlocks( registry, [ clientId ] ) }
					>
						<Menu.ItemLabel>
							{ __( 'Cut', 'create-not-learn-editor' ) }
						</Menu.ItemLabel>
					</Menu.Item>
				) }
				{ canDuplicate && (
					<Menu.Item
						label={ __( 'Duplicate', 'create-not-learn-editor' ) }
						shortcut={ shortcuts.duplicate }
						onClick={ () => duplicateBlocks( [ clientId ] ) }
					>
						<Menu.ItemLabel>
							{ __( 'Duplicate', 'create-not-learn-editor' ) }
						</Menu.ItemLabel>
					</Menu.Item>
				) }
			</Menu.Group>
		),
		( sectionViews?.includes( 'width' ) ||
			( sectionViews && canRemove ) ) && (
			<Menu.Group key="section">
				{ sectionViews.includes( 'width' ) && (
					<Menu.Item
						label={ __( 'Width', 'create-not-learn-editor' ) }
						onClick={ () => toggleSectionTool( clientId, 'width' ) }
					>
						<Menu.ItemLabel>
							{ __( 'Width', 'create-not-learn-editor' ) }
						</Menu.ItemLabel>
					</Menu.Item>
				) }
				{ canRemove && (
					<Menu.Item
						label={ __( 'Delete', 'create-not-learn-editor' ) }
						shortcut={ shortcuts.remove }
						onClick={ () => removeBlocks( [ clientId ], true ) }
					>
						<Menu.ItemLabel>
							{ __( 'Delete', 'create-not-learn-editor' ) }
						</Menu.ItemLabel>
					</Menu.Item>
				) }
			</Menu.Group>
		),
		isDefaultEditingMode &&
			( topLevelCoreItems.length > 0 || moreCoreItems.length > 0 ) && (
				<Menu.Group key="core">
					<CoreItems items={ topLevelCoreItems } />
					{ moreCoreItems.length > 0 && (
						<Submenu
							label={ __( 'More', 'create-not-learn-editor' ) }
						>
							<CoreItems items={ moreCoreItems } />
						</Submenu>
					) }
				</Menu.Group>
			),
	].filter( Boolean );

	return (
		<>
			<MenuSearchProvider value={ query } onValueChange={ setQuery }>
				<ToolbarMenu
					ref={ setTriggerRef }
					buttonProps={ {
						className: 'cnl-block-options__toggle',
						icon: optionsIcon,
						label: __( 'Options', 'create-not-learn-editor' ),
					} }
					popupClassName={
						isSearching
							? 'cnl-block-options is-searching'
							: 'cnl-block-options'
					}
					disabled={ sections.length === 0 }
					onOpen={ () => setCoreItems( readAllItems() ) }
				>
					<MenuSearch>
						{ sections.map( ( section, index ) => (
							<Fragment key={ section.key ?? index }>
								{ index > 0 && <Menu.Separator /> }
								{ section }
							</Fragment>
						) ) }
					</MenuSearch>
				</ToolbarMenu>
			</MenuSearchProvider>
			{ pickingColor && colors && (
				<ColorPickerPopover
					kind={ pickingColor }
					anchor={ trigger }
					clientId={ clientId }
					name={ name }
					attributes={ attributes }
					setAttributes={ setAttributes }
					choices={ colors.choices }
					onClose={ () => setPickingColor( null ) }
				/>
			) }
		</>
	);
}
