<?php
/**
 * Tests for the explicit "set up site defaults" action.
 *
 * @package Easel
 */

class Easel_Editor_Setup_Defaults_Test extends WP_UnitTestCase {
	private function count_posts( $type ) {
		return count(
			get_posts(
				array(
					'post_type'   => $type,
					'post_status' => 'any',
					'numberposts' => -1,
					'fields'      => 'ids',
				)
			)
		);
	}

	public function test_sets_a_static_home_page_and_a_menu() {
		$result = easel_editor_setup_site_defaults();

		$this->assertTrue( $result['success'] );
		$this->assertSame( 'page', get_option( 'show_on_front' ) );
		$this->assertSame( $result['homePageId'], (int) get_option( 'page_on_front' ) );
		$this->assertSame( 'publish', get_post_status( $result['homePageId'] ) );
		$this->assertTrue( easel_editor_has_navigation_menu() );
	}

	public function test_is_idempotent() {
		$first = easel_editor_setup_site_defaults();
		$pages = $this->count_posts( 'page' );
		$menus = $this->count_posts( 'wp_navigation' );

		$second = easel_editor_setup_site_defaults();

		$this->assertSame( $first['homePageId'], $second['homePageId'] );
		$this->assertFalse( $second['navigationCreated'] );
		$this->assertSame( $pages, $this->count_posts( 'page' ) );
		$this->assertSame( $menus, $this->count_posts( 'wp_navigation' ) );
	}

	public function test_reuses_a_published_home_page() {
		$home_id = self::factory()->post->create(
			array(
				'post_type'   => 'page',
				'post_title'  => 'Home',
				'post_status' => 'publish',
			)
		);

		$this->assertSame( $home_id, easel_editor_setup_site_defaults()['homePageId'] );
	}

	/**
	 * @dataProvider data_unpublished_statuses
	 */
	public function test_leaves_an_unpublished_home_page_as_it_is( $status ) {
		$home_id = self::factory()->post->create(
			array(
				'post_type'   => 'page',
				'post_title'  => 'Home',
				'post_name'   => 'home',
				'post_status' => $status,
			)
		);

		$result = easel_editor_setup_site_defaults();

		$this->assertNotSame( $home_id, $result['homePageId'] );
		$this->assertSame( $status, get_post_status( $home_id ) );
		// And the page it made instead is the one it finds next time.
		$this->assertSame( $result['homePageId'], easel_editor_setup_site_defaults()['homePageId'] );
	}

	public function data_unpublished_statuses() {
		return array(
			'draft'   => array( 'draft' ),
			'private' => array( 'private' ),
			'pending' => array( 'pending' ),
		);
	}

	public function test_keeps_an_existing_menu() {
		$menu_id = self::factory()->post->create(
			array(
				'post_type'   => 'wp_navigation',
				'post_status' => 'publish',
			)
		);

		$navigation = easel_editor_ensure_default_navigation_menu();

		$this->assertFalse( $navigation['created'] );
		$this->assertSame( 1, $this->count_posts( 'wp_navigation' ) );
		$this->assertNotNull( get_post( $menu_id ) );
	}

	public function test_loading_the_plugin_does_not_change_the_front_page() {
		$this->assertSame( 'posts', get_option( 'show_on_front' ) );
	}

	/**
	 * @dataProvider data_fallback_menu_titles
	 */
	public function test_names_wordpress_fallback_menu_main_menu( $title ) {
		easel_editor_watch_for_fallback_navigation_menu( true );
		$menu_id = wp_insert_post(
			array(
				'post_title'   => $title,
				'post_name'    => 'navigation',
				'post_status'  => 'publish',
				'post_type'    => 'wp_navigation',
				'post_content' => '<!-- wp:page-list /-->',
			)
		);

		$this->assertSame( 'Main menu', get_the_title( $menu_id ) );
	}

	public static function data_fallback_menu_titles() {
		return array(
			'WordPress 7.2 and later' => array( 'Main' ),
			'before WordPress 7.2'    => array( 'Navigation' ),
		);
	}

	public function test_does_not_rename_a_menu_while_the_site_has_one() {
		self::factory()->post->create(
			array(
				'post_status' => 'publish',
				'post_type'   => 'wp_navigation',
			)
		);

		easel_editor_watch_for_fallback_navigation_menu( true );
		$menu_id = wp_insert_post(
			array(
				'post_title'  => 'My menu',
				'post_name'   => 'navigation',
				'post_status' => 'publish',
				'post_type'   => 'wp_navigation',
			)
		);

		$this->assertSame( 'My menu', get_the_title( $menu_id ) );
	}

	public function test_leaves_other_menus_named_as_they_are() {
		easel_editor_watch_for_fallback_navigation_menu( true );
		$menu_id = wp_insert_post(
			array(
				'post_title'  => 'Footer',
				'post_name'   => 'footer',
				'post_status' => 'publish',
				'post_type'   => 'wp_navigation',
			)
		);
		remove_filter( 'wp_insert_post_data', 'easel_editor_name_fallback_navigation_menu', 10 );

		$this->assertSame( 'Footer', get_the_title( $menu_id ) );
	}
}
