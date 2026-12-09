<?php
/**
 * Tests for page defaults, Page List exclusions and post kinds.
 *
 * @package Easel
 */

class Easel_Editor_Content_Test extends WP_UnitTestCase {
	public function test_pages_made_in_easel_get_the_blank_layout() {
		$page_id = $this->create_page_over_rest( true );
		$this->assertSame( 'blank-page', get_post_meta( $page_id, '_wp_page_template', true ) );
	}

	public function test_pages_made_elsewhere_keep_the_theme_default() {
		$this->assertSame( '', get_post_meta( self::factory()->post->create( array( 'post_type' => 'page' ) ), '_wp_page_template', true ) );
		$this->assertSame( '', get_post_meta( $this->create_page_over_rest( false ), '_wp_page_template', true ) );
	}

	public function test_an_explicit_layout_in_easel_is_left_alone() {
		// REST writes a requested template after `wp_insert_post` has fired,
		// so the hook's own guard is only reached with a template already set.
		add_action( 'wp_insert_post', 'easel_editor_set_default_page_template', 10, 3 );
		$page_id = self::factory()->post->create(
			array(
				'post_type'  => 'page',
				'meta_input' => array( '_wp_page_template' => 'page-no-title' ),
			)
		);
		remove_action( 'wp_insert_post', 'easel_editor_set_default_page_template', 10 );

		$this->assertSame( 'page-no-title', get_post_meta( $page_id, '_wp_page_template', true ) );
	}

	public function test_the_editor_header_is_allowed_across_origins() {
		$this->assertContains( 'X-Easel-Editor', apply_filters( 'rest_allowed_cors_headers', array( 'X-WP-Nonce' ) ) );
	}

	/**
	 * Create a draft page over REST as an administrator.
	 *
	 * @param bool  $from_easel Whether the request carries Easel's header.
	 * @param array $params     More fields for the page.
	 * @return int Page ID.
	 */
	private function create_page_over_rest( $from_easel, $params = array() ) {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );

		$request = new WP_REST_Request( 'POST', '/wp/v2/pages' );
		$request->set_body_params( array_merge( array( 'title' => 'New page' ), $params ) );

		if ( $from_easel ) {
			$request->set_header( 'X-Easel-Editor', '1' );
		}

		$response = rest_do_request( $request );
		$this->assertSame( 201, $response->get_status() );

		return $response->get_data()['id'];
	}

	public function test_blank_layout_is_registered() {
		$this->assertNotNull( get_block_template( 'easel//blank-page' ) );
	}

	public function test_page_list_excluded_ids_are_sanitised() {
		$this->assertSame( array( 3, 7 ), easel_editor_get_page_list_excluded_ids( array( 'excludedPageIDs' => array( '3', 0, -7, 'x' ) ) ) );
		$this->assertSame( array(), easel_editor_get_page_list_excluded_ids( array( 'excludedPageIDs' => 'nope' ) ) );
	}

	public function test_page_list_leaves_out_excluded_pages() {
		$kept     = self::factory()->post->create( array( 'post_type' => 'page', 'post_title' => 'Kept page' ) );
		$excluded = self::factory()->post->create( array( 'post_type' => 'page', 'post_title' => 'Hidden page' ) );

		$html = do_blocks( '<!-- wp:page-list {"excludedPageIDs":[' . $excluded . ']} /-->' );

		$this->assertStringContainsString( 'Kept page', $html );
		$this->assertStringNotContainsString( 'Hidden page', $html );
		$this->assertStringContainsString( 'Hidden page', do_blocks( '<!-- wp:page-list /-->' ) );
		$this->assertNotEmpty( $kept );
	}

	public function test_post_kinds_are_registered_for_posts_only() {
		$kinds = easel_editor_get_post_kind_settings();
		$this->assertNotEmpty( $kinds );
		foreach ( $kinds as $kind ) {
			$pattern = WP_Block_Patterns_Registry::get_instance()->get_registered( $kind['name'] );
			$this->assertSame( array( 'post' ), $pattern['postTypes'] );
			$this->assertFalse( $pattern['inserter'] );
		}
	}

	public function test_content_post_types_sort_pages_then_posts() {
		$sorted = easel_editor_sort_content_post_types(
			array(
				'zebra' => 1,
				'post'  => 1,
				'Apple' => 1,
				'page'  => 1,
			)
		);
		$this->assertSame( array( 'page', 'post', 'Apple', 'zebra' ), array_keys( $sorted ) );
	}
}
