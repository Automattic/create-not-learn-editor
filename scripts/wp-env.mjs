#!/usr/bin/env node
/* eslint no-console: [ 'error', { allow: [ 'error', 'warn', 'log' ] } ] */
/**
 * Runs wp-env with its downloads served from a cache shared by every checkout.
 *
 * Left to itself, wp-env downloads WordPress, Gutenberg and two copies of the
 * WordPress PHPUnit suite into a fresh directory for every checkout. With many
 * checkouts that is a lot of traffic to wordpress.org and GitHub, so `start`
 * first makes sure each one is in the shared cache. Each version downloads
 * once, and wp-env's PHPUnit clones fetch from a cached clone instead of
 * GitHub.
 *
 * `.wp-env.json` points at `.wp-env/sources/`, where Gutenberg is a symlink
 * into the cache. WordPress is copied, because wp-env writes `wp-config.php`
 * and uploads into it.
 *
 * Set EASEL_WP_ENV_CACHE to move the cache.
 *
 * The tests site has its own config, `.wp-env.tests.json`, as wp-env no
 * longer wants a tests environment inside `.wp-env.json`. This script still
 * treats the two as one: `start`, `stop`, `status` and the rest act on both
 * sites, `reset`, `clean` and `logs` take `tests` or `all` as before, and the
 * `tests-cli`, `tests-wordpress` and `tests-mysql` containers still run. The
 * tests site takes its port from WP_ENV_TESTS_PORT, and WP_ENV_PORT is left
 * to the development site. Pass `--config` to talk to one site directly.
 *
 * Set EASEL_GUTENBERG_VERSION to try another Gutenberg: a release such as
 * `24.4.2`, a release candidate such as `24.5.0-rc.1`, `latest` for the
 * newest release, or `trunk` for the newest build of Gutenberg's trunk
 * (`trunk-<commit>` for one build of it), which needs a GitHub token in
 * GITHUB_TOKEN or GH_TOKEN, or the `gh` CLI signed in.
 * Each resolves to a version, cached under its own key like any other.
 * Without it, the pin below is used. `node scripts/wp-env.mjs
 * --resolve-gutenberg` prints what it resolves to.
 */
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { execFile, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify( execFile );
const require = createRequire( import.meta.url );

const repoRoot = path.resolve(
	fileURLToPath( new URL( '..', import.meta.url ) )
);
const sourcesDir = path.join( repoRoot, '.wp-env', 'sources' );
const TESTS_CONFIG = '.wp-env.tests.json';
const cacheDir = process.env.EASEL_WP_ENV_CACHE
	? path.resolve( process.env.EASEL_WP_ENV_CACHE )
	: path.join( os.homedir(), '.cache', 'easel', 'wp-env' );

/*
 * Zipped sources. `link` is where each one appears under `.wp-env/sources/`,
 * which `.wp-env.json` refers to. Its last segment is the directory name
 * WordPress sees, so Gutenberg's must stay `gutenberg`. Change `key` along
 * with the version so the new one downloads.
 */
const WORDPRESS = {
	name: 'WordPress 7.2',
	key: 'wordpress-7.2',
	url: 'https://wordpress.org/wordpress-7.2.zip',
	link: 'wordpress',
};
// The minimum Gutenberg the editor supports, and the one every checkout and
// pull request runs, unless EASEL_GUTENBERG_VERSION says otherwise.
const GUTENBERG_PIN = '24.0.0';
const GUTENBERG_LINK = 'plugins/gutenberg';
const GUTENBERG_REPO = 'WordPress/gutenberg';
// Gutenberg's workflow that builds the plugin on every push to trunk.
const GUTENBERG_TRUNK_WORKFLOW = 'build-plugin-zip.yml';
const WORDPRESS_DEVELOP = 'https://github.com/WordPress/wordpress-develop.git';

async function exists( target ) {
	try {
		await fs.lstat( target );
		return true;
	} catch {
		return false;
	}
}

async function git( args, cwd ) {
	const { stdout } = await execFileAsync( 'git', args, {
		cwd,
		maxBuffer: 64 * 1024 * 1024,
	} );
	return stdout.trim();
}

/**
 * Runs `callback` while holding a lock, so checkouts starting at the same
 * time do not download or build the same thing twice.
 *
 * @param {string}                 name     Lock name.
 * @param {() => Promise<unknown>} callback Work to do while holding the lock.
 */
async function withLock( name, callback ) {
	const lockPath = path.join( cacheDir, `.lock-${ name }` );
	const staleAfterMs = 30 * 60 * 1000;
	let warned = false;

	for (;;) {
		try {
			await fs.mkdir( lockPath );
			break;
		} catch ( error ) {
			if ( error.code !== 'EEXIST' ) {
				throw error;
			}
			const { mtimeMs } = await fs.stat( lockPath ).catch( () => ( {
				mtimeMs: Date.now(),
			} ) );
			if ( Date.now() - mtimeMs > staleAfterMs ) {
				await fs.rm( lockPath, { recursive: true, force: true } );
				continue;
			}
			if ( ! warned ) {
				console.log(
					`Waiting for another checkout to prepare ${ name }...`
				);
				warned = true;
			}
			await new Promise( ( resolve ) => setTimeout( resolve, 2000 ) );
		}
	}

	try {
		return await callback();
	} finally {
		await fs.rm( lockPath, { recursive: true, force: true } );
	}
}

/*
 * Downloads with curl rather than fetch: on CI runners, Node's fetch can crash
 * the whole process part way through a large download (an uncaught
 * `assert(!this.paused)` inside undici), which no retry here could catch.
 */
async function download( url, destination, headers = {} ) {
	const headerArgs = Object.entries( headers ).flatMap(
		( [ name, value ] ) => [ '--header', `${ name }: ${ value }` ]
	);
	try {
		await execFileAsync(
			'curl',
			[
				...headerArgs,
				'--fail',
				'--location',
				'--silent',
				'--show-error',
				'--retry',
				'3',
				'--retry-all-errors',
				'--retry-delay',
				'10',
				'--max-time',
				'600',
				'--output',
				destination,
				url,
			],
			{ maxBuffer: 1024 * 1024 }
		);
	} catch ( error ) {
		throw new Error(
			`Could not download ${ url }: ${ error.stderr || error.message }`
		);
	}
}

function getGitHubToken() {
	return process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
}

async function readJson( url, headers = {} ) {
	const args = [
		'--fail',
		'--location',
		'--silent',
		'--show-error',
		'--retry',
		'3',
		'--retry-all-errors',
		'--max-time',
		'60',
	];
	for ( const [ name, value ] of Object.entries( headers ) ) {
		args.push( '--header', `${ name }: ${ value }` );
	}
	try {
		const { stdout } = await execFileAsync( 'curl', [ ...args, url ], {
			maxBuffer: 16 * 1024 * 1024,
		} );
		return JSON.parse( stdout );
	} catch ( error ) {
		throw new Error(
			`Could not read ${ url }: ${ error.stderr || error.message }`
		);
	}
}

async function resolveGitHubToken() {
	const token = getGitHubToken();
	if ( token ) {
		return token;
	}
	try {
		const { stdout } = await execFileAsync( 'gh', [ 'auth', 'token' ] );
		return stdout.trim();
	} catch {
		throw new Error(
			"Gutenberg's trunk build is a GitHub Actions artifact, which needs a GitHub token. Set GITHUB_TOKEN, or sign in with `gh auth login`."
		);
	}
}

/**
 * The newest build of Gutenberg's trunk, from the workflow that builds the
 * plugin zip on every push, or the build of one commit on it. Its key names
 * the commit, so each one downloads once.
 *
 * @param {string} [commit] The start of a commit's hash, for that build.
 * @return {Promise<Object>} A zipped source.
 */
async function resolveGutenbergTrunk( commit = '' ) {
	const token = await resolveGitHubToken();
	const headers = {
		Accept: 'application/vnd.github+json',
		Authorization: `Bearer ${ token }`,
	};
	const api = `https://api.github.com/repos/${ GUTENBERG_REPO }`;
	const { workflow_runs: runs } = await readJson(
		`${ api }/actions/workflows/${ GUTENBERG_TRUNK_WORKFLOW }/runs?branch=trunk&event=push&status=success&per_page=${
			commit ? 50 : 5
		}`,
		headers
	);

	for ( const run of runs ) {
		if ( commit && ! run.head_sha.startsWith( commit ) ) {
			continue;
		}
		const { artifacts } = await readJson(
			`${ api }/actions/runs/${ run.id }/artifacts`,
			headers
		);
		const artifact = artifacts.find(
			( { name, expired } ) => name === 'gutenberg.zip' && ! expired
		);
		if ( artifact ) {
			const short = run.head_sha.slice( 0, 7 );
			return {
				name: `Gutenberg trunk (${ short })`,
				version: `trunk-${ short }`,
				key: `gutenberg-trunk-${ short }`,
				url: artifact.archive_download_url,
				headers: { Authorization: `Bearer ${ token }` },
				link: GUTENBERG_LINK,
			};
		}
	}
	throw new Error(
		commit
			? `No build of Gutenberg's trunk at ${ commit } with a gutenberg.zip artifact in the last ${ runs.length } runs.`
			: `No build of Gutenberg's trunk with a gutenberg.zip artifact in the last ${ runs.length } runs.`
	);
}

/**
 * The Gutenberg to run: the pin, or EASEL_GUTENBERG_VERSION.
 *
 * @param {string} [requested] Version asked for.
 * @return {Promise<Object>} A zipped source.
 */
async function resolveGutenberg(
	requested = process.env.EASEL_GUTENBERG_VERSION
) {
	let version = ( requested || '' ).trim() || GUTENBERG_PIN;

	if ( version === 'trunk' || version === 'nightly' ) {
		return resolveGutenbergTrunk();
	}

	// What `trunk` resolved to, to run the same build again.
	const trunkCommit = version.match( /^trunk-([0-9a-f]{7,40})$/ );
	if ( trunkCommit ) {
		return resolveGutenbergTrunk( trunkCommit[ 1 ] );
	}

	if ( version === 'latest' ) {
		( { version } = await readJson(
			'https://api.wordpress.org/plugins/info/1.2/?action=plugin_information&request%5Bslug%5D=gutenberg&request%5Bfields%5D%5Bsections%5D=0&request%5Bfields%5D%5Bversions%5D=0'
		) );
	}

	const source = {
		name: `Gutenberg ${ version }`,
		version,
		key: `gutenberg-${ version }`,
		link: GUTENBERG_LINK,
	};

	if ( /^\d+\.\d+\.\d+$/.test( version ) ) {
		return {
			...source,
			url: `https://downloads.wordpress.org/plugin/gutenberg.${ version }.zip`,
		};
	}

	// Release candidates are only on GitHub.
	if ( /^\d+\.\d+\.\d+-rc\.\d+$/.test( version ) ) {
		return {
			...source,
			url: `https://github.com/${ GUTENBERG_REPO }/releases/download/v${ version }/gutenberg.zip`,
		};
	}

	throw new Error(
		`EASEL_GUTENBERG_VERSION should be a release such as ${ GUTENBERG_PIN }, a release candidate such as 24.5.0-rc.1, "latest", "trunk" or "trunk-<commit>", not "${ version }".`
	);
}

/**
 * Downloads and unzips a source into the cache, moving it into place only once
 * it is complete. Zips holding a single directory are unwrapped, as wp-env
 * does.
 *
 * @param {Object} source A zipped source.
 */
async function fetchZip( source ) {
	const target = path.join( cacheDir, source.key );
	const temp = `${ target }.tmp-${ process.pid }`;
	const zipPath = `${ temp }.zip`;

	console.log( `Downloading ${ source.name }...` );
	try {
		await download( source.url, zipPath, source.headers );
		await fs.mkdir( temp );
		await execFileAsync( 'unzip', [ '-q', zipPath, '-d', temp ] );

		const entries = await fs.readdir( temp );
		let root = temp;
		if (
			entries.length === 1 &&
			( await fs.stat( path.join( temp, entries[ 0 ] ) ) ).isDirectory()
		) {
			root = path.join( temp, entries[ 0 ] );
		}
		await fs.rename( root, target );
	} finally {
		await fs.rm( temp, { recursive: true, force: true } );
		await fs.rm( zipPath, { force: true } );
	}
}

async function ensureZip( source ) {
	const target = path.join( cacheDir, source.key );

	return withLock( source.key, async () => {
		if ( ! ( await exists( target ) ) ) {
			await fetchZip( source );
		}
		return target;
	} );
}

/**
 * Points a source's link at its cached copy.
 *
 * @param {string} link   Where the link goes under `.wp-env/sources/`.
 * @param {string} target The cached copy.
 * @return {Promise<boolean>} Whether a link that was there now points
 *                            somewhere else.
 */
async function linkSource( link, target ) {
	const linkPath = path.join( sourcesDir, link );
	let moved = false;
	await fs.mkdir( path.dirname( linkPath ), { recursive: true } );

	try {
		const stat = await fs.lstat( linkPath );
		if ( ! stat.isSymbolicLink() ) {
			throw new Error(
				`${ linkPath } should be a symlink into ${ cacheDir }. Remove it and try again.`
			);
		}
		if ( ( await fs.readlink( linkPath ) ) === target ) {
			return false;
		}
		await fs.unlink( linkPath );
		moved = true;
	} catch ( error ) {
		if ( error.code !== 'ENOENT' ) {
			throw error;
		}
	}
	await fs.symlink( target, linkPath, 'dir' );
	return moved;
}

/**
 * Copies WordPress into the checkout, which wp-env then installs into. When
 * the version changes, core files are copied over the top, leaving
 * `wp-config.php` and anything WordPress has added in place.
 *
 * @param {string} cached Path to the cached WordPress.
 */
async function copyWordPress( cached ) {
	const target = path.join( sourcesDir, WORDPRESS.link );
	const marker = path.join( target, '.easel-source' );
	const current = await fs.readFile( marker, 'utf8' ).catch( () => '' );

	if ( current.trim() === WORDPRESS.key ) {
		return target;
	}

	console.log( `Copying ${ WORDPRESS.name } into this checkout...` );
	await fs.mkdir( target, { recursive: true } );
	await fs.cp( cached, target, { recursive: true, force: true } );
	await fs.writeFile( marker, WORDPRESS.key );
	return target;
}

async function readWordPressVersion( wordpressDir ) {
	const versionFile = await fs.readFile(
		path.join( wordpressDir, 'wp-includes', 'version.php' ),
		'utf8'
	);
	const version = versionFile.match( /\$wp_version = '([^']+)'/ )[ 1 ];
	// wp-env asks for the X.Y.Z tag, as wordpress-develop names them.
	return /^\d+\.\d+$/.test( version ) ? `${ version }.0` : version;
}

