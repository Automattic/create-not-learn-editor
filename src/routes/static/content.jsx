/**
 * Internal dependencies
 */
import { withCanvasRecovery } from '../../canvas-recovery';
import { withScreenKey } from '../../screen-key';
import { withUiTheme } from '../../theme';
import { getCurrentEditorPath, getStaticScreen } from './screens';
import { SiteIdentityCanvas, SiteIdentityStage } from './identity';
import { ColorsStage, DesignStage, FontsStage, StylesCanvas } from './styles';
import { TemplatePartsStage } from './template-parts';
import { PatternsStage } from './patterns';
import { MediaStage } from './media';

function Stage() {
	if ( getCurrentEditorPath() === '/media' ) {
		return <MediaStage />;
	}

	if ( getCurrentEditorPath() === '/patterns' ) {
		return <PatternsStage />;
	}

	if ( getCurrentEditorPath() === '/template-parts' ) {
		return <TemplatePartsStage />;
	}

	if ( getCurrentEditorPath() === '/design' ) {
		return <DesignStage />;
	}

	if ( getCurrentEditorPath() === '/design/colors' ) {
		return <ColorsStage />;
	}

	if ( getCurrentEditorPath() === '/design/fonts' ) {
		return <FontsStage />;
	}

	if ( getCurrentEditorPath() === '/design/identity' ) {
		return <SiteIdentityStage />;
	}

	const screen = getStaticScreen();

	return (
		<div className="easel-editor-stage">
			<div className="easel-editor-stage__header">
				<span aria-hidden className={ `dashicons ${ screen.icon }` } />
				<div>
					<h1>{ screen.title }</h1>
					<p>{ screen.description }</p>
				</div>
			</div>
		</div>
	);
}

// The Advanced lists and Media have no canvas; see `route.js`.
function Canvas() {
	if (
		getCurrentEditorPath() === '/design' ||
		getCurrentEditorPath() === '/design/colors' ||
		getCurrentEditorPath() === '/design/fonts'
	) {
		return <StylesCanvas />;
	}

	if ( getCurrentEditorPath() === '/design/identity' ) {
		return <SiteIdentityCanvas />;
	}

	const screen = getStaticScreen();

	return (
		<section className="easel-editor-canvas">
			<header className="easel-editor-canvas__toolbar">
				<div>
					<div className="easel-editor-canvas__label">
						{ screen.title }
					</div>
					<div className="easel-editor-canvas__status">
						{ screen.section }
					</div>
				</div>
			</header>
			<div className="easel-editor-canvas__frame-wrap">
				<div className="easel-editor-canvas-placeholder">
					<span
						aria-hidden
						className={ `easel-editor-canvas-placeholder__icon dashicons ${ screen.icon }` }
					/>
					<h2 className="easel-editor-canvas-placeholder__title">
						{ screen.title }
					</h2>
					<p className="easel-editor-canvas-placeholder__description">
						{ screen.description }
					</p>
					<div className="easel-editor-canvas-placeholder__meta">
						{ screen.status }
					</div>
				</div>
			</div>
		</section>
	);
}

export const stage = withUiTheme( Stage );
export const canvas = withScreenKey(
	withCanvasRecovery( withUiTheme( Canvas ) )
);
