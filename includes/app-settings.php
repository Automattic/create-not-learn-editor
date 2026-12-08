<?php
/**
 * The settings the editor reads from `window.easel`.
 *
 * @package Easel
 */

defined( 'ABSPATH' ) || exit;

/**
 * Get the visual theme layered on top of the design system.
 *
 * @return string Theme name: 'modern' or 'default'.
 */
function easel_editor_get_ui_theme() {
	/**
	 * Filters the visual theme for the full-page editor.
	 *
	 * @param string $theme Theme name: 'modern' or 'default'.
	 */
	$theme = apply_filters( EASEL_EDITOR_SLUG . '_ui_theme', EASEL_EDITOR_UI_THEME );

	return in_array( $theme, array( 'modern', 'default' ), true ) ? $theme : 'default';
}

/**
 * Get settings for the editor app.
 *
 * @return array App settings.
 */
function easel_editor_get_app_settings() {
	$navigation_post_type = get_post_type_object( 'wp_navigation' );
	$theme                = wp_get_theme();
	$lazy_editor_file     = easel_editor_get_gutenberg_path( 'build/modules/lazy-editor/index.js' );
	$lazy_editor_version  = file_exists( $lazy_editor_file )
		? filemtime( $lazy_editor_file )
		: EASEL_EDITOR_VERSION;

	return array(
		'version'             => EASEL_EDITOR_VERSION,
		'minGutenberg'       => EASEL_EDITOR_MIN_GUTENBERG_VERSION,
		'gutenbergVersion'   => defined( 'GUTENBERG_VERSION' ) ? GUTENBERG_VERSION : null,
		'restNamespace'      => EASEL_EDITOR_REST_NAMESPACE,
		'restRoot'           => esc_url_raw( rest_url() ),
		'nonce'              => wp_create_nonce( 'wp_rest' ),
		'adminUrl'           => admin_url(),
		'homeUrl'            => home_url( '/' ),
		// The inline help's videos (`src/onboarding/`).
		'assetsUrl'          => EASEL_EDITOR_URL . 'assets/',
		// Names this editor's unsaved changes for the canvas preview.
		'previewSession'     => wp_generate_uuid4(),
		'lazyEditorModuleUrl' => add_query_arg(
			'ver',
			$lazy_editor_version,
			easel_editor_get_gutenberg_url( 'build/modules/lazy-editor/index.js' )
		),
		'siteName'           => get_bloginfo( 'name' ),
		'uiTheme'            => easel_editor_get_ui_theme(),
		'themeName'          => $theme->get( 'Name' ),
		'showOnFront'        => get_option( 'show_on_front' ),
		'pageOnFront'        => (int) get_option( 'page_on_front' ),
		'postTypes'          => easel_editor_get_content_post_type_data(),
		'editablePostTypes'  => easel_editor_get_editable_post_type_data(),
		'shop'               => easel_editor_get_shop_settings(),
		'blogAdmin'          => easel_editor_get_blog_admin_settings(),
		'navigationRestBase' => $navigation_post_type && $navigation_post_type->rest_base
			? $navigation_post_type->rest_base
			: 'navigation',
		'postKinds'          => easel_editor_get_post_kind_settings(),
		'mediaEditor'        => easel_editor_has_media_editor(),
		'maxUploadFileSize'  => wp_max_upload_size(),
	);
}
