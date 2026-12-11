<?php
/**
 * Plugin Name: Easel
 * Plugin URI: https://github.com/Automattic/easel
 * Description: Create, not learn. A standalone experimental site editor built on released WordPress and Gutenberg editor packages.
 * Version: 0.10.0
 * Requires at least: 7.0
 * Requires PHP: 7.4
 * Requires Plugins: gutenberg
 * Author: Automattic
 * Author URI: https://automattic.com
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: easel
 *
 * @package Easel
 */

defined( 'ABSPATH' ) || exit;

define( 'EASEL_EDITOR_VERSION', '0.10.0' );
define( 'EASEL_EDITOR_MIN_GUTENBERG_VERSION', '24.0.0' );
define( 'EASEL_EDITOR_FILE', __FILE__ );
define( 'EASEL_EDITOR_PATH', plugin_dir_path( __FILE__ ) );
define( 'EASEL_EDITOR_URL', plugin_dir_url( __FILE__ ) );
define( 'EASEL_EDITOR_SLUG', 'easel' );
define( 'EASEL_EDITOR_REST_NAMESPACE', 'easel/v1' );

/*
 * Visual theme layered on top of the WordPress Design System.
 *
 * 'default' is stock WPDS; 'modern' softens corners and surfaces. Override
 * it in wp-config.php, or with the `easel_ui_theme` filter.
 */
if ( ! defined( 'EASEL_EDITOR_UI_THEME' ) ) {
	define( 'EASEL_EDITOR_UI_THEME', 'default' );
}

require_once EASEL_EDITOR_PATH . 'includes/dependencies.php';

add_action( 'admin_notices', 'easel_editor_render_dependency_notice' );
add_action( 'plugins_loaded', 'easel_editor_bootstrap', 20 );

/**
 * Bootstrap the plugin after all active plugins have loaded.
 */
function easel_editor_bootstrap() {
	if ( ! easel_editor_is_gutenberg_ready() ) {
		return;
	}

	require_once EASEL_EDITOR_PATH . 'includes/content-types.php';
	require_once EASEL_EDITOR_PATH . 'includes/sections.php';
	require_once EASEL_EDITOR_PATH . 'includes/block-templates.php';
	require_once EASEL_EDITOR_PATH . 'includes/setup-defaults.php';
	require_once EASEL_EDITOR_PATH . 'includes/preview-context.php';
	require_once EASEL_EDITOR_PATH . 'includes/preview-frame.php';
	require_once EASEL_EDITOR_PATH . 'includes/preview-changes.php';
	require_once EASEL_EDITOR_PATH . 'includes/site-overview.php';
	require_once EASEL_EDITOR_PATH . 'includes/rest-api.php';
	require_once EASEL_EDITOR_PATH . 'includes/admin-bar.php';
	require_once EASEL_EDITOR_PATH . 'includes/shop.php';
	require_once EASEL_EDITOR_PATH . 'includes/blog-admin.php';
	require_once EASEL_EDITOR_PATH . 'includes/editor-registry.php';
	require_once EASEL_EDITOR_PATH . 'includes/app-settings.php';
	require_once EASEL_EDITOR_PATH . 'includes/translations.php';
	require_once EASEL_EDITOR_PATH . 'includes/editor-assets.php';
	require_once EASEL_EDITOR_PATH . 'includes/admin-page.php';
	require_once EASEL_EDITOR_PATH . 'includes/media.php';
	require_once EASEL_EDITOR_PATH . 'includes/gutenberg-routes.php';
	require_once EASEL_EDITOR_PATH . 'includes/block-canvas-styles.php';
	require_once EASEL_EDITOR_PATH . 'includes/custom-css.php';
	require_once EASEL_EDITOR_PATH . 'includes/layouts.php';
	require_once EASEL_EDITOR_PATH . 'includes/plugin-compat.php';
	require_once EASEL_EDITOR_PATH . 'includes/post-kinds.php';
	require_once EASEL_EDITOR_PATH . 'includes/page-list.php';
	require_once EASEL_EDITOR_PATH . 'includes/post-safety.php';

	easel_editor_register_content_type_hooks();
	easel_editor_register_sections_hooks();
	easel_editor_register_shop_hooks();
	easel_editor_register_preview_frame_hooks();
	easel_editor_register_preview_changes_hooks();
	easel_editor_register_block_template_hooks();
	easel_editor_register_rest_hooks();
	easel_editor_register_editor_registry_hooks();
	easel_editor_register_admin_page_hooks();
	easel_editor_register_editor_asset_hooks();
	easel_editor_register_media_hooks();
	easel_editor_register_gutenberg_route_hooks();
	easel_editor_register_block_canvas_style_hooks();
	easel_editor_register_custom_css_hooks();
	easel_editor_register_layout_hooks();
	easel_editor_register_plugin_compat_hooks();
	easel_editor_register_page_list_hooks();
	easel_editor_register_post_safety_hooks();
	easel_editor_register_post_kind_hooks();
	easel_editor_register_setup_default_hooks();
}
