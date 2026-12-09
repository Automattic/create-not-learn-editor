<?php
/**
 * Tests for telling preview frame and full-page editor requests apart.
 *
 * @package Easel
 */

class Easel_Editor_Request_Detection_Test extends WP_UnitTestCase {
	public function tear_down() {
		unset( $GLOBALS['pagenow'] );
		set_current_screen( 'front' );
		wp_dequeue_style( 'easel-editor-preview-frame' );
		wp_dequeue_script( 'easel-editor-preview-navigation' );
		parent::tear_down();
	}

	private function as_preview() {
		add_filter( EASEL_EDITOR_SLUG . '_is_preview_frame_request', '__return_true' );
	}

	public function test_preview_needs_the_query_arg() {
		$this->assertFalse( easel_editor_is_preview_frame_request() );

		$this->as_preview();
		$this->assertTrue( easel_editor_is_preview_frame_request() );
	}

	public function test_admin_is_never_a_preview() {
		$this->as_preview();
		set_current_screen( 'dashboard' );

		$this->assertFalse( easel_editor_is_preview_frame_request() );
	}

	public function test_preview_hides_the_admin_bar() {
		$this->assertTrue( easel_editor_hide_admin_bar_in_preview( true ) );

		$this->as_preview();
		$this->assertFalse( easel_editor_hide_admin_bar_in_preview( true ) );
	}

	public function test_preview_frame_assets_only_in_previews() {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );

		easel_editor_enqueue_preview_frame_styles();
		easel_editor_enqueue_preview_navigation_script();
		$this->assertFalse( wp_style_is( 'easel-editor-preview-frame' ) );
		$this->assertFalse( wp_script_is( 'easel-editor-preview-navigation' ) );

		$this->as_preview();
		easel_editor_enqueue_preview_frame_styles();
		easel_editor_enqueue_preview_navigation_script();
		$this->assertTrue( wp_style_is( 'easel-editor-preview-frame' ) );
		$this->assertTrue( wp_script_is( 'easel-editor-preview-navigation' ) );
	}

	public function test_preview_frame_is_plain_for_visitors() {
		wp_set_current_user( 0 );
		$this->as_preview();

		easel_editor_enqueue_preview_frame_styles();
		easel_editor_enqueue_preview_navigation_script();
		$this->assertFalse( wp_style_is( 'easel-editor-preview-frame' ) );
		$this->assertFalse( wp_script_is( 'easel-editor-preview-navigation' ) );
	}

	public function test_full_page_needs_admin_php() {
		$GLOBALS['pagenow'] = 'index.php';
		add_filter( EASEL_EDITOR_SLUG . '_is_full_page_request', '__return_true' );

		$this->assertFalse( easel_editor_is_full_page_request() );
	}

	public function test_full_page_is_filterable() {
		$GLOBALS['pagenow'] = 'admin.php';
		$this->assertFalse( easel_editor_is_full_page_request() );

		add_filter( EASEL_EDITOR_SLUG . '_is_full_page_request', '__return_true' );
		$this->assertTrue( easel_editor_is_full_page_request() );
	}
}
