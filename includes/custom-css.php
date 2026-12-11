<?php
/**
 * No global styles CSS editing in Easel.
 *
 * WordPress.org's plugin review asked that Easel not offer CSS editing in
 * global styles: Gutenberg's styles editor, which Easel mounts at `/styles`
 * (`includes/gutenberg-routes.php`), has a CSS editor. So in Easel's own
 * requests, marked with the `X-Easel-Editor` header
 * (`includes/editor-assets.php`), that CSS editor is hidden and a global
 * styles save can't change the site's custom CSS. The Site Editor, the
 * Customizer, the block inspector's Additional CSS panel and the `edit_css`
 * capability are left as they are. What this leans on in Gutenberg is in
 * `docs/editor-workarounds.md`.
 *
 * @package Easel
 */

defined( 'ABSPATH' ) || exit;

/**
 * Link relation Gutenberg checks before it offers the global styles CSS editor.
 */
const EASEL_EDITOR_EDIT_CSS_LINK = 'https://api.w.org/action-edit-css';

/**
 * Register custom CSS hooks.
 */
function easel_editor_register_custom_css_hooks() {
	add_filter( 'rest_request_before_callbacks', 'easel_editor_keep_stored_custom_css', 10, 3 );
	add_filter( 'rest_post_dispatch', 'easel_editor_hide_custom_css_editing', 10, 3 );
	// Before `easel_editor_intercept_full_page_render()`, which renders the page and exits.
	add_action( 'admin_init', 'easel_editor_leave_css_section', 9 );
}

/**
 * Send Easel's Styles screen back to its start when its address asks for the CSS editor.
 *
 * Gutenberg's Styles route keeps the screen it's on in a `section` query
 * parameter, so `?p=/styles&section=/css` would open the CSS editor even
 * though every link to it is hidden. Typing CSS there would show it on the
 * canvas and in the preview, and then the save would drop it without a word
 * (`easel_editor_keep_stored_custom_css()`). The links being hidden, an
 * address is the only way in, so checking the page load is enough.
 */
function easel_editor_leave_css_section() {
	if ( ! easel_editor_is_full_page_request() ) {
		return;
	}

	// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Only read to redirect.
	$url = easel_editor_get_css_section_redirect( wp_unslash( $_GET ) );

	if ( $url ) {
		wp_safe_redirect( $url );
		exit;
	}
}

/**
 * Where an editor address that opens the CSS editor should go instead.
 *
 * Easel keeps a route's own query inside `p`, as in
 * `p=/styles?section=%2Fcss`, so `section` is looked for there, and in the
 * address's own query too.
 *
 * @param array $query The address's query arguments.
 * @return string|null The same address without its `section`, or null if it doesn't open the CSS editor.
 */
function easel_editor_get_css_section_redirect( $query ) {
	if ( ! isset( $query['p'] ) || ! is_string( $query['p'] ) ) {
		return null;
	}

	$parts = explode( '?', $query['p'], 2 );
	$route = untrailingslashit( $parts[0] );
	$inner = array();

	if ( isset( $parts[1] ) ) {
		parse_str( $parts[1], $inner );
	}

	if ( '/styles' !== $route ) {
		return null;
	}

	$sections = array( $inner['section'] ?? '', $query['section'] ?? '' );
	$opens    = false;

	foreach ( $sections as $section ) {
		if ( is_string( $section ) && preg_match( '#^/css(/|$)#', $section ) ) {
			$opens = true;
		}
	}

	if ( ! $opens ) {
		return null;
	}

	unset( $inner['section'], $query['section'] );
	$query['p'] = $parts[0] . ( $inner ? '?' . http_build_query( $inner, '', '&', PHP_QUERY_RFC3986 ) : '' );

	return add_query_arg( urlencode_deep( $query ), admin_url( 'admin.php' ) );
}

