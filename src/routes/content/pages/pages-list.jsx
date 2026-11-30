/**
 * The Pages screen's list: every page, in page order, in the same list view
 * as the Menus screen. While the site's main menu is an auto menu, each page
 * has a switch for whether it is in it.
 *
 * The menu stays an auto menu for as long as it can: pages can be switched
 * off, moved and added without it ever becoming a list of links set by hand.
 * Only Convert to menu, under the list, does that (`use-convert-to-menu.jsx`).
 * Once it is set by hand, it is changed on the
 * Menus screen, and the list is a plain DataViews list of pages
 * (`pages-data-view.jsx`), under a notice that says so, so it doesn't look
 * like the menu.
 */

/**
 * WordPress dependencies
 */
import { useNavigate, useSearch } from '@wordpress/route';

/**
 * Internal dependencies
 */
import ScreenLinks from '../../../screen-links';
import useMainMenu from '../use-main-menu';
import { usePages } from './data';
import { parseTarget, useHomepageState } from './homepage';
import { HOMEPAGE } from './homepage-state';
import { useMenuSwitches } from './menu-switches';
import { useMenusShown } from '../../../menus-shown';
import { countPageTree } from './page-tree';
import { LIST_PATH, usePageTrash } from './page-tree-list';
import PagesDataView from './pages-data-view';
import PagesListView from './pages-list-view';
import { DETAILS_VIEW } from './page-views';
import { SYSTEM_PAGES_CONTENT } from './system-pages';
import usePageOrder from './use-page-order';
import {
	__,
	compassIcon,
	EmptyState,
	pageIcon,
	pagesIcon,
	SearchControl,
	Skeleton,
	Stack,
	UiButton,
	UiNotice,
	useMemo,
	useState,
} from '../../../wordpress-packages';

/*
 * Pages a site has, sub-pages included, before the list gets a search box:
 * about as many as fit in the panel before it scrolls.
 */
const SEARCH_THRESHOLD = 20;

function ListSkeleton() {
	return (
		<Stack
			aria-hidden
			className="cnl-pages-list cnl-pages-list--loading"
			direction="column"
			gap="md"
		>
			{ [ 62, 48, 70, 40, 56 ].map( ( width, index ) => (
				<Skeleton
					key={ index }
					style={ { height: 16, width: `${ width }%` } }
				/>
			) ) }
		</Stack>
	);
}

/**
 * The line under "Manage all menus", saying what other menus the site has.
 *
 * @param {string[]} otherMenuAreas Where other menus show.
 * @return {string} Description.
 */
function getOtherMenusDescription( otherMenuAreas ) {
	if ( ! otherMenuAreas.length ) {
		return __(
			'Add a menu for your footer, or anywhere else.',
			'create-not-learn-editor'
		);
	}

	if ( otherMenuAreas.length === 1 && otherMenuAreas[ 0 ] === 'footer' ) {
		return __(
			'Your footer has a menu too. Change it, and any others, here.',
			'create-not-learn-editor'
		);
	}

	return __(
		'Your site has other menus too. Change them here.',
		'create-not-learn-editor'
	);
}

/**
 * Every page, with a switch on each for the site's main menu when there is
 * one.
 *
 * @param {Object}   props                   Component props.
 * @param {boolean}  props.canCreate         Whether the user can add pages.
 * @param {Function} props.onAddPage         Opens the add page flow, given
 *                                           where the new page goes: 'menu',
 *                                           or nothing to ask.
 * @param {Function} [props.onConvertToMenu] Asks to convert the main menu
 *                                           into a menu set by hand, while
 *                                           it is an auto menu.
 * @return {Element} The list.
 */
