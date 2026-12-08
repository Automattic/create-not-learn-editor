<?php
/**
 * Tests for the editor's script module translations.
 *
 * @package Easel
 */

class Easel_Editor_Translations_Test extends WP_UnitTestCase {
	public function test_own_modules_use_the_editor_text_domain() {
		easel_editor_register_script_module_from_build(
			'@easel/app-init',
			'modules/app-init/index.min'
		);
		easel_editor_register_script_module_from_build(
			'easel/routes/home/content',
			'routes/home/content.min'
		);

		foreach ( array( '@easel/app-init', 'easel/routes/home/content' ) as $id ) {
			$module = wp_script_modules()->get_registered( $id );
			$this->assertSame( 'easel', $module['textdomain'] ?? null, $id );
		}
	}

	public function test_core_modules_keep_their_text_domain() {
		wp_register_script_module( '@wordpress/lazy-editor', 'https://example.org/lazy-editor.js' );

		$this->assertFalse( easel_editor_set_script_module_translations( '@wordpress/lazy-editor' ) );

		$module = wp_script_modules()->get_registered( '@wordpress/lazy-editor' );
		$this->assertArrayNotHasKey( 'textdomain', $module );
	}

	public function test_module_translations_are_found_by_their_unminified_path() {
		$id = 'easel/routes/home/content';
		easel_editor_register_script_module_from_build( $id, 'routes/home/content.min' );

		$dir = get_temp_dir() . 'easel-translations-test';
		wp_mkdir_p( $dir );
		$file = $dir . '/easel-de_DE-' . md5( 'build/routes/home/content.js' ) . '.json';
		file_put_contents( $file, '{"locale_data":{"messages":{"":{},"Home":["Startseite"]}}}' );

		$locale = static function () {
			return 'de_DE';
		};
		$lang_dir = static function ( $path, $domain ) use ( $dir ) {
			return 'easel' === $domain ? $dir : $path;
		};
		add_filter( 'determine_locale', $locale );
		add_filter( 'lang_dir_for_domain', $lang_dir, 10, 2 );

		$json = load_script_module_textdomain( $id, 'easel' );

		remove_filter( 'determine_locale', $locale );
		remove_filter( 'lang_dir_for_domain', $lang_dir );
		unlink( $file );

		$this->assertIsString( $json );
		$this->assertStringContainsString( 'Startseite', $json );
	}

	public function test_core_translation_fallback_is_for_the_editor_text_domain() {
		$script = easel_editor_get_core_translation_fallback_script();

		$this->assertStringContainsString( '"easel"', $script );
		$this->assertStringContainsString( "'i18n.gettext_' + domain", $script );
		$this->assertStringContainsString( "'i18n.ngettext_with_context_' + domain", $script );
	}
}