/**
 * Hide the global styles CSS editor from Easel.
 *
 * Every way into it, the styles menu and the panels for each block and
 * element, asks whether the global styles record has the `action-edit-css`
 * link. The block inspector's Additional CSS panel, which asks the block
 * editor setting `canEditCSS`, is left alone.
 *
 * @param WP_HTTP_Response|mixed $result  Response.
 * @param WP_REST_Server         $server  Server instance.
 * @param WP_REST_Request        $request Request.
 * @return WP_HTTP_Response|mixed The response, without CSS editing in Easel's requests.
 */
function easel_editor_hide_custom_css_editing( $result, $server, $request ) {
	if ( ! $result instanceof WP_REST_Response || $result->is_error() || ! $request->get_header( 'X-Easel-Editor' ) ) {
		return $result;
	}

	if ( 0 === strpos( $request->get_route(), '/wp/v2/global-styles/' ) ) {
		$result->remove_link( EASEL_EDITOR_EDIT_CSS_LINK );
	}

	return $result;
}

/**
 * Keep the site's custom CSS as it is when Easel saves global styles.
 *
 * Hiding the editor isn't enough on its own: Gutenberg's `/css` screen can
 * still be reached, and the endpoint takes CSS from anyone who may edit it.
 * The CSS already saved is put back rather than cleared, because it may have
 * been added in the Site Editor and isn't Easel's to remove.
 *
 * Gutenberg's global styles controller fires no `rest_pre_insert_*` filter,
 * so the request is changed before its callback runs.
 *
 * @param WP_REST_Response|WP_HTTP_Response|WP_Error|mixed $response Result to send, usually empty at this point.
 * @param array                                            $handler  Route handler.
 * @param WP_REST_Request                                  $request  Request.
 * @return mixed The response, unchanged.
 */
function easel_editor_keep_stored_custom_css( $response, $handler, $request ) {
	if (
		'GET' === $request->get_method() ||
		! $request->get_header( 'X-Easel-Editor' ) ||
		! preg_match( '#^/wp/v2/global-styles/(\d+)$#', $request->get_route(), $matches ) ||
		! isset( $request['styles'] ) ||
		! is_array( $request['styles'] )
	) {
		return $response;
	}

	$stored = array();
	$post   = get_post( (int) $matches[1] );

	if ( $post && 'wp_global_styles' === $post->post_type ) {
		$config = json_decode( $post->post_content, true );

		if ( isset( $config['styles'] ) && is_array( $config['styles'] ) ) {
			$stored = $config['styles'];
		}
	}

	$request['styles'] = easel_editor_restore_custom_css( $request['styles'], $stored );

	return $response;
}

/**
 * Replace every custom CSS value in global styles with the stored one.
 *
 * Custom CSS sits under a `css` key at any depth: the whole site's, each
 * block's, each block style variation's and each breakpoint's.
 *
 * @param array $styles Styles sent.
 * @param array $stored Styles saved.
 * @return array The styles sent, with the saved custom CSS in place of any sent.
 */
function easel_editor_restore_custom_css( $styles, $stored ) {
	unset( $styles['css'] );

	if ( isset( $stored['css'] ) ) {
		$styles['css'] = $stored['css'];
	}

	foreach ( $styles as $key => $value ) {
		if ( 'css' !== $key && is_array( $value ) ) {
			$styles[ $key ] = easel_editor_restore_custom_css(
				$value,
				isset( $stored[ $key ] ) && is_array( $stored[ $key ] ) ? $stored[ $key ] : array()
			);
		}
	}

	foreach ( $stored as $key => $value ) {
		if ( ! isset( $styles[ $key ] ) && is_array( $value ) && easel_editor_has_custom_css( $value ) ) {
			$styles[ $key ] = easel_editor_restore_custom_css( array(), $value );
		}
	}

	return $styles;
}

/**
 * Whether global styles hold any custom CSS.
 *
 * @param array $styles Styles.
 * @return bool Whether there's a `css` key at any depth.
 */
function easel_editor_has_custom_css( $styles ) {
	if ( isset( $styles['css'] ) ) {
		return true;
	}

	foreach ( $styles as $value ) {
		if ( is_array( $value ) && easel_editor_has_custom_css( $value ) ) {
			return true;
		}
	}

	return false;
}