/**
 * Keeps a clone of wordpress-develop holding each tag wp-env has needed. It
 * is shallow but has every file, so the PHPUnit clones below can check
 * anything out from it without going to GitHub.
 *
 * @param {string} tag WordPress version tag, such as 7.1.0.
 */
async function ensurePHPUnitCache( tag ) {
	const repoDir = path.join( cacheDir, 'wordpress-develop' );

	return withLock( 'wordpress-develop', async () => {
		if ( ! ( await exists( path.join( repoDir, '.git' ) ) ) ) {
			await fs.rm( repoDir, { recursive: true, force: true } );
			await git( [ 'init', '--quiet', repoDir ] );
			await git(
				[ 'remote', 'add', 'origin', WORDPRESS_DEVELOP ],
				repoDir
			);
			// Let partial clones made by wp-env fetch missing files from here.
			await git(
				[ 'config', 'uploadpack.allowFilter', 'true' ],
				repoDir
			);
			await git(
				[ 'config', 'uploadpack.allowAnySHA1InWant', 'true' ],
				repoDir
			);
		}

		const hasTag = await git( [ 'tag', '--list', tag ], repoDir ).then(
			Boolean
		);
		if ( ! hasTag ) {
			console.log(
				`Downloading the WordPress ${ tag } PHPUnit suite...`
			);
			await git(
				[ 'fetch', '--depth', '1', 'origin', 'tag', tag, '--no-tags' ],
				repoDir
			);
		}
		return repoDir;
	} );
}

