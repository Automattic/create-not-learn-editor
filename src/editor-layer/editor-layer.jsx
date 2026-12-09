/**
 * WordPress dependencies
 */
import { store as blockEditorStore } from '@wordpress/block-editor';
import { dispatch, useSelect } from '@wordpress/data';
import { useEffect } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { store as noticesStore } from '@wordpress/notices';

/**
 * Internal dependencies
 */
import { useDeferred } from '../app-init-deferred';
import { hasSections } from '../sections';
import { MODE_BROWSE, MODE_EDIT, useCanvasMode } from '../site-canvas/mode';
import { useRequestedBlockSelection } from './block-request';
import { useIsEditCanvas } from './canvas-mode';
import { useDistractionFreeEntry } from './distraction-free';
import { useDragFromAnywhere } from './drag-from-anywhere';
import { useListViewOpenGuard } from './list-view-default';
import {
	closeSectionPicker,
	useSectionPickerRequest,
} from './section-picker-request';
import { useSectionWording } from './section-wording';
import { EDITOR_STORE, useForcedBlockEditorSettings } from './settings-guard';
import { useStartPatternsGate } from './start-patterns';
import {
	WritingStatus,
	usePostKindFocus,
	useUntitledWording,
	useWritingWording,
} from './writing-aids';
import { getActiveWorkspace } from '../workspaces/presets';

/**
 * Block editor settings forced while the edit canvas is on screen, such as
 * `{ templateLock: 'contentOnly' }`. Empty forces nothing and costs nothing.
 */
const FORCED_BLOCK_EDITOR_SETTINGS = {};

const NOT_EDITING = {};

/*
 * The section picker comes from the app-init-deferred module, which has
 * normally loaded by the time anyone asks for it. Should it not load, the
 * request is dropped, so asking again tries again.
 */
function DeferredSectionPicker() {
	const { deferred, error } = useDeferred();

	useEffect( () => {
		if ( error ) {
			closeSectionPicker();
			dispatch( noticesStore ).createErrorNotice(
				__( 'The sections didn’t load. Try again.', 'easel' ),
				{ id: 'easel-editor-section-picker-error', type: 'snackbar' }
			);
		}
	}, [ error ] );

	return deferred ? <deferred.EditorSectionPicker /> : null;
}

/**
 * The section picker, while something has asked for it.
 *
 * @return {?Element} The picker.
 */
function SectionPickerWhenAsked() {
	const isAsked = !! useSectionPickerRequest();

	return isAsked ? <DeferredSectionPicker /> : null;
}

/**
 * The editor layer's composition root.
 *
 * Mounted once, outside boot's tree. The only UI it renders itself is the
 * section picker, opened from a section's options menu, or from Compose on the
 * site canvas, whose editor is open in Edit and Compose too. Otherwise, what it
 * owns is the editor state the layer's stylesheet keys off, published
 * as data attributes on its own element, the settings it forces, the
 * section wording core's pattern strings take while a page is open, and where
 * core's "Choose a pattern" modal may open (`start-patterns.js`). Custom
 * chrome is portalled from here into the editor's regions with
 * `usePortalHost`. Mount it only while `isEditCanvas` is true, so its hosts
 * are not watching for regions the rest of the time.
 *
 * @return {Element} The layer.
 */
export function EditorLayer() {
	const isEditCanvas = useIsEditCanvas();

	const { hasWritingAids, isSectioned, postType, selectedBlockName } =
		useSelect(
			( select ) => {
				if ( ! isEditCanvas ) {
					return NOT_EDITING;
				}

				const { getBlockName, getSelectedBlockClientId } =
					select( blockEditorStore );
				const editor = select( EDITOR_STORE );
				const currentType = editor?.getCurrentPostType();

				return {
					hasWritingAids: getActiveWorkspace( select ).writingAids,
					isSectioned: hasSections(
						select,
						currentType,
						editor?.getCurrentPostId()
					),
					postType: currentType,
					selectedBlockName: getBlockName(
						getSelectedBlockClientId()
					),
				};
			},
			[ isEditCanvas ]
		);
	// Writing a post, in a workspace for writers.
	const isWriting = hasWritingAids && postType === 'post';

	useForcedBlockEditorSettings(
		isEditCanvas ? FORCED_BLOCK_EDITOR_SETTINGS : null
	);
	useDistractionFreeEntry( isEditCanvas );
	useListViewOpenGuard();
	const canvasMode = useCanvasMode();
	// A page is edited in place, without the full-screen canvas.
	useDragFromAnywhere( isEditCanvas || canvasMode === MODE_EDIT );
	useRequestedBlockSelection( isEditCanvas );
	useSectionWording( isSectioned );
	useWritingWording( isWriting );
	useUntitledWording( isWriting );
	usePostKindFocus( isWriting );
	const canStartFromPattern = useStartPatternsGate( isEditCanvas );

	const canPickSections = isEditCanvas || canvasMode !== MODE_BROWSE;

	// A picker asked for in one editor doesn't outlive it.
	useEffect( () => {
		if ( ! canPickSections ) {
			closeSectionPicker();
		}
	}, [ canPickSections ] );

	return (
		<>
			<div
				className="easel-editor-layer"
				data-has-sections={ isSectioned || undefined }
				data-post-type={ postType || undefined }
				data-selected-block={ selectedBlockName || undefined }
				data-start-patterns={
					canStartFromPattern ? 'allowed' : undefined
				}
			/>
			{ canPickSections && <SectionPickerWhenAsked /> }
			{ isWriting && <WritingStatus /> }
		</>
	);
}
