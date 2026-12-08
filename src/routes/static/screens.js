/**
 * Internal dependencies
 */
import { __ } from '../../wordpress-packages';

const screens = {
	'/design': {
		description: __(
			'How your whole site looks. Pick a look, then fine-tune its colors and fonts.',
			'easel'
		),
		icon: 'dashicons-admin-appearance',
		section: __( 'Design', 'easel' ),
		status: __( 'Site look', 'easel' ),
		title: __( 'Design', 'easel' ),
	},
	'/design/colors': {
		description: __(
			'The colors your whole site uses. Your theme provides these palettes.',
			'easel'
		),
		icon: 'dashicons-art',
		section: __( 'Design', 'easel' ),
		status: __( 'Colors', 'easel' ),
		title: __( 'Colors', 'easel' ),
	},
	'/design/fonts': {
		description: __(
			'The fonts your whole site uses. Your theme provides these pairings.',
			'easel'
		),
		icon: 'dashicons-editor-textcolor',
		section: __( 'Design', 'easel' ),
		status: __( 'Fonts', 'easel' ),
		title: __( 'Fonts', 'easel' ),
	},
	'/design/identity': {
		description: __(
			'Your site’s name, tagline, and logo. Shown in your header, browser tabs, and search results.',
			'easel'
		),
		icon: 'dashicons-id',
		section: __( 'Design', 'easel' ),
		status: __( 'Site identity', 'easel' ),
		title: __( 'Name & logo', 'easel' ),
	},
	'/media': {
		description: __(
			'The photos, videos, and files on your site. Upload new ones here, or open one to crop it or change its details.',
			'easel'
		),
		icon: 'dashicons-admin-media',
		section: __( 'Site', 'easel' ),
		status: __( 'Media', 'easel' ),
		title: __( 'Media', 'easel' ),
	},
	'/patterns': {
		description: __(
			'Ready-made designs you can drop into any page.',
			'easel'
		),
		icon: 'dashicons-layout',
		section: __( 'Advanced', 'easel' ),
		status: __( 'Patterns', 'easel' ),
		title: __( 'Patterns', 'easel' ),
	},
	'/template-parts': {
		description: __(
			'The pieces that repeat on every page, like your header and footer. Change one and it updates everywhere. WordPress calls these template parts.',
			'easel'
		),
		icon: 'dashicons-schedule',
		section: __( 'Advanced', 'easel' ),
		status: __( 'Template parts', 'easel' ),
		title: __( 'All site parts', 'easel' ),
	},
};

export function getCurrentEditorPath() {
	const path =
		new URLSearchParams( window.location.search ).get( 'p' ) || '/';

	return path.split( '?' )[ 0 ];
}

export function getStaticScreen() {
	return (
		screens[ getCurrentEditorPath() ] || {
			description: __( 'Manage site editor resources.', 'easel' ),
			icon: 'dashicons-admin-generic',
			section: __( 'Editor', 'easel' ),
			status: __( 'Ready', 'easel' ),
			title: __( 'Editor', 'easel' ),
		}
	);
}
