#!/usr/bin/env node
/* eslint no-console: [ 'error', { allow: [ 'error', 'warn', 'log' ] } ] */
/**
 * Sets the plugin's version everywhere a release needs it:
 *
 * - `easel.php`: the `Version` header and `EASEL_EDITOR_VERSION`.
 * - `readme.txt`: the `Stable tag`, and nothing else, so the changelog's
 *   headings for earlier releases stay as they are.
 * - `package.json` and the top two entries of `package-lock.json`.
 *
 * Usage: npm run version:bump -- 0.10.0
 *
 * Each change is checked, so a file whose layout has moved stops the script
 * rather than being left half done.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join( dirname( fileURLToPath( import.meta.url ) ), '..' );
const version = process.argv[ 2 ];

if ( ! /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test( version ?? '' ) ) {
	console.error( 'Usage: npm run version:bump -- <version>, such as 0.10.0' );
	process.exit( 1 );
}

function update( file, replacements ) {
	const path = join( root, file );
	let contents = readFileSync( path, 'utf8' );
	for ( const [ pattern, replacement ] of replacements ) {
		if ( ! pattern.test( contents ) ) {
			console.error( `${ file }: couldn't find ${ pattern }` );
			process.exit( 1 );
		}
		contents = contents.replace( pattern, replacement );
	}
	writeFileSync( path, contents );
}

update( 'easel.php', [
	[ /^( \* Version: ).+$/m, `$1${ version }` ],
	[
		/^(define\( 'EASEL_EDITOR_VERSION', ')[^']+(' \);)$/m,
		`$1${ version }$2`,
	],
] );

update( 'readme.txt', [ [ /^(Stable tag: ).+$/m, `$1${ version }` ] ] );

update( 'package.json', [
	[ /^(\t"version": ")[^"]+(",)$/m, `$1${ version }$2` ],
] );

// The lockfile repeats the version for the root package, under `packages[""]`.
const lockPath = join( root, 'package-lock.json' );
const lock = JSON.parse( readFileSync( lockPath, 'utf8' ) );
lock.version = version;
lock.packages[ '' ].version = version;
writeFileSync( lockPath, JSON.stringify( lock, null, '\t' ) + '\n' );

if (
	! readFileSync( join( root, 'readme.txt' ), 'utf8' ).includes(
		`= ${ version } =`
	)
) {
	console.warn(
		`readme.txt has no "= ${ version } =" changelog entry yet. Add one before releasing.`
	);
}

console.log( `Set the version to ${ version }.` );
