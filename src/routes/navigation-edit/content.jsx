/**
 * WordPress dependencies
 */
import { useNavigate, useParams, useSearch } from '@wordpress/route';

/**
 * Internal dependencies
 */
import { withCanvasRecovery } from '../../canvas-recovery';
import { withUiTheme } from '../../theme';
import { cnlEditorStore, getErrorMessage } from '../../records';
import {
	Breadcrumbs,
	Button,
	coreDataStore,
	DropdownMenu,
	InputControl,
	MenuGroup,
	MenuItem,
	Modal,
	moreVerticalIcon,
	noticesStore,
	pencilIcon,
	postCategoriesIcon,
	Page,
	plusIcon,
	Spinner,
	sprintf,
	trashIcon,
	useDispatch,
	useEffect,
	useRef,
	useSelect,
	useState,
	__,
} from '../../wordpress-packages';
import { AddNavigationModal } from '../navigation/add-navigation-modal';
import { useMenuItemsEditor } from './menu-items-editor';
import NavigationEditCanvas from './navigation-edit-canvas';
import { ADD_MENU_ITEMS_SEARCH, NAVIGATION_POST_TYPE } from './shared';

function NavigationEditStage() {
	const navigate = useNavigate();
	const params = useParams( { strict: false } );
	const navigationId = Number( params.id );
	const [ isSaving, setIsSaving ] = useState( false );
	const [ isRenaming, setIsRenaming ] = useState( false );
	const [ isDeleting, setIsDeleting ] = useState( false );
	const [ renameTitle, setRenameTitle ] = useState( '' );
	const [ isAddingMenu, setIsAddingMenu ] = useState( false );
	// The Menus screen shows the only menu instead of a list of one, so this
	// is where another is added, and there's no Menus to go back to.
	const isOnlyMenu = useSelect( ( select ) => {
		const menus = select( cnlEditorStore ).getNavigationMenus();

		return menus?.length === 1;
	}, [] );
	const { deleteEntityRecord, editEntityRecord } =
		useDispatch( coreDataStore );
	const { invalidateNavigationMenus } = useDispatch( cnlEditorStore );
	const { createErrorNotice, createSuccessNotice } =
		useDispatch( noticesStore );
	const {
		canAddMenuItems,
		editor,
		isMenuReady,
		menuTitle,
		openAddMenuItems,
	} = useMenuItemsEditor( navigationId );
	const search = useSearch( { strict: false } );
	const hasOpenedAdd = useRef( false );

	// Sent here to add something, "Add menu items" opens once it can.
	useEffect( () => {
		if (
			! search[ ADD_MENU_ITEMS_SEARCH ] ||
			! canAddMenuItems ||
			hasOpenedAdd.current
		) {
			return;
		}

		hasOpenedAdd.current = true;
		openAddMenuItems();
		navigate( {
			replace: true,
			search: { ...search, [ ADD_MENU_ITEMS_SEARCH ]: undefined },
			to: `/navigation/edit/${ encodeURIComponent( navigationId ) }`,
		} );
	}, [ canAddMenuItems, navigate, navigationId, openAddMenuItems, search ] );

	const editNavigationMenu = ( edits ) =>
		editEntityRecord(
			'postType',
			NAVIGATION_POST_TYPE,
			navigationId,
			edits
		);

	const openRenameModal = () => {
		setRenameTitle( menuTitle );
		setIsRenaming( true );
	};

	const closeRenameModal = () => {
		if ( ! isSaving ) {
			setIsRenaming( false );
		}
	};

	const renameNavigationMenu = async () => {
		const trimmedTitle = renameTitle.trim();

		if ( ! trimmedTitle ) {
			return;
		}

		setIsSaving( true );

		try {
			editNavigationMenu( { title: trimmedTitle } );
			setIsRenaming( false );
			createSuccessNotice(
				__(
					'Navigation menu renamed. Review and save changes when you are ready.',
					'create-not-learn-editor'
				),
				{ type: 'snackbar' }
			);
		} catch ( error ) {
			createErrorNotice(
				sprintf(
					/* translators: %s: error message. */
					__(
						'Unable to rename navigation menu (%s).',
						'create-not-learn-editor'
					),
					getErrorMessage( error )
				),
				{ type: 'snackbar' }
			);
		} finally {
			setIsSaving( false );
		}
	};

	const closeDeleteModal = () => {
		if ( ! isSaving ) {
			setIsDeleting( false );
		}
	};

	const deleteNavigationMenu = async () => {
		setIsSaving( true );

		try {
			await deleteEntityRecord(
				'postType',
				NAVIGATION_POST_TYPE,
				navigationId,
				{ force: true },
				{ throwOnError: true }
			);
			invalidateNavigationMenus();
			createSuccessNotice(
				__( 'Navigation menu deleted.', 'create-not-learn-editor' ),
				{
					type: 'snackbar',
				}
			);
			navigate( { to: '/navigation' } );
		} catch ( error ) {
			createErrorNotice(
				sprintf(
					/* translators: %s: error message. */
					__(
						'Unable to delete navigation menu (%s).',
						'create-not-learn-editor'
					),
					getErrorMessage( error )
				),
				{ type: 'snackbar' }
			);
		} finally {
			setIsSaving( false );
		}
	};

	const menuOptions = isMenuReady && (
		<DropdownMenu
			icon={ moreVerticalIcon }
			label={ __( 'Navigation menu options', 'create-not-learn-editor' ) }
			popoverProps={ { placement: 'bottom-end' } }
			toggleProps={ { variant: 'tertiary' } }
		>
			{ ( { onClose } ) => (
				<div>
					<MenuGroup>
						<MenuItem
							disabled={ ! canAddMenuItems }
							icon={ postCategoriesIcon }
							onClick={ () => {
								openAddMenuItems();
								onClose();
							} }
						>
							{ __(
								'Add menu items',
								'create-not-learn-editor'
							) }
						</MenuItem>
						<MenuItem
							icon={ pencilIcon }
							onClick={ () => {
								openRenameModal();
								onClose();
							} }
						>
							{ __( 'Rename', 'create-not-learn-editor' ) }
						</MenuItem>
						{ isOnlyMenu && (
							<MenuItem
								icon={ plusIcon }
								onClick={ () => {
									setIsAddingMenu( true );
									onClose();
								} }
							>
								{ __( 'Add menu', 'create-not-learn-editor' ) }
							</MenuItem>
						) }
						<MenuItem
							onClick={ () =>
								navigate( {
									to: `/types/${ NAVIGATION_POST_TYPE }/edit/${ navigationId }`,
								} )
							}
						>
							{ __(
								'Open block editor',
								'create-not-learn-editor'
							) }
						</MenuItem>
					</MenuGroup>
					<MenuGroup>
						<MenuItem
							icon={ trashIcon }
							isDestructive
							onClick={ () => {
								setIsDeleting( true );
								onClose();
							} }
						>
							{ __( 'Delete', 'create-not-learn-editor' ) }
						</MenuItem>
					</MenuGroup>
				</div>
			) }
		</DropdownMenu>
	);

	return (
		<Page
			actions={ menuOptions }
			ariaLabel={ menuTitle }
			// A menu sits under the Menus screen, wherever it was opened
			// from. Back retraces the way it was reached.
			breadcrumbs={
				! isOnlyMenu && (
					<Breadcrumbs
						items={ [
							{
								label: __( 'Menus', 'create-not-learn-editor' ),
								to: '/navigation',
							},
							{ label: menuTitle },
						] }
					/>
				)
			}
			className="cnl-editor-stage routes-navigation-edit"
			hasPadding={ false }
			headingLevel={ 2 }
			subTitle={ __(
				'Manage this navigation menu.',
				'create-not-learn-editor'
			) }
			title={ isOnlyMenu ? menuTitle : undefined }
		>
			{ ! isMenuReady && (
				<div className="cnl-editor-spinner">
					<Spinner />
				</div>
			) }
			{ isMenuReady && (
				<div className="routes-navigation-edit__content">
					{ editor }
					{ isRenaming && (
						<Modal
							className="routes-navigation-edit__item-modal"
							onRequestClose={ closeRenameModal }
							title={ __(
								'Rename navigation menu',
								'create-not-learn-editor'
							) }
						>
							<InputControl
								disabled={ isSaving }
								label={ __(
									'Name',
									'create-not-learn-editor'
								) }
								onValueChange={ setRenameTitle }
								value={ renameTitle }
							/>
							<div className="routes-navigation-edit__modal-actions">
								<Button
									disabled={ isSaving }
									onClick={ closeRenameModal }
									variant="tertiary"
								>
									{ __(
										'Cancel',
										'create-not-learn-editor'
									) }
								</Button>
								<Button
									disabled={
										isSaving || ! renameTitle.trim()
									}
									isBusy={ isSaving }
									onClick={ renameNavigationMenu }
									variant="primary"
								>
									{ __( 'Save', 'create-not-learn-editor' ) }
								</Button>
							</div>
						</Modal>
					) }
					{ isDeleting && (
						<Modal
							className="routes-navigation-edit__item-modal"
							onRequestClose={ closeDeleteModal }
							title={ __(
								'Delete navigation menu',
								'create-not-learn-editor'
							) }
						>
							<p>
								{ sprintf(
									/* translators: %s: navigation menu title. */
									__(
										'Are you sure you want to delete "%s"? This cannot be undone.',
										'create-not-learn-editor'
									),
									menuTitle
								) }
							</p>
							<div className="routes-navigation-edit__modal-actions">
								<Button
									disabled={ isSaving }
									onClick={ closeDeleteModal }
									variant="tertiary"
								>
									{ __(
										'Cancel',
										'create-not-learn-editor'
									) }
								</Button>
								<Button
									disabled={ isSaving }
									isBusy={ isSaving }
									isDestructive
									onClick={ deleteNavigationMenu }
									variant="primary"
								>
									{ __(
										'Delete',
										'create-not-learn-editor'
									) }
								</Button>
							</div>
						</Modal>
					) }
				</div>
			) }
			{ isAddingMenu && (
				<AddNavigationModal
					onClose={ () => setIsAddingMenu( false ) }
				/>
			) }
		</Page>
	);
}

export const stage = withUiTheme( NavigationEditStage );
export const canvas = withCanvasRecovery( withUiTheme( NavigationEditCanvas ) );
