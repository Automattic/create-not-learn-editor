/**
 * Commands: what the command palette, behind Cmd+K, finds.
 *
 * Core's palette comes with commands for every wp-admin menu item and every
 * Site Editor screen, which all lead out of this editor. So core's palette is
 * left out, and this mounts the palette with the editor's own screens and the
 * site's pages instead. Commands the editor registers once it loads, like
 * those for blocks, still show; ones that only make sense in wp-admin are
 * taken back out.
 *
 * Imported package by package rather than through `src/wordpress-packages`, as
 * it is mounted from app init.
 */

/**
 * WordPress dependencies
 */
import {
	CommandMenu,
	store as commandsStore,
	useCommandLoader,
	useCommands,
} from '@wordpress/commands';
import { store as coreDataStore } from '@wordpress/core-data';
import { dispatch, select, subscribe, useSelect } from '@wordpress/data';
import { createRoot, useEffect, useMemo, useState } from '@wordpress/element';
import { decodeEntities } from '@wordpress/html-entities';
import { __ } from '@wordpress/i18n';
import {
	brush as brushIcon,
	cog as cogIcon,
	color as colorIcon,
	external as externalIcon,
	footer as footerIcon,
	header as headerIcon,
	home as homeIcon,
	layout as layoutIcon,
	navigation as navigationIcon,
	page as pageIcon,
	pages as pagesIcon,
	post as postIcon,
	siteLogo as siteLogoIcon,
	symbol as symbolIcon,
	symbolFilled as symbolFilledIcon,
	tableOfContents as tableOfContentsIcon,
	typography as typographyIcon,
} from '@wordpress/icons';

/**
 * Internal dependencies
 */
import { openRoute } from '../open-route';
import { openPage } from '../page-finder/open-page';
import { openPreferences } from '../preferences';
import { customizeSidebar } from '../customize-sidebar';
import { HOMEPAGE } from '../routes/content/pages/homepage-state';
import { getPostTypes, settings } from '../settings';

// Commands registered by others that lead into wp-admin or don't belong here.
const HIDDEN_COMMANDS = [
	// Gutenberg's demo post, added to every block editor.
	'gutenberg/insert-demo-content',
	// Replaced by Preferences, which opens the editor's own in the editor.
	'core/open-preferences',
];

const EMPTY_ARRAY = [];

/**
 * The editor's screens, each under the name it has in the sidebar or on its
 * own heading, with the words someone might search for it by.
 *
 * The palette lists matches in the order they were registered rather than by
 * how well they match, so the places "Home" offers come first, in its
 * order, ahead of the screens under Design and Advanced.
 *
 * @return {Object[]} Commands.
 */
