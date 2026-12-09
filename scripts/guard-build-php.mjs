/* eslint no-console: [ 'error', { allow: [ 'error', 'log' ] } ] */
/**
 * Adds `defined( 'ABSPATH' ) || exit;` to the `*.asset.php` files
 * `@wordpress/build` writes under `build/`, which it writes without one, so
 * WordPress.org's Plugin Check doesn't flag them. They are the only generated
 * PHP the plugin zip ships; the rest is left out by `files` in package.json.
 * Remove this once `@wordpress/build` guards them itself
 * (https://github.com/WordPress/gutenberg/issues/88344); see "Generated PHP
 * in the plugin zip" in CONTRIBUTING.md.
 *
 * `node scripts/guard-build-php.mjs` guards every asset file once, after
 * `wp-build`. `node scripts/guard-build-php.mjs --watch` runs
 * `wp-build --watch` and guards each asset file it writes, since its rebuilds
 * rewrite them.
 * `wp-build` never watches `build/`, so the guard's own writes can't start a
 * rebuild.
 */

/**
 * External dependencies
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve( fileURLToPath( new URL( '..', import.meta.url ) ) );
const BUILD_DIR = path.join( ROOT, 'build' );

const GUARD = "defined( 'ABSPATH' ) || exit;";
const OPEN_TAG = /^<\?php\b/;
const DOCBLOCK = /^\s*\/\*\*[\s\S]*?\*\//;
const HAS_GUARD =
	/^\s*(?:defined\(\s*['"]ABSPATH['"]\s*\)\s*(?:\|\||or)\s*(?:exit|die)\b|if\s*\(\s*!\s*defined\(\s*['"]ABSPATH['"]\s*\)\s*\))/;

/**
 * Returns the PHP source with the guard straight after the opening docblock,
 * or after `<?php` when there isn't one. Returns null when the source already
 * has the guard there, or doesn't start with `<?php` (a template, say), which
 * is left alone.
 *
 * @param {string} source PHP source.
 * @return {string|null} Guarded source, or null when nothing should change.
 */
export function addGuard( source ) {
	const tag = source.match( OPEN_TAG );
	if ( ! tag ) {
		return null;
	}
	let head = tag[ 0 ];
	let rest = source.slice( head.length );
	const docblock = rest.match( DOCBLOCK );
	if ( docblock ) {
		head += docblock[ 0 ];
		rest = rest.slice( docblock[ 0 ].length );
	}
	if ( HAS_GUARD.test( rest ) ) {
		return null;
	}
	// `<?php return array(...);` becomes three lines, so the asset files still
	// return their array to `require`.
	return `${ head }\n\n${ GUARD }\n\n${ rest.replace( /^\s+/, '' ) }`;
}

/**
 * Guards one file in place. The new content goes to a temporary file that is
 * renamed over the old one, so PHP never reads half a file.
 *
 * @param {string} file Path to a `.php` file.
 * @return {boolean} Whether the file changed.
 */
export function guardFile( file ) {
	let source;
	try {
		source = fs.readFileSync( file, 'utf8' );
	} catch ( error ) {
		// Gone already: the watcher saw a file that was then replaced.
		if ( error.code === 'ENOENT' ) {
			return false;
		}
		throw error;
	}
	const guarded = addGuard( source );
	if ( guarded === null ) {
		return false;
	}
	const temp = `${ file }.${ process.pid }.tmp`;
	fs.writeFileSync( temp, guarded );
	fs.renameSync( temp, file );
	return true;
}

/**
 * Lists every `*.asset.php` file under a directory.
 *
 * @param {string} dir Directory.
 * @return {string[]} File paths.
 */
function findPhpFiles( dir ) {
	if ( ! fs.existsSync( dir ) ) {
		return [];
	}
	return fs
		.readdirSync( dir, { recursive: true, withFileTypes: true } )
		.filter(
			( entry ) => entry.isFile() && entry.name.endsWith( '.asset.php' )
		)
		.map( ( entry ) => path.join( entry.parentPath, entry.name ) );
}

/**
 * Guards every `*.asset.php` file under a directory.
 *
 * @param {string} dir Directory.
 * @return {{ checked: number, changed: number }} Counts.
 */
export function guardDirectory( dir ) {
	const files = findPhpFiles( dir );
	let changed = 0;
	for ( const file of files ) {
		if ( guardFile( file ) ) {
			changed++;
		}
	}
	return { checked: files.length, changed };
}

/**
 * Runs `wp-build --watch` and guards each asset file it writes into `build/`.
 */
function watch() {
	const require = createRequire( import.meta.url );
	const wpBuild = path.join(
		path.dirname( require.resolve( '@wordpress/build/package.json' ) ),
		require( '@wordpress/build/package.json' ).bin[ 'wp-build' ]
	);
	const child = spawn( process.execPath, [ wpBuild, '--watch' ], {
		cwd: ROOT,
		stdio: 'inherit',
	} );
	child.on( 'exit', ( code, signal ) => {
		process.exit( signal ? 1 : ( code ?? 0 ) );
	} );
	for ( const signal of [ 'SIGINT', 'SIGTERM' ] ) {
		process.on( signal, () => child.kill( signal ) );
	}

	// Polls rather than using `fs.watch`: `build/` and its folders appear
	// during the first build, and a recursive `fs.watch` on Linux misses files
	// in folders made after it starts. A file is guarded once its mtime has
	// stopped changing for a poll, so a half-written file is never read.
	const seen = new Map();
	const poll = () => {
		for ( const file of findPhpFiles( BUILD_DIR ) ) {
			let mtime;
			try {
				mtime = fs.statSync( file ).mtimeMs;
			} catch {
				continue;
			}
			const last = seen.get( file );
			if ( last?.mtime === mtime && last.done ) {
				continue;
			}
			if ( last?.mtime !== mtime ) {
				seen.set( file, { mtime, done: false } );
				continue;
			}
			try {
				guardFile( file );
				seen.set( file, {
					mtime: fs.statSync( file ).mtimeMs,
					done: true,
				} );
			} catch ( error ) {
				console.error(
					`❌ Couldn't guard ${ path.relative( ROOT, file ) }: ${
						error.message
					}`
				);
			}
		}
	};
	setInterval( poll, 300 ).unref();
}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {
	if ( process.argv.includes( '--watch' ) ) {
		watch();
	} else {
		const { checked, changed } = guardDirectory( BUILD_DIR );
		console.log(
			`🔒 Added the ABSPATH guard to ${ changed } of ${ checked } asset files in build/.`
		);
	}
}
