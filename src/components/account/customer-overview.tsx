import Link from 'next/link';
import { NeedsInbox } from './needs-you';
import { countMultiLinkPages, countPaidStandQuantity, type CustomerPortalData } from '@/lib/customer-portal';
import { reviewPerformancePath } from '@/lib/customer-navigation';
import type { getCustomerReviewSubscription } from '@/lib/customer-review-subscription';
import { formatOrderReference } from '@/lib/order-reference';
import { date, statusText, subscriptionStatus } from './billing-display';
import type { Snapshot } from './local-dashboard-types';
import { WorkspaceMetrics, WorkspacePageHeader } from './workspace-ui';

type Props = {
  portal: CustomerPortalData;
  reviewsEnabled: boolean;
  reviews: Snapshot | null;
  reviewSubscription?: Awaited<ReturnType<typeof getCustomerReviewSubscription>>;
  multiLinkEnabled: boolean;
};

const number = new Intl.NumberFormat('en-US');
const inactiveReviewPlans = new Set(['canceled', 'cancelled', 'incomplete_expired', 'checkout']);

export function CustomerOverview({ portal, reviewsEnabled, reviews, reviewSubscription, multiLinkEnabled }: Props) {
  const paidStands = countPaidStandQuantity(portal.orders);
  const complimentaryStands = portal.orders.reduce((count, order) =>
    order.paymentStatus === 'complimentary' ? count + order.itemCount : count, 0);
  const multiLinkPages = countMultiLinkPages(portal.subscriptions);
  const latestOrder = portal.orders[0];
  const pendingSetup = portal.stands.some(stand => stand.multiLinkSetupPending);
  const proofCount = new Set(portal.stands.filter(stand => stand.proofReviewAvailable)
    .map(stand => `${stand.orderId}:${stand.lineItemIndex}`)).size;
  const paymentCount = portal.orders.filter(order => order.paymentStatus === 'manual_unpaid').length;

  const locations = reviews?.locations ?? [];
  const connected = locations.filter(location => location.connected).length;
  const connectionIssues = locations.length - connected;
  const importIssues = locations.filter(location => location.connected && location.last_error).length;
  const draftingIssues = locations.filter(location => location.connected && location.draft_error).length;
  const replyDrafts = locations.reduce((count, location) => count + Number(location.active_draft_count || 0), 0);
  const reviewCount = locations.reduce((count, location) => count + Number(location.review_count || 0), 0);
  const ratings = locations.reduce((total, location) => ({
    sum: total.sum + Number(location.rating_summary?.sum || 0),
    count: total.count + Number(location.rating_summary?.count || 0)
  }), { sum: 0, count: 0 });

  const alerts = [
    proofCount > 0 && { title: `${proofCount} stand design ${proofCount === 1 ? 'proof' : 'proofs'} to review`, href: '/account/stands' },
    connectionIssues > 0 && { title: `${connectionIssues} Google ${connectionIssues === 1 ? 'location needs' : 'locations need'} a connection check`, href: '/account/locations' },
    importIssues > 0 && { title: `Review import needs attention at ${importIssues} ${importIssues === 1 ? 'location' : 'locations'}`, href: '/account/locations' },
    draftingIssues > 0 && { title: `Reply drafting is delayed at ${draftingIssues} ${draftingIssues === 1 ? 'location' : 'locations'}`, href: '/account/locations' },
    replyDrafts > 0 && { title: `${number.format(replyDrafts)} ${replyDrafts === 1 ? 'reply is' : 'replies are'} waiting for your approval`, href: '/account/reviews' },
    pendingSetup && { title: 'Multi-Link setup is pending', href: '/account/stands' },
    paymentCount > 0 && { title: `${paymentCount} ${paymentCount === 1 ? 'order is' : 'orders are'} awaiting Tap Rater payment review`, href: '/account/orders' }
  ].filter(item => item !== false);

  const plan = reviewSubscription && !inactiveReviewPlans.has(reviewSubscription.status) ? reviewSubscription : null;
  const multiLinkStatuses = new Map<string, number>();
  const seenPages = new Set<string>();
  for (const subscription of portal.subscriptions) {
    const code = subscription.permanentCode.trim();
    if (!code || seenPages.has(code)) continue;
    seenPages.add(code);
    const state = subscriptionStatus(subscription);
    const label = state.toLowerCase() === 'expired' ? 'Expired'
      : state === 'RETIRED_INTERNAL' ? 'Archived'
      : statusText(state);
    multiLinkStatuses.set(label, (multiLinkStatuses.get(label) ?? 0) + 1);
  }

  const totalStands = paidStands + complimentaryStands;
  const average = ratings.count ? (ratings.sum / ratings.count).toFixed(1) : null;
  const metrics = [
    reviewsEnabled && reviews && { label: 'Average rating', value: average ?? '—', note: `${connected} of ${locations.length} locations connected` },
    reviewsEnabled && reviews && { label: 'Google reviews', value: number.format(reviewCount), note: 'Synced to Tap Rater' },
    reviewsEnabled && reviews && { label: 'Waiting for you', value: number.format(replyDrafts), note: 'Replies to approve' },
    (totalStands > 0 || portal.devices.length > 0) && { label: 'Stands', value: number.format(totalStands), note: complimentaryStands > 0 ? `${number.format(complimentaryStands)} complimentary` : 'Purchased' }
  ].filter(item => item !== false && item !== null && item !== undefined) as { label: string; value: string; note?: string }[];
  const services = [
    (reviewsEnabled || plan) && {
      name: 'Google Reviews',
      detail: plan ? `${plan.status === 'trialing' ? 'Trial' : statusText(plan.status)}${plan.locations > 0 ? ` · ${plan.locations} ${plan.locations === 1 ? 'location' : 'locations'}` : ''}${plan.cancel_at_period_end ? ' · Renewal canceled' : ''}`
        : reviewSubscription === undefined ? 'Active · Billing details unavailable' : 'Active · Managed by Tap Rater',
      links: [{ href: reviewPerformancePath, label: 'Performance' }, { href: '/account/packages', label: 'Subscription' }]
    },
    multiLinkPages > 0 && {
      name: 'Multi-Link pages',
      detail: `${number.format(multiLinkPages)} ${multiLinkPages === 1 ? 'page' : 'pages'}${Array.from(multiLinkStatuses, ([label, count]) => ` · ${number.format(count)} ${label.toLowerCase()}`).join('')}`,
      links: [{ href: '/account/multilink', label: multiLinkEnabled ? 'Manage' : 'History' }]
    },
    (portal.orders.length > 0 || portal.stands.length > 0 || portal.devices.length > 0 || !reviewsEnabled) && {
      name: 'Stands and orders',
      detail: latestOrder ? `Latest order ${formatOrderReference(latestOrder.reference)}${latestOrder.createdAt ? ` · ${date(latestOrder.createdAt)}` : ''} · ${statusText(latestOrder.paymentStatus || latestOrder.status)}`
        : portal.customer ? 'No purchased stands yet.' : 'Your products could not be loaded.',
      links: [...(portal.stands.length > 0 || portal.devices.length > 0 ? [{ href: '/account/stands', label: 'My Stands' }] : []), { href: '/account/orders', label: 'Orders' }]
    }
  ].filter(item => item !== false && item !== null && item !== undefined) as { name: string; detail: string; links: { href: string; label: string }[] }[];

  return (
    <section aria-label="Customer overview" className="tr-overview">
      <WorkspacePageHeader title="Overview" subtitle={reviewsEnabled ? 'Your account at a glance.' : alerts.length ? `${alerts.length} ${alerts.length === 1 ? 'thing needs' : 'things need'} your attention.` : 'Everything is up to date.'} />
      {metrics.length > 0 && <WorkspaceMetrics items={metrics} />}
      <section className="tr-overview-block" aria-labelledby="overview-attention">
        <h2 id="overview-attention">Needs your attention</h2>
        {alerts.length > 0 && <ul>{alerts.map(alert => <li key={alert.title}><span>{alert.title}</span><Link className="tr-button-ghost" href={alert.href}>Open</Link></li>)}</ul>}
        {/* Posts and profile suggestions waiting across locations join this list; review replies already have their own line above. */}
        {reviewsEnabled ? <NeedsInbox summary emptyText={alerts.length ? '' : !reviews || !portal.customer ? 'Some updates are unavailable right now.' : 'You’re all caught up.'} />
          : alerts.length === 0 && <p className="tr-overview-empty">{!portal.customer ? 'Some updates are unavailable right now.' : 'You’re all caught up.'}</p>}
      </section>
      {services.length > 0 && <section className="tr-overview-block" aria-labelledby="overview-services">
        <h2 id="overview-services">Your services</h2>
        <ul>{services.map(service => <li key={service.name}><span><strong>{service.name}</strong><small>{service.detail}</small></span><span className="tr-overview-links">{service.links.map(link => <Link key={link.href} className="tr-button-ghost" href={link.href}>{link.label}</Link>)}</span></li>)}</ul>
      </section>}
    </section>
  );
}
