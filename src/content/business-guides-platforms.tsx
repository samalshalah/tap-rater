import Link from "next/link";
import type { GuideContent } from "./business-guides";

const yelpDontAsk = { href: "https://biz.yelp.com/support-center/Reviews/Best_Practices/Don-t-Ask-for-Reviews/en-US", label: "Yelp: Don’t ask for reviews" };
const yelpWithoutAsking = { href: "https://business.yelp.com/resources/articles/how-to-get-yelp-reviews-without-asking/", label: "Yelp: how to get Yelp reviews without asking" };
const yelpSolicitation = { href: "https://blog.yelp.com/news/businesses-not-work-review-solicitation-companies/", label: "Yelp: why not to work with review solicitation companies" };
const yelpNewPage = { href: "https://biz.yelp.com/support-center/article/How-to-Create-a-New-Business-Page", label: "Yelp: how to create a new business page" };
const yelpDosDonts = { href: "https://biz.yelp.com/support-center/Yelp_Business_Page/Getting_Started/The-DOs-and-DON-Ts-of-Yelp-for-Business-Owners/en-US", label: "Yelp: the DOs and DON’Ts of Yelp for business owners" };
const yelpClaim = { href: "https://business.yelp.com/resources/articles/ultimate-guide-to-claiming-your-yelp-page/", label: "Yelp: the simple steps to claiming your Yelp Page" };
const yelpClaimed = { href: "https://biz.yelp.com/support-center/Yelp_Business_Page/Getting_Started/What-is-a-claimed-business/en-US", label: "Yelp: what is a claimed business?" };
const fbRecommendations = { href: "https://www.facebook.com/help/548274415377576", label: "Meta: turn Recommendations on or off for your business Page" };
const fbScore = { href: "https://www.facebook.com/help/500762053364226", label: "Meta: how Page review count and recommendation score are determined" };
const fbUsername = { href: "https://www.facebook.com/help/121237621291199", label: "Meta: create a username for your Facebook Page" };
const taOwnerFaq = { href: "https://www.tripadvisor.com/Trust-l9ebaWaKhDeo.html", label: "Tripadvisor: FAQ for business owners" };
const taGuidelines = { href: "https://www.tripadvisor.com/Trust-lvBd3L1aU38Y.html", label: "Tripadvisor: review posting guidelines" };
const taStickers = { href: "https://www.tripadvisor.com/business/insights/boost-your-business-reputation-withfree-tripadvisor-stickers", label: "Tripadvisor: free stickers for your business" };
const tpGuidelines = { href: "https://corporate.trustpilot.com/legal/for-businesses/guidelines-for-businesses", label: "Trustpilot: guidelines for businesses" };
const tpFree = { href: "https://help.trustpilot.com/s/article/Getting-started-with-Trustpilot-s-Free-plan?language=en_US", label: "Trustpilot: getting started with the Free plan" };
const googlePolicy = { href: "https://support.google.com/contributionpolicy/answer/7400114", label: "Google Maps prohibited and restricted content policy" };

