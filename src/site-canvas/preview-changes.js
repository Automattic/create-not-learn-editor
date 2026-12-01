/**
 * Unsaved changes in the preview.
 *
 * Browse shows the real site in an iframe, which only knows what is saved.
 * So the editor sends its unsaved changes to the site
 * (`includes/preview-changes.php`), kept for this editor session alone, and
 * the preview's addresses name the session (`CHANGES_PARAM` in `urls.js`).
 * The preview then shows the site as it would be once saved, and Browse
 * needn't ask to save or discard first.
 *
 * Only changes the site can put in place are sent, and only those count as
 * shown: see `isShownByPreviewChanges`. Anything else still asks.
 */

/**
 * Internal dependencies
 */
import { namespace, settings } from '../settings';
import { request } from '../records';
import {
	coreDataStore,
	useCallback,
	useEffect,
	useRef,
	useRegistry,
	useSelect,
} from '../wordpress-packages';

// What of a post the preview can show unsaved, by post type.
const TEMPLATE_TYPES = [ 'wp_template', 'wp_template_part' ];
const TEMPLATE_FIELDS = [ 'title', 'content' ];
const POST_FIELDS = [ 'title', 'content', 'template' ];
const STYLE_FIELDS = [ 'styles', 'settings' ];

// The site settings the preview can show unsaved.
const SITE_SETTINGS = [
	'title',
	'description',
	'site_logo',
	'site_icon',
	'show_on_front',
	'page_on_front',
	'page_for_posts',
	'posts_per_page',
];

// How long the changes settle, while browsing, before they are sent.
const SEND_DELAY_MS = 300;

// How often the changes are sent again while the preview is on show, even
// unchanged. The site forgets a session's changes an hour after they were
// last sent, or sooner once five newer sessions have sent theirs
// (`includes/preview-changes.php`), and the preview's next page would then
// show the saved site.
export const KEEP_ALIVE_MS = 20 * 60 * 1000;

// No changes to show. The site keeps nothing for these, so has nothing to
// forget, and they needn't be sent again.
const NO_CHANGES = JSON.stringify( {
	posts: {},
	templates: {},
	styles: null,
	site: {},
} );

/*
 * Results of sending. `changed` when the preview now shows something new and
 * needs loading again.
 */
export const SEND_CHANGED = 'changed';
export const SEND_UNCHANGED = 'unchanged';
export const SEND_FAILED = 'failed';

function getFields( name ) {
	return TEMPLATE_TYPES.includes( name ) ? TEMPLATE_FIELDS : POST_FIELDS;
}

/*
 * Core adds a post's footnotes to its meta as its blocks change. They are
 * drawn from the blocks, so they don't stop the rest being shown.
 */
function isFootnotesOnly( meta ) {
	return Object.keys( meta || {} ).every( ( key ) => key === 'footnotes' );
}

function getText( value ) {
	if ( typeof value === 'string' ) {
		return value;
	}

	return value?.raw ?? '';
}

// Core keeps edited blocks' markup as a function of the record, run on save.
function getContent( record ) {
	return typeof record.content === 'function'
		? record.content( record )
		: getText( record.content );
}

/**
 * Whether the preview shows an unsaved change.
 *
 * @param {Object}   change A change, from `useChanges`.
 * @param {Function} select Registry `select`.
 * @return {boolean} Whether it is shown.
 */
export function isShownByPreviewChanges( change, select ) {
	const { kind, name, key, property } = change;

	if ( ! settings.previewSession ) {
		return false;
	}

	if ( kind === 'root' && name === 'site' ) {
		return SITE_SETTINGS.includes( property );
	}

	let fields;

	if ( kind === 'postType' ) {
		fields = getFields( name );
	} else if ( kind === 'root' && name === 'globalStyles' ) {
		fields = STYLE_FIELDS;
	} else {
		return false;
	}

	const edits =
		select( coreDataStore ).getEntityRecordNonTransientEdits(
			kind,
			name,
			key
		) || {};

	return Object.entries( edits ).every(
		( [ field, value ] ) =>
			fields.includes( field ) ||
			( field === 'meta' && isFootnotesOnly( value ) )
	);
}

/**
 * The unsaved changes the preview can show, as the site takes them.
 *
 * @param {Function} select Registry `select`.
 * @return {Object} `{ posts, templates, styles, site }`.
 */
