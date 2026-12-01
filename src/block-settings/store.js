/**
 * The block settings panel's state, shared by the toolbar's Settings button
 * and the panel. Nothing is saved: every visit starts with the panel closed.
 *
 * In a data store because the toolbar and the panel are mounted apart (the
 * toolbar from the selected block, the panel from boot's plugin area).
 */

/**
 * WordPress dependencies
 */
import {
	createReduxStore,
	dispatch,
	register,
	select,
	useSelect,
} from '@wordpress/data';

export const STORE_NAME = 'create-not-learn-editor/block-settings';

const DEFAULT_STATE = { isAvailable: false, isOpen: false, offset: null };

const store = createReduxStore( STORE_NAME, {
	reducer( state = DEFAULT_STATE, action ) {
		switch ( action.type ) {
			case 'SET_AVAILABLE':
				return action.isAvailable === state.isAvailable
					? state
					: // Closed when it goes, so it doesn't come back open.
						{
							...state,
							isAvailable: action.isAvailable,
							isOpen: false,
						};
			case 'SET_OPEN':
				return { ...state, isOpen: action.isOpen };
			case 'SET_OFFSET':
				return { ...state, offset: action.offset };
		}
		return state;
	},
	actions: {
		setAvailable: ( isAvailable ) => ( {
			type: 'SET_AVAILABLE',
			isAvailable,
		} ),
		setOpen: ( isOpen ) => ( { type: 'SET_OPEN', isOpen } ),
		setOffset: ( offset ) => ( { type: 'SET_OFFSET', offset } ),
	},
	selectors: {
		isAvailable: ( state ) => state.isAvailable,
		isOpen: ( state ) => state.isAvailable && state.isOpen,
		getOffset: ( state ) => state.offset,
	},
} );

if ( ! select( STORE_NAME ) ) {
	register( store );
}

/**
 * @return {{isAvailable: boolean, isOpen: boolean}} Whether the panel can
 * open where the toolbar is, and whether it is open.
 */
export function useBlockSettingsState() {
	return useSelect(
		( selectStore ) => ( {
			isAvailable: selectStore( STORE_NAME ).isAvailable(),
			isOpen: selectStore( STORE_NAME ).isOpen(),
		} ),
		[]
	);
}

export const blockSettingsActions = () => dispatch( STORE_NAME );
