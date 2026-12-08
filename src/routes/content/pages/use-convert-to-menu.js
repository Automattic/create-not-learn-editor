/**
 * Converting the main menu from the Pages screen.
 *
 * While the main menu is an auto menu, it shows every page by itself. The
 * Convert to menu button under the list turns it into links to the pages it
 * shows now, which are kept, and opens it on the Menus screen, where anything
 * else can be added. Its notice offers Undo, so it doesn't ask first.
 */

/**
 * WordPress dependencies
 */
import { useNavigate } from '@wordpress/route';

/**
 * Internal dependencies
 */
import { getEditedEntityRecords } from '../../../edited-records';
import {
	MENU_PAGES_QUERY,
	showMenuSetByHandNotice,
} from '../../navigation-edit/list-view';
import {
	expandPageListBlocks,
	serializeNavigationBlocks,
} from '../../navigation-edit/navigation-blocks';
import { getEditedMenuContent } from '../use-main-menu';
import { getMenuBlocks } from './menu-items';
import {
	__,
	coreDataStore,
	noticesStore,
	resolveSelect,
	select,
	useDispatch,
} from '../../../wordpress-packages';

const EMPTY_ARRAY = [];

/**
 * A way to convert the main menu into a menu set by hand.
 *
 * @param {number} menuId The main menu's ID.
 * @return {Function} Converts the menu and opens it.
 */
export default function useConvertToMenu( menuId ) {
	const navigate = useNavigate();
	const { editEntityRecord } = useDispatch( coreDataStore );
	const { createSuccessNotice } = useDispatch( noticesStore );

	return async () => {
		const previousContent = await getEditedMenuContent( menuId );
		const pageArgs = [ 'postType', 'page', MENU_PAGES_QUERY ];

		await resolveSelect( coreDataStore ).getEntityRecords( ...pageArgs );

		const pages =
			getEditedEntityRecords( select( coreDataStore ), ...pageArgs ) ||
			EMPTY_ARRAY;

		editEntityRecord( 'postType', 'wp_navigation', menuId, {
			blocks: undefined,
			content: serializeNavigationBlocks(
				expandPageListBlocks( getMenuBlocks( previousContent ), pages )
			),
			selection: undefined,
		} );
		showMenuSetByHandNotice( {
			createSuccessNotice,
			editEntityRecord,
			message: __(
				'Converted to a menu. New pages won’t be added to it for you.',
				'create-not-learn-editor'
			),
			navigationId: menuId,
			previousContent,
		} );
		navigate( {
			to: `/navigation/edit/${ encodeURIComponent( menuId ) }`,
		} );
	};
}