/**
 * Points wp-env's PHPUnit clones at the cached clone, creating them if they
 * are missing. wp-env still runs `git fetch` in them on start, but the fetch
 * is now local.
 *
 * @param {string} tag WordPress version tag, such as 7.1.0.
 */
async function preparePHPUnit( tag ) {
	const { loadConfig } = require( '@wordpress/env/lib/config' );
	const cachedRepo = await ensurePHPUnitCache( tag );
	for ( const configPath of [ null, TESTS_CONFIG ] ) {
		await preparePHPUnitClone(
			await loadConfig( repoRoot, configPath ),
			cachedRepo
		);
	}
}

/**
 * @param {Object} config     A loaded wp-env config.
 * @param {string} cachedRepo The cached wordpress-develop clone.
 */
async function preparePHPUnitClone( config, cachedRepo ) {
	await fs.mkdir( config.workDirectoryPath, { recursive: true } );
	// Neither config has a tests environment, so each has the one clone.
	const clone = path.join( config.workDirectoryPath, 'WordPress-PHPUnit' );
	if ( ! existsSync( path.join( clone, '.git' ) ) ) {
		await fs.rm( clone, { recursive: true, force: true } );
		await git( [ 'clone', '--quiet', '--no-checkout', cachedRepo, clone ] );
		await git(
			[ 'sparse-checkout', 'set', '--cone', 'tests/phpunit' ],
			clone
		);
	} else {
		// Clones wp-env made itself are partial, so anything missing is now
		// fetched from the cached clone too.
		await git( [ 'remote', 'set-url', 'origin', cachedRepo ], clone );
	}
}

