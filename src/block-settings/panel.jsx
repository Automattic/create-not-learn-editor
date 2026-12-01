/**
 * The block settings panel: core's own block inspector, in a card beside the
 * selected block, that follows it as the page scrolls and changes. See the
 * folder's README.
 */

/**
 * WordPress dependencies
 */
import {
	BlockIcon,
	BlockInspector,
	useBlockDisplayInformation,
} from '@wordpress/block-editor';
import { Button } from '@wordpress/components';
import { useLayoutEffect, useRef } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { close } from '@wordpress/icons';

/**
 * Internal dependencies
 */
import { isSheet, overlaps, place, placeAt, placeSheet, union } from './place';

// The site canvas's editor, the only one the panel opens in.
export const EDITOR_SELECTOR = '.cnl-inline-editor';

const canvasFrame = () =>
	document.querySelector(
		`${ EDITOR_SELECTOR } iframe[name="editor-canvas"]`
	);

/**
 * The part of the canvas that can be seen: the canvas frame, inside the
 * site canvas's editor and the window.
 *
 * @param {Element} iframe The canvas frame.
 * @return {?Object} The box, or null when none of it shows.
 */
function visibleCanvas( iframe ) {
	const frame = iframe.getBoundingClientRect();
	if ( ! frame.width || ! frame.height ) {
		return null;
	}
	const editor = iframe.closest( EDITOR_SELECTOR )?.getBoundingClientRect();
	const box = {
		left: Math.max( frame.left, editor?.left ?? frame.left, 0 ),
		top: Math.max( frame.top, editor?.top ?? frame.top, 0 ),
		right: Math.min(
			frame.right,
			editor?.right ?? frame.right,
			window.innerWidth
		),
		bottom: Math.min(
			frame.bottom,
			editor?.bottom ?? frame.bottom,
			window.innerHeight
		),
	};
	return box.right > box.left && box.bottom > box.top ? box : null;
}

/**
 * The selected blocks' box, in the editor window.
 *
 * @param {Element}  iframe    The canvas frame.
 * @param {string[]} clientIds The selected blocks.
 * @return {?Object} The box, or null when none of them is on the page.
 */
function blocksBox( iframe, clientIds ) {
	const doc = iframe.contentDocument;
	if ( ! doc ) {
		return null;
	}
	const frame = iframe.getBoundingClientRect();
	return union(
		clientIds
			.map( ( id ) => doc.getElementById( `block-${ id }` ) )
			.filter( Boolean )
			.map( ( el ) => el.getBoundingClientRect() )
			.filter( ( r ) => r.width || r.height )
			.map( ( r ) => ( {
				left: frame.left + r.left,
				top: frame.top + r.top,
				right: frame.left + r.right,
				bottom: frame.top + r.bottom,
			} ) )
	);
}

/**
 * The block toolbar's box, with the parent selector that sits out to its
 * left, so the panel can keep clear of both.
 *
 * @return {?Object} The box, or null when the toolbar isn't showing.
 */
function toolbarBox() {
	const bar = document.querySelector(
		`${ EDITOR_SELECTOR } .block-editor-block-popover .block-editor-block-contextual-toolbar`
	);
	if ( ! bar ) {
		return null;
	}
	return union(
		[
			bar,
			...bar.querySelectorAll( '.block-editor-block-parent-selector' ),
		]
			.map( ( el ) => el.getBoundingClientRect() )
			.filter( ( r ) => r.width && r.height )
	);
}

/**
 * Pop-outs opened from the panel, like a colour picker or duotone, open to
 * its side, level with what opened them, rather than over the panel. Core
 * places popovers with inline styles, so the pop-out is marked and where it
 * goes kept in CSS variables the stylesheet reads.
 *
 * @param {Element} panel The panel.
 * @param {Object}  state Remembers the pop-out it marked.
 */
function placePopout( panel, state ) {
	const opener = [
		...panel.querySelectorAll( '[aria-expanded="true"]' ),
	].pop();
	const popover =
		opener &&
		[ ...document.querySelectorAll( '.components-popover' ) ]
			.filter(
				( p ) =>
					! p.matches(
						'.block-editor-block-popover, .components-tooltip'
					) &&
					! p.contains( opener ) &&
					! panel.contains( p )
			)
			.pop();
	if ( state.popover && state.popover !== popover ) {
		state.popover.classList.remove( 'cnl-block-settings__popout' );
	}
	state.popover = popover || null;
	if ( ! popover ) {
		return;
	}
	popover.classList.add( 'cnl-block-settings__popout' );
	const card = panel.getBoundingClientRect();
	const from = opener.getBoundingClientRect();
	const box = popover.getBoundingClientRect();
	const GAP = 8;
	const left =
		card.left - GAP - box.width >= GAP
			? card.left - GAP - box.width
			: Math.min( card.right + GAP, window.innerWidth - GAP - box.width );
	const top = Math.max(
		GAP,
		Math.min( from.top, window.innerHeight - GAP - box.height )
	);
	popover.style.setProperty(
		'--cnl-block-settings-popout-left',
		`${ Math.round( left ) }px`
	);
	popover.style.setProperty(
		'--cnl-block-settings-popout-top',
		`${ Math.round( top ) }px`
	);
}

