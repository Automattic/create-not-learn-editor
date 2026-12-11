<?php
/**
 * Tests for keeping custom CSS editing out of Easel, and only out of Easel.
 *
 * Requests go through the REST server and its filters as registered, so the
 * tests show what each editor gets rather than what one function returns.
 * Easel's requests carry the `X-Easel-Editor` header; the Site Editor's,
 * the Customizer's and everyone else's don't.
 *
 * @package Easel
 */

class Easel_Editor_Custom_CSS_Test extends WP_UnitTestCase {
	private static $admin_id;

	public static function wpSetUpBeforeClass( WP_UnitTest_Factory $factory ) {
		self::$admin_id = $factory->user->create( array( 'role' => 'administrator' ) );
	}

	public function set_up() {
		parent::set_up();
		do_action( 'rest_api_init', rest_get_server() );
		wp_set_current_user( self::$admin_id );
		// Building editor settings copies the registered scripts and styles.
		wp_scripts();
		wp_styles();
		// Global styles keep only registered block style variations.
		register_block_style( 'core/paragraph', array( 'name' => 'lead', 'label' => 'Lead' ) );
	}

	public function tear_down() {
		unregister_block_style( 'core/paragraph', 'lead' );
		parent::tear_down();
	}

	/**
	 * Stored styles with custom CSS at every level Gutenberg saves it.
	 */
	private function stored_css() {
		return array(
			'css'    => 'body{color:blue}',
			'blocks' => array(
				'core/paragraph' => array(
					'css'        => 'p{color:blue}',
					'@tablet'    => array( 'css' => 'p{margin:0}' ),
					'variations' => array( 'lead' => array( 'css' => 'em{color:blue}' ) ),
				),
			),
		);
	}

	private function create_global_styles( $styles ) {
		$id = self::factory()->post->create(
			array(
				'post_type'    => 'wp_global_styles',
				'post_status'  => 'publish',
				'post_title'   => 'Custom Styles',
				'post_name'    => 'wp-global-styles-' . urlencode( get_stylesheet() ),
				'post_content' => wp_json_encode(
					array(
						'version'                     => 3,
						'isGlobalStylesUserThemeJSON' => true,
						'styles'                      => $styles,
					)
				),
			)
		);
		wp_set_post_terms( $id, array( get_stylesheet() ), 'wp_theme' );

		return $id;
	}

	private function request( $method, $route, $from_easel ) {
		$request = new WP_REST_Request( $method, $route );
		if ( $from_easel ) {
			$request->set_header( 'X-Easel-Editor', '1' );
		}

		return $request;
	}

	/**
	 * Dispatch a request and run the response through `rest_post_dispatch`,
	 * as `WP_REST_Server::serve_request()` does before sending it.
	 */
	private function serve( WP_REST_Request $request ) {
		$server = rest_get_server();

		return apply_filters( 'rest_post_dispatch', rest_ensure_response( $server->dispatch( $request ) ), $server, $request );
	}

	private function saved_styles( $id ) {
		$config = json_decode( get_post( $id )->post_content, true );

		return $config['styles'];
	}

	private function save( $id, $params, $from_easel ) {
		$request = $this->request( 'POST', '/wp/v2/global-styles/' . $id, $from_easel );
		$request->set_body_params( $params );
		$response = $this->serve( $request );

		$this->assertSame( 200, $response->get_status() );

		return $response;
	}

	public function test_hooks_are_registered() {
		$this->assertSame( 10, has_filter( 'rest_request_before_callbacks', 'easel_editor_keep_stored_custom_css' ) );
		$this->assertSame( 10, has_filter( 'rest_post_dispatch', 'easel_editor_hide_custom_css_editing' ) );
		// Before the editor renders its page and exits.
		$this->assertSame( 9, has_action( 'admin_init', 'easel_editor_leave_css_section' ) );
	}

	public function test_css_section_address_goes_back_to_styles() {
		$url = easel_editor_get_css_section_redirect(
			array(
				'page'    => 'easel',
				'p'       => '/styles',
				'section' => '/css',
			)
		);

		$this->assertSame( admin_url( 'admin.php?page=easel&p=%2Fstyles' ), $url );
	}

