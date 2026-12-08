/**
 * How a page is labelled in lists: a badge for its status.
 */

/**
 * Internal dependencies
 */
import { __ } from '../../../wordpress-packages';

/**
 * A page's status as a badge, for the statuses visitors can't see.
 *
 * @param {string} status Page status.
 * @return {?Object} `{ intent, label }`, or null for a published page.
 */
export function getStatusBadge( status ) {
	switch ( status ) {
		case 'draft':
		case 'auto-draft':
			return {
				intent: 'draft',
				label: __( 'Draft', 'easel' ),
			};
		case 'pending':
			return {
				intent: 'draft',
				label: __( 'Pending review', 'easel' ),
			};
		case 'future':
			return {
				intent: 'informational',
				label: __( 'Scheduled', 'easel' ),
			};
		case 'private':
			return {
				intent: 'informational',
				label: __( 'Private', 'easel' ),
			};
		default:
			return null;
	}
}