/**
 * The inspector's tabs are icons, their names only for screen readers. In the
 * panel there is room for their names beside them.
 *
 * @param {Element} panel The panel.
 */
function labelTabs( panel ) {
	panel
		.querySelectorAll(
			'.cnl-block-settings__body [role="tablist"] [role="tab"]'
		)
		.forEach( ( tab ) => {
			const name = tab.getAttribute( 'aria-label' );
			let label = tab.querySelector(
				':scope > .cnl-block-settings__tab-label'
			);
			if ( ! name ) {
				label?.remove();
				return;
			}
			if ( ! label ) {
				label = document.createElement( 'span' );
				label.className = 'cnl-block-settings__tab-label';
				label.setAttribute( 'aria-hidden', 'true' );
				tab.appendChild( label );
			}
			if ( label.textContent !== name ) {
				label.textContent = name;
			}
		} );
}

/**
 * The panel's heading: the block's icon and name, with its description as
 * the heading's title text, or how many blocks are selected. The inspector's
 * own block card is hidden, so it isn't said twice.
 *
 * @param {Object}   props
 * @param {string[]} props.clientIds The selected blocks.
 * @return {Element} The heading.
 */
function Heading( { clientIds } ) {
	const info = useBlockDisplayInformation( clientIds[ 0 ] );

	if ( clientIds.length > 1 ) {
		return (
			<h2 className="cnl-block-settings__title">
				{ sprintf(
					/* translators: %d: how many blocks are selected. */
					__( '%d blocks', 'create-not-learn-editor' ),
					clientIds.length
				) }
			</h2>
		);
	}

	return (
		<h2
			className="cnl-block-settings__title"
			title={ info?.description || undefined }
		>
			{ info?.icon && <BlockIcon icon={ info.icon } /> }
			<span className="cnl-block-settings__name">{ info?.title }</span>
		</h2>
	);
}

/**
 * @param {Object}   props
 * @param {string[]} props.clientIds The selected blocks.
 * @param {boolean}  props.isTyping  Whether someone is typing in the canvas.
 * @param {?Object}  props.offset    Where it has been dragged to, or null to
 *                                   follow the block.
 * @param {Function} props.setOffset Puts it somewhere, or null to follow the
 *                                   block again.
 * @param {Function} props.onClose   Closes it.
 * @return {Element} The panel.
 */
