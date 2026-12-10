=== Easel ===
Contributors: automattic, get_dave, scruffian
Tags: site editor, full site editing, block editor, editor, gutenberg
Requires at least: 7.0
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 0.10.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Create, not learn. An experimental site editor that's easier for people who have never used WordPress before.

== Description ==

Easel reimagines the Site Editor around what people want to do, not how WordPress works. Someone who has never used WordPress should be able to set up their site without needing any help.

It looks like WordPress and behaves like WordPress, because it's built from the same packages and APIs as the editor in Core. It's a place to try bigger ideas than Core can take on today and test them with real people, so the ones that work can be proposed back to Core.

* Edit the homepage, the header and the footer from Home.
* Build pages from sections, with Add section, rather than block by block.
* Manage menus as menus, in a familiar tree.
* See every change before you save it, and what it will affect.
* Pick a workspace suited to what you're doing, such as Writing, Builder or Selling.

Templates, patterns and the other system-level tools are still there, under Advanced.

Easel opens from Appearance > Easel. It doesn't change your site when it loads, and your site keeps working as before if you deactivate it.

= Experimental =

Easel changes often. It is built on the Gutenberg plugin and uses some of its private APIs, so a Gutenberg update can break it until Easel catches up. Try it on a test site first.

= Source code and contributing =

The plugin ships built JavaScript and CSS. The source, and how to build it, is on GitHub at [github.com/Automattic/easel](https://github.com/Automattic/easel). Issues and pull requests are welcome there.

= Third-party resources =

* [EB Garamond](https://github.com/octaviopardo/EBGaramond12), by the EB Garamond Project Authors, is bundled in `assets/fonts/` under the [SIL Open Font License 1.1](https://openfontlicense.org/). The licence is in `assets/fonts/eb-garamond/OFL.txt`.
* Part of the block editor's List View is adapted from the [Gutenberg plugin](https://github.com/WordPress/gutenberg), GPLv2 or later.

== Installation ==

1. Install and activate the [Gutenberg plugin](https://wordpress.org/plugins/gutenberg/), version 24.0.0 or newer.
2. Install and activate Easel.
3. Go to Appearance > Easel.

== Frequently Asked Questions ==

= Why does it need the Gutenberg plugin? =

Easel is built on the editor packages the Gutenberg plugin ships, which are newer than the ones in WordPress itself.

= Does it replace the Site Editor? =

No. The Site Editor is still at Appearance > Editor, and Easel never changes your site unless you save a change.

= Does it send data anywhere? =

No. Easel doesn't contact any external services.

== Screenshots ==

1. The Easel editor, with the Create your site checklist beside a live preview of the site.

== Changelog ==

= 0.10.0 =
* Only pages made in Easel get its Blank layout. Pages made in the block editor or anywhere else keep the theme's default.
* Deleting Easel removes the unsaved preview changes and editor preferences it kept for each person.

= 0.9.0 =
* Tested with WordPress 7.2.
* Open block settings beside the block in the site canvas.
* Keep the page being edited in its own edit session, and save or discard only that session from the unsaved-changes dialog.
* Send preview changes again when the site may have forgotten them.
* Opening the editor with core's "Always open List View" preference no longer opens the document panel too.
* Ready for WordPress.org: a readme, the GPLv2 licence, a smaller plugin zip and fixes for what Plugin Check flags.

= 0.8.0 =
* Renamed from Create Not Learn to Easel.
* Load the editor on Gutenberg 24.5.
* Keep a hint open through a quick click outside it.

Earlier releases are listed on [GitHub](https://github.com/Automattic/easel/releases).
