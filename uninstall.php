<?php
/**
 * Remove what Easel kept for each user when the plugin is deleted.
 *
 * Easel keeps only per-user data: the unsaved changes its preview shows
 * (`includes/preview-changes.php`) and its own scope in the block editor's
 * persisted preferences. Site content and settings Easel changed at the
 * user's request, such as pages, menus and the homepage, are the site's and
 * stay.
 *
 * @package Easel
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

/**
 * Remove Easel's user data for one site.
 *
 * Both are user options, whose meta keys carry the site's table prefix.
 *
 * @param int $site_id Site ID.
 */
if ( ! function_exists( 'easel_editor_uninstall_site' ) ) {
	function easel_editor_uninstall_site( $site_id ) {
		global $wpdb;

		$prefix = $wpdb->get_blog_prefix( $site_id );

		delete_metadata( 'user', 0, $prefix . 'easel_editor_preview_changes', '', true );

		$preferences_key = $prefix . 'persisted_preferences';
		$user_ids        = get_users(
			array(
				'blog_id'      => 0,
				'fields'       => 'ids',
				'meta_key'     => $preferences_key, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- Runs once, on uninstall.
				'meta_compare' => 'EXISTS',
			)
		);

		foreach ( $user_ids as $user_id ) {
			$preferences = get_user_meta( $user_id, $preferences_key, true );

			if ( is_array( $preferences ) && isset( $preferences['easel'] ) ) {
				unset( $preferences['easel'] );
				update_user_meta( $user_id, $preferences_key, $preferences );
			}
		}
	}
}

if ( is_multisite() ) {
	foreach ( get_sites(
		array(
			'fields' => 'ids',
			'number' => 0,
		)
	) as $easel_site_id ) {
		easel_editor_uninstall_site( (int) $easel_site_id );
	}
} else {
	easel_editor_uninstall_site( get_current_blog_id() );
}