async function prepareSources() {
	await fs.mkdir( cacheDir, { recursive: true } );

	const gutenberg = await resolveGutenberg();
	if ( gutenberg.version !== GUTENBERG_PIN ) {
		console.log(
			`Using ${ gutenberg.name }, from EASEL_GUTENBERG_VERSION.`
		);
	}

	const wordpress = await copyWordPress( await ensureZip( WORDPRESS ) );
	const moved = await linkSource(
		gutenberg.link,
		await ensureZip( gutenberg )
	);
	await preparePHPUnit( await readWordPressVersion( wordpress ) );

	return { gutenbergMoved: moved };
}

/**
 * Runs wp-env and waits for it.
 *
 * @param {string[]} args  wp-env's arguments.
 * @param {Object}   [env] The environment to run it with.
 * @return {Promise<number>} Its exit code.
 */
function runWpEnvAndWait( args, env = process.env ) {
	return new Promise( ( resolve ) => {
		spawn( process.execPath, [ getWpEnvBin(), ...args ], {
			stdio: 'inherit',
			env,
		} ).on( 'exit', ( code ) => resolve( code ?? 1 ) );
	} );
}

function getWpEnvBin() {
	return path.join(
		path.dirname( require.resolve( '@wordpress/env/package.json' ) ),
		'bin',
		'wp-env'
	);
}