function getScreenCommands() {
	const contentTypes = getPostTypes()
		.filter( ( type ) => type.name !== 'page' )
		.map( ( type ) => ( {
			name: `easel/screen-${ type.name }`,
			label: type.menuName || type.label,
			icon: postIcon,
			to: `/types/${ type.name }`,
			keywords:
				type.name === 'post'
					? [
							__( 'blog', 'easel' ),
							__( 'articles', 'easel' ),
							__( 'news', 'easel' ),
						]
					: [],
		} ) );

	return [
		{
			name: 'easel/screen-site',
			label: __( 'Home', 'easel' ),
			icon: homeIcon,
			to: '/',
			keywords: [
				__( 'start', 'easel' ),
				__( 'dashboard', 'easel' ),
				__( 'my site', 'easel' ),
			],
		},
		{
			name: 'easel/screen-homepage',
			label: __( 'Your homepage', 'easel' ),
			icon: homeIcon,
			callback: () => openPage( HOMEPAGE ),
			keywords: [
				__( 'homepage', 'easel' ),
				__( 'home page', 'easel' ),
				__( 'front page', 'easel' ),
				__( 'landing page', 'easel' ),
			],
		},
		{
			name: 'easel/screen-pages',
			label: __( 'Pages', 'easel' ),
			icon: pagesIcon,
			to: '/types/page/list/default',
			keywords: [
				__( 'pages', 'easel' ),
				__( 'menu', 'easel' ),
				__( 'navigation', 'easel' ),
				__( 'links', 'easel' ),
			],
		},
		{
			name: 'easel/screen-identity',
			label: __( 'Name & logo', 'easel' ),
			icon: siteLogoIcon,
			to: '/design/identity',
			keywords: [
				__( 'logo', 'easel' ),
				__( 'site name', 'easel' ),
				__( 'site title', 'easel' ),
				__( 'tagline', 'easel' ),
				__( 'site icon', 'easel' ),
				__( 'favicon', 'easel' ),
				__( 'brand', 'easel' ),
			],
		},
		{
			name: 'easel/screen-design',
			label: __( 'Design', 'easel' ),
			icon: brushIcon,
			to: '/design',
			// Not colors or fonts: they have screens of their own, which
			// should come first for them.
			keywords: [
				__( 'style', 'easel' ),
				__( 'look', 'easel' ),
				__( 'theme', 'easel' ),
			],
		},
		{
			name: 'easel/screen-site-parts',
			label: __( 'Site parts', 'easel' ),
			icon: headerIcon,
			to: '/site-parts',
			keywords: [ __( 'top', 'easel' ), __( 'bottom', 'easel' ) ],
		},
		{
			name: 'easel/screen-colors',
			label: __( 'Colors', 'easel' ),
			icon: colorIcon,
			to: '/design/colors',
			keywords: [ __( 'colours', 'easel' ), __( 'palette', 'easel' ) ],
		},
		{
			name: 'easel/screen-fonts',
			label: __( 'Fonts', 'easel' ),
			icon: typographyIcon,
			to: '/design/fonts',
			keywords: [
				__( 'typography', 'easel' ),
				__( 'text', 'easel' ),
				__( 'typeface', 'easel' ),
			],
		},
		{
			name: 'easel/screen-header',
			label: __( 'Header', 'easel' ),
			icon: headerIcon,
			to: '/site-parts/header',
			keywords: [ __( 'top', 'easel' ), __( 'banner', 'easel' ) ],
		},
		{
			name: 'easel/screen-footer',
			label: __( 'Footer', 'easel' ),
			icon: footerIcon,
			to: '/site-parts/footer',
			keywords: [ __( 'bottom', 'easel' ) ],
		},
		{
			name: 'easel/screen-site-overview',
			label: __( 'Site overview', 'easel' ),
			icon: tableOfContentsIcon,
			to: '/site-overview',
			keywords: [
				__( 'sitemap', 'easel' ),
				__( 'structure', 'easel' ),
				__( 'map', 'easel' ),
			],
		},
		...contentTypes,
		{
			name: 'easel/screen-menus',
			label: __( 'Menus', 'easel' ),
			icon: navigationIcon,
			to: '/navigation',
			keywords: [
				__( 'menu', 'easel' ),
				__( 'navigation', 'easel' ),
				__( 'links', 'easel' ),
			],
		},
		{
			name: 'easel/screen-sections',
			label: __( 'Patterns', 'easel' ),
			icon: symbolIcon,
			to: '/patterns',
			keywords: [ __( 'sections', 'easel' ), __( 'blocks', 'easel' ) ],
		},
		{
			name: 'easel/screen-site-part-list',
			label: __( 'All site parts', 'easel' ),
			icon: symbolFilledIcon,
			to: '/template-parts',
			keywords: [
				__( 'template parts', 'easel' ),
				__( 'headers', 'easel' ),
			],
		},
		{
			name: 'easel/screen-layouts',
			label: __( 'Templates', 'easel' ),
			icon: layoutIcon,
			to: '/templates',
			keywords: [ __( 'layouts', 'easel' ) ],
		},
	];
}

function useScreenCommands() {
	const commands = useMemo(
		() =>
			getScreenCommands().map( ( { callback, to, ...command } ) => ( {
				...command,
				category: 'view',
				callback: ( { close } ) => {
					close();

					if ( callback ) {
						callback();
					} else {
						openRoute( to );
					}
				},
			} ) ),
		[]
	);

	useCommands( commands );
}

function useViewSiteCommand() {
	const commands = useMemo(
		() =>
			settings.homeUrl
				? [
						{
							name: 'easel/view-site',
							label: __( 'View site', 'easel' ),
							icon: externalIcon,
							category: 'view',
							keywords: [
								__( 'live site', 'easel' ),
								__( 'visit', 'easel' ),
							],
							callback: ( { close } ) => {
								close();
								window.open( settings.homeUrl, '_blank' );
							},
						},
					]
				: EMPTY_ARRAY,
		[]
	);

	useCommands( commands );
}

function usePreferencesCommand() {
	const commands = useMemo(
		() => [
			{
				name: 'easel/preferences',
				label: __( 'Preferences', 'easel' ),
				icon: cogIcon,
				category: 'view',
				keywords: [
					__( 'settings', 'easel' ),
					__( 'options', 'easel' ),
				],
				callback: ( { close } ) => {
					close();
					openPreferences();
				},
			},
			{
				name: 'create-not-learn-editor/customize-sidebar',
				label: __( 'Customize sidebar', 'create-not-learn-editor' ),
				icon: cogIcon,
				category: 'view',
				keywords: [
					__( 'reorder', 'create-not-learn-editor' ),
					__( 'menu', 'create-not-learn-editor' ),
					__( 'navigation', 'create-not-learn-editor' ),
				],
				callback: ( { close } ) => {
					close();
					customizeSidebar();
				},
			},
		],
		[]
	);

	useCommands( commands );
}

/**
 * What's typed, once it has stopped changing for a moment, so typing in the
 * palette asks for pages once rather than on every key.
 *
 * @param {string} value What's typed.
 * @param {number} delay Milliseconds to wait.
 * @return {string} What's typed, once settled.
 */
