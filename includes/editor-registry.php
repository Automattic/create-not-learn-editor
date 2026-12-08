<?php
/**
 * The routes and sidebar menu items of the full-page editor.
 *
 * Extensions add their own on the `easel_init` action with
 * `easel_editor_register_route()` and `easel_editor_register_menu_item()`.
 *
 * @package Easel
 */

defined( 'ABSPATH' ) || exit;

/**
 * Register editor registry hooks.
 */
function easel_editor_register_editor_registry_hooks() {
	add_action( EASEL_EDITOR_SLUG . '_init', 'easel_editor_register_default_routes_and_menu', 5 );
}

/**
 * Reset the per-request editor route and menu registries.
 */
function easel_editor_reset_editor_registry() {
	$GLOBALS['easel_editor_routes']     = array();
	$GLOBALS['easel_editor_menu_items'] = array();
}

/**
 * Register a route for the Easel full-page editor.
 *
 * @param string      $path           Route path.
 * @param string|null $content_module Script module ID for stage/inspector content.
 * @param string|null $route_module   Script module ID for route lifecycle hooks.
 */
function easel_editor_register_route( $path, $content_module = null, $route_module = null ) {
	$route = array( 'path' => $path );
	if ( ! empty( $content_module ) ) {
		$route['content_module'] = $content_module;
	}
	if ( ! empty( $route_module ) ) {
		$route['route_module'] = $route_module;
	}

	$GLOBALS['easel_editor_routes'][] = $route;
}

/**
 * Register a menu item for the Easel full-page editor.
 *
 * @param string $id           Menu item ID.
 * @param string $label        Menu item label.
 * @param string $to           Route path.
 * @param string $parent_id    Optional parent item ID.
 * @param string $parent_type  Optional parent type.
 * @param string $icon         Optional dashicon class.
 * @param string $section      Optional sidebar section ID, like `site` or
 *                             `advanced`, which titles the item's group.
 * @param bool   $always_shown Whether the item stays listed when its section
 *                             puts the rest behind a "…".
 */
function easel_editor_register_menu_item( $id, $label, $to, $parent_id = '', $parent_type = '', $icon = '', $section = '', $always_shown = false ) {
	$menu_item = array(
		'id'    => $id,
		'label' => $label,
		'to'    => $to,
	);

	if ( ! empty( $icon ) ) {
		$menu_item['icon'] = $icon;
	}

	if ( ! empty( $parent_id ) ) {
		$menu_item['parent'] = $parent_id;
	}

	if ( ! empty( $parent_type ) && in_array( $parent_type, array( 'drilldown', 'dropdown' ), true ) ) {
		$menu_item['parent_type'] = $parent_type;
	}

	if ( ! empty( $section ) ) {
		$menu_item['section'] = $section;
	}

	if ( $always_shown ) {
		$menu_item['alwaysShown'] = true;
	}

	$GLOBALS['easel_editor_menu_items'][] = $menu_item;
}

/**
 * Get registered full-page editor routes.
 *
 * @return array[] Registered routes.
 */
function easel_editor_get_registered_routes() {
	return $GLOBALS['easel_editor_routes'] ?? array();
}

/**
 * Get registered full-page editor menu items.
 *
 * @return array[] Registered menu items.
 */
function easel_editor_get_registered_menu_items() {
	return $GLOBALS['easel_editor_menu_items'] ?? array();
}

/**
 * Register the plugin's default routes and menu items.
 */
function easel_editor_register_default_routes_and_menu() {
	foreach ( easel_editor_get_routes() as $route ) {
		easel_editor_register_route(
			$route['path'],
			$route['content_module'] ?? null,
			$route['route_module'] ?? null
		);
	}

	foreach ( easel_editor_get_menu_items() as $item ) {
		easel_editor_register_menu_item(
			$item['id'],
			$item['label'],
			$item['to'],
			$item['parent'] ?? '',
			$item['parent_type'] ?? '',
			$item['icon'] ?? '',
			$item['section'] ?? '',
			! empty( $item['alwaysShown'] )
		);
	}
}

/**
 * Get route definitions for the boot app.
 *
 * @return array[] Route definitions.
 */