export function BlockSettingsPanel( {
	clientIds,
	isTyping,
	offset,
	setOffset,
	onClose,
} ) {
	const ref = useRef();
	const live = useRef( {} );
	live.current = { clientIds, isTyping, offset, onClose };

	/*
	 * Follow the block every frame: it moves as the page scrolls, as anything
	 * above it changes size, and as someone types. The position is written
	 * straight to the card's style, so following doesn't re-render the
	 * inspector.
	 */
	useLayoutEffect( () => {
		let frame;
		let last = '';
		let shown = '';
		let bar = null;
		let barFor = '';
		const popout = {};

		const tick = () => {
			frame = window.requestAnimationFrame( tick );
			const el = ref.current;
			const iframe = canvasFrame();
			const canvas = iframe && visibleCanvas( iframe );
			if ( ! el ) {
				return;
			}
			if ( ! canvas ) {
				el.style.visibility = 'hidden';
				last = '';
				return;
			}
			const {
				clientIds: ids,
				offset: put,
				isTyping: typing,
			} = live.current;
			const own = blocksBox( iframe, ids );
			const sheet = isSheet( canvas );
			/*
			 * The toolbar shows with the panel, so the panel goes beside
			 * both. Core hides the toolbar while someone types, so where it
			 * was is kept, and the panel doesn't jump as typing starts and
			 * stops.
			 */
			const now = typing ? null : toolbarBox();
			if ( now || barFor !== ids.join() ) {
				bar = now;
				barFor = ids.join();
			}
			const isNear =
				bar &&
				own &&
				bar.bottom > own.top - 120 &&
				bar.top < own.bottom + 120;
			const block = own
				? union( isNear ? [ own, bar ] : [ own ] )
				: {
						left: canvas.right,
						top: canvas.top,
						right: canvas.right,
						bottom: canvas.top,
					};

			el.classList.toggle( 'is-sheet', sheet );
			const size = { width: el.offsetWidth, height: el.scrollHeight };
			let where;
			if ( sheet ) {
				where = placeSheet( { canvas, panel: size } );
			} else if ( put ) {
				where = placeAt( { offset: put, canvas, panel: size } );
			} else {
				where = place( { block, canvas, panel: size } );
			}

			// A sheet covers the foot of the page, so a block selected under
			// it is scrolled up above it.
			const selection = ids.join();
			if ( sheet && selection !== shown ) {
				shown = selection;
				if ( block.bottom > where.top - 8 || block.top < canvas.top ) {
					iframe.contentWindow?.scrollBy( {
						top: block.top - canvas.top - 24,
						behavior: 'smooth',
					} );
				}
			} else if ( ! sheet ) {
				shown = selection;
			}

			placePopout( el, popout );
			labelTabs( el );
			// Wider with three tabs or more, so their names fit.
			el.classList.toggle(
				'has-many-tabs',
				el.querySelectorAll(
					'.cnl-block-settings__body [role="tablist"] [role="tab"]'
				).length >= 3
			);

			const box = {
				left: where.left,
				top: where.top,
				right: where.left + size.width,
				bottom: where.top + Math.min( size.height, where.maxHeight ),
			};
			// Out of the way while someone types, if it's over their words.
			const isFaded = typing && !! own && overlaps( box, own );
			const key = [
				where.left,
				where.top,
				where.maxHeight,
				where.side,
				where.width,
				isFaded,
			].join();
			if ( key === last ) {
				return;
			}
			last = key;
			el.style.width = where.width
				? `${ Math.round( where.width ) }px`
				: '';
			el.style.left = `${ Math.round( where.left ) }px`;
			el.style.top = `${ Math.round( where.top ) }px`;
			el.style.maxHeight = `${ Math.round( where.maxHeight ) }px`;
			el.style.visibility = '';
			el.dataset.side = where.side;
			el.classList.toggle( 'is-faded', isFaded );
		};

		tick();

		return () => {
			window.cancelAnimationFrame( frame );
			popout.popover?.classList.remove( 'cnl-block-settings__popout' );
		};
	}, [] );

	// Escape closes the panel, handing focus back to Settings, unless
	// something in it, like a colour picker, has taken Escape first.
	useLayoutEffect( () => {
		const el = ref.current;
		const onKeyDown = ( event ) => {
			if ( event.key === 'Escape' && ! event.defaultPrevented ) {
				event.preventDefault();
				live.current.onClose( { returnFocus: true } );
			}
		};
		el.addEventListener( 'keydown', onKeyDown );
		return () => el.removeEventListener( 'keydown', onKeyDown );
	}, [] );

	// Dragged by its heading, it stays where it's put, for every block,
	// until Follow block.
	const onPointerDown = ( event ) => {
		const el = ref.current;
		if (
			event.button !== 0 ||
			event.target.closest( 'button' ) ||
			el?.classList.contains( 'is-sheet' )
		) {
			return;
		}
		const iframe = canvasFrame();
		const canvas = iframe && visibleCanvas( iframe );
		if ( ! el || ! canvas ) {
			return;
		}
		event.preventDefault();
		const rect = el.getBoundingClientRect();
		const grab = {
			x: event.clientX - rect.left,
			y: event.clientY - rect.top,
		};
		const head = event.currentTarget;
		head.setPointerCapture( event.pointerId );
		el.classList.add( 'is-dragging' );
		const move = ( e ) =>
			setOffset( {
				x: e.clientX - grab.x - canvas.left,
				y: e.clientY - grab.y - canvas.top,
			} );
		const up = () => {
			el.classList.remove( 'is-dragging' );
			head.removeEventListener( 'pointermove', move );
			head.removeEventListener( 'pointerup', up );
			head.removeEventListener( 'pointercancel', up );
		};
		head.addEventListener( 'pointermove', move );
		head.addEventListener( 'pointerup', up );
		head.addEventListener( 'pointercancel', up );
	};

	return (
		<div
			ref={ ref }
			className="cnl-block-settings"
			role="region"
			aria-label={ __( 'Block settings', 'create-not-learn-editor' ) }
			style={ { visibility: 'hidden' } }
		>
			{ /* Dragging is by pointer only; the keyboard has Escape and
			     the toolbar's Settings button. */ }
			<div
				className="cnl-block-settings__head"
				onPointerDown={ onPointerDown }
			>
				<Heading clientIds={ clientIds } />
				{ offset && (
					<Button
						size="small"
						className="cnl-block-settings__follow"
						onClick={ () => setOffset( null ) }
						label={ __(
							'Put it back beside the selected block',
							'create-not-learn-editor'
						) }
						showTooltip
					>
						{ __( 'Follow block', 'create-not-learn-editor' ) }
					</Button>
				) }
				<Button
					size="small"
					icon={ close }
					label={ __( 'Close', 'create-not-learn-editor' ) }
					onClick={ () => onClose( { returnFocus: false } ) }
				/>
			</div>
			<div className="cnl-block-settings__body">
				<BlockInspector />
			</div>
		</div>
	);
}
