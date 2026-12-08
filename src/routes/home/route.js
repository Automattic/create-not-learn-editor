/**
 * Internal dependencies
 */
import { __ } from '../../wordpress-packages';

export const route = {
	title: () => __( 'Home', 'easel' ),
	async canvas() {
		return null;
	},
};