export const platformGuideContent: Record<string, GuideContent> = {
  "yelp-reviews-without-asking": {
    answer: "Yelp asks businesses not to request reviews, from customers, mailing lists, friends or family. Instead, make your Yelp page complete and accurate, reply to the reviews you get, and make it easy for customers to find you on Yelp with a “Find us on Yelp” sign or stand, without asking them to write anything.",
    sections: [
      { id: "why-not-ask", title: "Why Yelp asks you not to ask", content: <>
        <p>Yelp’s position is different from Google’s. Its <a href={yelpDontAsk.href}>business guidelines</a> say owners shouldn’t ask anyone to review the business. Yelp’s reasoning is that businesses tend to ask their happiest customers, which skews ratings.</p>
        <p>Yelp’s recommendation software looks for signs of solicited reviews. Reviews it doesn’t recommend are still viewable on a separate page, but they don’t count toward your star rating. Yelp has also said it <a href={yelpSolicitation.href}>lowers pages in its search results</a> when it sees signs of organized review requests through reputation companies, and it can show a public alert on a business page. Offering discounts, freebies or payment for reviews is prohibited outright.</p>
        <p>So asking can backfire: the reviews you get may not count, and your page could be harder to find.</p>
      </> },
      { id: "complete-page", title: "Make your Yelp page worth visiting", content: <>
        <p>People who find you on Yelp decide quickly. A claimed, complete page gives them a reason to visit, and visitors are the people who later write reviews on their own.</p>
        <ul>
          <li><strong>Claim the page</strong> so you can edit it and reply to reviewers. It’s free: see <Link href="/guides/claim-yelp-business-page">how to claim your Yelp business page</Link>.</li>
          <li><strong>Check the basics:</strong> name, address, phone, hours, holiday hours and website.</li>
          <li><strong>Add recent photos</strong> of your storefront, interior, team and work. Customers trust what they can see.</li>
          <li><strong>Describe your specialties</strong> in plain words: what you do, who you serve, and what makes you different.</li>
        </ul>
      </> },
      { id: "find-us", title: "Help customers find you on Yelp", content: <>
        <p>Yelp’s own advice is to tell customers to “Find us on Yelp”, without asking for a review. That gives regulars and first-time visitors a shortcut to your page, where they can see photos, hours and what others say, and decide for themselves whether to write something.</p>
        <p>A <Link href="/product/yelp-review-stand">custom Yelp stand</Link> works the same way. Tapping or scanning it opens your Yelp page. Place it where people pause on their own, such as a waiting area, host stand or beside the register, and leave it at that:</p>
        <ul>
          <li>Don’t hand it over with the bill or point customers to it.</li>
          <li>Don’t pair it with a staff script, a reward, or wording that asks for a review or a rating.</li>
          <li>Use the public link to your Yelp page for that location, tested while signed out of your business account.</li>
        </ul>
      </> },
      { id: "respond", title: "Reply to the reviews you get", content: <>
        <p>Replying is something Yelp encourages. From your Yelp for Business account you can post a public comment under a review or send the reviewer a private message.</p>
        <p>Thank people for positive reviews in a sentence or two. For a negative review, a private message is often the better first step: acknowledge the problem and offer to make it right. If you reply publicly, keep it calm and factual. Future customers read your replies to judge how you treat people.</p>
        <p>Never offer anything in exchange for changing or removing a review.</p>
      </> },
      { id: "avoid", title: "What to avoid on Yelp", content: <>
        <ul>
          <li>Emails, texts, receipts or signs that ask for a Yelp review.</li>
          <li>Asking for a Yelp review right after a survey or feedback form.</li>
          <li>Review-solicitation or reputation companies that send review requests for you.</li>
          <li>Discounts, freebies or contest entries tied to reviews.</li>
          <li>Reviews from owners, staff, friends or family.</li>
        </ul>
        <p>You can still ask for reviews on platforms that allow it. Google, for example, lets businesses ask every customer the same way: see <Link href="/guides/how-to-ask-for-google-reviews">how to ask for Google reviews</Link>. <Link href="/guides/get-more-tripadvisor-reviews">Tripadvisor</Link> and <Link href="/guides/trustpilot-reviews-for-small-business">Trustpilot</Link> also allow fair invitations. Keep these requests separate from Yelp, and don’t send customers to one site or another based on their answer.</p>
      </> }
    ],
    faqs: [
      { question: "Is it against Yelp’s rules to ask for reviews?", answer: "Yelp’s business guidelines say owners should not ask customers, friends, family or mailing-list subscribers for reviews. Solicited reviews are less likely to be recommended and may not count toward your rating." },
      { question: "Can I put a Yelp sign or stand in my business?", answer: "Yes. Yelp suggests telling customers to find you on Yelp. Keep the wording and staff behavior about finding your page, not about writing a review." },
      { question: "Why are some of my Yelp reviews “not currently recommended”?", answer: "Yelp’s software decides which reviews to recommend, based on signals such as reviewer activity and signs of solicitation. Not-recommended reviews stay visible on a separate page but don’t affect your star rating." },
      { question: "Can I pay Yelp to remove bad reviews?", answer: "No. Advertising with Yelp doesn’t change which reviews are shown or recommended." }
    ],
    sources: [yelpDontAsk, yelpWithoutAsking, yelpDosDonts, yelpSolicitation]
  },

  "claim-yelp-business-page": {
    answer: "Go to biz.yelp.com/claim, search for your business, and select it, or add it if it isn’t listed. Create a free Yelp for Business account and verify it with the code Yelp sends by email, text or phone call. Then complete your hours, photos and services, and log in regularly so the page stays claimed.",
    sections: [
      { id: "why-claim", title: "Why claim your Yelp page", content: <>
        <p>Yelp often creates a page for a business before the owner does, from customer submissions. An unclaimed page may have old hours, a wrong phone number or no photos, and you can’t reply to reviewers.</p>
        <p>Claiming is free. It lets you edit your business information, reply to reviews publicly or privately, add photos and see how many people view your page. A claimed page does not mean you advertise with Yelp. Read <a href={yelpClaimed.href}>Yelp’s explanation of a claimed business</a>.</p>
      </> },
      { id: "claim-steps", title: "How to claim your page", content: <>
        <ol>
          <li>Go to <a href="https://biz.yelp.com/claim">biz.yelp.com/claim</a> and search for your business name and location.</li>
          <li>If your business appears, select it. If not, choose the option to add your business to Yelp for free.</li>
          <li>Create your Yelp for Business account with an email address you check regularly. Yelp sends page updates and review notifications there.</li>
          <li>Verify ownership with the code Yelp sends by email, text, or a call to the phone number on the page.</li>
        </ol>
        <p>New pages are checked by Yelp’s moderators, which <a href={yelpNewPage.href}>typically takes 24 to 48 hours</a>, sometimes longer. If someone else already claimed your page, Yelp’s support team can help you get access. The Yelp for Business app offers the same steps on a phone. See <a href={yelpClaim.href}>Yelp’s guide to claiming your page</a>.</p>
      </> },
      { id: "complete-page", title: "Complete your page before customers look", content: <>
        <ul>
          <li><strong>Hours:</strong> regular hours plus holiday and special hours. Wrong hours are one of the most common complaints in reviews.</li>
          <li><strong>Contact details:</strong> phone number, website and address exactly as they appear on your storefront and Google Business Profile.</li>
          <li><strong>Photos:</strong> storefront, interior, products or finished work, and your team. Replace photos that no longer match.</li>
          <li><strong>Specialties and history:</strong> a few plain sentences on what you do and who you serve.</li>
          <li><strong>Services or menu:</strong> what customers can book or order.</li>
        </ul>
        <p>Check the page on a phone while signed out. That’s what customers see.</p>
      </> },
      { id: "stay-active", title: "Keep the page claimed and active", content: <>
        <p>Yelp may show a claimed page as unclaimed if nobody logs in to the business account for 90 days. Log in at least once a month, update anything that has changed, and read new reviews.</p>
        <p>Reply to reviewers with a short public comment or a private message. Thank people for good reviews and offer to fix problems in negative ones. Never offer anything in exchange for changing a review.</p>
      </> },
      { id: "share-page", title: "Help customers find your Yelp page", content: <>
        <p>Copy the public link to your Yelp page while signed out of your business account. You can add it to your website and use it on a <Link href="/product/yelp-review-stand">custom Yelp stand</Link> at your counter, so customers can open your page with a tap or scan.</p>
        <p>Remember that Yelp asks businesses not to request reviews. Present the link as a way to find you on Yelp. For what does work, read <Link href="/guides/yelp-reviews-without-asking">how to get more Yelp reviews without asking</Link>.</p>
      </> }
    ],
    faqs: [
      { question: "Does it cost money to claim a Yelp page?", answer: "No. Claiming a Yelp business page is free. Yelp sells advertising separately, and claiming doesn’t require it." },
      { question: "How long does Yelp verification take?", answer: "Verifying with a code by email, text or phone is quick. A brand-new page is checked by Yelp’s moderators, which typically takes 24 to 48 hours, sometimes longer." },
      { question: "Someone else claimed my business on Yelp. What can I do?", answer: "Contact Yelp support from the claim page. Yelp can help the real owner get access. A page whose owner hasn’t logged in for 90 days may show as unclaimed, so you can try claiming it." },
      { question: "Can I remove my business from Yelp?", answer: "Generally no. Yelp keeps pages for businesses that serve the public. Claiming it lets you keep the information accurate and reply to reviewers." }
    ],
    sources: [yelpClaim, yelpClaimed, yelpNewPage, yelpDosDonts]
  },

  "turn-on-facebook-reviews": {
    answer: "Switch into your Facebook Page, open Settings & privacy, then Settings, and choose Page and tagging. Turn on “Allow others to view and leave reviews on your Page?”. Customers can then recommend your business, and your Page shows a rating once it has at least five public recommendations.",
    sections: [
      { id: "turn-on", title: "How to add reviews to your Facebook Page", content: <>
        <p>Facebook calls Page reviews <strong>Recommendations</strong>. On a computer:</p>
        <ol>
          <li>Log in to Facebook and click your profile photo in the top right.</li>
          <li>Click <strong>See all profiles</strong> and select your business Page.</li>
          <li>Click your Page’s profile photo in the top right.</li>
          <li>Click <strong>Settings &amp; privacy</strong>, then <strong>Settings</strong>.</li>
          <li>Click <strong>Page and tagging</strong>.</li>
          <li>Turn on <strong>Allow others to view and leave reviews on your Page?</strong></li>
        </ol>
        <p>If your Page already had reviews, Recommendations may already be on. Meta’s <a href={fbRecommendations.href}>help article</a> has the current steps.</p>
      </> },
      { id: "how-rating-works", title: "How your Facebook star rating is calculated", content: <>
        <ul>
          <li>A rating appears only when Recommendations are on and the Page has at least five reviews.</li>
          <li>Only recommendations shared with <strong>Public</strong> count toward the rating. A recommendation shared only with friends doesn’t.</li>
          <li>The review count can look different to different people, because some recommendations are visible only to the reviewer’s audience.</li>
          <li>Meta doesn’t check that a reviewer bought from you, and it removes reviews that break its spam rules.</li>
        </ul>
        <p>See <a href={fbScore.href}>how Meta determines review count and recommendation score</a>.</p>
      </> },
      { id: "turn-off", title: "Before you turn Recommendations off", content: <>
        <p>Turning Recommendations off removes the rating and the reviews from your Page. Visitors lose the social proof along with the criticism. If one unfair review is the problem, a calm public reply and a report to Meta are usually better than switching the feature off.</p>
      </> },
      { id: "share", title: "Help customers reach your Page", content: <>
        <p>Customers recommend you from your Page, so the easiest invitation is a direct link. Set a short Page username so your web address is easy to read, then share it in emails, on receipts and on your website. See <a href={fbUsername.href}>how to create a Page username</a>.</p>
        <p>Keep any invitation honest and optional, ask every customer the same way, and don’t offer anything in exchange for a recommendation.</p>
        <p>At the counter, a <Link href="/product/facebook-review-stand">custom Facebook review stand</Link> opens your Page with a tap or scan. If your goal is more followers rather than recommendations, the <Link href="/product/facebook-follow-stand">Facebook follow stand</Link> is designed for that. For making your own printed code, read <Link href="/guides/facebook-page-qr-code">how to make a QR code for your Facebook Page</Link>.</p>
      </> },
      { id: "reply", title: "Reply to recommendations", content: <>
        <p>You can comment on recommendations from your Page. Thank people by name, mention a detail, and keep it short. For a negative recommendation, acknowledge the problem and offer to continue by message or phone.</p>
        <p>The same principles apply on every platform. For example replies, see <Link href="/guides/how-to-respond-to-google-reviews">how to respond to Google reviews</Link>.</p>
      </> }
    ],
    faqs: [
      { question: "Why doesn’t my Facebook Page show a star rating?", answer: "Facebook shows a rating only when Recommendations are turned on and the Page has at least five public reviews." },
      { question: "Can I delete a bad Facebook recommendation?", answer: "Not directly. You can reply to it and report it if it breaks Meta’s rules. Turning Recommendations off hides all reviews and the rating, not just one." },
      { question: "Do customers need a Facebook account to recommend my business?", answer: "Yes. A customer must be logged in to Facebook to publish a recommendation." }
    ],
    sources: [fbRecommendations, fbScore, fbUsername]
  },

  "facebook-page-qr-code": {
    answer: "Copy your Facebook Page’s web address, preferably with a short Page username, and create a URL QR code from it with a QR tool you trust. Test the code on two different phones before printing. A code made from your Page link opens your Page directly, where customers can follow or message you.",
    sections: [
      { id: "page-link", title: "Get a clean link to your Page", content: <>
        <p>Your QR code is only as good as the link inside it. Open your Facebook Page and copy its web address from the browser. A Page with a username has a short address such as facebook.com/yourbusiness. Without one, the address is long and includes a number.</p>
        <p>To set a username, open your Page settings, go to the Page setup or name section, and edit the username. It must be at least five characters, use letters, numbers and periods, and can’t already be taken. See <a href={fbUsername.href}>Meta’s instructions</a>.</p>
        <p>Open the link in a private browser window to check it reaches the right Page.</p>
      </> },
      { id: "make-code", title: "Create the QR code", content: <>
        <p>Use a QR generator you trust and choose a plain URL code. Paste the full Page link and download a high-resolution PNG or SVG file.</p>
        <ul>
          <li><strong>Prefer a static code.</strong> It contains your link directly. Some free tools create a “dynamic” code that goes through their own server and may stop working if the service changes or you stop paying.</li>
          <li><strong>Keep contrast high.</strong> Dark code on a light background, with a clear margin around it.</li>
          <li><strong>Don’t stretch it.</strong> Keep the code square, and don’t cover more than a small center area with a logo.</li>
        </ul>
        <p>Some versions of the Facebook app also show a QR code for a profile or Page. If yours does, test it the same way before you print it.</p>
      </> },
      { id: "test", title: "Test before you print", content: <>
        <ol>
          <li>Scan the code from your screen with an iPhone and an Android phone if you can.</li>
          <li>Check that it opens your Page, not a search result or a different Page with a similar name.</li>
          <li>Try it on a phone that is logged out of Facebook. People without the app should still reach your Page in a browser.</li>
          <li>Print a test copy at the final size and scan it in the light where it will be used.</li>
        </ol>
      </> },
      { id: "reason-to-follow", title: "Give people a reason to scan", content: <>
        <p>A code with no explanation gets ignored. Put one short line next to it that tells customers what they’ll find: “Follow us for weekly specials”, “See our latest work”, or “Event dates and updates”. Then keep the Page active, so new followers see recent posts.</p>
        <p>Don’t promise rewards for likes or follows unless you have checked that your promotion follows Meta’s rules. A clear, honest reason is enough for most businesses.</p>
      </> },
      { id: "where-to-place", title: "Where to put your Facebook QR code", content: <>
        <ul>
          <li><strong>Counter or reception:</strong> where people wait and have a free hand.</li>
          <li><strong>Tables and waiting areas:</strong> where people already have their phones out.</li>
          <li><strong>Receipts, menus and packaging:</strong> small, but kept by the customer.</li>
          <li><strong>Windows and doors:</strong> for people passing when you’re closed.</li>
        </ul>
        <p>A <Link href="/product/facebook-follow-stand">custom Facebook follow stand</Link> puts your logo, a printed QR code and an NFC tap area on one acrylic counter display. If you want customers to leave a recommendation instead, use the <Link href="/product/facebook-review-stand">Facebook review stand</Link> and read <Link href="/guides/turn-on-facebook-reviews">how to turn on Facebook reviews</Link>. For several social profiles at once, see the <Link href="/product/follow-us-social-media-stand">Follow Us social media stand</Link>. On Instagram, the app makes the code for you: see <Link href="/guides/instagram-qr-code-for-business">how to get your Instagram QR code</Link>.</p>
      </> }
    ],
    faqs: [
      { question: "Does Facebook have a built-in QR code for Pages?", answer: "Meta doesn’t document a QR option for Pages in its Help Center, though some app versions show one. A QR code made from your Page link works on any phone camera." },
      { question: "Will my Facebook QR code expire?", answer: "A static code that contains your Page link doesn’t expire. It stops working only if the link changes, for example if you change your Page username. Codes from some generators go through a redirect that can stop working." },
      { question: "Can I change the link after printing?", answer: "Not on a static printed code. That’s why it’s worth setting your Page username before printing anything." }
    ],
    sources: [fbUsername, fbRecommendations]
  },

  "get-more-tripadvisor-reviews": {
    answer: "Claim your listing in the Tripadvisor Management Center, then invite every guest the same way: Tripadvisor’s Review Express emails, its free QR stickers, and a review stand at check-out or on the table. Tripadvisor allows asking but bans incentives, asking only happy guests, and staff bonuses tied to reviews.",
    sections: [
      { id: "rules", title: "What Tripadvisor allows and bans", content: <>
        <p>Unlike Yelp, Tripadvisor encourages businesses to ask guests for reviews. Its <a href={taGuidelines.href}>review guidelines</a> set firm limits:</p>
        <ul>
          <li><strong>No incentives:</strong> no free drinks, discounts, upgrades, contest entries or donations in exchange for a review, whatever the rating.</li>
          <li><strong>No selective asking:</strong> don’t invite only guests you expect to be happy.</li>
          <li><strong>No pressure:</strong> don’t withhold service, coerce guests, or push them to remove a negative review.</li>
          <li><strong>No staff rewards:</strong> bonuses for being named in reviews also break the rules.</li>
          <li><strong>Give guests space:</strong> Tripadvisor advises letting guests write at home, on their own device. Don’t watch them write.</li>
        </ul>
        <p>Tripadvisor removes incentivized reviews and can penalize the business, from a warning to a red badge on the listing and loss of eligibility for awards.</p>
      </> },
      { id: "claim", title: "Claim your listing and use the Management Center", content: <>
        <p>As a registered owner you can use the Tripadvisor Management Center to update details, add photos, reply to reviews and find its review-collection tools. If you haven’t claimed your listing yet, search for your business on Tripadvisor’s business site and follow the steps to register as the owner or manager.</p>
        <p>Check your listing like a guest would: name, address, hours, photos, price range, cuisine or amenities. Guests judge quickly, and an accurate listing means fewer complaints about things you can’t change.</p>
      </> },
      { id: "free-tools", title: "Use Tripadvisor’s free tools", content: <>
        <ul>
          <li><strong>Review Express:</strong> sends review invitations to recent guests by email, with a link to your “Write a review” page. Find it under the option to get more reviews in the Management Center. Send it to all recent guests, not a chosen few.</li>
          <li><strong>Stickers and QR code:</strong> Tripadvisor offers free window stickers with a QR code that opens your review page. You can also save the QR code and print it yourself. See <a href={taStickers.href}>Tripadvisor’s sticker program</a>.</li>
        </ul>
        <p>Tripadvisor’s <a href={taOwnerFaq.href}>owner FAQ</a> explains which tools are available for your type of business.</p>
      </> },
      { id: "on-site", title: "Invite guests at the right moment", content: <>
        <p>Timing matters more than wording. The best moments are when the experience is complete and the guest has a minute:</p>
        <ul>
          <li><strong>Hotels:</strong> at check-out, or in a thank-you email the day after.</li>
          <li><strong>Restaurants:</strong> on the table or at the host stand, not pressed on guests with the bill.</li>
          <li><strong>Tours and attractions:</strong> at the end point, where guests gather before leaving.</li>
        </ul>
        <p>A <Link href="/product/tripadvisor-review-stand">custom Tripadvisor review stand</Link> opens your review page with a tap or scan, so guests can write when it suits them. Many hotels and restaurants also need a Google review stand: see <Link href="/guides/which-review-sites-matter">which review sites matter for your business</Link>.</p>
      </> },
      { id: "respond", title: "Reply to reviews", content: <>
        <p>Tripadvisor lets owners post a management response to each review. Future guests read them closely. Thank guests for specific details, and answer complaints calmly with what you’ve changed. Don’t argue, and don’t share details about a guest’s stay.</p>
        <p>For example replies you can adapt, see <Link href="/guides/how-to-respond-to-google-reviews">how to respond to Google reviews</Link>. The principles are the same.</p>
      </> }
    ],
    faqs: [
      { question: "Is it allowed to ask guests for Tripadvisor reviews?", answer: "Yes. Tripadvisor encourages owners to ask guests, as long as you ask every guest consistently and don’t offer anything in exchange." },
      { question: "Can I offer a free dessert or a discount for a Tripadvisor review?", answer: "No. Any incentive for a review breaks Tripadvisor’s guidelines, whatever the rating. The review can be removed and the business penalized." },
      { question: "Can I put a Tripadvisor QR code on tables?", answer: "Yes. A QR code or stand that opens your review page is a normal way to invite reviews, as long as using it is the guest’s choice." }
    ],
    sources: [taGuidelines, taOwnerFaq, taStickers]
  },

  "trustpilot-reviews-for-small-business": {
    answer: "Claim your free Trustpilot business account for your website’s domain, then invite every customer the same way, at the same point after their order. Share the link to your Trustpilot review page in order emails, receipts and at your counter. Don’t choose who to invite, steer customers toward positive reviews or offer anything for a review.",
    sections: [
      { id: "claim", title: "Claim your free Trustpilot profile", content: <>
        <p>Trustpilot profiles are tied to a website domain. Many businesses already have one, created when a customer first wrote a review. Create a free business account for your domain to claim it. That lets you reply to reviews, report reviews that break the rules, and use Trustpilot’s invitation tools.</p>
        <p>The free plan includes a monthly allowance of review invitations and a review collector widget for your website. Some features, such as Trustpilot-branded QR codes, are on paid plans. See <a href={tpFree.href}>Trustpilot’s Free plan guide</a> for what’s included today.</p>
      </> },
      { id: "invite-fairly", title: "Invite customers fairly", content: <>
        <p>Trustpilot’s <a href={tpGuidelines.href}>guidelines for businesses</a> are strict about who you invite:</p>
        <ul>
          <li>Invite every customer the same way and at the same point, whether their experience was good or bad.</li>
          <li>Send one invitation per experience.</li>
          <li>Don’t pick customers you expect to be happy, or time invitations so only satisfied customers receive them.</li>
          <li>Don’t pre-screen: sending happy customers to Trustpilot and unhappy ones to a private form is prohibited.</li>
          <li>Keep invitation wording neutral. Don’t ask for five stars or a positive review.</li>
          <li>Never offer an incentive for writing or editing a review.</li>
          <li>Don’t invite family, staff or shareholders.</li>
          <li>Don’t collect reviews on your business phone, tablet or computer. Customers should use their own device.</li>
        </ul>
        <p>Trustpilot removes reviews collected in breach of these rules and can place a consumer warning on the profile.</p>
      </> },
      { id: "where-to-invite", title: "Where to invite customers", content: <>
        <ul>
          <li><strong>Order confirmation or delivery emails:</strong> send the invitation after the order arrives, so the review covers the full experience.</li>
          <li><strong>Receipts and packing slips:</strong> a short line and your review page link or QR code.</li>
          <li><strong>Your website:</strong> Trustpilot’s widgets show your rating and can invite visitors to review.</li>
          <li><strong>In person:</strong> if you also serve customers at a counter, a stand that opens your Trustpilot review page lets them review when it suits them.</li>
        </ul>
        <p>A <Link href="/product/rate-your-experience-stand">custom Rate Your Experience stand</Link> can open your Trustpilot review page, or Trustpilot alongside Google and other review sites. Test the link while signed out before you order.</p>
      </> },
      { id: "reply-report", title: "Reply to reviews and report problems", content: <>
        <p>Reply to reviews from your Trustpilot business account. Thank customers for specifics, and answer complaints with what you’ll do. Trustpilot lets businesses report reviews that break its guidelines, such as reviews that aren’t based on a genuine experience. A review that is simply negative stays.</p>
        <p>For reply wording you can adapt, see <Link href="/guides/how-to-respond-to-google-reviews">how to respond to Google reviews</Link>.</p>
      </> },
      { id: "other-platforms", title: "Trustpilot alongside Google", content: <>
        <p>For a local business, Google reviews usually matter more because they appear on Google Maps and Search. Trustpilot is most useful for online stores and service businesses that sell beyond one location. Many businesses invite customers to both. Ask the same way regardless of the experience you expect, and don’t send customers to one platform or the other based on their answer.</p>
        <p>Not sure which platforms matter most for you? Read <Link href="/guides/which-review-sites-matter">which review sites matter for your business</Link>.</p>
      </> }
    ],
    faqs: [
      { question: "Is Trustpilot free for businesses?", answer: "Yes, there is a free business plan that includes a monthly allowance of invitations and a website widget. Paid plans add more invitations and features such as Trustpilot QR codes." },
      { question: "Can I invite only my best customers?", answer: "No. Trustpilot tells businesses to invite everyone in the same way and at the same point, whether their experience was good or bad." },
      { question: "Can I use my own QR code for Trustpilot?", answer: "Trustpilot’s guidelines allow sharing links and QR codes to invite reviews, as long as invitations are fair, neutral and not tied to an incentive." }
    ],
    sources: [tpGuidelines, tpFree]
  },

  "which-review-sites-matter": {
    answer: "For almost every local business, Google comes first, because Google reviews appear on Maps and Search. After that, focus on the one or two sites your customers already use: Yelp and Tripadvisor for restaurants, Tripadvisor and Airbnb for travel, Zocdoc and Healthgrades for healthcare, Avvo for lawyers, Angi and Houzz for home services, and DealerRater for car dealers.",
    sections: [
      { id: "google-first", title: "Start with Google", content: <>
        <p>Google reviews show up where most customers search: Google Maps and the business panel in Google Search. They matter for restaurants, salons, clinics, shops and contractors alike. If you only manage one review site, make it your Google Business Profile.</p>
        <p>Start with <Link href="/guides/google-review-link-qr-code">your Google review link and QR code</Link> and <Link href="/guides/get-more-google-reviews">how to get more Google reviews</Link>.</p>
      </> },
      { id: "by-industry", title: "The second site, by industry", content: <>
        <ul>
          <li><strong>Restaurants and cafés:</strong> Yelp and Tripadvisor. Yelp doesn’t allow asking for reviews, so a <Link href="/product/yelp-review-stand">Yelp stand</Link> should only help people find your page. Start by <Link href="/guides/claim-yelp-business-page">claiming your Yelp page</Link>. A <Link href="/product/tripadvisor-review-stand">Tripadvisor stand</Link> can invite reviews.</li>
          <li><strong>Hotels and vacation rentals:</strong> Tripadvisor, plus the site your guests book on. A <Link href="/product/tripadvisor-review-stand">Tripadvisor stand</Link> can invite reviews, and an <Link href="/product/agoda-review-stand">Agoda stand</Link> helps guests find your hotel listing again. For vacation rentals, link to the individual property on <Link href="/product/airbnb-review-stand">Airbnb</Link>.</li>
          <li><strong>Dentists, doctors and clinics:</strong> <Link href="/product/zocdoc-review-stand">Zocdoc</Link> and <Link href="/product/healthgrades-review-stand">Healthgrades</Link>, where patients compare providers.</li>
          <li><strong>Lawyers:</strong> <Link href="/product/avvo-review-stand">Avvo</Link>, alongside Google.</li>
          <li><strong>Home services and contractors:</strong> <Link href="/product/angi-review-stand">Angi</Link> and <Link href="/product/houzz-review-stand">Houzz</Link>.</li>
          <li><strong>Car dealers and auto shops:</strong> <Link href="/product/dealerrater-review-stand">DealerRater</Link> for dealers. Most repair shops focus on Google.</li>
          <li><strong>Real estate agents:</strong> At a closing, share the agent profile clients know from <Link href="/product/zillow-review-stand">Zillow</Link> or <Link href="/product/realtor-review-stand">Realtor.com</Link>. At an open house, a <Link href="/product/homes-review-stand">Homes.com stand</Link> can take visitors back to the listing.</li>
          <li><strong>Online stores:</strong> Trustpilot. See <Link href="/guides/trustpilot-reviews-for-small-business">how to collect Trustpilot reviews</Link>.</li>
          <li><strong>Any business with an active community:</strong> Facebook recommendations. See <Link href="/guides/turn-on-facebook-reviews">how to turn on Facebook reviews</Link>.</li>
        </ul>
      </> },
      { id: "check-yourself", title: "Check which sites your customers see", content: <>
        <p>Industry lists are a starting point. Your own search results are better evidence:</p>
        <ol>
          <li>Search your business name and city on Google, logged out, on a phone.</li>
          <li>Note which review sites appear on the first page, and what rating each shows.</li>
          <li>Search your main service and city, such as “dentist Austin”, and see which sites rank above individual businesses.</li>
          <li>Ask new customers how they found you, for a few weeks.</li>
        </ol>
        <p>A site that appears on page one for your name, with an old or low rating, deserves attention.</p>
      </> },
      { id: "one-or-several", title: "One link or several?", content: <>
        <p>Focus beats spread. Customers who see five review logos often choose none. Pick one main destination per location, usually Google, and add a second only if your customers really use it.</p>
        <ul>
          <li><strong>One destination:</strong> a stand for that platform, such as a <Link href="/product/google-review-stand">Google review stand</Link>, opens it directly.</li>
          <li><strong>Several destinations:</strong> a <Link href="/product/rate-your-experience-stand">Rate Your Experience stand</Link> can open a page listing Google and the other review sites you choose, or a single review link or feedback form.</li>
        </ul>
        <p>Whichever you choose, offer the same options to everyone. Don’t send customers to a different site depending on how happy they seem.</p>
      </> },
      { id: "rules-differ", title: "Each site has its own rules", content: <>
        <p>All major review sites prohibit incentives and fake reviews, but they differ on asking. Google, Tripadvisor and Trustpilot allow fair, consistent invitations. Yelp asks businesses not to request reviews at all. Read the rules for each platform before you print anything:</p>
        <ul>
          <li><Link href="/guides/google-review-policy-for-businesses">Google review rules for businesses</Link></li>
          <li><Link href="/guides/yelp-reviews-without-asking">Yelp: getting reviews without asking</Link></li>
          <li><Link href="/guides/get-more-tripadvisor-reviews">Tripadvisor: what’s allowed</Link></li>
        </ul>
      </> }
    ],
    faqs: [
      { question: "Should I ask for reviews on several sites at once?", answer: "Usually not. One main site per location, plus one industry site your customers use, works better than a long list. Offer the same choices to every customer." },
      { question: "Are Google reviews more important than Yelp reviews?", answer: "For most local businesses, yes, because Google reviews appear on Google Maps and Search. Yelp can matter a lot for restaurants and some service businesses in certain cities, so check your own search results." },
      { question: "Can one stand link to several review sites?", answer: "Yes. A Rate Your Experience stand can open a page listing the review sites you choose. A platform stand, such as a Google review stand, opens one site directly." }
    ],
    sources: [googlePolicy, yelpDontAsk, taGuidelines, tpGuidelines]
  }
};
