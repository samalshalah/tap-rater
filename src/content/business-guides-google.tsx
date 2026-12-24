import Link from "next/link";
import type { GuideContent } from "./business-guides";

const manageReviews = { href: "https://support.google.com/business/answer/3474050", label: "Google: manage customer reviews" };
const reportReviews = { href: "https://support.google.com/business/answer/4596773", label: "Google: report inappropriate reviews on your Business Profile" };
const extortionReport = { href: "https://support.google.com/business/answer/16404809", label: "Google: report an extortion scam involving reviews" };
const ftcRule = { href: "https://www.ftc.gov/business-guidance/resources/consumer-reviews-testimonials-rule-questions-answers", label: "FTC: Consumer Reviews and Testimonials Rule, questions and answers" };
const contributionPolicy = { href: "https://support.google.com/contributionpolicy/answer/7400114", label: "Google Maps prohibited and restricted content policy" };
const fakeEngagement = { href: "https://support.google.com/contributionpolicy/answer/11414422", label: "Google Maps fake engagement policy" };
const profileRestrictions = { href: "https://support.google.com/business/answer/14114287", label: "Google: Business Profile restrictions for policy violations" };
const reviewTips = { href: "https://support.google.com/business/answer/3474122", label: "Google: tips to get more reviews" };

export const googleGuideContent: Record<string, GuideContent> = {
  "how-to-respond-to-google-reviews": {
    answer: "Open your verified Business Profile, select Read reviews, and choose Reply under the review. Thank the customer by name, mention something specific from their review, and keep it short. For a negative review, acknowledge the problem calmly and offer a direct way to sort it out offline.",
    sections: [
      { id: "reply-steps", title: "How to reply from your Business Profile", content: <>
        <p>Only a verified business can reply to Google reviews. Sign in with the Google account that manages the profile, then:</p>
        <ol>
          <li>Search for your business name on Google or open the Google Maps app, and make sure you are viewing the profile you manage.</li>
          <li>Select <strong>Read reviews</strong>.</li>
          <li>Find the review and select <strong>Reply</strong>.</li>
          <li>Write your response and submit it.</li>
        </ol>
        <p>Your reply appears under the review as a response from the owner, not under your personal name, and the reviewer is notified. Google checks replies first. This usually takes up to 10 minutes, but can take up to 30 days. You can edit or delete it later from the same place. Google’s <a href={manageReviews.href}>review management help page</a> lists the current steps.</p>
      </> },
      { id: "positive-reviews", title: "Replying to a positive review", content: <>
        <p>A good reply to a positive review is short and personal. Use the customer’s first name as it appears on the review, mention one detail they wrote about, and thank them. Avoid pasting the same sentence under every review: future customers read replies too, and identical replies look automated.</p>
        <h3>Example: a restaurant</h3>
        <blockquote>Thank you, Maria. We’re glad the mushroom risotto lived up to the recommendation, and we’ll pass your kind words on to Daniel in the kitchen. See you next time.</blockquote>
        <h3>Example: a home service business</h3>
        <blockquote>Thanks for the review, James. Replacing a water heater the same day isn’t always possible, so we’re glad the timing worked out. If anything comes up with the new unit, call us directly.</blockquote>
        <p>Sign with your name or initials, and leave out deals and promotions. A reply that sounds like a person is the best advertisement for the next reader.</p>
        <h3>Example: five stars and no text</h3>
        <blockquote>Thank you for the five stars, Ana. We’re glad you came in. – Priya</blockquote>
      </> },
      { id: "negative-reviews", title: "Replying to a negative or mixed review", content: <>
        <p>Read the full review and check your own records before you write. Then reply in three parts: acknowledge what went wrong, explain briefly what you are doing about it, and offer a direct contact for the rest of the conversation.</p>
        <h3>Example: a negative review</h3>
        <blockquote>Hi Tom, I’m sorry your order took 40 minutes on Saturday. That isn’t the wait we aim for, and we’ve added a second person to the counter on weekend evenings. I’d like to hear more about your visit: please call me at the store and ask for Priya.</blockquote>
        <h3>Example: a mixed review</h3>
        <blockquote>Thanks, Leah. We’re happy you liked the cut, and you’re right that the waiting area was too warm that afternoon. The air conditioning has since been repaired. We hope to see you again.</blockquote>
        <h3>Example: a low rating and no text</h3>
        <blockquote>Hi Sam, I’m sorry your visit wasn’t better. I’d like to know what happened. Please call me at the store and ask for Priya.</blockquote>
        <p>Reply when you are calm, not in the minute after reading. If the review describes someone who was never your customer, say so politely in one sentence and consider whether it breaks Google’s policies. See <Link href="/guides/report-fake-google-reviews">how to report a fake or inappropriate Google review</Link>.</p>
      </> },
      { id: "leave-out", title: "What to leave out of a public reply", content: <>
        <ul>
          <li><strong>Private details.</strong> Don’t confirm appointments, treatments, order numbers or anything else that identifies the customer beyond what they wrote. This matters most for healthcare, legal and financial businesses.</li>
          <li><strong>Offers in exchange for changes.</strong> Don’t offer a discount, refund or gift publicly on the condition that the review is edited or removed. Google’s policy prohibits incentives for posting, changing or removing reviews.</li>
          <li><strong>Arguments.</strong> Correct a factual error once, politely. A long back-and-forth makes the business look worse than the original review.</li>
          <li><strong>Keywords and links.</strong> Writing your city and service into every reply does not help customers and reads as spam.</li>
        </ul>
        <p>Read Google’s <a href={contributionPolicy.href}>prohibited and restricted content policy</a> for the full rules on what reviews and replies may contain.</p>
      </> },
      { id: "routine", title: "Make replying part of your week", content: <>
        <p>Pick one person to read new reviews and reply, and give them a time each week to do it. Turn on review notifications for the profile so new reviews don’t sit unanswered. Most businesses find that a few minutes, two or three times a week, is enough.</p>
        <p>Keep a short list of recurring themes from reviews, both praise and complaints. If three customers mention slow checkout in a month, that’s an operations problem, not a reply-writing problem.</p>
        <p>Replies work alongside a steady flow of genuine reviews. For a simple routine to invite them, see <Link href="/guides/get-more-google-reviews">how to get more Google reviews</Link> and the <Link href="/guides/google-review-policy-for-businesses">Google review rules for businesses</Link>.</p>
      </> }
    ],
    faqs: [
      { question: "Can I delete a Google review I don’t like?", answer: "No. A business can’t delete reviews. You can report a review that breaks Google’s policies, and Google decides whether to remove it. A review that is simply negative stays up." },
      { question: "Should I reply to every Google review?", answer: "Replying to every review is a good habit for a small business. If you get many reviews, prioritize negative and detailed reviews, and make sure positive ones get a personal thank-you when you can. Google suggests focusing on reviews where you can add something useful, not sending everyone the same thank-you." },
      { question: "Does replying to reviews improve my Google ranking?", answer: "Google recommends replying to reviews and says it shows customers you value their feedback. It does not publish how replies affect local ranking, so reply for your customers, not for an algorithm." },
      { question: "Can my staff reply to reviews?", answer: "Anyone you add as a manager of the Business Profile can reply. Every reply shows as a response from the owner, so agree on a tone and on who handles negative reviews." }
    ],
    sources: [manageReviews, reviewTips, contributionPolicy]
  },

  "google-review-policy-for-businesses": {
    answer: "Google lets businesses ask customers for honest reviews. It does not allow incentives, asking only happy customers, discouraging negative reviews, pressuring people to review while on the premises, or reviews from owners, staff and competitors. Breaking the rules can get reviews removed and the profile restricted.",
    sections: [
      { id: "allowed", title: "What Google allows", content: <>
        <p>Asking for reviews is allowed and encouraged. Google’s own <a href={reviewTips.href}>tips to get more reviews</a> tell businesses to remind customers to leave reviews and to share a review link. You may:</p>
        <ul>
          <li>Share your Google review link by email, text, receipt or website.</li>
          <li>Show a QR code or a tap-to-open stand at your counter, as long as using it is the customer’s choice.</li>
          <li>Ask every customer the same way, whatever experience you think they had.</li>
          <li>Reply to reviews, good and bad.</li>
        </ul>
      </> },
      { id: "not-allowed", title: "What Google prohibits", content: <>
        <p>Google’s <a href={contributionPolicy.href}>content policy</a> and <a href={fakeEngagement.href}>fake engagement policy</a> set out the limits. In plain English:</p>
        <ul>
          <li><strong>No incentives.</strong> No discounts, free items, payment, contest entries or gifts in exchange for a review, or for changing or removing a negative one.</li>
          <li><strong>No selective asking.</strong> You can’t send the review link only to customers you expect to be happy.</li>
          <li><strong>No discouraging negative reviews.</strong> You can’t prohibit or talk customers out of posting a critical review.</li>
          <li><strong>No requests for certain words.</strong> Don’t tell customers what to write, and don’t ask them to name a staff member.</li>
          <li><strong>No pressure on the premises.</strong> Don’t stand over a customer while they write a review or make them review before they leave.</li>
          <li><strong>No conflict of interest.</strong> Owners, employees and their families shouldn’t review the business, and nobody should review a competitor to hurt it.</li>
          <li><strong>No fake or bought reviews.</strong> Reviews must describe a genuine experience. Buying reviews, or posting from several accounts, is fake engagement.</li>
        </ul>
      </> },
      { id: "review-gating", title: "Review gating, explained", content: <>
        <p>Review gating means filtering customers before they reach the review page. A common version is a survey that sends happy customers to Google and unhappy customers to a private feedback form. Under Google’s rules this counts as selectively soliciting positive reviews.</p>
        <blockquote>Not allowed: “Loved your visit? Leave us a Google review. Not happy? Tell us privately instead.”</blockquote>
        <blockquote>Allowed: “Thanks for visiting. If you’d like to share your experience, here’s our Google review page.”</blockquote>
        <p>You can still collect private feedback. Just don’t make the Google link depend on the answer, and offer both to everyone.</p>
      </> },
      { id: "staff", title: "Rules for your team", content: <>
        <p>Many review problems start with well-meaning staff. Give your team a short, written version of the rules:</p>
        <ul>
          <li>Offer the review link the same way to every customer, or let the stand do the work without comment.</li>
          <li>Never promise anything for a review, and never ask for five stars.</li>
          <li>Don’t ask customers to mention you or a coworker by name.</li>
          <li>Don’t write reviews for the business, and don’t ask friends or family to.</li>
          <li>Don’t set review quotas or pay bonuses based on reviews. They push staff to pressure customers or to ask only happy ones.</li>
        </ul>
        <p>For example wording that stays within the rules, see <Link href="/guides/how-to-ask-for-google-reviews">six Google review request templates</Link>.</p>
      </> },
      { id: "consequences", title: "What happens if a business breaks the rules", content: <>
        <p>Google uses automated systems and people to find policy-breaking reviews. Reviews that break the rules are removed. For fake engagement, Google may also <a href={profileRestrictions.href}>restrict the Business Profile</a>: blocking new reviews for a period, hiding existing reviews, or showing customers a warning that suspicious reviews were removed. Google emails the owner before applying a restriction, and the business can appeal.</p>
        <p>The safest approach is also the simplest: make the review page easy to reach, ask everyone the same way, and let customers write what they think. If someone else breaks the rules on your profile, see <Link href="/guides/report-fake-google-reviews">how to report a fake Google review</Link>.</p>
      </> },
      { id: "us-law", title: "US law on fake reviews", content: <>
        <p>Since October 21, 2024, a <a href={ftcRule.href}>Federal Trade Commission (FTC) rule</a> has banned fake reviews and paying for reviews that must be positive or negative. It also covers reviews by company insiders who hide their connection. Courts can fine businesses for knowing violations.</p>
        <p>Google is stricter: it bans all incentives for reviews. This is general information, not legal advice.</p>
      </> }
    ],
    faqs: [
      { question: "Is a review stand at my counter allowed by Google?", answer: "Yes, if customers use it by choice. A stand that opens your review page is a way to share your link. Don’t offer a reward for using it, don’t stand over customers while they write, and don’t make it part of paying." },
      { question: "Can I offer a discount for leaving any review, even a negative one?", answer: "No. Google prohibits incentives for reviews regardless of the rating." },
      { question: "Can I ask only customers who had a good experience?", answer: "No. Asking selectively for positive reviews is prohibited. Invite customers consistently." },
      { question: "Can my employees leave reviews for the business?", answer: "No. Reviews from owners and employees are a conflict of interest under Google’s policy and can be removed." }
    ],
    sources: [contributionPolicy, fakeEngagement, profileRestrictions, reviewTips, ftcRule]
  },

  "report-fake-google-reviews": {
    answer: "Open your Business Profile, select Read reviews, and use the report option next to the review. Choose the reason that matches the policy it breaks. Track the report in Google’s Reviews Management Tool, and appeal once if you disagree with the decision. Google removes only reviews that break its policies, not reviews that are just negative.",
    sections: [
      { id: "what-qualifies", title: "Which reviews Google will remove", content: <>
        <p>Google removes reviews that break its <a href={contributionPolicy.href}>content policy</a>. Common reasons that apply to businesses include:</p>
        <ul>
          <li><strong>Fake engagement:</strong> reviews that don’t describe a genuine experience, such as several reviews posted by one person or bought reviews.</li>
          <li><strong>Off-topic:</strong> reviews about a different business, or about politics or news rather than the visit.</li>
          <li><strong>Conflict of interest:</strong> reviews from a competitor or a former employee about the business.</li>
          <li><strong>Offensive content:</strong> harassment, hate speech, obscenity, or personal information about staff.</li>
        </ul>
        <p>A harsh but genuine review of a real visit usually stays. Google asks businesses not to report reviews only because they disagree with them.</p>
      </> },
      { id: "how-to-report", title: "How to report a review", content: <>
        <ol>
          <li>Sign in with the account that manages your Business Profile and open the profile on Google Search or Maps.</li>
          <li>Select <strong>Read reviews</strong> and find the review.</li>
          <li>Select the report or flag option next to it.</li>
          <li>Choose the reason that best matches the policy the review breaks, and submit.</li>
        </ol>
        <p>Pick the most accurate reason rather than the most serious one. A review about the wrong business should be reported as off-topic, not as harassment. Google’s <a href={reportReviews.href}>reporting help page</a> has the current steps and a link to the Reviews Management Tool.</p>
      </> },
      { id: "after-reporting", title: "Track the report and appeal if needed", content: <>
        <p>In the Reviews Management Tool you can check each report. It shows one of three statuses:</p>
        <ul>
          <li><strong>Decision pending:</strong> Google hasn’t evaluated the review yet.</li>
          <li><strong>Report reviewed - no policy violation:</strong> Google found no violation, and you can appeal once.</li>
          <li><strong>Escalated - check your email for updates:</strong> your appeal is being decided, or the review is staying up.</li>
        </ul>
        <p>Decisions usually take several days.</p>
        <p>If Google finds no violation and you still believe the review breaks policy, you can appeal once. In the tool, check the status of your report, then choose <strong>Appeal eligible reviews</strong>. You can select up to 10 reviews at a time. Add context Google may not have, such as having no record of a visit by the reviewer. Google emails you the result.</p>
        <p>If a genuine review of yours was removed by Google’s spam filter, that is a separate problem. Contact Google Business Profile support rather than reposting it.</p>
        <p>If someone is using bad reviews to demand money, Google has <a href={extortionReport.href}>a separate way to report it</a>.</p>
      </> },
      { id: "while-waiting", title: "What to do while you wait", content: <>
        <ul>
          <li><strong>Reply calmly.</strong> A short, factual reply helps readers judge the review. Example: “We have no record of a visit matching this description. If you were a customer, please call us so we can look into it.”</li>
          <li><strong>Don’t reveal private details.</strong> Even if you think you know who wrote it, don’t name them or share their information.</li>
          <li><strong>Don’t answer with fake reviews.</strong> Asking friends to post positive reviews to balance it out is fake engagement and can get the profile restricted.</li>
          <li><strong>Keep records.</strong> Note dates, screenshots and anything that shows the review is fake, in case you appeal.</li>
        </ul>
        <p>For reply wording, see <Link href="/guides/how-to-respond-to-google-reviews">how to respond to Google reviews</Link>.</p>
      </> },
      { id: "prevent", title: "Make one bad review matter less", content: <>
        <p>You can’t control who writes a review, but a steady stream of genuine reviews means one unfair review carries less weight in your average. Make your review link easy to reach for every customer, through email, receipts and a stand at the counter, and invite everyone the same way.</p>
        <p>Start with <Link href="/guides/get-more-google-reviews">how to get more Google reviews</Link>, and keep your team within the <Link href="/guides/google-review-policy-for-businesses">Google review rules for businesses</Link>.</p>
      </> }
    ],
    faqs: [
      { question: "How long does Google take to remove a fake review?", answer: "Google usually reviews reports within several days, and it can take longer. You can check the status in the Reviews Management Tool." },
      { question: "Will Google remove a negative review if I report it?", answer: "Only if it breaks Google’s policies. A genuine negative review of a real visit stays up, even if you disagree with it." },
      { question: "Can I sue or contact the reviewer?", answer: "This guide doesn’t give legal advice. If a review contains false statements that harm your business, speak to a lawyer. For most reviews, a calm public reply and a policy report are the right first steps." },
      { question: "How many times can I appeal?", answer: "Google allows one appeal for each reported review after its first decision. Include any new information in that appeal." }
    ],
    sources: [reportReviews, extortionReport, contributionPolicy, fakeEngagement]
  }
};