function useSettledValue( value, delay ) {
	const [ settled, setSettled ] = useState( value );

	useEffect( () => {
		const timeout = window.setTimeout( () => setSettled( value ), delay );

		return () => window.clearTimeout( timeout );
	}, [ value, delay ] );

	return settled;
}

/**
 * The site's pages whose titles match what's typed, each opening on the Pages
 * screen.
 *
 * @param {Object} props        Loader props.
 * @param {string} props.search What's typed in the palette.
 * @return {Object} `{ commands, isLoading }`.
 */
function usePageCommands( { search } ) {
	const settledSearch = useSettledValue( search, 250 );
	const { homepageId, isLoading, records } = useSelect(
		( selectStore ) => {
			if ( ! settledSearch ) {
				return { isLoading: false, records: EMPTY_ARRAY };
			}

			const {
				getEditedEntityRecord,
				getEntityRecords,
				hasFinishedResolution,
			} = selectStore( coreDataStore );
			const query = {
				_fields: 'id,title',
				orderby: 'relevance',
				per_page: 10,
				search: settledSearch,
				search_columns: [ 'post_title' ],
				status: [ 'publish', 'future', 'draft', 'pending', 'private' ],
			};
			const site = getEditedEntityRecord( 'root', 'site' );

			return {
				homepageId:
					site?.show_on_front === 'page'
						? Number( site.page_on_front )
						: 0,
				isLoading: ! hasFinishedResolution( 'getEntityRecords', [
					'postType',
					'page',
					query,
				] ),
				records:
					getEntityRecords( 'postType', 'page', query ) ??
					EMPTY_ARRAY,
			};
		},
		[ settledSearch ]
	);

	const commands = useMemo(
		() =>
			records.map( ( record ) => {
				const pageId =
					homepageId && record.id === homepageId
						? HOMEPAGE
						: record.id;

				return {
					name: `easel/page-${ record.id }`,
					label:
						decodeEntities( record.title?.rendered ?? '' ) ||
						__( '(no title)', 'easel' ),
					icon: pageIcon,
					category: 'edit',
					callback: ( { close } ) => {
						close();
						openPage( pageId );
					},
				};
			} ),
		[ homepageId, records ]
	);

	return {
		commands,
		isLoading: isLoading || search !== settledSearch,
	};
}

// Loaders whose commands have been filtered, so none is filtered twice.
const filteredLoaders = new WeakSet();

/**
 * A loader's hook, without the commands that don't belong here.
 *
 * @param {Function} hook The loader's hook.
 * @return {Function} The hook, filtered.
 */
function withoutHiddenCommands( hook ) {
	const filtered = ( ...args ) => {
		const result = hook( ...args );

		return result?.commands
			? {
					...result,
					commands: result.commands.filter(
						( command ) =>
							! HIDDEN_COMMANDS.includes( command.name )
					),
				}
			: result;
	};

	filteredLoaders.add( filtered );

	return filtered;
}

/**
 * Take commands that don't belong here back out whenever they're registered,
 * which can be at any time: the editor's own scripts add theirs when it loads.
 * Some come from loaders, which offer several commands at once, so those are
 * kept and filtered instead.
 */
function hideCommands() {
	const unregister = () => {
		const { getCommandLoaders, getCommands } = select( commandsStore );
		const registered = [ ...getCommands(), ...getCommands( true ) ];
		const loaders = [
			...getCommandLoaders(),
			...getCommandLoaders( true ),
		];

		registered
			.filter( ( command ) => HIDDEN_COMMANDS.includes( command.name ) )
			.forEach( ( command ) =>
				dispatch( commandsStore ).unregisterCommand( command.name )
			);
		loaders
			.filter( ( loader ) => ! filteredLoaders.has( loader.hook ) )
			.forEach( ( loader ) =>
				dispatch( commandsStore ).registerCommandLoader( {
					...loader,
					hook: withoutHiddenCommands( loader.hook ),
				} )
			);
	};

	subscribe( unregister, commandsStore );
	unregister();
}

function CommandPalette() {
	useScreenCommands();
	useViewSiteCommand();
	usePreferencesCommand();
	useCommandLoader( {
		name: 'easel/pages',
		hook: usePageCommands,
	} );

	/*
	 * The palette keeps what was typed until it's dismissed, so picking a
	 * command left the search filled in next time. A fresh palette each time
	 * it closes always opens empty.
	 */
	const isOpen = useSelect(
		( selectStore ) => selectStore( commandsStore ).isOpen(),
		[]
	);
	const [ closedCount, setClosedCount ] = useState( 0 );

	useEffect( () => {
		if ( ! isOpen ) {
			setClosedCount( ( count ) => count + 1 );
		}
	}, [ isOpen ] );

	return <CommandMenu key={ closedCount } />;
}

/**
 * Mount the command palette, opened with Cmd+K or the admin bar's search.
 */
export function mountCommands() {
	hideCommands();

	const container = document.createElement( 'div' );
	document.body.append( container );
	createRoot( container ).render( <CommandPalette /> );
}
