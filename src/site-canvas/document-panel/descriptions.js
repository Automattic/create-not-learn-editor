/**
 * What each of the document rail's panels is for, said in its tooltip. See
 * `rail.jsx`.
 */

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import { DETAILS_TAB, LAYERS_TAB, OUTLINE_TAB } from './state';

/**
 * What each panel is for, said in its tooltip, for each kind of document.
 * Whole sentences, rather than the kind's name put into one, so translators
 * can word each as their language needs. Only a page's Details has more than
 * its name and length so far, so only a page's says so.
 */
const DESCRIPTIONS = {
	page: {
		[ DETAILS_TAB ]: __(
			'See and change this page’s title, status, address and layout.',
			'create-not-learn-editor'
		),
		[ LAYERS_TAB ]: __(
			'See everything on this page in order, and pick any part to change it.',
			'create-not-learn-editor'
		),
		[ OUTLINE_TAB ]: __(
			'See this page’s headings, to check it reads in a clear order.',
			'create-not-learn-editor'
		),
	},
	post: {
		[ DETAILS_TAB ]: __(
			'See this post’s name and length.',
			'create-not-learn-editor'
		),
		[ LAYERS_TAB ]: __(
			'See everything in this post in order, and pick any part to change it.',
			'create-not-learn-editor'
		),
		[ OUTLINE_TAB ]: __(
			'See this post’s headings, to check it reads in a clear order.',
			'create-not-learn-editor'
		),
	},
	default: {
		[ DETAILS_TAB ]: __(
			'See what you are editing: its name and length.',
			'create-not-learn-editor'
		),
		[ LAYERS_TAB ]: __(
			'See everything here in order, and pick any part to change it.',
			'create-not-learn-editor'
		),
		[ OUTLINE_TAB ]: __(
			'See the headings here, to check they read in a clear order.',
			'create-not-learn-editor'
		),
	},
};

/**
 * @param {string}  tab      The panel.
 * @param {?string} postType The kind of document being edited.
 * @return {string} What the panel is for.
 */
export function getDescription( tab, postType ) {
	return ( DESCRIPTIONS[ postType ] ?? DESCRIPTIONS.default )[ tab ];
}