/**
 * The environment to run the tests site's wp-env with. WP_ENV_PORT would
 * otherwise put it on the development site's port.
 *
 * @return {Object} Environment variables.
 */
function getTestsEnv() {
	const env = { ...process.env };
	delete env.WP_ENV_PORT;
	if ( env.WP_ENV_TESTS_PORT ) {
		env.WP_ENV_PORT = env.WP_ENV_TESTS_PORT;
	}
	return env;
}

const ENVIRONMENTS = [ 'development', 'tests', 'all' ];

/**
 * Works out which sites a command is for, and the arguments it takes for
 * each, given wp-env's arguments as they were before the tests site had its
 * own config.
 *
 * @param {string[]} args wp-env's arguments.
 * @return {{development?: string[], tests?: string[]}} Arguments per site.
 */
function splitBySite( args ) {
	const [ command, ...rest ] = args;
	if (
		rest.some(
			( arg ) => arg === '--config' || arg.startsWith( '--config=' )
		)
	) {
		return { development: args };
	}

	if ( command === 'run' ) {
		const index = rest.findIndex( ( arg ) => ! arg.startsWith( '-' ) );
		const container = rest[ index ];
		if ( container?.startsWith( 'tests-' ) ) {
			const testsArgs = [ ...rest ];
			testsArgs[ index ] = container.slice( 'tests-'.length );
			return {
				tests: [ 'run', '--config', TESTS_CONFIG, ...testsArgs ],
			};
		}
		return { development: args };
	}

	if ( [ 'reset', 'clean', 'logs' ].includes( command ) ) {
		const index = rest.findIndex( ( arg ) => ENVIRONMENTS.includes( arg ) );
		const flag = rest.findIndex( ( arg ) =>
			arg.startsWith( '--environment' )
		);
		let environment = 'development';
		const others = [ ...rest ];
		if ( index !== -1 ) {
			environment = rest[ index ];
			others.splice( index, 1 );
		} else if ( flag !== -1 ) {
			const [ , value ] = rest[ flag ].split( '=' );
			const count = value === undefined ? 2 : 1;
			environment = value ?? rest[ flag + 1 ];
			others.splice( flag, count );
		}
		const sites = {};
		if ( environment !== 'tests' ) {
			sites.development = [ command, ...others ];
		}
		if ( environment !== 'development' ) {
			sites.tests = [ command, '--config', TESTS_CONFIG, ...others ];
		}
		return sites;
	}

	if ( [ 'start', 'stop', 'destroy', 'cleanup' ].includes( command ) ) {
		return {
			development: args,
			tests: [ command, '--config', TESTS_CONFIG, ...rest ],
		};
	}

	if ( command === 'status' && ! rest.includes( '--json' ) ) {
		return {
			development: args,
			tests: [ command, '--config', TESTS_CONFIG, ...rest ],
		};
	}

	return { development: args };
}