export function getPreviewChanges( select ) {
	const store = select( coreDataStore );
	const changes = { posts: {}, templates: {}, styles: null, site: {} };

	store
		.__experimentalGetDirtyEntityRecords()
		.forEach( ( { kind, name, key } ) => {
			const edits =
				store.getEntityRecordNonTransientEdits( kind, name, key ) || {};
			const record = store.getEditedEntityRecord( kind, name, key );

			if ( kind === 'root' && name === 'globalStyles' ) {
				changes.styles = {
					styles: record?.styles || {},
					settings: record?.settings || {},
				};
				return;
			}

			if ( kind !== 'postType' || ! record ) {
				return;
			}

			const fields = {};

			getFields( name )
				.filter( ( field ) => field in edits )
				.forEach( ( field ) => {
					fields[ field ] =
						field === 'content'
							? getContent( record )
							: getText( record[ field ] );
				} );

			if ( ! Object.keys( fields ).length ) {
				return;
			}

			if ( TEMPLATE_TYPES.includes( name ) ) {
				changes.templates[ key ] = { postType: name, ...fields };
			} else {
				changes.posts[ key ] = fields;
			}
		} );

	const siteEdits = store.getEntityRecordEdits( 'root', 'site' ) || {};
	const site = store.getEditedEntityRecord( 'root', 'site' ) || {};

	SITE_SETTINGS.filter( ( property ) => property in siteEdits ).forEach(
		( property ) => {
			changes.site[ property ] = site[ property ] ?? null;
		}
	);

	return changes;
}

/**
 * Keep the site's copy of the unsaved changes up to date.
 *
 * `flush` sends them now, for showing the preview, and calls `onChange` if
 * the site has something new, as it does when it had forgotten them. While
 * `isActive`, they are also sent as they settle, and again now and then, for
 * the pages the preview goes to next, without `onChange`: the changes made
 * while browsing either show in the editor or are already passed along in
 * the preview's address, which loads again by itself.
 *
 * @param {Object}   options
 * @param {boolean}  options.isActive Whether the preview is on show.
 * @param {Function} options.onChange Called when the site has changes the
 *                                    preview hasn't loaded.
 * @return {Function} `flush`, resolving to `SEND_CHANGED`, `SEND_UNCHANGED`
 *                    or `SEND_FAILED`.
 */
export function usePreviewChanges( { isActive, onChange } ) {
	const registry = useRegistry();
	// What the site was last sent by this canvas, and when. Unknown to begin
	// with, as another screen's canvas may have sent something else.
	const lastSentRef = useRef( null );
	const queueRef = useRef( Promise.resolve() );
	const onChangeRef = useRef( onChange );
	onChangeRef.current = onChange;

	// The site may have forgotten what it was sent, so `force` sends it again
	// anyway, and the site says whether it still had it. No changes are never
	// sent twice: there is nothing to forget.
	const send = useCallback( ( body, options = {} ) => {
		const { notify = true, force = false } = options;
		const run = queueRef.current.then( async () => {
			const last = lastSentRef.current;
			const isSent =
				body === last?.body &&
				( body === NO_CHANGES ||
					( ! force && Date.now() - last.at < KEEP_ALIVE_MS ) );

			if ( ! settings.previewSession || isSent ) {
				return SEND_UNCHANGED;
			}

			try {
				const result = await request( {
					path: `/${ namespace }/preview-changes`,
					method: 'POST',
					data: {
						session: settings.previewSession,
						...JSON.parse( body ),
					},
				} );

				lastSentRef.current = { at: Date.now(), body };

				if ( ! result?.changed ) {
					return SEND_UNCHANGED;
				}

				if ( notify ) {
					onChangeRef.current?.();
				}

				return SEND_CHANGED;
			} catch {
				return SEND_FAILED;
			}
		} );

		queueRef.current = run;

		return run;
	}, [] );

	const flush = useCallback(
		() =>
			send( JSON.stringify( getPreviewChanges( registry.select ) ), {
				force: true,
			} ),
		[ registry, send ]
	);

	// Worked out only while browsing: serializing a page's blocks on every
	// keystroke in Edit would be wasted.
	const body = useSelect(
		( select ) =>
			isActive ? JSON.stringify( getPreviewChanges( select ) ) : null,
		[ isActive ]
	);

	useEffect( () => {
		if ( body === null ) {
			return undefined;
		}

		const timer = window.setTimeout(
			() => send( body, { notify: false } ),
			SEND_DELAY_MS
		);

		return () => window.clearTimeout( timer );
	}, [ body, send ] );

	/*
	 * Sent again now and then while browsing, however long the preview is
	 * left, so the pages it goes to next still show them. Timers can stop
	 * while the computer sleeps, or slow in a background tab, so they are
	 * also sent on coming back to the tab, if it has been a while.
	 */
	useEffect( () => {
		if ( body === null ) {
			return undefined;
		}

		const timer = window.setInterval(
			() => send( body, { notify: false, force: true } ),
			KEEP_ALIVE_MS
		);
		const onReturn = () => {
			if ( document.visibilityState === 'visible' ) {
				send( body, { notify: false } );
			}
		};

		document.addEventListener( 'visibilitychange', onReturn );
		window.addEventListener( 'focus', onReturn );

		return () => {
			window.clearInterval( timer );
			document.removeEventListener( 'visibilitychange', onReturn );
			window.removeEventListener( 'focus', onReturn );
		};
	}, [ body, send ] );

	return flush;
}
