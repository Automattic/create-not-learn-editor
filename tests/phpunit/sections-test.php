<?php
/**
 * Tests for which content is built from sections.
 *
 * @package Easel
 */

class Easel_Editor_Sections_Test extends WP_UnitTestCase {
	public function test_pages_have_sections_and_posts_do_not() {
		$this->assertTrue( easel_editor_post_has_sections( self::factory()->post->create( array( 'post_type' => 'page' ) ) ) );
		$this->assertFalse( easel_editor_post_has_sections( self::factory()->post->create() ) );
		$this->assertFalse( easel_editor_post_has_sections( PHP_INT_MAX ) );
	}

	public function test_the_filter_decides_per_post() {
		$post_id = self::factory()->post->create();
		$seen    = null;
		add_filter(
			EASEL_EDITOR_SLUG . '_has_sections',
			static function ( $has_sections, $post ) use ( &$seen ) {
				$seen = $post;
				return true;
			},
			10,
			2
		);

		$this->assertTrue( easel_editor_post_has_sections( $post_id ) );
		$this->assertSame( $post_id, $seen->ID );
	}

	public function test_layouts_and_parts_follow_post_type_support() {
		$template       = new WP_Block_Template();
		$template->type = 'wp_template_part';
		$this->assertFalse( easel_editor_post_has_sections( $template ) );

		add_post_type_support( 'wp_template_part', EASEL_EDITOR_SECTIONS_FEATURE );
		$this->assertTrue( easel_editor_post_has_sections( $template ) );
		remove_post_type_support( 'wp_template_part', EASEL_EDITOR_SECTIONS_FEATURE );
	}

	public function test_rest_field() {
		do_action( 'rest_api_init', rest_get_server() );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$page_id = self::factory()->post->create( array( 'post_type' => 'page' ) );
		$post_id = self::factory()->post->create();

		$page = rest_get_server()->dispatch( new WP_REST_Request( 'GET', '/wp/v2/pages/' . $page_id ) )->get_data();
		$post = rest_get_server()->dispatch( new WP_REST_Request( 'GET', '/wp/v2/posts/' . $post_id ) )->get_data();

		$this->assertTrue( $page['easel_has_sections'] );
		$this->assertFalse( $post['easel_has_sections'] );
	}

	public function test_rest_field_without_id_in_fields() {
		do_action( 'rest_api_init', rest_get_server() );
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );
		$page_id = self::factory()->post->create( array( 'post_type' => 'page' ) );

		$request = new WP_REST_Request( 'GET', '/wp/v2/pages/' . $page_id );
		$request->set_param( '_fields', 'easel_has_sections,title' );
		$page = rest_do_request( $request )->get_data();
		$this->assertEqualsCanonicalizing( array( 'easel_has_sections', 'title' ), array_keys( $page ) );
		$this->assertTrue( $page['easel_has_sections'] );

		// The response data the field is added to may have no `id` at all.
		$response = new WP_REST_Response( array( 'title' => array( 'rendered' => '' ) ) );
		$data     = easel_editor_add_has_sections_to_response( $response, get_post( $page_id ), $request )->get_data();
		$this->assertTrue( $data['easel_has_sections'] );

		$request = new WP_REST_Request( 'GET', '/wp/v2/pages/' . $page_id );
		$request->set_param( '_fields', 'id,title' );
		$this->assertArrayNotHasKey( 'easel_has_sections', rest_do_request( $request )->get_data() );
	}

	public function test_rest_field_for_layouts_from_the_theme() {
		$template       = new WP_Block_Template();
		$template->type = 'wp_template';
		$response       = new WP_REST_Response( array( 'title' => 'Index' ) );
		$request        = new WP_REST_Request( 'GET', '/wp/v2/templates/theme//index' );

		$data = easel_editor_add_has_sections_to_response( $response, $template, $request )->get_data();
		$this->assertFalse( $data['easel_has_sections'] );

		add_post_type_support( 'wp_template', EASEL_EDITOR_SECTIONS_FEATURE );
		$data = easel_editor_add_has_sections_to_response( $response, $template, $request )->get_data();
		remove_post_type_support( 'wp_template', EASEL_EDITOR_SECTIONS_FEATURE );
		$this->assertTrue( $data['easel_has_sections'] );
	}
}
