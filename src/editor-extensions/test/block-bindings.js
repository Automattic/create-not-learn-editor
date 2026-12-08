/**
 * External dependencies
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SERVER_ONLY = { label: 'Post Meta' };
const REGISTERED = { label: 'Post Meta', getValues: () => ( {} ) };

/**
 * Loads the module afresh against a Gutenberg with or without the public
 * export, and with core's sources as the server left them.
 *
 * @param {Object}  options
 * @param {boolean} options.hasPublicExport Whether `@wordpress/editor` exports
 *                                          `registerCoreBlockBindingsSources`,
 *                                          as from Gutenberg 24.5.
 * @param {Object}  options.source          What `core/post-meta` holds.
 */
async function load( { hasPublicExport, source } ) {
	const publicRegister = vi.fn();
	const privateRegister = vi.fn();
	const unlock = vi.fn( () => ( {
		registerCoreBlockBindingsSources: privateRegister,
	} ) );

	vi.doMock( '@wordpress/blocks', () => ( {
		getBlockBindingsSources: () => ( { 'core/post-meta': source } ),
		store: 'core/blocks',
	} ) );
	vi.doMock( '@wordpress/data', () => ( { subscribe: vi.fn() } ) );
	// Vitest throws on reading an export a mock leaves out, where the
	// `wp.editor` global gives undefined, so it is given as undefined.
	vi.doMock( '@wordpress/editor', () => ( {
		privateApis: {},
		registerCoreBlockBindingsSources: hasPublicExport
			? publicRegister
			: undefined,
	} ) );
	vi.doMock( '../../lock-unlock', () => ( { unlock } ) );

	const { registerBlockBindings } = await import( '../block-bindings' );

	return { privateRegister, publicRegister, registerBlockBindings, unlock };
}

describe( 'registerBlockBindings', () => {
	beforeEach( () => {
		vi.resetModules();
		vi.useFakeTimers();
	} );

	afterEach( () => {
		vi.useRealTimers();
	} );

	it( 'registers core sources through the public export from Gutenberg 24.5', async () => {
		const { privateRegister, publicRegister, registerBlockBindings } =
			await load( { hasPublicExport: true, source: SERVER_ONLY } );

		registerBlockBindings();
		vi.runAllTimers();

		expect( publicRegister ).toHaveBeenCalledTimes( 1 );
		expect( privateRegister ).not.toHaveBeenCalled();
	} );

	it( 'falls back to the private API before Gutenberg 24.5', async () => {
		const { privateRegister, registerBlockBindings } = await load( {
			hasPublicExport: false,
			source: SERVER_ONLY,
		} );

		registerBlockBindings();
		vi.runAllTimers();

		expect( privateRegister ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'leaves sources the editor already registered', async () => {
		const { privateRegister, publicRegister, registerBlockBindings } =
			await load( { hasPublicExport: true, source: REGISTERED } );

		registerBlockBindings();
		vi.runAllTimers();

		expect( publicRegister ).not.toHaveBeenCalled();
		expect( privateRegister ).not.toHaveBeenCalled();
	} );
} );
