/**
 * Internal dependencies
 */
import { useEffect, useRef, useState } from '../../wordpress-packages';

/**
 * Whether Shift is held on its own, on the page or in the editor's canvas,
 * while `isActive`. Shift held for another key or a click, as Shift+Tab is
 * to move back through the layouts, doesn't count, from that key on.
 *
 * @param {boolean} isActive Whether to listen.
 * @return {Array} `[ isHeld, heldRef ]`: whether it is held, to render
 *                 with, and a ref that knows at once, for handlers that run
 *                 before the next render, as a focus moved by Shift+Tab's
 *                 Tab does.
 */
export function useShiftHeld( isActive ) {
	const [ isHeld, setIsHeld ] = useState( false );
	const heldRef = useRef( false );

	useEffect( () => {
		if ( ! isActive ) {
			return undefined;
		}

		const set = ( value ) => {
			heldRef.current = value;
			setIsHeld( value );
		};
		const onKeyDown = ( event ) => {
			if ( event.key !== 'Shift' ) {
				if ( event.shiftKey ) {
					set( false );
				}
			} else if ( ! event.repeat ) {
				set( true );
			}
		};
		const onKeyUp = ( event ) => {
			if ( event.key === 'Shift' ) {
				set( false );
			}
		};
		const onPointerDown = ( event ) => {
			if ( event.shiftKey ) {
				set( false );
			}
		};
		const onBlur = () => set( false );
		const listeners = {
			blur: onBlur,
			keydown: onKeyDown,
			keyup: onKeyUp,
			pointerdown: onPointerDown,
		};
		// Capturing, so Shift+Tab's Tab is seen before it moves focus.
		const options = { capture: true };
		const canvas = document.querySelector(
			'iframe[name="editor-canvas"]'
		)?.contentWindow;
		const targets = [ window, canvas ].filter( Boolean );

		targets.forEach( ( target ) =>
			Object.entries( listeners ).forEach( ( [ type, listener ] ) =>
				target.addEventListener( type, listener, options )
			)
		);

		return () => {
			set( false );
			targets.forEach( ( target ) =>
				Object.entries( listeners ).forEach( ( [ type, listener ] ) =>
					target.removeEventListener( type, listener, options )
				)
			);
		};
	}, [ isActive ] );

	return [ isHeld, heldRef ];
}
