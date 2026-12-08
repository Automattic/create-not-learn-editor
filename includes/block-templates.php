<?php
/**
 * A Page template with nothing but the header, the page's own content, and
 * the footer, available regardless of what the active theme ships.
 *
 * @package Easel
 */

defined( 'ABSPATH' ) || exit;

/**
 * Register block template hooks.
 */
function easel_editor_register_block_template_hooks() {
	add_action( 'init', 'easel_editor_register_block_templates' );
	add_action( 'wp_insert_post', 'easel_editor_set_default_page_template', 10, 3 );
}

/**
 * Register the "Blank page" template: header, content, footer, nothing else.
 *
 * Most themes bake a page title and featured image into their own Page
 * template. Registering our own gives every site a Page template that
 * doesn't, independent of the active theme.
 */
function easel_editor_register_block_templates() {
	if ( ! function_exists( 'register_block_template' ) ) {
		return;
	}

	register_block_template(
		EASEL_EDITOR_SLUG . '//blank-page',
		array(
			'title'       => __( 'Blank', 'easel' ),
			'description' => __( 'Just the header, the page content, and the footer.', 'easel' ),
			'content'     => easel_editor_get_blank_page_template_content(),
			'post_types'  => array( 'page' ),
			'plugin'      => EASEL_EDITOR_SLUG,
		)
	);
}

/**
 * Get the block markup for the "Blank page" template.
 *
 * Post Content is full width with a constrained layout of its own. Left to
 * the default flow layout inside the constrained `main`, it would be capped
 * at the theme's content width, and wide or full-width sections in the page
 * could never reach past it.
 *
 * @return string Block markup.
 */
function easel_editor_get_blank_page_template_content() {
	return <<<'HTML'
<!-- wp:template-part {"slug":"header","tagName":"header"} /-->

<!-- wp:group {"tagName":"main","layout":{"type":"constrained"}} -->
<main class="wp-block-group">
<!-- wp:post-content {"align":"full","layout":{"type":"constrained"}} /-->
</main>
<!-- /wp:group -->

<!-- wp:template-part {"slug":"footer","tagName":"footer"} /-->
HTML;
}

/**
 * Default new Pages to the "Blank page" template.
 *
 * Only applies on creation, and only when nothing has assigned a template
 * yet, so existing Pages and any explicit choice are left alone.
 *
 * @param int     $post_id Post ID.
 * @param WP_Post $post    Post object.
 * @param bool    $update  Whether this is an existing post being updated.
 */
function easel_editor_set_default_page_template( $post_id, $post, $update ) {
	if ( $update || 'page' !== $post->post_type ) {
		return;
	}

	if ( get_post_meta( $post_id, '_wp_page_template', true ) ) {
		return;
	}

	update_post_meta( $post_id, '_wp_page_template', 'blank-page' );
}
