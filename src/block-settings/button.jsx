/**
 * Settings in the block toolbar: opens and closes the block settings panel
 * (`index.jsx`), where the site canvas's editor has no sidebar for them.
 */

/**
 * WordPress dependencies
 */
import { ToolbarButton } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { cog } from '@wordpress/icons';

/**
 * Internal dependencies
 */
import { blockSettingsActions, useBlockSettingsState } from './store';

// `index.jsx` hands focus back to it on Escape.
export const TOGGLE_CLASS = 'easel-block-settings-toggle';

/**
 * @return {?Element} The button, where the panel can open.
 */
export function BlockSettingsButton() {
	const { isAvailable, isOpen } = useBlockSettingsState();

	if ( ! isAvailable ) {
		return null;
	}

	return (
		<ToolbarButton
			className={ `${ TOGGLE_CLASS } easel-block-toolbar__keep` }
			icon={ cog }
			label={ __( 'Settings', 'easel' ) }
			isPressed={ isOpen }
			aria-expanded={ isOpen }
			onClick={ () => blockSettingsActions().setOpen( ! isOpen ) }
		/>
	);
}
