/**
 * The page being edited, from Edit until Save or Exit: which unsaved
 * changes are that session's.
 *
 * Edit fills the editor with the canvas (`src/site-canvas/expansion.js`),
 * which starts a session, noting what was unsaved already, like a colour
 * changed on Colors. Its Save and Exit then save or discard only what
 * changed since (`useChanges( { inEditSession: true } )`), and everything
 * else waits for Publish, at the foot of each screen, for the whole site.
 *
 * A record already unsaved when the session started stays out of it, even
 * if the session changes it further, except the page being edited, which is
 * always the session's. Its Exit puts it back as it was at Edit, unsaved
 * changes and all, rather than as saved, so nothing changed before Edit is
 * lost.
 *
 * It's kept in a data store, as the canvas's mode is (`src/site-canvas/
 * mode.js`): each route and app init are bundled with their own copy of this
 * module, and the screen that starts a session isn't the bundle whose Save
 * reads it.
 */

/**
 * WordPress dependencies
 */
import { store as coreStore } from '@wordpress/core-data';
import {
	createReduxStore,
	dispatch,
	register,
	select,
	useSelect,
} from '@wordpress/data';
import { useMemo } from '@wordpress/element';

const STORE_NAME = 'create-not-learn-editor/edit-session';

if ( ! select( STORE_NAME ) ) {
	register(
		createReduxStore( STORE_NAME, {
			reducer(
				state = { unsavedBefore: null, editsBefore: null },
				action
			) {
				return action.type === 'SET_UNSAVED_BEFORE'
					? {
							unsavedBefore: action.unsavedBefore,
							editsBefore: action.editsBefore,
						}
					: state;
			},
			actions: {
				setUnsavedBefore: ( unsavedBefore, editsBefore = null ) => ( {
					type: 'SET_UNSAVED_BEFORE',
					unsavedBefore,
					editsBefore,
				} ),
			},
			selectors: {
				getUnsavedBefore: ( state ) => state.unsavedBefore,
				getEditsBefore: ( state ) => state.editsBefore,
			},
		} )
	);
}

/**
 * A record's id, as `useChanges` keys changes.
 *
 * @param {Object} record      An edited record.
 * @param {string} record.kind Its kind.
 * @param {string} record.name Its name.
 * @param {*}      record.key  Its key, if it has one.
 * @return {string} The id.
 */
export function getRecordId( { kind, name, key } ) {
	return [ kind, name, key ?? '' ].join( '|' );
}

/**
 * A saved record's version, to tell whether it has been saved since.
 *
 * @param {?Object} saved The record as saved.
 * @return {*} Its last modified time, or the record itself without one.
 */
export function getSavedVersion( saved ) {
	return saved?.modified ?? saved;
}

/**
 * Start a session, noting what's unsaved now, and each post's unsaved edits
 * with the saved version they were made on, so that Exit can put the page
 * being edited back as it was (`getEditsBeforeEditSession`).
 */
export function startEditSession() {
	const store = select( coreStore );
	const dirtyRecords = store.__experimentalGetDirtyEntityRecords();

	dispatch( STORE_NAME ).setUnsavedBefore(
		new Set( dirtyRecords.map( getRecordId ) ),
		new Map(
			dirtyRecords
				.filter( ( { kind } ) => kind === 'postType' )
				.map( ( { kind, name, key } ) => [
					getRecordId( { kind, name, key } ),
					{
						edits: store.getEntityRecordEdits( kind, name, key ),
						savedVersion: getSavedVersion(
							store.getRawEntityRecord( kind, name, key )
						),
					},
				] )
		)
	);
}

/**
 * The unsaved edits a record had at Edit, to put back when Exit discards
 * it, or nothing if it had none or has been saved since, as Save does while
 * editing: then Exit puts it back as saved.
 *
 * @param {?Map<string, Object>} editsBefore `{ edits, savedVersion }` for
 *                                           each post unsaved at Edit.
 * @param {Object}               record      A record, as `getRecordId`
 *                                           takes it.
 * @param {?Object}              saved       The record as saved now.
 * @return {?Object} The edits to put back.
 */
export function getEditsBeforeEditSession( editsBefore, record, saved ) {
	const before = editsBefore?.get( getRecordId( record ) );

	if ( ! before || before.savedVersion !== getSavedVersion( saved ) ) {
		return null;
	}

	return before.edits;
}

/**
 * The session's `editsBefore`, for `getEditsBeforeEditSession`.
 *
 * @param {Function} selectStore Registry `select`.
 * @return {?Map<string, Object>} Edits by record id, or null.
 */
export function selectEditsBeforeEditSession( selectStore ) {
	return selectStore( STORE_NAME ).getEditsBefore();
}

/**
 * End the session, once Save or Exit has done with it.
 */
export function endEditSession() {
	if ( select( STORE_NAME ).getUnsavedBefore() ) {
		dispatch( STORE_NAME ).setUnsavedBefore( null );
	}
}

/**
 * What was unsaved when the session started, and stays out of it.
 *
 * The page being edited is never left out, even if it was unsaved before
 * Edit, from its settings or an earlier session: its Save and Exit are for
 * it above all.
 *
 * @param {?Set<string>} unsavedBefore  Record ids unsaved at Edit.
 * @param {?string}      editedRecordId The page being edited.
 * @return {?Set<string>} Record ids, or null with no session.
 */
export function getUnsavedBeforeEditSession( unsavedBefore, editedRecordId ) {
	if ( ! unsavedBefore || ! unsavedBefore.has( editedRecordId ) ) {
		return unsavedBefore;
	}

	const kept = new Set( unsavedBefore );
	kept.delete( editedRecordId );

	return kept;
}

/**
 * What was unsaved when the session started, apart from the page being
 * edited.
 *
 * @return {?Set<string>} Record ids, or null with no session.
 */
export function useUnsavedBeforeEditSession() {
	const { unsavedBefore, editedRecordId } = useSelect( ( selectStore ) => {
		const editor = selectStore( 'core/editor' );
		const name = editor?.getCurrentPostType();
		const key = editor?.getCurrentPostId();

		return {
			unsavedBefore: selectStore( STORE_NAME ).getUnsavedBefore(),
			editedRecordId:
				name && key !== null && key !== undefined
					? getRecordId( { kind: 'postType', name, key } )
					: null,
		};
	}, [] );

	return useMemo(
		() => getUnsavedBeforeEditSession( unsavedBefore, editedRecordId ),
		[ unsavedBefore, editedRecordId ]
	);
}