	public function test_css_section_inside_the_route_goes_back_to_styles() {
		// How Easel itself writes it: `p=%2Fstyles%3Fsection%3D%252Fcss`.
		$url = easel_editor_get_css_section_redirect(
			array(
				'page' => 'easel',
				'p'    => '/styles?section=%2Fcss',
			)
		);

		$this->assertSame( admin_url( 'admin.php?page=easel&p=%2Fstyles' ), $url );

		// Anything else in the route's query stays.
		$url = easel_editor_get_css_section_redirect(
			array(
				'page' => 'easel',
				'p'    => '/styles?section=%2Fcss&preview=stylebook',
			)
		);

		$this->assertSame( admin_url( 'admin.php?page=easel&p=%2Fstyles%3Fpreview%3Dstylebook' ), $url );
	}

	public function test_other_addresses_are_left_alone() {
		$queries = array(
			array( 'page' => 'easel', 'p' => '/styles' ),
			array( 'page' => 'easel', 'p' => '/styles', 'section' => '/typography' ),
			array( 'page' => 'easel', 'p' => '/styles?section=%2Ftypography' ),
			array( 'page' => 'easel', 'p' => '/templates?section=%2Fcss' ),
			array( 'page' => 'easel', 'p' => '/styles', 'section' => '/csstricks' ),
			array( 'page' => 'easel', 'p' => '/templates', 'section' => '/css' ),
			array( 'page' => 'easel', 'p' => array( '/styles' ), 'section' => '/css' ),
		);

		foreach ( $queries as $query ) {
			$this->assertNull( easel_editor_get_css_section_redirect( $query ), wp_json_encode( $query ) );
		}
	}

	/*
	 * Easel.
	 */

	public function test_easel_gets_no_css_editor_in_global_styles() {
		$id = $this->create_global_styles( array() );

		$links = $this->serve( $this->request( 'GET', '/wp/v2/global-styles/' . $id, true ) )->get_links();

		$this->assertArrayNotHasKey( EASEL_EDITOR_EDIT_CSS_LINK, $links );
		// Only that link goes.
		$this->assertArrayHasKey( 'self', $links );
	}

	public function test_easel_cannot_change_css_but_saves_everything_else() {
		$id = $this->create_global_styles( $this->stored_css() );

		$this->save(
			$id,
			array(
				'styles' => array(
					'css'    => 'body{color:red}',
					'color'  => array( 'text' => '#000000' ),
					'blocks' => array(
						'core/paragraph' => array(
							'css'        => 'p{color:red}',
							'@tablet'    => array( 'css' => 'p{margin:9em}' ),
							'variations' => array( 'lead' => array( 'css' => 'em{color:red}' ) ),
						),
						'core/heading'   => array( 'css' => 'h1{color:red}' ),
					),
				),
			),
			true
		);

		$saved = $this->saved_styles( $id );
		$this->assertSame( 'body{color:blue}', $saved['css'] );
		$this->assertSame( 'p{margin:0}', $saved['blocks']['core/paragraph']['@tablet']['css'] );
		$this->assertSame( 'p{color:blue}', $saved['blocks']['core/paragraph']['css'] );
		$this->assertSame( 'em{color:blue}', $saved['blocks']['core/paragraph']['variations']['lead']['css'] );
		$this->assertArrayNotHasKey( 'css', $saved['blocks']['core/heading'] ?? array() );
		$this->assertSame( '#000000', $saved['color']['text'] );
	}

	public function test_easel_cannot_remove_css_added_elsewhere() {
		$id = $this->create_global_styles( $this->stored_css() );

		$this->save( $id, array( 'styles' => array( 'color' => array( 'text' => '#000000' ) ) ), true );

		$saved = $this->saved_styles( $id );
		$this->assertSame( 'body{color:blue}', $saved['css'] );
		$this->assertSame( 'p{margin:0}', $saved['blocks']['core/paragraph']['@tablet']['css'] );
		$this->assertSame( 'p{color:blue}', $saved['blocks']['core/paragraph']['css'] );
		$this->assertSame( 'em{color:blue}', $saved['blocks']['core/paragraph']['variations']['lead']['css'] );
	}

	public function test_easel_can_still_read_the_css_it_keeps() {
		$id = $this->create_global_styles( $this->stored_css() );

		$data = $this->serve( $this->request( 'GET', '/wp/v2/global-styles/' . $id, true ) )->get_data();

		$this->assertSame( 'body{color:blue}', $data['styles']['css'] );
	}

	/*
	 * The Site Editor and everything else without Easel's header.
	 */

	public function test_site_editor_keeps_its_css_editor() {
		$id = $this->create_global_styles( array() );

		$links = $this->serve( $this->request( 'GET', '/wp/v2/global-styles/' . $id, false ) )->get_links();

		$this->assertArrayHasKey( EASEL_EDITOR_EDIT_CSS_LINK, $links );
	}

