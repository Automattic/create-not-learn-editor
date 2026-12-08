/**
 * The site canvas toolbar's controls: Edit while the page is on view, and
 * Exit beside Save while editing, undo and redo while editing, stepping
 * through pages visited while viewing, the View menu with the device and the
 * live page in a new tab, and Zoom out for Compose. The way out to the full-screen editor is in
 * the Options menu after Save.
 */

/**
 * Internal dependencies
 */
import { openRoute } from '../open-route';
import {
	__,
	Button,
	chevronLeftIcon,
	chevronRightIcon,
	coreDataStore,
	desktopIcon,
	displayShortcut,
	isRTL,
	Menu,
	mobileIcon,
	pencilIcon,
	redoIcon,
	squareIcon,
	tabletIcon,
	undoIcon,
	useDispatch,
	useSelect,
} from '../wordpress-packages';

const DEVICE_ICONS = {
	desktop: desktopIcon,
	mobile: mobileIcon,
	tablet: tabletIcon,
};

function getDeviceOptions() {
	return [
		{
			description: __( 'How it looks on a computer.', 'easel' ),
			label: __( 'Desktop', 'easel' ),
			value: 'desktop',
		},
		{
			description: __( 'How it looks on a tablet.', 'easel' ),
			label: __( 'Tablet', 'easel' ),
			value: 'tablet',
		},
		{
			description: __( 'How it looks on a phone.', 'easel' ),
			label: __( 'Mobile', 'easel' ),
			value: 'mobile',
		},
	];
}

/**
 * Edit, at the end of the toolbar while the page is only on view. It opens
 * the page to change, filling the editor, where Save and Exit take its place.
 *
 * @param {Object}   props
 * @param {Function} props.onEdit    Starts editing.
 * @param {?Object}  props.buttonRef Ref to the button, for pointing at it.
 * @return {Element} The button.
 */
export function EditButton( { onEdit, buttonRef } ) {
	return (
		<Button
			__next40pxDefaultSize
			className="easel-site-canvas__edit"
			ref={ buttonRef }
			description={ __( 'Change this page', 'easel' ) }
			icon={ pencilIcon }
			onClick={ onEdit }
			variant="primary"
		>
			{ __( 'Edit', 'easel' ) }
		</Button>
	);
}

/**
 * Exit, beside Save while editing. It leaves without saving: unsaved changes
 * are discarded, the page is on view again and the sidebar comes back.
 *
 * @param {Object}   props
 * @param {Function} props.onExit Stops editing.
 * @return {Element} The button.
 */
export function ExitButton( { onExit } ) {
	return (
		<Button
			__next40pxDefaultSize
			className="easel-site-canvas__exit"
			description={ __( 'Stop editing without saving', 'easel' ) }
			onClick={ onExit }
			variant="secondary"
		>
			{ __( 'Exit', 'easel' ) }
		</Button>
	);
}

/**
 * Undo and redo, as in the editor's own header. The history is core's, so
 * changes made in Edit and in Compose are stepped through alike.
 *
 * @return {Element} The buttons.
 */
export function EditHistory() {
	const { hasRedo, hasUndo } = useSelect(
		( select ) => ( {
			hasRedo: select( coreDataStore ).hasRedo(),
			hasUndo: select( coreDataStore ).hasUndo(),
		} ),
		[]
	);
	const { redo, undo } = useDispatch( coreDataStore );

	return (
		<HistoryGroup
			label={ __( 'Edit history', 'easel' ) }
			back={ {
				disabled: ! hasUndo,
				icon: isRTL() ? redoIcon : undoIcon,
				label: __( 'Undo', 'easel' ),
				onClick: undo,
				shortcut: displayShortcut.primary( 'z' ),
			} }
			forward={ {
				disabled: ! hasRedo,
				icon: isRTL() ? undoIcon : redoIcon,
				label: __( 'Redo', 'easel' ),
				onClick: redo,
				shortcut: displayShortcut.primaryShift( 'z' ),
			} }
		/>
	);
}

/**
 * The device the page is shown on, in a menu as core's editor has it. The
 * button shows the device's icon. Below the devices, as core's preview menu
 * ends, the ways to open the page somewhere else: the live page in a new tab,
 * and the full-screen editor, for anything the canvas doesn't suit.
 *
 * Compose lays the page out as on a desktop, so it shows Desktop picked, and
 * picking a device zooms back in, as core resets its zoom on a device change.
 *
 * @param {Object}    props
 * @param {string}    props.device      The device picked.
 * @param {boolean}   props.isComposing Whether Compose is on.
 * @param {Function}  props.onChange    Called with the device picked.
 * @param {?Function} props.onZoomIn    Zooms back in to Edit.
 * @param {string}    props.liveUrl     The live page's URL. Empty when there
 *                                      isn't one.
 * @param {?Object}   props.editRoute   Where the full-screen editor opens
 *                                      what the canvas shows, `{ to,
 *                                      search }`, if anywhere.
 * @return {Element} The menu.
 */
