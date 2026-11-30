/**
 * The document's panels as a rail of icons down the canvas's left edge,
 * always in view while editing. Each opens its panel beside the rail in one
 * click, and says in its tooltip what the panel is for.
 */

/**
 * WordPress dependencies
 */
import { useSelect } from '@wordpress/data';
import { store as keyboardShortcutsStore } from '@wordpress/keyboard-shortcuts';
import { Icon } from '@wordpress/ui';

/**
 * Internal dependencies
 */
import { layersIcon } from '../icons';
import { unlock } from '../../lock-unlock';
import {
	__,
	LegacyIcon,
	tableOfContentsIcon,
	Tooltip,
} from '../../wordpress-packages';
import { getDescription } from './descriptions';
import {
	DETAILS_TAB,
	LAYERS_TAB,
	OUTLINE_TAB,
	toggleDocumentPanel,
	useDocumentTab,
} from './state';

const EDITOR_STORE = 'core/editor';

export const RAIL_ITEMS = [
	{
		tab: DETAILS_TAB,
		// The document's own icon, picked as core's editor picks it.
		icon: null,
		label: __( 'Details', 'create-not-learn-editor' ),
	},
	{
		tab: LAYERS_TAB,
		icon: layersIcon,
		label: __( 'Layers', 'create-not-learn-editor' ),
	},
	{
		tab: OUTLINE_TAB,
		icon: tableOfContentsIcon,
		label: __( 'Outline', 'create-not-learn-editor' ),
	},
];

/**
 * @param {Object}        props
 * @param {Object|string} props.icon An SVG icon, or a dashicon's name.
 * @return {Element} The icon, at the rail's size.
 */
function RailIcon( { icon } ) {
	// The design system's `Icon` only renders SVGs.
	return typeof icon === 'string' ? (
		<LegacyIcon icon={ icon } size={ 24 } />
	) : (
		<Icon icon={ icon } size={ 24 } />
	);
}

/**
 * @return {Element} The rail.
 */
export function DocumentRail() {
	const tab = useDocumentTab();
	const { documentIcon, isOpen, postType, shortcut, toggleRef } = useSelect(
		( select ) => {
			const editor = select( EDITOR_STORE );
			const currentType = editor.getCurrentPostType();

			return {
				// Core's editor picks the same icon for the document: a
				// page's, a post's, a template part's area's, or a custom
				// type's dashicon. See `docs/editor-workarounds.md`.
				documentIcon: unlock( editor ).getPostIcon( currentType, {
					area: editor.getEditedPostAttribute( 'area' ),
				} ),
				isOpen: Boolean( editor.isListViewOpened() ),
				postType: currentType,
				// Core's shortcut opens and closes the panel last picked.
				shortcut: select(
					keyboardShortcutsStore
				).getShortcutRepresentation( 'core/editor/toggle-list-view' ),
				// Core hands focus back here when its sidebar closes.
				toggleRef: unlock( editor ).getListViewToggleRef(),
			};
		},
		[]
	);

	return (
		<nav
			aria-label={ __( 'Document panels', 'create-not-learn-editor' ) }
			className="cnl-document-rail"
		>
			{ RAIL_ITEMS.map( ( item ) => {
				const isPicked = tab === item.tab;
				const isCurrent = isOpen && isPicked;
				const description = getDescription( item.tab, postType );

				return (
					<Tooltip.Root key={ item.tab }>
						<Tooltip.Trigger
							aria-description={ description }
							aria-label={ item.label }
							aria-pressed={ isCurrent }
							className={ `cnl-document-rail__item${
								isCurrent ? ' is-current' : ''
							}` }
							onClick={ () => toggleDocumentPanel( item.tab ) }
							// The button for the panel picked, open or not.
							ref={ isPicked ? toggleRef : undefined }
							render={ <button type="button" /> }
						>
							<RailIcon icon={ item.icon ?? documentIcon } />
						</Tooltip.Trigger>
						<Tooltip.Popup
							className="cnl-document-rail__tooltip"
							positioner={ <Tooltip.Positioner side="right" /> }
						>
							<strong>{ item.label }</strong>
							<span>{ description }</span>
							{ isPicked && shortcut && (
								<span className="cnl-document-rail__shortcut">
									{ shortcut }
								</span>
							) }
						</Tooltip.Popup>
					</Tooltip.Root>
				);
			} ) }
		</nav>
	);
}