	public function test_block_inspector_css_panel_is_left_alone() {
		// Only the global styles CSS editor goes, so every editor, Easel
		// included, keeps the block inspector's Additional CSS panel.
		foreach ( array( true, false ) as $from_easel ) {
			$response = $this->serve( $this->request( 'GET', '/wp-block-editor/v1/settings', $from_easel ) );
			$this->assertTrue( $response->get_data()['canEditCSS'] );
		}

		// Settings printed into the page by the Site Editor and post editor.
		foreach ( array( 'core/edit-site', 'core/edit-post' ) as $name ) {
			$settings = get_block_editor_settings( array(), new WP_Block_Editor_Context( array( 'name' => $name ) ) );
			$this->assertTrue( $settings['canEditCSS'], $name );
		}
	}

	public function test_site_editor_saves_css_at_every_level() {
		$id = $this->create_global_styles( $this->stored_css() );

		$sent = array(
			'css'    => 'body{color:red}',
			'blocks' => array(
				'core/paragraph' => array(
					'css'        => 'p{color:red}',
					'@tablet'    => array( 'css' => 'p{margin:9em}' ),
					'variations' => array( 'lead' => array( 'css' => 'em{color:red}' ) ),
				),
				'core/heading'   => array( 'css' => 'h1{color:red}' ),
			),
		);
		$this->save( $id, array( 'styles' => $sent ), false );

		$saved = $this->saved_styles( $id );
		$this->assertSame( 'body{color:red}', $saved['css'] );
		$this->assertSame( 'p{margin:9em}', $saved['blocks']['core/paragraph']['@tablet']['css'] );
		$this->assertSame( 'p{color:red}', $saved['blocks']['core/paragraph']['css'] );
		$this->assertSame( 'em{color:red}', $saved['blocks']['core/paragraph']['variations']['lead']['css'] );
		$this->assertSame( 'h1{color:red}', $saved['blocks']['core/heading']['css'] );
	}

	public function test_site_editor_can_remove_css() {
		$id = $this->create_global_styles( $this->stored_css() );

		$this->save( $id, array( 'styles' => array( 'color' => array( 'text' => '#000000' ) ) ), false );

		$this->assertFalse( easel_editor_has_custom_css( $this->saved_styles( $id ) ) );
	}

	public function test_edit_css_capability_is_untouched() {
		$id = $this->create_global_styles( array() );

		$this->serve( $this->request( 'GET', '/wp/v2/global-styles/' . $id, true ) );
		$this->save( $id, array( 'styles' => array( 'css' => 'body{}' ) ), true );

		// The Customizer's Additional CSS and the Site Editor ask this.
		$this->assertTrue( current_user_can( 'edit_css' ) );
	}

	public function test_easel_header_leaves_other_routes_alone() {
		$post_id = self::factory()->post->create();

		$plain = $this->serve( $this->request( 'GET', '/wp/v2/posts/' . $post_id, false ) );
		$easel = $this->serve( $this->request( 'GET', '/wp/v2/posts/' . $post_id, true ) );

		$this->assertSame( $plain->get_data(), $easel->get_data() );
		$this->assertSame( array_keys( $plain->get_links() ), array_keys( $easel->get_links() ) );
	}

	/*
	 * The merge on its own.
	 */

	public function test_restores_stored_css_at_every_depth() {
		$stored = array(
			'css'    => 'body{}',
			'blocks' => array(
				'core/paragraph' => array(
					'css'        => 'p{}',
					'variations' => array( 'lead' => array( 'css' => 'em{}' ) ),
				),
				'core/quote'     => array( 'css' => 'q{}' ),
				'core/image'     => array( 'color' => array( 'text' => 'red' ) ),
			),
		);
		$sent   = array(
			'css'    => 'evil{}',
			'color'  => array( 'text' => 'red' ),
			'blocks' => array(
				'core/paragraph' => array(
					'css'        => 'evil{}',
					'variations' => array( 'lead' => array() ),
				),
				'core/heading'   => array( 'css' => 'evil{}' ),
			),
		);

		$this->assertSame(
			array(
				'color'  => array( 'text' => 'red' ),
				'blocks' => array(
					'core/paragraph' => array(
						'variations' => array( 'lead' => array( 'css' => 'em{}' ) ),
						'css'        => 'p{}',
					),
					'core/heading'   => array(),
					// Stored styles without CSS are left out, as the sender chose.
					'core/quote'     => array( 'css' => 'q{}' ),
				),
				'css'    => 'body{}',
			),
			easel_editor_restore_custom_css( $sent, $stored )
		);
	}
}