/**
 * Runs a command on each site it is for, one after the other, or side by
 * side for `logs`, which keeps watching. Exits with the first failure.
 *
 * @param {string[]} args wp-env's arguments.
 */
async function runOnSites( args ) {
	const sites = splitBySite( args );
	const runs = [];
	if ( sites.development ) {
		runs.push( () => runWpEnvAndWait( sites.development ) );
	}
	if ( sites.tests ) {
		runs.push( () => {
			if ( sites.development ) {
				// Both sites call themselves the development site.
				console.log( 'Now the tests site...' );
			}
			return runWpEnvAndWait( sites.tests, getTestsEnv() );
		} );
	}

	let codes;
	if ( args[ 0 ] === 'logs' ) {
		codes = await Promise.all( runs.map( ( run ) => run() ) );
	} else {
		codes = [];
		for ( const run of runs ) {
			const code = await run();
			codes.push( code );
			if ( code !== 0 ) {
				break;
			}
		}
	}
	process.exit( codes.find( ( code ) => code !== 0 ) ?? 0 );
}

async function main() {
	const args = process.argv.slice( 2 );
	if ( args[ 0 ] === '--resolve-gutenberg' ) {
		const { name, version, key } = await resolveGutenberg();
		console.log( JSON.stringify( { name, version, key } ) );
		return;
	}
	if ( args[ 0 ] === 'start' ) {
		const { gutenbergMoved } = await prepareSources();
		// Docker follows the Gutenberg link when it makes the containers, so
		// they keep the old one until they are made again, which stopping
		// does. The sites' data stays.
		if ( gutenbergMoved ) {
			console.log( 'Gutenberg changed, so stopping wp-env first...' );
			await runWpEnvAndWait( [ 'stop' ] );
			await runWpEnvAndWait(
				[ 'stop', '--config', TESTS_CONFIG ],
				getTestsEnv()
			);
		}
	}
	await runOnSites( args );
}

main().catch( ( error ) => {
	console.error( 'Failed to prepare the wp-env sources.' );
	console.error( error.message );
	process.exit( 1 );
} );
