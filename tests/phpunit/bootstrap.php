<?php
/**
 * Boots the WordPress test suite with Gutenberg and this plugin active.
 *
 * Runs inside wp-env's tests-cli container, which sets WP_TESTS_DIR. See
 * `npm run test:php` in CONTRIBUTING.md.
 *
 * @package Easel
 */

$easel_tests_dir = getenv( 'WP_TESTS_DIR' );
if ( ! $easel_tests_dir ) {
	$easel_tests_dir = '/wordpress-phpunit';
}

if ( ! file_exists( $easel_tests_dir . '/includes/functions.php' ) ) {
	fwrite( STDERR, "Can't find the WordPress test suite in {$easel_tests_dir}. Run the tests with `npm run test:php`.\n" );
	exit( 1 );
}

require_once dirname( __DIR__, 2 ) . '/vendor/yoast/phpunit-polyfills/phpunitpolyfills-autoload.php';
require_once $easel_tests_dir . '/includes/functions.php';

// The plugin requires Gutenberg, so it loads first, as WordPress would load it.
tests_add_filter(
	'muplugins_loaded',
	static function () {
		require WP_PLUGIN_DIR . '/gutenberg/gutenberg.php';
		require dirname( __DIR__, 2 ) . '/easel.php';
	}
);

// The tests use Twenty Twenty-Five's templates. It was the default theme until
// WordPress 7.2 made Ipsum the default. The suite's bootstrap applies these
// options for the whole run.
$GLOBALS['wp_tests_options'] = array(
	'template'   => 'twentytwentyfive',
	'stylesheet' => 'twentytwentyfive',
);

require $easel_tests_dir . '/includes/bootstrap.php';
