/**
 * The shop, reached from "Your site", or from the sidebar in the Selling
 * workspace.
 *
 * What visitors see is worked on here: the products, and how the shop's pages
 * look. What they don't, like orders and payments, is run from WP Admin, so
 * those rows open it in a new tab rather than copying its screens.
 */

/**
 * Internal dependencies
 */
import ScreenLinks from '../../screen-links';
import SitePreviewCanvas from '../static/site-preview';
import { ShopPage } from './heading';
import { PRODUCTS_PATH, SHOP_PAGES_PATH, getShop } from './shop';
import {
	Link,
	Stack,
	Text,
	__,
	paymentIcon,
	percentIcon,
	receiptIcon,
	shippingIcon,
	storeIcon,
	tagIcon,
} from '../../wordpress-packages';

function getAdminLinks() {
	const { adminUrls, can } = getShop();

	return [
		can.editOrders && {
			description: __( 'See new orders and mark them as sent.', 'easel' ),
			href: adminUrls.orders,
			icon: receiptIcon,
			title: __( 'Orders', 'easel' ),
		},
		can.manageShop && {
			description: __( 'Choose how customers pay you.', 'easel' ),
			href: adminUrls.payments,
			icon: paymentIcon,
			title: __( 'Payments', 'easel' ),
		},
		can.manageShop && {
			description: __( 'Where you deliver, and what it costs.', 'easel' ),
			href: adminUrls.shipping,
			icon: shippingIcon,
			title: __( 'Shipping', 'easel' ),
		},
		can.manageShop && {
			description: __( 'Whether to add tax to your prices.', 'easel' ),
			href: adminUrls.tax,
			icon: percentIcon,
			title: __( 'Tax', 'easel' ),
		},
	].filter( ( link ) => link?.href );
}

export function ShopStage() {
	const { adminUrls, can } = getShop();
	const adminLinks = getAdminLinks();

	return (
		<ShopPage
			description={ __(
				'What you sell, and how your shop looks.',
				'easel'
			) }
			hasPadding={ false }
		>
			{ /* Laid out as Home is, as it too is a list of places to go. */ }
			<div className="easel-editor-stage easel-site-hub">
				<ScreenLinks
					label={ __( 'Your shop on your site', 'easel' ) }
					links={ [
						can.editProducts && {
							description: __(
								'Add what you sell, with photos and prices.',
								'easel'
							),
							icon: tagIcon,
							title: __( 'Products', 'easel' ),
							to: PRODUCTS_PATH,
						},
						{
							description: __(
								'How your shop, product, cart and checkout pages look.',
								'easel'
							),
							icon: storeIcon,
							title: __( 'Shop pages', 'easel' ),
							to: SHOP_PAGES_PATH,
						},
					].filter( Boolean ) }
				/>
				{ !! adminLinks.length && (
					<Stack direction="column" gap="sm">
						<Stack direction="column" gap="xs">
							<Text render={ <h2 /> } variant="heading-sm">
								{ __( 'Run your shop', 'easel' ) }
							</Text>
							<Text
								className="routes-styles__muted"
								variant="body-sm"
							>
								{ __(
									'Visitors never see these, so they open in WP Admin.',
									'easel'
								) }
							</Text>
						</Stack>
						<ScreenLinks
							label={ __( 'Run your shop in WP Admin', 'easel' ) }
							links={ adminLinks }
						/>
						{ can.manageShop && adminUrls.settings && (
							<Text variant="body-sm">
								<Link href={ adminUrls.settings } openInNewTab>
									{ __( 'All shop settings', 'easel' ) }
								</Link>
							</Text>
						) }
					</Stack>
				) }
			</div>
		</ShopPage>
	);
}

export function ShopCanvas() {
	return <SitePreviewCanvas url={ getShop().pages.shop || undefined } />;
}
