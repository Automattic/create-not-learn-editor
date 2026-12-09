/**
 * Keeps the Easel preview frame on the site. See
 * `easel_editor_enqueue_preview_navigation_script()` in
 * `includes/preview-frame.php`.
 */
( function () {
	var previewParam = 'easel-editor-preview';
	// The editor session whose unsaved changes the preview shows,
	// carried from page to page. See `includes/preview-changes.php`.
	var changesParam = 'easel-editor-changes';
	var changesSession = new URL( window.location.href ).searchParams.get(
		changesParam
	);
	var externalLinkOriginalAttributes = new WeakMap();

	function getUrl( value ) {
		if ( ! value || value.charAt( 0 ) === '#' ) {
			return null;
		}

		try {
			return new URL( value, window.location.href );
		} catch ( error ) {
			return null;
		}
	}

	function isHttpUrl( url ) {
		return /^https?:$/.test( url.protocol );
	}

	function getPreviewUrl( value ) {
		var nextUrl = getUrl( value );

		if (
			! nextUrl ||
			! isHttpUrl( nextUrl ) ||
			nextUrl.origin !== window.location.origin
		) {
			return null;
		}

		nextUrl.searchParams.set( previewParam, '1' );

		if ( changesSession ) {
			nextUrl.searchParams.set( changesParam, changesSession );
		}

		return nextUrl.toString();
	}

	function setExternalLinkRel( link ) {
		var relTokens = new Set(
			( link.getAttribute( 'rel' ) || '' )
				.split( /\s+/ )
				.filter( Boolean )
		);

		relTokens.delete( 'opener' );
		relTokens.add( 'noopener' );
		relTokens.add( 'noreferrer' );
		link.setAttribute( 'rel', Array.from( relTokens ).join( ' ' ) );
	}

	function rewriteExternalLink( link ) {
		var nextUrl = getUrl( link.getAttribute( 'href' ) );

		if (
			! nextUrl ||
			! isHttpUrl( nextUrl ) ||
			nextUrl.origin === window.location.origin
		) {
			return false;
		}

		if ( ! externalLinkOriginalAttributes.has( link ) ) {
			externalLinkOriginalAttributes.set( link, {
				target: link.getAttribute( 'target' ),
				rel: link.getAttribute( 'rel' ),
			} );
		}

		link.setAttribute( 'target', '_blank' );
		setExternalLinkRel( link );

		return true;
	}

	function restoreLinkAttributes( link ) {
		var original = externalLinkOriginalAttributes.get( link );

		if ( ! original ) {
			return;
		}

		if ( original.target === null ) {
			link.removeAttribute( 'target' );
		} else {
			link.setAttribute( 'target', original.target );
		}

		if ( original.rel === null ) {
			link.removeAttribute( 'rel' );
		} else {
			link.setAttribute( 'rel', original.rel );
		}

		externalLinkOriginalAttributes.delete( link );
	}

	function rewriteLink( link ) {
		if ( rewriteExternalLink( link ) ) {
			return;
		}

		restoreLinkAttributes( link );

		var previewUrl = getPreviewUrl( link.getAttribute( 'href' ) );

		if ( previewUrl ) {
			link.setAttribute( 'href', previewUrl );
		}
	}

	function rewriteForm( form ) {
		var previewUrl = getPreviewUrl(
			form.getAttribute( 'action' ) || window.location.href
		);

		if ( previewUrl ) {
			form.setAttribute( 'action', previewUrl );
		}
	}

	function processNode( root ) {
		if ( ! ( root instanceof Element || root instanceof Document ) ) {
			return;
		}

		if ( root instanceof Element ) {
			if ( root.matches( 'a[href]' ) ) {
				rewriteLink( root );
			}

			if ( root.matches( 'form' ) ) {
				rewriteForm( root );
			}
		}

		root.querySelectorAll( 'a[href]' ).forEach( rewriteLink );
		root.querySelectorAll( 'form' ).forEach( rewriteForm );
	}

	processNode( document );

	document.addEventListener( 'click', function ( event ) {
		var link = event.target.closest && event.target.closest( 'a[href]' );

		if ( link ) {
			rewriteLink( link );
		}
	}, true );

	document.addEventListener( 'submit', function ( event ) {
		if ( event.target instanceof HTMLFormElement ) {
			rewriteForm( event.target );
		}
	}, true );

	new MutationObserver( function ( mutations ) {
		mutations.forEach( function ( mutation ) {
			mutation.addedNodes.forEach( processNode );
		} );
	} ).observe( document.documentElement, {
		childList: true,
		subtree: true,
	} );
} )();
