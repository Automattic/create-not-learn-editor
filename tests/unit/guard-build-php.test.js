// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';

import { addGuard, guardDirectory } from '../../scripts/guard-build-php.mjs';

const GUARD = "defined( 'ABSPATH' ) || exit;";

describe( 'addGuard', () => {
	it( 'adds the guard after the opening docblock', () => {
		const source = `<?php
/**
 * Generated.
 *
 * @package easel_editor
 */

return array(
	'version' => '0.5.0',
);
`;
		expect( addGuard( source ) ).toBe( `<?php
/**
 * Generated.
 *
 * @package easel_editor
 */

${ GUARD }

return array(
	'version' => '0.5.0',
);
` );
	} );

	it( 'adds the guard after <?php when there is no docblock', () => {
		expect(
			addGuard( "<?php return array('dependencies' => array());" )
		).toBe(
			`<?php\n\n${ GUARD }\n\nreturn array('dependencies' => array());`
		);
	} );

	it( 'does not add a guard twice', () => {
		const once = addGuard( "<?php return array('version' => 'abc');" );
		expect( addGuard( once ) ).toBeNull();
	} );

	it( 'recognises the other usual guard forms', () => {
		expect(
			addGuard(
				"<?php\n/** Doc. */\nif ( ! defined( 'ABSPATH' ) ) {\n\texit;\n}\n"
			)
		).toBeNull();
		expect( addGuard( '<?php\ndefined("ABSPATH") or die;\n' ) ).toBeNull();
	} );

	it( 'leaves files that do not start with <?php alone', () => {
		expect( addGuard( '<div><?php echo 1; ?></div>' ) ).toBeNull();
	} );
} );

describe( 'guardDirectory', () => {
	let dir;

	afterEach( () => {
		fs.rmSync( dir, { recursive: true, force: true } );
	} );

	it( 'guards every asset file once, and leaves other PHP alone', () => {
		dir = fs.mkdtempSync( path.join( os.tmpdir(), 'easel-guard-' ) );
		fs.mkdirSync( path.join( dir, 'routes/home' ), { recursive: true } );
		fs.writeFileSync(
			path.join( dir, 'routes/home/route.min.asset.php' ),
			"<?php return array('version' => 'abc');"
		);
		fs.writeFileSync(
			path.join( dir, 'build.php' ),
			'<?php\n/** Doc. */\n'
		);
		fs.writeFileSync( path.join( dir, 'route.min.js' ), 'x' );

		expect( guardDirectory( dir ) ).toEqual( { checked: 1, changed: 1 } );
		expect( guardDirectory( dir ) ).toEqual( { checked: 1, changed: 0 } );
		expect(
			fs.readFileSync(
				path.join( dir, 'routes/home/route.min.asset.php' ),
				'utf8'
			)
		).toContain( GUARD );
		expect( fs.readFileSync( path.join( dir, 'build.php' ), 'utf8' ) ).toBe(
			'<?php\n/** Doc. */\n'
		);
	} );
} );
