<?php
/**
 * Styling injected into the block editor canvas iframe.
 *
 * @package Easel
 */

defined( 'ABSPATH' ) || exit;

/**
 * Register hooks that style the block editor canvas.
 */
function easel_editor_register_block_canvas_style_hooks() {
	add_filter( 'block_editor_settings_all', 'easel_editor_add_block_hover_label_style' );
	add_filter( 'block_editor_settings_all', 'easel_editor_add_change_flash_style' );
}

/**
 * Add the style for a change flashed on the canvas to the editor settings.
 *
 * @param array $settings Editor settings.
 * @return array Filtered editor settings.
 */
function easel_editor_add_change_flash_style( $settings ) {
	if ( ! isset( $settings['styles'] ) || ! is_array( $settings['styles'] ) ) {
		$settings['styles'] = array();
	}

	$settings['styles'][] = array(
		'css' => easel_editor_get_change_flash_css(),
	);

	return $settings;
}

/**
 * Get the CSS that shows a change an agent made: a tint that fades away, in
 * the agent's own orange, with a badge saying who changed it.
 *
 * A block flashed to show a change is marked with `data-easel-change`, holding
 * the badge's words (see `src/webmcp/flash.js`). This draws the outline core
 * draws around a highlighted block, in orange, tints the block, and shows
 * the words in the badge the hover label draws
 * (`easel_editor_get_block_hover_label_css()`), at the block's right, then
 * fades them out over `--easel-change-duration`. It is drawn here rather than
 * with core's `flashBlock`, which highlights one block at a time, so a batch
 * of changes can show all at once.
 *
 * The orange is the agent's alone, so a change it made never looks like the
 * person's own selection. It is dark enough for the badge's small white words.
 *
 * @return string CSS.
 */
function easel_editor_get_change_flash_css() {
	return '
		:root {
			--easel-agent-color: #c2410c;
		}

		@keyframes easel-change-flash {
			0%, 35% {
				opacity: 1;
			}

			100% {
				opacity: 0;
			}
		}

		.block-editor-block-list__block[data-easel-change]::after {
			content: "";
			position: absolute;
			inset: 0;
			z-index: 1;
			pointer-events: none;
			outline: calc(var(--wp-admin-border-width-focus, 2px) / var(--wp-block-editor-iframe-zoom-out-scale, 1)) solid var(--easel-agent-color);
			outline-offset: calc(-1 * var(--wp-admin-border-width-focus, 2px) / var(--wp-block-editor-iframe-zoom-out-scale, 1));
			background-color: color-mix(in srgb, var(--easel-agent-color) 14%, transparent);
			animation: easel-change-flash var(--easel-change-duration, 3s) ease-out forwards;
		}

		/*
		 * The badge wins over the hover label, which would otherwise name the
		 * block under the pointer, and takes its place even while the pointer
		 * is on the block. It sits at the right, clear of the hover
		 * label and of the tab the section layer puts at the left of a
		 * picked section.
		 */
		.block-editor-block-list__block[data-easel-change]::before {
			content: attr(data-easel-change) !important;
			left: auto !important;
			right: 0 !important;
			background: var(--easel-agent-color) !important;
			animation: easel-change-flash var(--easel-change-duration, 3s) ease-out forwards;
		}

		.is-root-container > .block-editor-block-list__block[data-easel-change]:first-child::before {
			transform: none;
		}

		@media (prefers-reduced-motion: reduce) {
			.block-editor-block-list__block[data-easel-change]::after,
			.block-editor-block-list__block[data-easel-change]::before {
				animation: none;
			}
		}
	';
}

/**
 * Add the block name label style to the resolved editor settings.
 *
 * The canvas renders in an iframe populated from these settings (fetched via
 * the wp-block-editor/v1/assets REST route), so styles enqueued on the admin
 * page never reach it. Adding to `styles` here is the supported way to style
 * canvas-only elements such as the block wrapper's `data-title` attribute.
 *
 * @param array $settings Editor settings.
 * @return array Filtered editor settings.
 */
function easel_editor_add_block_hover_label_style( $settings ) {
	if ( ! isset( $settings['styles'] ) || ! is_array( $settings['styles'] ) ) {
		$settings['styles'] = array();
	}

	$settings['styles'][] = array(
		'css' => easel_editor_get_block_hover_label_css(),
	);

	return $settings;
}

/**
 * Get the CSS that shows a block's name in a small label on hover, for as long
 * as no block is selected.
 *
 * Relies on the `data-title` attribute Gutenberg already renders on every
 * block wrapper (the block type's human-readable title), so no JavaScript is
 * needed to source the name.
 *
 * @return string CSS.
 */
function easel_editor_get_block_hover_label_css() {
	return '
		.block-editor-block-list__block {
			position: relative;
		}

		/*
		 * Labels are an aid to finding your way around a page nothing has been
		 * picked out of yet. Once a block is selected the toolbar names it and
		 * the outline marks it, so every label goes, not only the one on the
		 * selected block: a name floating over whatever the pointer passes on
		 * the way to the toolbar only competes with the selection.
		 *
		 * A change an agent made shows its badge in the same place, in this
		 * look, whether or not a block is selected. See
		 * `easel_editor_get_change_flash_css()`.
		 */
		.is-root-container:not(:has(.block-editor-block-list__block:is(.is-selected, .is-multi-selected)))
			.block-editor-block-list__block:hover:not(:has(.block-editor-block-list__block:hover))::before,
		.block-editor-block-list__block[data-easel-change]::before {
			content: attr(data-title);
			position: absolute;
			top: 0;
			left: 0;
			transform: translateY(-100%);
			z-index: 1;
			padding: 2px 6px;
			background: var(--wp-admin-theme-color, #007cba);
			color: #fff;
			font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, sans-serif;
			font-size: 11px;
			font-weight: 500;
			line-height: 1.6;
			letter-spacing: 0.2px;
			text-transform: uppercase;
			white-space: nowrap;
			pointer-events: none;
		}

		/*
		 * Template parts and synced patterns are shared across the site rather
		 * than owned by the page being edited, so their label takes the colour
		 * the editor already uses to mark them, matching the outline core draws
		 * around the same two blocks.
		 */
		.is-root-container:not(:has(.block-editor-block-list__block:is(.is-selected, .is-multi-selected)))
			.block-editor-block-list__block.wp-block-template-part:hover:not(:has(.block-editor-block-list__block:hover))::before,
		.is-root-container:not(:has(.block-editor-block-list__block:is(.is-selected, .is-multi-selected)))
			.block-editor-block-list__block.is-reusable:hover:not(:has(.block-editor-block-list__block:hover))::before {
			background: var(--wp-block-synced-color, #7a00df);
		}

		/*
		 * The topmost block has nothing above it to hold the label, so it would
		 * be drawn outside the canvas and clipped. That one sits just inside
		 * the block instead.
		 */
		.is-root-container:not(:has(.block-editor-block-list__block:is(.is-selected, .is-multi-selected)))
			> .block-editor-block-list__block:first-child:hover:not(:has(.block-editor-block-list__block:hover))::before {
			transform: none;
		}
	';
}