export function ViewMenu( {
	device,
	isComposing,
	onChange,
	onZoomIn,
	liveUrl,
	editRoute,
} ) {
	const shown = isComposing ? 'desktop' : device;

	return (
		<Menu.Root modal={ false }>
			<Menu.Trigger
				render={
					<Button
						__next40pxDefaultSize
						className="easel-site-canvas__view-menu-toggle"
						icon={ DEVICE_ICONS[ shown ] }
						label={ __( 'View', 'easel' ) }
						showTooltip
					/>
				}
			/>
			<Menu.Popup positioner={ <Menu.Positioner align="end" /> }>
				<Menu.RadioGroup
					value={ shown }
					onValueChange={ ( value ) => {
						onChange( value );

						if ( isComposing ) {
							onZoomIn?.();
						}
					} }
				>
					<Menu.Group>
						{ getDeviceOptions().map( ( option ) => (
							<Menu.RadioItem
								key={ option.value }
								value={ option.value }
							>
								<Menu.ItemLabel>
									{ option.label }
								</Menu.ItemLabel>
								<Menu.ItemDescription>
									{ option.description }
								</Menu.ItemDescription>
							</Menu.RadioItem>
						) ) }
					</Menu.Group>
				</Menu.RadioGroup>
				<Menu.Separator />
				<Menu.Group>
					<Menu.Item
						disabled={ ! liveUrl }
						onClick={ () =>
							window.open( liveUrl, '_blank', 'noreferrer' )
						}
					>
						<Menu.ItemLabel>
							{ __( 'Open in a new tab', 'easel' ) }
						</Menu.ItemLabel>
					</Menu.Item>
					{ editRoute && (
						<Menu.Item
							onClick={ () =>
								openRoute( editRoute.to, editRoute.search )
							}
						>
							<Menu.ItemLabel>
								{ __( 'Open in advanced editor', 'easel' ) }
							</Menu.ItemLabel>
						</Menu.Item>
					) }
				</Menu.Group>
			</Menu.Popup>
		</Menu.Root>
	);
}

/**
 * Zoom out, which is Compose: core's own toggle, beside the View menu, and
 * pressed while it is on. Offered while editing a page with sections.
 *
 * @param {Object}   props
 * @param {boolean}  props.isComposing Whether Compose is on.
 * @param {Function} props.onToggle    Turns Compose on or off.
 * @return {Element} The button.
 */
export function ZoomOutToggle( { isComposing, onToggle } ) {
	return (
		<Button
			__next40pxDefaultSize
			className="easel-site-canvas__zoom-out-toggle"
			icon={ squareIcon }
			isPressed={ isComposing }
			label={ __( 'Zoom out', 'easel' ) }
			onClick={ onToggle }
			showTooltip
		/>
	);
}

function HistoryGroup( { label, back, forward } ) {
	return (
		<div
			aria-label={ label }
			className="easel-editor-homepage-toolbar__history"
			role="group"
		>
			{ [ back, forward ].map( ( button ) => (
				<Button
					accessibleWhenDisabled
					className="easel-editor-homepage-toolbar__history-button"
					disabled={ button.disabled }
					icon={ button.icon }
					key={ button.label }
					label={ button.label }
					onClick={ button.onClick }
					shortcut={ button.shortcut }
					showTooltip
					variant="tertiary"
				/>
			) ) }
		</div>
	);
}

/**
 * Step back and forward through the pages visited in the preview.
 *
 * @param {Object}   props
 * @param {Object}   props.history `{ canGoBack, canGoForward }`.
 * @param {Function} props.onMove  Called with `back` or `forward`.
 * @return {Element} The buttons.
 */
export function PreviewHistory( { history, onMove } ) {
	return (
		<HistoryGroup
			label={ __( 'Preview history', 'easel' ) }
			back={ {
				disabled: ! history.canGoBack,
				icon: chevronLeftIcon,
				label: __( 'Back in preview', 'easel' ),
				onClick: () => onMove( 'back' ),
			} }
			forward={ {
				disabled: ! history.canGoForward,
				icon: chevronRightIcon,
				label: __( 'Forward in preview', 'easel' ),
				onClick: () => onMove( 'forward' ),
			} }
		/>
	);
}
