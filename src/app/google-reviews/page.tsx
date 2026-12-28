import type {Metadata} from 'next';
import Link from 'next/link';
import {ArrowRight, Check, Download, FilePenLine, Send} from 'lucide-react';
import {PageHero,SectionHeader, SectionShell} from '@/components/storefront/section';
import {FaqList} from '@/components/storefront/faq-list';
import {JsonLd, faqJsonLd} from '@/lib/seo';
import {ReviewsLandingPurchase} from '@/components/account/reviews-landing-purchase';
import styles from './reviews-landing.module.css';
import {ProductFamilyImage} from '@/components/storefront/product-family-image';

const faqs=[
 {question:'How do I use my reply drafts?',answer:'Import your reviews, prepare a reply draft, and edit it to match your business. When it is ready, submit it to Google in one click. You can also turn on autopilot for 4–5-star reviews. 1–3-star replies always wait for you.'},
 {question:'What do I need to connect my business?',answer:'You need a Google account that owns or manages the Google Business Profile. Find your business and connect that Google account to see your unanswered-review breakdown before payment. Your selected location and connection are saved for setup after account activation. You keep ownership of your profile.'},
 {question:'I already have Reviews access. Should I buy again?',answer:'No. Sign in to your existing Tap Rater account to use your Reviews workspace or check Subscription management. If the location is already connected to another Tap Rater workspace, contact support before purchasing. A location cannot be connected to two workspaces.'},
 {question:'What does the monthly allowance include?',answer:'Each subscribed location includes 1,000 reply drafts per month. You can edit and save drafts before deciding whether to use them. AI drafting requires your opt-in; check every draft for accuracy and tone.'},
 {question:'Do I need to buy a Tap Rater stand?',answer:'No. Google Reviews is a standalone subscription. A physical NFC or QR stand is a separate, optional purchase for helping customers open your review page. Your stand checkout is separate from this service.'},
 {question:'Can I cancel my subscription?',answer:'Yes. Cancel future renewals in Subscription management. The subscription renews monthly until canceled, and access continues through the paid period. Final pricing and any applicable tax are shown before payment.'},
 {question:'Does this include Google Growth?',answer:'No. Google Growth, profile optimization, and ranking scans are not included. This package focuses on importing reviews and replying to them.'}
];
export const metadata:Metadata={title:'Google Reviews Management',description:'Bring your Google reviews into one workspace. Approve a reply and Tap Rater posts it to Google, or turn on automatic replies for 4–5★ reviews. $29 per location per month.',alternates:{canonical:'/google-reviews'},openGraph:{title:'Google Reviews, in your own words | Tap Rater',description:'Import reviews. Approve replies. Tap Rater posts them to Google.',url:'/google-reviews',type:'website',images:[{url:'/product-families/google-reviews-w960.webp',alt:'Tap Rater reviews dashboard with example insights'}]}};

export const dynamic='force-dynamic';
export default async function GoogleReviewsLanding({searchParams}:{searchParams?:Promise<{checkout?:string}>}){const params=await searchParams;return <main className="tr-public-shell text-ink">
 <JsonLd data={faqJsonLd(faqs)}/>
 <PageHero tall eyebrow="Tap Rater products" title="Google Reviews Management" body="Review insights and reply drafts, posted to Google when you approve them." price="$29/location per month" media={<ProductFamilyImage name="google-reviews" alt="Tap Rater reviews dashboard with example review insights and performance"/>} cta={{href:"#plan",label:"Get started"}}/>
 <ReviewsLandingPurchase cancelled={params?.checkout==='cancelled'}/>
 <div className={`tr-container ${styles.promiseStrip}`}><span><Check size={17} aria-hidden="true"/>You keep the final word</span><span><Check size={17} aria-hidden="true"/>You choose what posts</span></div>

 <SectionShell><div className="tr-container"><SectionHeader eyebrow="Reviews, made simpler" title="Insights. Replies. Your voice."/>
 <div className={styles.features}>{[
  {icon:Download,title:'Review insights',body:'See ratings, feedback and review trends together.'},
  {icon:FilePenLine,title:'Professional reply drafts',body:'Prepare a thoughtful response to any rating. Edit before you share.'},
  {icon:Send,title:'You choose what posts',body:'Submit replies to Google in one click, or turn on 4–5-star autopilot.'}
 ].map(({icon:Icon,title,body})=><article className={styles.feature} key={title}><span className={styles.icon}><Icon size={24} strokeWidth={1.5} aria-hidden="true"/></span><h3>{title}</h3><p>{body}</p></article>)}</div>
 </div></SectionShell>

 <SectionShell tone="soft" id="how-it-works"><div className="tr-container"><SectionHeader eyebrow="How it works" title="Connect. Review. Respond."/>
 <ol className={styles.steps}>{[
  ['Find and connect','Find your business, then connect the Google account that manages it. No payment is needed to see your review snapshot.'],
  ['See your reviews, then subscribe','See unanswered reviews by star rating. Add your details and pay when you’re ready. We’ll save your business for account setup.'],
  ['Draft, edit, decide','Set your reply preferences, prepare drafts, and make them your own. Submit them to Google in one click when you’re ready.']
 ].map(([title,body],i)=><li key={title}><span className={styles.stepNumber}>0{i+1}</span><h3>{title}</h3><p>{body}</p></li>)}</ol>
 <p className={styles.existing}>Already using Tap Rater Reviews? <Link href="/account/reviews">Open your workspace <ArrowRight size={15} aria-hidden="true"/></Link></p>
 </div></SectionShell>

 <SectionShell tone="soft"><div className="tr-container"><SectionHeader align="center" eyebrow="Before you begin" title="A few things worth knowing."/><FaqList faqs={faqs}/></div></SectionShell>
 <SectionShell spacing="compact"><div className={`tr-container ${styles.closing}`}><div><h2>Make room for thoughtful replies.</h2><p>Start with your reviews. Finish with your own words.</p></div><Link href="#plan" className="tr-button-primary">Get started <ArrowRight size={17} aria-hidden="true"/></Link></div></SectionShell>
 </main>}