function easel_editor_get_routes() {
	$routes = array(
		array(
			'path'           => '/',
			'route_module'   => 'easel/routes/home/route',
			'content_module' => 'easel/routes/home/content',
		),
		array(
			'path'           => '/site-overview',
			'route_module'   => 'easel/routes/site-overview/route',
			'content_module' => 'easel/routes/site-overview/content',
		),
		array(
			'path'           => '/types/$type',
			'route_module'   => 'easel/routes/content/route',
			'content_module' => 'easel/routes/content/content',
		),
		array(
			'path'           => '/types/$type/list/$view',
			'route_module'   => 'easel/routes/content/route',
			'content_module' => 'easel/routes/content/content',
		),
		array(
			'path'         => '/types/$type/edit/$id',
			'route_module' => 'easel/routes/post-edit/route',
		),
		array(
			'path'         => '/types/$type/new',
			'route_module' => 'easel/routes/post-new/route',
		),
		array(
			'path'           => '/navigation',
			'route_module'   => 'easel/routes/navigation/route',
			'content_module' => 'easel/routes/navigation/content',
		),
		array(
			'path'           => '/navigation/edit/$id',
			'route_module'   => 'easel/routes/navigation-edit/route',
			'content_module' => 'easel/routes/navigation-edit/content',
		),
		array(
			'path'         => '/wp_template',
			'route_module' => 'easel/routes/template-edit/route',
		),
		array(
			'path'         => '/wp_template_part',
			'route_module' => 'easel/routes/template-part-edit/route',
		),
		array(
			'path'           => '/media',
			'route_module'   => 'easel/routes/static/route',
			'content_module' => 'easel/routes/static/content',
		),
		/*
		 * Gutenberg's media editor links back to its own media list, here.
		 * The route sends it on to the Media screen. See `includes/media.php`.
		 */
		array(
			'path'         => '/types/attachment/list/$view',
			'route_module' => 'easel/routes/static/route',
		),
		array(
			'path'           => '/design',
			'route_module'   => 'easel/routes/static/route',
			'content_module' => 'easel/routes/static/content',
		),
		array(
			'path'           => '/design/colors',
			'route_module'   => 'easel/routes/static/route',
			'content_module' => 'easel/routes/static/content',
		),
		array(
			'path'           => '/design/fonts',
			'route_module'   => 'easel/routes/static/route',
			'content_module' => 'easel/routes/static/content',
		),
		array(
			'path'           => '/design/identity',
			'route_module'   => 'easel/routes/static/route',
			'content_module' => 'easel/routes/static/content',
		),
		array(
			'path'           => '/site-parts',
			'route_module'   => 'easel/routes/site-parts/route',
			'content_module' => 'easel/routes/site-part/content',
		),
		array(
			'path'           => '/site-parts/header',
			'route_module'   => 'easel/routes/header/route',
			'content_module' => 'easel/routes/site-part/content',
		),
		array(
			'path'           => '/site-parts/footer',
			'route_module'   => 'easel/routes/footer/route',
			'content_module' => 'easel/routes/site-part/content',
		),
		array(
			'path'           => '/patterns',
			'route_module'   => 'easel/routes/static/route',
			'content_module' => 'easel/routes/static/content',
		),
		array(
			'path'           => '/template-parts',
			'route_module'   => 'easel/routes/static/route',
			'content_module' => 'easel/routes/static/content',
		),
		// `/templates` is Gutenberg's own, see `includes/gutenberg-routes.php`.
	);

	return array_merge( $routes, easel_editor_get_shop_routes() );
}

/**
 * Get menu item definitions for the boot app.
 *
 * @return array[] Menu item definitions.
 */
