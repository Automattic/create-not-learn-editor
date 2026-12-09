<?php
/**
 * Admin page registration and rendering.
 *
 * @package Easel
 */

defined( 'ABSPATH' ) || exit;

/**
 * Register admin page hooks.
 */
function easel_editor_register_admin_page_hooks() {
	add_action( 'admin_menu', 'easel_editor_register_admin_menu' );
	add_action( 'admin_init', 'easel_editor_intercept_full_page_render' );
}

/**
 * Register the hidden full-page editor and visible Appearance link.
 */
function easel_editor_register_admin_menu() {
	$GLOBALS['easel_editor_admin_hook'] = add_submenu_page(
		'nothing',
		__( 'Easel', 'easel' ),
		__( 'Easel', 'easel' ),
		'edit_theme_options',
		EASEL_EDITOR_SLUG,
		'easel_editor_render_full_page'
	);

	global $submenu;

	if ( isset( $submenu['themes.php'] ) ) {
		$submenu['themes.php'][] = array(
			__( 'Easel', 'easel' ),
			'edit_theme_options',
			'admin.php?page=' . EASEL_EDITOR_SLUG,
		);
	}
}

/**
 * Check whether this request is for the full-page editor.
 *
 * @return bool Whether this is the full-page editor request.
 */
function easel_editor_is_full_page_request() {
	// `admin_init` fires for `admin-ajax.php` and `admin-post.php` too.
	if ( wp_doing_ajax() || 'admin.php' !== ( $GLOBALS['pagenow'] ?? '' ) ) {
		return false;
	}

	$page = filter_input( INPUT_GET, 'page', FILTER_SANITIZE_FULL_SPECIAL_CHARS );

	/**
	 * Filters whether this request is for the full-page editor.
	 *
	 * @param bool $is_full_page Whether `admin.php` was asked for the editor's page.
	 */
	return (bool) apply_filters( EASEL_EDITOR_SLUG . '_is_full_page_request', EASEL_EDITOR_SLUG === $page );
}

/**
 * Render the full-page editor before WordPress prints the standard admin shell.
 */
function easel_editor_intercept_full_page_render() {
	if ( easel_editor_is_full_page_request() ) {
		easel_editor_render_full_page();
	}
}

/**
 * Render the editor as a generated full-page admin document.
 */
function easel_editor_render_full_page() {
	if ( ! current_user_can( 'edit_theme_options' ) ) {
		wp_die( esc_html__( 'Sorry, you are not allowed to access this page.', 'easel' ) );
	}

	// Every site editable here needs a menu to edit. `easel_editor_has_navigation_menu()`
	// makes this a cheap no-op once one exists, so it is safe to check on every visit
	// rather than only behind the explicit setup action, which is for the homepage.
	easel_editor_ensure_default_navigation_menu();

	// Core sends these from `admin_init` too, but adds them after this
	// plugin's hook, so the page exits before they run. Without them another
	// site could frame the editor and trick someone into clicking Save.
	wp_admin_headers();
	send_frame_options_header();

	set_current_screen();

	// Sync the user's settings cookie, as admin-header.php does, so the media
	// modal opens on the tab it was last left on.
	wp_user_settings();

	remove_action( 'admin_head', 'wp_admin_bar_header' );

	foreach ( wp_scripts()->queue as $script ) {
		wp_dequeue_script( $script );
	}
	foreach ( wp_styles()->queue as $style ) {
		wp_dequeue_style( $style );
	}

	$has_admin_bar = easel_editor_enable_admin_bar();

	easel_editor_reset_editor_registry();

	/**
	 * Fires when the full-page editor is initialized so extensions can register
	 * routes and menu items.
	 */
	do_action( EASEL_EDITOR_SLUG . '_init' );

	$menu_items   = easel_editor_get_registered_menu_items();
	$routes       = easel_editor_get_registered_routes();
	$assets_ready = easel_editor_enqueue_full_page_assets( $routes, $menu_items );

	?>
	<!DOCTYPE html>
	<html <?php language_attributes(); ?>>
	<head>
		<meta charset="<?php bloginfo( 'charset' ); ?>">
		<meta name="viewport" content="width=device-width, initial-scale=1">
		<title><?php echo esc_html( get_admin_page_title() ); ?></title>
		<?php easel_editor_print_shell_styles( $has_admin_bar ); ?>
	<?php
	global $hook_suffix;
	// phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited
	$hook_suffix = EASEL_EDITOR_SLUG;

	easel_editor_print_ui_theme_font_preload();
	print_admin_styles();
	// Core prints these on `admin_print_styles`, which this page doesn't fire.
	// The font pickers show the theme's fonts, so they need them loaded.
	wp_print_font_faces();
	wp_print_font_faces_from_style_variations();
	print_head_scripts();

	/** This action is documented in wp-admin/admin-header.php */
	do_action( "admin_head-{$hook_suffix}" ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- WordPress's own hook, fired as wp-admin does.

	/** This action is documented in wp-admin/admin-header.php */
	do_action( 'admin_head' ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- WordPress's own hook, fired as wp-admin does.
	?>
	</head>
	<body class="<?php echo esc_attr( 'easel easel-ui-theme-' . easel_editor_get_ui_theme() . ( $has_admin_bar ? ' admin-bar ' . easel_editor_get_admin_color_class() : '' ) ); ?>"<?php echo 'modern' === easel_editor_get_ui_theme() ? ' data-wpds-corner-radius="moderate"' : ''; ?>>
		<div id="easel-app" style="height: 100vh; box-sizing: border-box;">
			<?php if ( ! $assets_ready ) : ?>
				<div class="easel-editor-loading">
					<?php esc_html_e( 'Easel assets are missing. Run npm install and npm run build in the plugin directory.', 'easel' ); ?>
				</div>
			<?php endif; ?>
		</div>
	<?php
	if ( $has_admin_bar ) {
		wp_admin_bar_render();
	}

	/** This action is documented in wp-admin/admin-footer.php */
	do_action( 'admin_footer', '' ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- WordPress's own hook, fired as wp-admin does.

	easel_editor_register_lazy_editor_compat_module();
	wp_script_modules()->print_import_map();
	easel_editor_print_script_module_translations();
	print_footer_scripts();
	wp_script_modules()->print_enqueued_script_modules();
	wp_script_modules()->print_script_module_preloads();
	wp_script_modules()->print_script_module_data();

	/** This action is documented in wp-admin/admin-footer.php */
	do_action( "admin_footer-{$hook_suffix}" ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- WordPress's own hook, fired as wp-admin does.
	?>
	</body>
	</html>
	<?php
	exit;
}

/**
 * Print the base styles of the full-page shell.
 *
 * They're printed on their own, ahead of the editor's stylesheets, so those
 * still win over these defaults.
 *
 * @param bool $has_admin_bar Whether the page shows the admin bar.
 */
function easel_editor_print_shell_styles( $has_admin_bar ) {
	$handle = EASEL_EDITOR_SLUG . '-editor-shell';
	$css    = 'html { background: #f1f1f1; color: #444; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif; font-size: 13px; line-height: 1.4em; } body { margin: 0; }';

	if ( ! $has_admin_bar ) {
		$css .= ' #wpadminbar { display: none; }';
	}

	wp_register_style( $handle, false, array(), EASEL_EDITOR_VERSION );
	wp_add_inline_style( $handle, $css );
	wp_print_styles( array( $handle ) );
}