export default function PagesList( { canCreate, onAddPage, onConvertToMenu } ) {
	const navigate = useNavigate();
	const searchParams = useSearch( { strict: false } );
	const mainMenu = useMainMenu();
	const { menuId } = mainMenu;
	// Menus as a thing of their own wait for a menu set by hand.
	const areMenusVisible = useMenusShown();
	const { frontPageId, isLoading, pages, postsPageId } = usePages();
	const homepage = useHomepageState();
	const pageOrder = usePageOrder( { frontPageId, pages } );
	const switches = useMenuSwitches( {
		homepage,
		menuId,
		pages: pageOrder.effectivePages,
	} );
	// The list only changes the main menu while it is an auto menu.
	const menu =
		menuId && switches.isReady && switches.isAutomatic ? switches : null;
	const isMenuSetByHand =
		Boolean( menuId ) && switches.isReady && ! switches.isAutomatic;
	const [ search, setSearch ] = useState( '' );
	// The canvas shows the homepage until something else is picked.
	let previewedId = parseTarget( searchParams.previewId ) || HOMEPAGE;

	if ( previewedId === homepage.pageId ) {
		previewedId = HOMEPAGE;
	}

	const trash = usePageTrash( {
		pages: pageOrder.effectivePages,
		previewedId,
	} );
	const pageCount = useMemo(
		() => countPageTree( pageOrder.tree ),
		[ pageOrder.tree ]
	);
	// A menu set by hand loses its link to the page too.
	const deletePage = ( pageId ) =>
		trash.requestDelete(
			pageId,
			menuId ? () => switches.removePage( pageId ) : undefined
		);
	// Into a page's details, with it on the canvas.
	const openPage = ( target ) =>
		navigate( {
			search: { ...searchParams, postId: target, previewId: target },
			to: LIST_PATH,
		} );
	const openDetails = ( target ) =>
		navigate( {
			search: {
				...searchParams,
				postId: target,
				previewId: target,
				view: DETAILS_VIEW,
			},
			to: LIST_PATH,
		} );
	const showPage = ( target ) =>
		navigate( {
			search: { ...searchParams, previewId: target },
			to: LIST_PATH,
		} );

	if (
		( isLoading && ! pages.length ) ||
		mainMenu.isLoading ||
		( menuId && ! switches.isReady )
	) {
		return <ListSkeleton />;
	}

	if ( ! pages.length ) {
		return (
			<EmptyState.Root className="cnl-pages-list__empty">
				<EmptyState.Icon icon={ pageIcon } />
				<EmptyState.Title>
					{ __( 'No pages yet', 'create-not-learn-editor' ) }
				</EmptyState.Title>
				<EmptyState.Description>
					{ __(
						'Add your first page to start building your site.',
						'create-not-learn-editor'
					) }
				</EmptyState.Description>
				{ canCreate && (
					<EmptyState.Actions>
						<UiButton onClick={ () => onAddPage() }>
							{ __( 'Add page', 'create-not-learn-editor' ) }
						</UiButton>
					</EmptyState.Actions>
				) }
			</EmptyState.Root>
		);
	}

	return (
		<div className="cnl-pages-list">
			<div className="cnl-pages-list__group">
				{ isMenuSetByHand && (
					<UiNotice.Root
						className="cnl-pages-list__menu-notice"
						intent="info"
					>
						<UiNotice.Description>
							{ __(
								'Your menu is set by hand, so new pages aren’t added to it. Change what’s in it on the Menus screen.',
								'create-not-learn-editor'
							) }
						</UiNotice.Description>
						<UiNotice.Actions>
							<UiNotice.ActionButton
								onClick={ () =>
									navigate( {
										to: `/navigation/edit/${ encodeURIComponent( menuId ) }`,
									} )
								}
								variant="outline"
							>
								{ __( 'Edit menu', 'create-not-learn-editor' ) }
							</UiNotice.ActionButton>
						</UiNotice.Actions>
					</UiNotice.Root>
				) }
				{ isMenuSetByHand && (
					<PagesDataView
						frontPageId={ frontPageId }
						isLoading={ isLoading }
						onDelete={ deletePage }
						onOpen={ openPage }
						pages={ pageOrder.effectivePages }
						postsPageId={ postsPageId }
						previewedId={ previewedId }
					/>
				) }
				{ ! isMenuSetByHand && pageCount > SEARCH_THRESHOLD && (
					<SearchControl
						__nextHasNoMarginBottom
						label={ __( 'Find a page', 'create-not-learn-editor' ) }
						onChange={ setSearch }
						placeholder={ __(
							'Find a page',
							'create-not-learn-editor'
						) }
						value={ search }
					/>
				) }
				{ ! isMenuSetByHand && (
					<PagesListView
						homepage={ homepage }
						menu={ menu }
						onAddPage={ canCreate ? () => onAddPage() : undefined }
						onDelete={ deletePage }
						onOpenDetails={ openDetails }
						onPreview={ ( target ) => showPage( target ) }
						pageOrder={ pageOrder }
						previewedId={ previewedId }
						search={ search }
					/>
				) }
				{ menu && onConvertToMenu && (
					<UiButton
						className="cnl-pages-list__convert"
						onClick={ onConvertToMenu }
						tone="neutral"
						variant="outline"
					>
						{ __( 'Convert to menu', 'create-not-learn-editor' ) }
					</UiButton>
				) }
			</div>
			<ScreenLinks
				label={ __( 'More options', 'create-not-learn-editor' ) }
				links={ [
					// Pages that are templates in WordPress, a step down.
					{
						description: __(
							'Change pages your site makes for itself, like the 404 page.',
							'create-not-learn-editor'
						),
						icon: pagesIcon,
						search: { content: SYSTEM_PAGES_CONTENT },
						title: __( 'System pages', 'create-not-learn-editor' ),
						to: LIST_PATH,
					},
					menuId &&
						areMenusVisible && {
							description: getOtherMenusDescription(
								mainMenu.otherMenuAreas
							),
							icon: compassIcon,
							title: __(
								'Manage all menus',
								'create-not-learn-editor'
							),
							to: '/navigation',
						},
				].filter( Boolean ) }
			/>
			{ trash.modal }
		</div>
	);
}
