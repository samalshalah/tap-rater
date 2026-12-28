import type {Metadata} from 'next';
import Link from 'next/link';
import {ArrowRight, BookOpen, Check, FilePenLine, Send} from 'lucide-react';
import {PageHero,SectionHeader, SectionShell} from '@/components/storefront/section';
import {FaqList} from '@/components/storefront/faq-list';
import {JsonLd, faqJsonLd} from '@/lib/seo';
import {ReviewsLandingPurchase} from '@/components/account/reviews-landing-purchase';
import styles from './reviews-landing.module.css';
import {ProductFamilyImage} from '@/components/storefront/product-family-image';

const faqs=[
 {question:'How are my reviews answered?',answer:'Automatic replies are on by default when you set up: every 4–5-star review gets a reply that Tap Rater posts to Google for you, about 2 hours after the review arrives. You can turn this off anytime. Turn on 1–3-star drafts and Tap Rater writes a reply that waits for you: edit it if you like, then submit it to Google in one click. 1–3-star replies are never posted without your approval.'},
 {question:'What is the Knowledge Center?',answer:'It is where Tap Rater keeps what it knows about your business. It brings in your details from Google, and you add your policies, team details, a public contact for complaints and your preferred reply tone. Replies use it so they sound like you and stay accurate. 1–3-star drafts start after you approve your Knowledge Center information.'},
 {question:'What do I need to connect my business?',answer:'You need a Google account that owns or manages the Google Business Profile. Find your business and connect that Google account to see your unanswered-review breakdown before payment. Your selected location and connection are saved for setup after account activation. You keep ownership of your profile.'},
 {question:'I already have Reviews access. Should I buy again?',answer:'No. Sign in to your existing Tap Rater account to use your Reviews workspace or check Subscription management. If the location is already connected to another Tap Rater workspace, contact support before purchasing. A location cannot be connected to two workspaces.'},
 {question:'What does the monthly allowance include?',answer:'Each subscribed location includes 1,000 reply drafts per month. You can edit and save drafts before deciding whether to use them. AI drafting requires your opt-in; check every draft for accuracy and tone.'},
 {question:'Do I need to buy a Tap Rater stand?',answer:'No. Google Reviews is a standalone subscription. A physical NFC or QR stand is a separate, optional purchase for helping customers open your review page. Your stand checkout is separate from this service.'},
 {question:'Can I cancel my subscription?',answer:'Yes. Cancel future renewals in Subscription management. The subscription renews monthly until canceled, and access continues through the paid period. Final pricing and any applicable tax are shown before payment.'},
 {question:'Does this include Google Growth?',answer:'No. Google Growth, profile optimization, and ranking scans are not included. This package focuses on importing reviews and replying to them.'}
];
export const metadata:Metadata={title:'Google Reviews Management',description:'Tap Rater posts replies to your 4–5★ Google reviews and drafts 1–3★ replies for your approval, using your Knowledge Center. $29 per location per month.',alternates:{canonical:'/google-reviews'},openGraph:{title:'Google Reviews, in your own words | Tap Rater',description:'4–5★ replies posted for you. 1–3★ replies drafted for your approval.',url:'/google-reviews',type:'website',images:[{url:'/product-families/google-reviews-w960.webp',alt:'Tap Rater reviews dashboard with example insights'}]}};

export const dynamic='force-dynamic';
export default async function GoogleReviewsLanding({searchParams}:{searchParams?:Promise<{checkout?:string}>}){const params=await searchParams;return <main className="tr-public-shell text-ink">
 <JsonLd data={faqJsonLd(faqs)}/>
 <PageHero tall eyebrow="Tap Rater products" title="Google Reviews Management" body="Review insights and replies: 4–5★ posted for you, 1–3★ drafted for your approval." price="$29/location per month" media={<ProductFamilyImage name="google-reviews" alt="Tap Rater reviews dashboard with example review insights and performance"/>} cta={{href:"#plan",label:"Get started"}}/>
 <ReviewsLandingPurchase cancelled={params?.checkout==='cancelled'}/>
 <div className={`tr-container ${styles.promiseStrip}`}><span><Check size={17} aria-hidden="true"/>4–5★ replies posted for you</span><span><Check size={17} aria-hidden="true"/>1–3★ replies wait for your approval</span></div>

 <SectionShell><div className="tr-container"><SectionHeader eyebrow="Reviews, made simpler" title="How your reviews get answered."/>
 <div className={styles.features}>{[
  {icon:Send,title:'4–5★: replied for you',body:'Every 4–5-star review gets a personal reply, posted to Google about 2 hours after it arrives. On by default; turn it off anytime.'},
  {icon:FilePenLine,title:'1–3★: drafted for your approval',body:'Turn on 1–3-star drafts and Tap Rater writes a reply that answers what the customer said. Edit it, then submit it in one click.'},
  {icon:BookOpen,title:'Knowledge Center',body:'Your Google details, policies and reply tone in one place, so every reply sounds like you and stays accurate.'}
 ].map(({icon:Icon,title,body})=><article className={styles.feature} key={title}><span className={styles.icon}><Icon size={24} strokeWidth={1.5} aria-hidden="true"/></span><h3>{title}</h3><p>{body}</p></article>)}</div>
 </div></SectionShell>

 <SectionShell tone="soft" id="how-it-works"><div className="tr-container"><SectionHeader eyebrow="How it works" title="Connect. Review. Respond."/>
 <ol className={styles.steps}>{[
  ['Find and connect','Find your business, then connect the Google account that manages it. No payment is needed to see your review snapshot.'],
  ['See your reviews, then subscribe','See unanswered reviews by star rating. Add your details and pay when you’re ready. We’ll save your business for account setup.'],
  ['Set up, then relax','Approve your Knowledge Center and choose your reply settings. 4–5-star replies post for you; 1–3-star drafts wait for your approval.']
 ].map(([title,body],i)=><li key={title}><span className={styles.stepNumber}>0{i+1}</span><h3>{title}</h3><p>{body}</p></li>)}</ol>
 <p className={styles.existing}>Already using Tap Rater Reviews? <Link href="/account/reviews">Open your workspace <ArrowRight size={15} aria-hidden="true"/></Link></p>
 </div></SectionShell>

 <SectionShell tone="soft"><div className="tr-container"><SectionHeader align="center" eyebrow="Before you begin" title="A few things worth knowing."/><FaqList faqs={faqs}/></div></SectionShell>
 <SectionShell spacing="compact"><div className={`tr-container ${styles.closing}`}><div><h2>Make room for thoughtful replies.</h2><p>Start with your reviews. Finish with your own words.</p></div><Link href="#plan" className="tr-button-primary">Get started <ArrowRight size={17} aria-hidden="true"/></Link></div></SectionShell>
 </main>}
