<?php
/**
 * Kinds of post: the starting points a writer picks from when they write a
 * post, like a note, a photo or a quote.
 *
 * Each kind is a block pattern in the `easel-post-kinds` category, so a theme
 * can offer kinds of its own by registering patterns in it. They reach the
 * editor in its settings (`easel_editor_get_post_kind_settings()`). They are kept out
 * of the inserter, as they are ways to start a post rather than something to
 * add to one. The editor gives the plugin's own kinds their icons and post
 * formats (`src/post-kinds.js`); a theme's are standard posts.
 *
 * @package Easel
 */

defined( 'ABSPATH' ) || exit;

/**
 * Register post kind hooks.
 */
function easel_editor_register_post_kind_hooks() {
	add_action( 'init', 'easel_editor_register_post_kinds', 20 );
}

/**
 * An empty paragraph that asks for what goes in it.
 *
 * @param string $placeholder What the paragraph asks for.
 * @return string Block markup.
 */
function easel_editor_post_kind_paragraph( $placeholder ) {
	return sprintf(
		"<!-- wp:paragraph %s -->\n<p></p>\n<!-- /wp:paragraph -->",
		wp_json_encode( array( 'placeholder' => $placeholder ), JSON_UNESCAPED_UNICODE )
	);
}

/**
 * The plugin's kinds of post, in the order they are offered.
 *
 * @return array[] Pattern properties, keyed by kind.
 */
function easel_editor_get_post_kinds() {
	$image   = "<!-- wp:image -->\n<figure class=\"wp-block-image\"><img alt=\"\"/></figure>\n<!-- /wp:image -->";
	$gallery = "<!-- wp:gallery {\"linkTo\":\"none\"} -->\n<figure class=\"wp-block-gallery has-nested-images columns-default is-cropped\"></figure>\n<!-- /wp:gallery -->";

	return array(
		'note'    => array(
			'title'       => __( 'Note', 'easel' ),
			'description' => __( 'A quick thought', 'easel' ),
			'content'     => easel_editor_post_kind_paragraph( __( 'What’s on your mind?', 'easel' ) ),
		),
		'link'    => array(
			'title'       => __( 'Link', 'easel' ),
			'description' => __( 'Something you found', 'easel' ),
			'content'     => easel_editor_post_kind_paragraph( __( 'Paste a link, then say why it’s worth a look', 'easel' ) ),
		),
		'photo'   => array(
			'title'       => __( 'Photo', 'easel' ),
			'description' => __( 'One picture', 'easel' ),
			'content'     => $image . "\n\n" . easel_editor_post_kind_paragraph( __( 'Add a few words, if you like', 'easel' ) ),
		),
		'gallery' => array(
			'title'       => __( 'Gallery', 'easel' ),
			'description' => __( 'A set of photos', 'easel' ),
			'content'     => $gallery . "\n\n" . easel_editor_post_kind_paragraph( __( 'Add a few words, if you like', 'easel' ) ),
		),
		'quote'   => array(
			'title'       => __( 'Quote', 'easel' ),
			'description' => __( 'Words worth sharing', 'easel' ),
			'content'     => "<!-- wp:quote -->\n<blockquote class=\"wp-block-quote\">" . easel_editor_post_kind_paragraph( __( 'The words you’re quoting', 'easel' ) ) . "</blockquote>\n<!-- /wp:quote -->\n\n" . easel_editor_post_kind_paragraph( __( 'What do you make of it?', 'easel' ) ),
		),
		'video'   => array(
			'title'       => __( 'Video', 'easel' ),
			'description' => __( 'From YouTube or Vimeo', 'easel' ),
			'content'     => easel_editor_post_kind_paragraph( __( 'Paste a link to the video', 'easel' ) ),
		),
	);
}

/**
 * Register the kinds of post as patterns.
 */
function easel_editor_register_post_kinds() {
	register_block_pattern_category(
		'easel-post-kinds',
		array(
			'label'       => __( 'Kinds of post', 'easel' ),
			'description' => __( 'Ways to start a post, offered when writing one.', 'easel' ),
		)
	);

	foreach ( easel_editor_get_post_kinds() as $kind => $properties ) {
		register_block_pattern(
			'easel/post-kind-' . $kind,
			array_merge(
				$properties,
				array(
					'categories' => array( 'easel-post-kinds' ),
					'postTypes'  => array( 'post' ),
					'inserter'   => false,
				)
			)
		);
	}
}

/**
 * Every kind of post, the theme's as well as the plugin's, for the editor's
 * settings.
 *
 * Sent with the page so the picker can offer them as soon as it opens.
 * Fetched from the REST API, they would wait on every pattern the site has,
 * which is a large download.
 *
 * @return array[] `name`, `title`, `description` and `content` of each kind.
 */
function easel_editor_get_post_kind_settings() {
	$kinds = array();

	foreach ( WP_Block_Patterns_Registry::get_instance()->get_all_registered() as $pattern ) {
		if ( empty( $pattern['categories'] ) || ! in_array( 'easel-post-kinds', $pattern['categories'], true ) ) {
			continue;
		}

		$kinds[] = array(
			'name'        => $pattern['name'],
			'title'       => $pattern['title'],
			'description' => $pattern['description'] ?? '',
			'content'     => $pattern['content'] ?? '',
		);
	}

	return $kinds;
}