function easel_editor_get_menu_items() {
	$post_types = easel_editor_get_content_post_type_data();
	$items      = array(
		array(
			'id'    => 'home',
			'icon'  => 'dashicons-admin-home',
			'label' => __( 'Home', 'easel' ),
			'to'    => '/',
		),
	);

	/*
	 * Below Home, each item is in a section of the sidebar, which app-init
	 * titles and can fold away (`packages/app-init/src/menu-sections.jsx`).
	 * Each section's items are kept together, in the order listed here.
	 */

	// Content: Pages, Posts and any custom post types.
	$products = null;
	foreach ( $post_types as $post_type ) {
		// The shop's products open its own Products screen, and are always
		// listed, after Posts, rather than behind the section's "…".
		if ( 'product' === $post_type['name'] && easel_editor_has_shop() ) {
			$products = array(
				'id'          => 'content-product',
				'icon'        => $post_type['menuIcon'],
				'label'       => $post_type['menuName'],
				'to'          => '/shop/products',
				'section'     => 'content',
				'alwaysShown' => true,
			);
			continue;
		}

		$items[] = array(
			'id'      => 'page' === $post_type['name'] ? 'pages' : 'content-' . $post_type['name'],
			'icon'    => $post_type['menuIcon'],
			'label'   => $post_type['menuName'],
			// The route prefix, not a specific list view: switching tabs or
			// filters within the list (or editing/creating an item) changes
			// the URL past this point, and the sidebar's drilldown-restoration
			// logic matches by longest `to` prefix, so this must cover every
			// URL under this post type for the drilldown to stay open.
			'to'      => '/types/' . $post_type['name'],
			'section' => 'content',
		);
	}

	if ( $products ) {
		$after_posts = array_search( 'content-post', array_column( $items, 'id' ), true );
		array_splice( $items, false === $after_posts ? count( $items ) : $after_posts + 1, 0, array( $products ) );
	}

	return array_merge(
		$items,
		array(
			array(
				'id'      => 'site-overview',
				'icon'    => 'dashicons-networking',
				'label'   => __( 'Site overview', 'easel' ),
				'to'      => '/site-overview',
				'section' => 'site',
			),
			// The parts every page shares, the main ones, each leading on to
			// the rest in its area.
			array(
				'id'      => 'site-parts',
				'icon'    => 'dashicons-layout',
				'label'   => __( 'Site parts', 'easel' ),
				'to'      => '/site-parts',
				'section' => 'site',
			),
			// The main menu is managed on the Pages screen; this is for the rest.
			array(
				'id'      => 'navigation',
				'label'   => __( 'Menus', 'easel' ),
				'to'      => '/navigation',
				'section' => 'site',
			),
			array(
				'id'      => 'identity',
				'icon'    => 'dashicons-id',
				'label'   => __( 'Name & logo', 'easel' ),
				'to'      => '/design/identity',
				'section' => 'site',
			),
			array(
				'id'      => 'media',
				'icon'    => 'dashicons-admin-media',
				'label'   => __( 'Media', 'easel' ),
				'to'      => '/media',
				'section' => 'site',
			),
			// The Design screen itself is reached from Home.
			array(
				'id'      => 'colors',
				'icon'    => 'dashicons-art',
				'label'   => __( 'Colors', 'easel' ),
				'to'      => '/design/colors',
				'section' => 'design',
			),
			array(
				'id'      => 'fonts',
				'icon'    => 'dashicons-editor-textcolor',
				'label'   => __( 'Fonts', 'easel' ),
				'to'      => '/design/fonts',
				'section' => 'design',
			),
		),
		// Plugins: those that add to the site, each leading to its screens.
		easel_editor_get_shop_extension_menu_items(),
		array(
			// Gutenberg's full Styles editor (`includes/gutenberg-routes.php`),
			// for every style setting the Design screens leave out.
			array(
				'id'      => 'styles',
				'label'   => __( 'Styles', 'easel' ),
				'to'      => '/styles',
				'section' => 'advanced',
			),
			array(
				'id'      => 'patterns',
				'label'   => __( 'Patterns', 'easel' ),
				'to'      => '/patterns',
				'section' => 'advanced',
			),
			array(
				'id'      => 'templateParts',
				'label'   => __( 'All site parts', 'easel' ),
				'to'      => '/template-parts',
				'section' => 'advanced',
			),
			array(
				'id'      => 'templates',
				'label'   => __( 'Templates', 'easel' ),
				'to'      => '/templates',
				'section' => 'advanced',
			),
		)
	);
}
