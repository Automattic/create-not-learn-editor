/**
 * Internal dependencies
 */
import {
	Button,
	chevronRightIcon,
	DropdownMenu,
	Icon,
	InputControl,
	MenuItem,
	Modal,
	moreVerticalIcon,
	compassIcon,
	__,
	sprintf,
} from '../../wordpress-packages';
import { getMenuTitle } from './menu-helpers';

export function NavigationMenuRow( {
	description,
	isBusy,
	menu,
	onDelete,
	onDuplicate,
	onEdit,
	onRename,
} ) {
	const title = getMenuTitle( menu );

	return (
		<div className="routes-navigation-list__row">
			<Button
				className="routes-navigation-list__row-link easel-screen-links__link"
				onClick={ () => onEdit( menu ) }
			>
				<Icon
					className="easel-screen-links__icon"
					icon={ compassIcon }
				/>
				<span className="easel-screen-links__text">
					<span className="easel-screen-links__title">{ title }</span>
					<span className="easel-screen-links__description">
						{ description }
					</span>
				</span>
				<Icon
					className="easel-screen-links__chevron"
					icon={ chevronRightIcon }
				/>
			</Button>
			<DropdownMenu
				className="routes-navigation-list__row-menu"
				disabled={ isBusy }
				icon={ moreVerticalIcon }
				label={ sprintf(
					/* translators: %s: navigation menu title. */
					__( '%s options', 'easel' ),
					title
				) }
				popoverProps={ { placement: 'bottom-end' } }
				toggleProps={ {
					__next40pxDefaultSize: true,
					variant: 'tertiary',
				} }
			>
				{ ( { onClose } ) => (
					<>
						<MenuItem
							onClick={ () => {
								onRename( menu );
								onClose();
							} }
						>
							{ __( 'Rename', 'easel' ) }
						</MenuItem>
						<MenuItem
							onClick={ () => {
								onDuplicate( menu );
								onClose();
							} }
						>
							{ __( 'Duplicate', 'easel' ) }
						</MenuItem>
						<MenuItem
							isDestructive
							onClick={ () => {
								onDelete( menu );
								onClose();
							} }
						>
							{ __( 'Delete', 'easel' ) }
						</MenuItem>
					</>
				) }
			</DropdownMenu>
		</div>
	);
}

/**
 * A place on the site that shows a menu, such as the header. Opens the menu
 * it shows.
 *
 * @param {Object}     props
 * @param {string}     props.description The menu's name.
 * @param {Object}     props.icon        The place's icon.
 * @param {string}     props.label       The place, e.g. "Header".
 * @param {() => void} props.onEdit      Opens the menu.
 */
export function MenuLocationRow( { description, icon, label, onEdit } ) {
	return (
		<div className="routes-navigation-list__row">
			<Button
				className="routes-navigation-list__row-link easel-screen-links__link"
				onClick={ onEdit }
			>
				<Icon className="easel-screen-links__icon" icon={ icon } />
				<span className="easel-screen-links__text">
					<span className="easel-screen-links__title">{ label }</span>
					<span className="easel-screen-links__description">
						{ description }
					</span>
				</span>
				<Icon
					className="easel-screen-links__chevron"
					icon={ chevronRightIcon }
				/>
			</Button>
		</div>
	);
}

export function RenameNavigationMenuModal( {
	isSaving,
	menuTitle,
	onChangeTitle,
	onClose,
	onSave,
	title,
} ) {
	return (
		<Modal
			className="routes-navigation-edit__item-modal"
			onRequestClose={ onClose }
			title={ __( 'Rename navigation menu', 'easel' ) }
		>
			<InputControl
				disabled={ isSaving }
				label={ __( 'Name', 'easel' ) }
				onValueChange={ onChangeTitle }
				value={ title }
			/>
			<div className="routes-navigation-edit__modal-actions">
				<Button
					disabled={ isSaving }
					onClick={ onClose }
					variant="tertiary"
				>
					{ __( 'Cancel', 'easel' ) }
				</Button>
				<Button
					disabled={
						isSaving || ! title.trim() || title.trim() === menuTitle
					}
					isBusy={ isSaving }
					onClick={ onSave }
					variant="primary"
				>
					{ __( 'Save', 'easel' ) }
				</Button>
			</div>
		</Modal>
	);
}

export function DeleteNavigationMenuModal( {
	isSaving,
	menuTitle,
	onClose,
	onDelete,
} ) {
	return (
		<Modal
			className="routes-navigation-edit__item-modal"
			onRequestClose={ onClose }
			title={ __( 'Delete navigation menu', 'easel' ) }
		>
			<p>
				{ sprintf(
					/* translators: %s: navigation menu title. */
					__(
						'Are you sure you want to delete "%s"? This cannot be undone.',
						'easel'
					),
					menuTitle
				) }
			</p>
			<div className="routes-navigation-edit__modal-actions">
				<Button
					disabled={ isSaving }
					onClick={ onClose }
					variant="tertiary"
				>
					{ __( 'Cancel', 'easel' ) }
				</Button>
				<Button
					disabled={ isSaving }
					isBusy={ isSaving }
					isDestructive
					onClick={ onDelete }
					variant="primary"
				>
					{ __( 'Delete', 'easel' ) }
				</Button>
			</div>
		</Modal>
	);
}
