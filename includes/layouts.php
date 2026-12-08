<?php
/**
 * Layouts: plain section shapes offered by the "Add a section" picker.
 *
 * Ported from the core set of Layout Primitives
 * (https://github.com/getdave/editor-layout-primitives). Each layout is a
 * block pattern of empty blocks with placeholder hints, so people fill in
 * their own words and pictures and the theme decides how it looks. Previews
 * draw the empty blocks as wireframes, see `src/layouts/`.
 *
 * @package Easel
 */

defined( 'ABSPATH' ) || exit;

/**
 * The pattern category the picker reads layouts from.
 */
const EASEL_EDITOR_LAYOUT_CATEGORY = 'easel-layouts';

/**
 * Register layout hooks.
 */
function easel_editor_register_layout_hooks() {
	add_action( 'init', 'easel_editor_register_layout_patterns', 20 );
	add_filter( 'block_editor_settings_all', 'easel_editor_add_layout_styles' );
}

/**
 * Layouts in the order the picker shows them: each slug's title, and the
 * group it is listed under. The groups are by shape, see
 * `getLayoutGroups()` in `src/section-picker/groups.js`.
 *
 * @return array<string, array{0: string, 1: string}> Title and group, keyed
 *                                                    by slug.
 */
function easel_editor_get_layouts() {
	return array(
		'hero'                   => array( __( 'Hero', 'easel' ), 'banners' ),
		'image-overlay'          => array( __( 'Image with heading over it', 'easel' ), 'banners' ),
		'hero-image'             => array( __( 'Hero with image below', 'easel' ), 'banners' ),
		'big-statement'          => array( __( 'Big statement', 'easel' ), 'banners' ),
		'intro'                  => array( __( 'Intro', 'easel' ), 'text' ),
		'quote'                  => array( __( 'Quote', 'easel' ), 'text' ),
		'heading-text'           => array( __( 'Heading and text', 'easel' ), 'text' ),
		'two-column-text'        => array( __( 'Text in two columns', 'easel' ), 'text' ),
		'questions-answers'      => array( __( 'Questions and answers', 'easel' ), 'text' ),
		'image-text'             => array( __( 'Image left, text right', 'easel' ), 'image-text' ),
		'text-image'             => array( __( 'Text left, image right', 'easel' ), 'image-text' ),
		'image-above-text'       => array( __( 'Image above text', 'easel' ), 'image-text' ),
		'alternating-image-text' => array( __( 'Alternating image and text', 'easel' ), 'image-text' ),
		'profile'                => array( __( 'Profile', 'easel' ), 'image-text' ),
		'three-columns'          => array( __( 'Three columns with images', 'easel' ), 'columns' ),
		'three-features'         => array( __( 'Three features', 'easel' ), 'columns' ),
		'two-columns-images'     => array( __( 'Two columns with images', 'easel' ), 'columns' ),
		'four-features'          => array( __( 'Four features', 'easel' ), 'columns' ),
		'team'                   => array( __( 'Team', 'easel' ), 'columns' ),
		'three-quotes'           => array( __( 'Three quotes', 'easel' ), 'columns' ),
		'key-numbers'            => array( __( 'Key numbers', 'easel' ), 'columns' ),
		'three-offers'           => array( __( 'Three offers', 'easel' ), 'columns' ),
		'image-grid'             => array( __( 'Image grid', 'easel' ), 'images' ),
		'two-images'             => array( __( 'Two images side by side', 'easel' ), 'images' ),
		'wide-image'             => array( __( 'Wide image', 'easel' ), 'images' ),
		'large-two-small'        => array( __( 'One large image and two small', 'easel' ), 'images' ),
		'logo-strip'             => array( __( 'Logo strip', 'easel' ), 'images' ),
		'call-to-action'         => array( __( 'Call to action banner', 'easel' ), 'calls-to-action' ),
		'centred-cta'            => array( __( 'Centred call to action', 'easel' ), 'calls-to-action' ),
		'cta-image'              => array( __( 'Call to action on an image', 'easel' ), 'calls-to-action' ),
	);
}

/**
 * Register the Layouts category and a pattern for each layout.
 */
function easel_editor_register_layout_patterns() {
	register_block_pattern_category(
		EASEL_EDITOR_LAYOUT_CATEGORY,
		array(
			'label'       => __( 'Layouts', 'easel' ),
			'description' => __( 'Simple starting layouts to fill with your own content.', 'easel' ),
		)
	);

	foreach ( easel_editor_get_layouts() as $slug => list( $title, $group ) ) {
		$file = EASEL_EDITOR_PATH . "patterns/layouts/{$slug}.html";

		if ( ! file_exists( $file ) ) {
			continue;
		}

		register_block_pattern(
			"easel/layout-{$slug}",
			array(
				'title'         => $title,
				// The group's category is left unregistered, so core's
				// inserter still lists every layout under Layouts alone.
				'categories'    => array( EASEL_EDITOR_LAYOUT_CATEGORY, EASEL_EDITOR_LAYOUT_CATEGORY . '-' . $group ),
				'keywords'      => array( 'layout', 'wireframe' ),
				'viewportWidth' => 1200,
				// Read when a pattern's content is first asked for, not on
				// every request.
				'filePath'      => $file,
			)
		);
	}
}

/**
 * Add the wireframe and empty-state styles to the resolved editor settings.
 *
 * Previews and the edit canvas both render in iframes styled from these
 * settings, so this one stylesheet reaches the picker's thumbnails and the
 * inserted layouts alike. See `easel_editor_add_block_hover_label_style()`.
 *
 * @param array $settings Editor settings.
 * @return array Filtered editor settings.
 */
function easel_editor_add_layout_styles( $settings ) {
	$file = EASEL_EDITOR_PATH . 'assets/layouts.css';

	if ( ! file_exists( $file ) ) {
		return $settings;
	}

	if ( ! isset( $settings['styles'] ) || ! is_array( $settings['styles'] ) ) {
		$settings['styles'] = array();
	}

	$settings['styles'][] = array(
		'css' => file_get_contents( $file ), // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	);

	return $settings;
}
