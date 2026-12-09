<?php
/**
 * Tests for what deleting the plugin removes.
 *
 * @package Easel
 */

class Easel_Editor_Uninstall_Test extends WP_UnitTestCase {
	public function test_uninstall_removes_only_easels_user_data() {
		$user_id = self::factory()->user->create();
		$page_id = self::factory()->post->create( array( 'post_type' => 'page' ) );

		update_user_option( $user_id, 'easel_editor_preview_changes', array( 'session' => array( 'time' => time() ) ) );
		update_user_option(
			$user_id,
			'persisted_preferences',
			array(
				'core'  => array( 'fixedToolbar' => true ),
				'easel' => array( 'onboarding' => false ),
			)
		);

		if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
			define( 'WP_UNINSTALL_PLUGIN', 'easel/easel.php' );
		}
		require dirname( __DIR__, 2 ) . '/uninstall.php';
		wp_cache_flush();

		$this->assertFalse( get_user_option( 'easel_editor_preview_changes', $user_id ) );
		$this->assertSame( array( 'core' => array( 'fixedToolbar' => true ) ), get_user_option( 'persisted_preferences', $user_id ) );
		$this->assertNotNull( get_post( $page_id ) );
	}
}
