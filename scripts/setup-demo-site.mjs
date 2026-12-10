#!/usr/bin/env node
/* eslint no-console: [ 'error', { allow: [ 'error', 'warn', 'log' ] } ] */
/**
 * Runs after `wp-env start` (see `lifecycleScripts` in `.wp-env.json`) and
 * turns the development site into the Fernhouse demo: the Mainstay theme
 * active, plus pages, posts and a menu built from its patterns.
 *
 * The work happens in `scripts/demo-site/seed.php`, which runs once per site
 * and then leaves it alone.
 *
 * With `--tests` it runs after the tests site starts instead (see
 * `.wp-env.tests.json`). The tests site gets Twenty Twenty-Five, whose templates and patterns the
 * e2e tests were written against. It was WordPress's default theme until 7.2
 * made Ipsum the default, so it's activated here rather than left to chance.
 *
 * Set WP_ENV_LIFECYCLE_SCRIPT_AFTER_START to an empty command (for example
 * `true`) to skip it.
 */
import path from 'node:path';
import process from 'node:process';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify( execFile );

const repoRoot = path.resolve(
	fileURLToPath( new URL( '..', import.meta.url ) )
);
const wpEnvBin = path.join( repoRoot, 'node_modules', '.bin', 'wp-env' );

// wp-env mounts this plugin under the name of the folder it lives in.
const pluginPath = `wp-content/plugins/${ path.basename( repoRoot ) }`;

if ( process.argv.includes( '--tests' ) ) {
	try {
		await execFileAsync(
			wpEnvBin,
			[
				'run',
				'--config',
				'.wp-env.tests.json',
				'cli',
				'wp',
				'theme',
				'activate',
				'twentytwentyfive',
			],
			{ cwd: repoRoot }
		);
	} catch ( error ) {
		console.warn(
			'Could not activate Twenty Twenty-Five on the tests site:'
		);
		console.warn( error.stderr || error.message );
	}
} else {
	try {
		const { stdout } = await execFileAsync(
			wpEnvBin,
			[
				'run',
				'cli',
				`--env-cwd=${ pluginPath }`,
				'wp',
				'eval-file',
				'scripts/demo-site/seed.php',
			],
			{ cwd: repoRoot }
		);
		console.log( stdout.trim() );
	} catch ( error ) {
		// A demo site that failed to set up shouldn't stop wp-env from starting.
		console.warn( 'Could not set up the demo site:' );
		console.warn( error.stderr || error.message );
	}
}
