import type { BusinessUseGuide } from "@/lib/business-use-guide";

// Each industry owns its copy. The storefront supplies only the shared design comparison.
export const industryBusinessGuides: Record<string, BusinessUseGuide> = {
  automotive: {
    headline: "Review & Social Stands for Car Dealerships",
    heroBody: "The Rate Your Experience stand opens your Google, DealerRater, Cars.com and CarGurus reviews. The Follow Us stand opens Facebook, Instagram, YouTube and TikTok. Choose one or both, and change the links anytime from your account.",
    seoTitle: "Car Dealership Review & Social Stands with NFC",
    seoDescription: "Make dealership reviews easy. Custom NFC and QR stands for car dealerships open Google, DealerRater, Cars.com and your social pages in one tap.",
    keywords: ["car dealership reviews", "dealership review stand", "dealership reviews", "car dealer review sites", "NFC review stand for car dealerships"],
    introduction: "Stands for car dealerships that make dealership reviews easy: one tap opens every review site and social page your customers use.",
    bundle: {
      eyebrow: "Choose your stand",
      title: "More Dealership Reviews or More Followers? Pick Your Stand.",
      body: "Want more reviews? Put the Rate Your Experience stand where keys are handed back. Want more followers? Put the Follow Us stand where customers wait. Choose one, or get both.",
      ctaLabel: "Choose your stand",
      note: "Each stand is ordered on its own. Its Multi-Link page holds up to 20 links and is billed monthly per page. Add, remove or reorder links from your account anytime without reprinting the stand. Stands make your pages easy to reach; they don’t guarantee reviews, ratings or sales.",
      items: [
        { productSlug: "rate-your-experience-stand", label: "For more reviews", title: "Rate Your Experience stand", body: "Customers tap once and pick the review site they already use.", ctaLabel: "Get the reviews stand", linkTypes: ["google_review", "dealerrater", "cars_com", "cargurus", "edmunds", "yelp"] },
        { productSlug: "follow-us-social-media-stand", label: "For more followers", title: "Follow Us stand", body: "Turn visits into followers for new stock, service offers and events.", ctaLabel: "Get the social stand", linkTypes: ["facebook", "instagram", "youtube", "tiktok", "x", "linkedin"] }
      ]
    },
    challengesEyebrow: "Why Multi-Link",
    challengesTitle: "Why Car Dealerships Choose Multi-Link",
    challenges: [
      { title: "One stand, every site", body: "Buyers check different review sites. One tap shows them all, so you don’t need six stands on one desk." },
      { title: "Change links, keep the stand", body: "New listing or new social account? Update the page from your phone. The stand never needs reprinting." },
      { title: "Your dealership up front", body: "The page opens with your logo and name. Preview it before you publish, exactly as customers will see it." },
      { title: "Works on every phone", body: "Customers tap with NFC or scan the printed QR code. No app to download." }
    ],
    recommendationsTitle: "Prefer One Site per Stand?",
    recommendationsBody: "Single-site stands open one page and have no monthly fee.",
    placementTitle: "Where to Put Stands in Your Dealership",
    howItWorksTitle: "How It Works",
    faqTitle: "Car Dealership Stand FAQs",
    productGroupsTitle: "Single-Site Stands",
    productGroups: [
      { title: "Dealer review sites", body: "", productSlugs: ["dealerrater-review-stand", "cars-review-stand", "cargurus-review-stand", "edmunds-review-stand", "autotrader-review-stand", "carfax-review-stand"] },
      { title: "Google and other review sites", body: "", productSlugs: ["google-review-stand", "yelp-review-stand", "facebook-review-stand", "bbb-review-stand"] },
      { title: "Social", body: "", productSlugs: ["instagram-follow-stand", "facebook-follow-stand", "youtube-follow-stand", "tiktok-follow-stand", "linkedin-follow-stand", "x-follow-stand"] },
      { title: "More Multi-Link stands", body: "Also work with a Multi-Link page.", productSlugs: ["check-our-information-stand", "connect-with-us-stand", "explore-our-services-stand"] }
    ],
    recommendations: [],
    placements: [
      { title: "Service desk", productSlug: "rate-your-experience-stand", body: "Where keys are handed back and the visit is fresh. Keep it on the customer side, clear of the card terminal." },
      { title: "Delivery desk", productSlug: "rate-your-experience-stand", body: "Buyers remember the handover. Your salesperson can point to the stand as part of it." },
      { title: "Customer lounge", productSlug: "follow-us-social-media-stand", body: "People waiting for service are already on their phones. Easy time to follow you." },
      { title: "Showroom reception", productSlug: "follow-us-social-media-stand", body: "Shoppers browsing stock can follow you for new arrivals and offers." }
    ],
    steps: [
      { title: "Pick your stands", body: "Choose the reviews stand, the social stand, or both. Multi-Link is already selected from this page." },
      { title: "Add your logo and links", body: "Approve your logo on the stand, then add your links before checkout or later from your account." },
      { title: "Place them and publish", body: "Put the stands on your desks and press Publish. Update the links anytime." }
    ],
    faqs: [
      { question: "What is a Multi-Link stand?", answer: "A stand with your logo, NFC and a printed QR code that opens your own Tap Rater page. That page lists the links you choose, like Google, DealerRater and Cars.com, so customers pick the one they use." },
      { question: "Which review sites matter for a car dealership?", answer: "Google matters most, because its reviews show in search and on Google Maps. Car buyers also read DealerRater, Cars.com, CarGurus and Edmunds. The Rate Your Experience stand can list all of them on one page, with Google first." },
      { question: "How much does it cost?", answer: "The stand is a one-time purchase shown on its product page. Each Multi-Link page is $9.99 per month and holds up to 20 links." },
      { question: "Can I change the links later?", answer: "Yes. Add, remove, rename or reorder links from your Tap Rater account and press Publish. The stand stays the same." },
      { question: "Will it get my dealership more reviews?", answer: "We can’t promise that. The stand makes your review sites easy to reach at the right moment. Customers decide whether to leave a review and what to write." },
      { question: "Can each location have its own page?", answer: "Yes. Each Multi-Link stand has its own page, so every branch or department can list its own links." }
    ]
  },
  "hotel-travel": {
    headline: "Guest Review & Info Stands for Hotels & Rentals",
    seoTitle: "Hotel Guest Review Stands with NFC & QR Code",
    seoDescription: "Make guest reviews easy. Custom NFC and QR code stands for hotels, B&Bs and vacation rentals open Google, Tripadvisor or your guest guide in one tap.",
    keywords: ["hotel reviews", "guest reviews", "hotel review stand", "Tripadvisor review stand", "vacation rental review stand"],
    introduction: "Make hotel reviews easy for guests at your hotel, B&B or vacation rental. A stand at the front desk opens your Google review page, your Tripadvisor page or your guest guide. Give each stand one clear job, so arriving guests find useful information and departing guests can leave a review. Every stand has your logo, NFC and a printed QR code.",
    recommendationsTitle: "Review & Guest Info Stands for Your Hotel",
    placementTitle: "Where to Place Stands Around Your Property",
    howItWorksTitle: "How Your Hotel Stand Works",
    faqTitle: "Hotel and Accommodation Stand FAQs",
    recommendations: [
      { productSlug: "google-review-stand", goal: "Make your property’s review page accessible", reason: "Let departing guests reach the correct hotel’s Google review destination. The stand offers the link without creating a review or promising a rating on the guest’s behalf.", placement: "At a clear, reachable spot beside checkout." },
      { productSlug: "tripadvisor-review-stand", goal: "Open your Tripadvisor property profile", reason: "Connect travelers to the public listing you already use. Confirm the property and available review actions from a guest’s phone before choosing this destination.", placement: "On the reception counter or guest departure desk." },
      { productSlug: "check-our-information-stand", goal: "Share your public guest information", reason: "Open a mobile page covering facilities, breakfast times, transport, or contact options. Your team maintains the information on its existing website, keeping the physical invitation simple.", placement: "At reception or beside the concierge desk." }
    ],
    placements: [
      { title: "Arrival and reception", productSlug: "check-our-information-stand", body: "Give arriving guests a mobile guide to breakfast times, facilities, transport, and reception contact details while they wait to check in. Keep this public page current as seasonal hours change. Room access codes and individual reservation details belong in your private guest communications." },
      { title: "Concierge and shared spaces", productSlug: "tripadvisor-review-stand", body: "Make your property’s Tripadvisor profile available beside the concierge or guest information desk. Travelers can open the correct listing to see its public information and available review options. Check the property name and address, especially when neighboring hotels have similar names." },
      { title: "Departure counter", productSlug: "google-review-stand", body: "Offer departing guests a direct route to your hotel’s Google review page after checkout. Place the stand on the guest side of reception, leaving space for luggage tags and payment equipment. Make the invitation available consistently and let guests decide whether and when to review." }
    ],
    steps: [
      { title: "Choose the guest moment", body: "Start with arrival information or departure reviews, depending on your property’s needs. Select a stand that describes that action. For a small guesthouse, one reception stand may be enough; a larger property can use separate destinations at different desks." },
      { title: "Prepare a public mobile destination", body: "Test the information page or property profile without a staff login. Check the property address and language of the destination. Confirm the property name and logo in the preview before you approve the design and pay." },
      { title: "Introduce the stand to reception staff", body: "Demonstrate a tap and a QR scan from the guest side of the counter. Explain what the link opens so staff can help visitors. Include a destination check when your team updates seasonal facility hours or property information." }
    ],
    faqs: [
      { question: "Which review sites matter for a hotel?", answer: "Start with Google, because its reviews show in search and on Google Maps. Many travelers also check Tripadvisor. Booking.com, Expedia and Airbnb ask their own guests for a review after the stay. The Rate Your Experience stand can list your review pages in one place." },
      { question: "Does it work for B&Bs and vacation rentals?", answer: "Yes. Put a stand at the check-in desk of a B&B or guest house, or on the entry table of a vacation rental. It can open your Google review page, your Tripadvisor page or your guest guide. If guests booked through Airbnb, they leave that review in their Airbnb account." },
      { question: "Can the stand replace a printed guest information booklet?", answer: "It can link to a public digital guide containing the information you choose to publish. The guide itself lives on your website or existing provider. Keep essential instructions available through your usual guest channels as well, and avoid publishing private room or reservation details through a publicly accessible stand." },
      { question: "Can overseas guests use the same stand?", answer: "The stand opens your destination on their phone. Guests can tap with an NFC phone or scan the printed QR code with the camera. Language, connectivity, and any account requirements depend on the guest’s device and destination website. Consider a mobile page with clear language choices if your property serves international travelers." },
      { question: "Can several properties share the same stand design?", answer: "You can use consistent branding while configuring different destination links for each property. Check every address and profile before ordering. Keep the stands organized by property during installation, particularly when the designs look similar, so guests do not reach information or a review page for another location." },
      { question: "Is hotel information hosting included with the stand?", answer: "No. A stand opens one link you choose, such as your website, and does not come with a new website or booking system. If you want several links on one page, add Multi-Link for $9.99 a month. Your website and booking service keep working as they do now." }
    ]
  },
  "healthcare-dental": {
    headline: "Patient Review & Info Stands for Dental & Medical Offices",
    seoTitle: "Patient Review Stands for Dental & Medical Offices",
    seoDescription: "Make patient reviews easy. Custom NFC and QR code stands for dental and medical offices open Google, Healthgrades, Zocdoc or your website in one tap.",
    keywords: ["patient review stand", "patient reviews", "dental office review stand", "doctor review stand", "medical office NFC stand"],
    introduction: "Make patient reviews easy and help patients find your public information. A stand at reception opens your review page, practice website, a service page or a patient resource page. Pick a page that anyone in the waiting room can see. Every stand has your logo, NFC and a printed QR code. Appointments, records and private messages stay in the systems you already use.",
    recommendationsTitle: "Review & Patient Info Stands for Your Practice",
    placementTitle: "Where to Place Stands in Your Dental or Medical Office",
    howItWorksTitle: "How Your Practice Stand Works",
    faqTitle: "Healthcare and Dental Stand FAQs",
    recommendations: [
      { productSlug: "google-review-stand", goal: "Make your Google review page easy to find", reason: "Patients tap or scan to open your office’s Google review page. They choose whether to leave a review and what to write.", placement: "At checkout, where patients finish their visit." },
      { productSlug: "patient-resources-stand", goal: "Make public patient resources easier to find", reason: "Open a general page with visit preparation and useful links. Use a page meant for every patient, not one patient’s document.", placement: "At reception, where staff can explain the destination." },
      { productSlug: "explore-our-services-stand", goal: "Introduce the services your practice offers", reason: "Let patients read about the services you offer. The stand only opens that page. It does not give medical advice.", placement: "In a quiet, reachable part of the waiting area." }
    ],
    placements: [
      { title: "Reception counter", productSlug: "patient-resources-stand", body: "Put the stand on the patient side of reception, away from staff equipment. Patients can open your preparation notes and general resources. It does not check them in or show their records." },
      { title: "Waiting area", productSlug: "explore-our-services-stand", body: "Let patients read about your services while they wait. Use a page that is easy to read on a phone and keep it general. Questions about their own care go to your team." },
      { title: "Departure and information point", productSlug: "check-our-information-stand", body: "Help patients find directions, hours and contact details for their next visit. Place the stand near the exit or information desk. If you have several offices, make sure the page is for this one." }
    ],
    steps: [
      { title: "Choose one public page", body: "Pick a resource, location or service page your team is happy to share at reception. Make sure the stand doesn’t promise something the page can’t do, like check-in." },
      { title: "Check the page with your team", body: "Open the page on a phone and check the practice name, address and layout. Keep links for individual patients in your usual systems. Check your name and logo in the design preview before you approve it." },
      { title: "Test the visitor experience", body: "Tap and scan the stand from the patient side of the desk. Show reception staff what it opens. The printed stand always opens the same link, so choose a page address that will not change. If it might, add Multi-Link ($9.99 a month) so you can change the link anytime." }
    ],
    faqs: [
      { question: "Which review sites matter for a doctor or dentist?", answer: "Start with Google, because its reviews show in search and on Google Maps. Many patients also check Healthgrades, Zocdoc and Vitals when they choose a doctor or dentist. The Rate Your Experience stand can list your review pages in one place." },
      { question: "Can we ask patients for reviews?", answer: "Google allows it if you ask everyone, not only happy patients, and offer nothing in return. Other sites have their own rules, so check them first. When you reply to a review, never share patient details or confirm that the person is a patient." },
      { question: "Does the stand act as a patient portal?", answer: "No. The stand only opens a web page. It is not a patient portal or records system. Link it to a public page, never to a page with one patient’s details." },
      { question: "Can I link to appointment information?", answer: "Yes. Link to your public appointment page or the booking page you already use. Your booking provider handles times and confirmations. Test it on a phone before you order." },
      { question: "Which design works for a reception desk?", answer: "Every stand has your logo, NFC and a printed QR code, so patients can tap or scan. Put it where patients can see it. Staff can help anyone whose phone doesn’t tap." },
      { question: "Can each clinic location have different resources?", answer: "Yes. Give each office its own stand linked to that office’s page, even if they share a brand. Check the address and phone number on each page, and label the stands so they don’t get mixed up." },
      { question: "Do I need a new website or subscription?", answer: "No. A stand can open a page you already have, with no monthly fee. Each stand is $39. If you want several links on one page, add Multi-Link for $9.99 a month. It does not replace your website or booking system." }
    ]
  },
  "home-services": {
    headline: "Review & Service Stands for Contractors & Home Services",
    seoTitle: "Contractor Review Stands with NFC & QR Code",
    seoDescription: "Make customer reviews easy. Custom NFC and QR code stands for plumbers, HVAC, electricians and contractors open Google, Angi or your website in one tap.",
    keywords: ["contractor reviews", "contractor review stand", "home service reviews", "Google review stand for contractors", "Angi review stand"],
    introduction: "Make contractor reviews easy when a job is finished. A stand opens your Google review page, your Angi page or your service page on the customer’s phone. It works for plumbers, electricians, HVAC companies, roofers and other home services. Use it at your office counter, in a showroom or at a trade show. Every stand has your logo, NFC and a printed QR code.",
    recommendationsTitle: "Review & Service Stands for Your Business",
    placementTitle: "Where Contractors Can Use NFC Stands",
    howItWorksTitle: "How Your Home Services Stand Works",
    faqTitle: "Contractor and Home Services Stand FAQs",
    recommendations: [
      { productSlug: "google-review-stand", goal: "Connect customers to your Google review page", reason: "Make your business’s review destination available after a completed customer interaction. Use the profile that represents your company and leave the choice of rating and comments with the customer.", placement: "At a reception or completed-project handover desk." },
      { productSlug: "explore-our-services-stand", goal: "Show homeowners what you offer", reason: "Open your public service page with the work you undertake, service areas, and next-step information. Let prospects browse the details after a conversation instead of relying on a remembered business name.", placement: "At a showroom consultation table or exhibition booth." },
      { productSlug: "check-our-information-stand", goal: "Share contact and project information", reason: "Send visitors to a stable page containing your public contact details, opening hours, or project gallery. Keep customer-specific quotes and private project documents in your usual communication channels.", placement: "Beside samples, brochures, or a service counter." }
    ],
    placements: [
      { title: "Showroom consultation tables", productSlug: "explore-our-services-stand", body: "Help homeowners explore your installation, repair, or renovation services while discussing samples at a consultation table. Link to a public service page that explains the work you undertake and the areas you cover. An enquiry or quote form, if included, stays with your existing website provider." },
      { title: "Trade shows and local events", productSlug: "check-our-information-stand", body: "Give visitors at your home-improvement booth a page they can revisit for contact details, service areas, and completed-project examples. Choose a stable business information URL rather than an event-only promotion. Test it at the venue before welcoming homeowners to the display." },
      { title: "Reception and handover desks", productSlug: "google-review-stand", body: "Make your Google review destination available when a customer finishes a project discussion or collects completion documents. Keep the stand at a clear handover or reception desk and separate the invitation from invoices and warranty decisions. Customers choose their own rating and comments." }
    ],
    steps: [
      { title: "Choose one homeowner action", body: "Decide whether visitors need a service overview, project information, or your review destination. Match the stand to that purpose and the place it will sit. Start with the location that receives the most relevant in-person questions rather than duplicating every digital channel." },
      { title: "Prepare the right public page", body: "Check that your destination describes your service area and provides a clear way to contact the business. Test it without being signed into your website editor. Confirm the company name and logo in the preview before approving the order." },
      { title: "Demonstrate it during conversations", body: "Show your team what opens when a customer taps or scans. Keep the stand facing visitors, with room for a phone to approach it. Review the destination after a website redesign or service-area change so an old link does not interrupt a promising enquiry." }
    ],
    faqs: [
      { question: "Which review sites matter for a contractor?", answer: "Start with Google, because its reviews show in search and on Google Maps. Then use the sites where customers find you, such as Angi, Houzz, Thumbtack, Nextdoor or BBB. Yelp asks businesses not to request reviews, so use a Yelp stand only to help customers find your page." },
      { question: "Does it work for plumbers, electricians and HVAC companies?", answer: "Yes. It works for plumbers, electricians, HVAC companies, roofers, landscapers and cleaners. All you need is a flat surface to put it on, like an office counter, a showroom table or a trade show booth, and a page to open." },
      { question: "Can the stand open a quote request form?", answer: "An information or service stand can point to your existing public enquiry page. Your website or form provider handles the submission and follow-up. Choose a general form intended for new enquiries, rather than a private estimate or a link containing a previous customer’s project details or personal information." },
      { question: "Is it useful for a contractor without a showroom?", answer: "Yes. Bring the stand with you and set it on the customer’s counter while you go over the finished job. The customer can tap or scan it to open your review page. It also works on a table at trade shows and local events." },
      { question: "Can I show a portfolio of completed projects?", answer: "Yes. Link to a public gallery or portfolio page you maintain, using images and project details you have permission to publish. Your website controls the gallery and its updates. Keep the destination focused enough that homeowners can understand your services without navigating through unrelated pages on a small screen." },
      { question: "Will the stand create Google reviews automatically?", answer: "No. It provides access to the review destination for your business. Customers decide whether to sign in, write a review, or leave a rating. The stand does not guarantee reviews, ratings, or enquiries, and should not be used to offer rewards in exchange for a particular response." },
      { question: "Can my service links change without new printed copy?", answer: "You can update the page on your website anytime. The printed stand always opens the same address, though. If that address might change, or you want several links, add Multi-Link for $9.99 a month so you can change the links anytime." }
    ]
  },
  legal: {
    headline: "Client Review & Info Stands for Law Firms",
    seoTitle: "Law Firm Review Stands with NFC & QR Code",
    seoDescription: "Make client reviews easy. Custom NFC and QR code stands for law firms and attorneys open Google, Avvo or your practice pages in one tap.",
    keywords: ["law firm reviews", "attorney reviews", "client reviews", "law firm review stand", "QR code for law firm"],
    introduction: "Make client reviews easy at your law firm, and help visitors find your public information. A stand at reception opens your Google review page, your Avvo page, a practice-area page or your website. Pick a page meant for anyone, and make sure it shows the right office. Every stand has your logo, NFC and a printed QR code. Private client messages stay in the systems you already use.",
    recommendationsTitle: "Review & Info Stands for Your Law Firm",
    placementTitle: "Where to Place Stands in a Legal Office",
    howItWorksTitle: "How Your Law Office Stand Works",
    faqTitle: "Law Firm Stand FAQs",
    recommendations: [
      { productSlug: "google-review-stand", goal: "Make your Google review page easy to find", reason: "Clients tap or scan to open your firm’s Google review page. They choose whether to leave a review and what to write.", placement: "At reception, where clients leave." },
      { productSlug: "explore-our-services-stand", goal: "Introduce your practice areas", reason: "Help visitors read about the services your firm offers. The stand only opens that page. It does not give legal advice.", placement: "In a reception waiting area or public event display." },
      { productSlug: "check-our-information-stand", goal: "Share public office information", reason: "Open a page with your office address, contact details and visitor information. Make sure it shows the right office and what to do next.", placement: "At reception or the visitor information desk." }
    ],
    placements: [
      { title: "Reception desk", productSlug: "check-our-information-stand", body: "Help visitors find your office address, hours and contact options from the front of the desk. If you have several offices, link to this office’s page. Keep the stand separate from client check-in." },
      { title: "Waiting and consultation areas", productSlug: "explore-our-services-stand", body: "Point visitors to your practice-area pages, such as estate planning or family law. Place the stand next to your firm brochures. Questions about someone’s own matter still go through your normal consultation process." },
      { title: "Seminars and professional events", productSlug: "linkedin-follow-stand", body: "Help seminar guests follow your firm on LinkedIn from the registration or networking table. Use your firm’s public profile. Guests decide whether to follow." }
    ],
    steps: [
      { title: "Choose the page", body: "Pick office information, practice areas or a professional profile, depending on where the stand goes. Keep it separate from confidential intake or client messages." },
      { title: "Review the link and design", body: "Ask whoever runs your website to confirm the page and office details. Open it without logging in. Check your firm name and logo in the preview before you approve the design and pay." },
      { title: "Check the reception experience", body: "Tap and scan the stand from the visitor side of the counter. Tell reception staff what it opens. The printed stand always opens the same link, so choose a page that will stay at the same address. If it might move, add Multi-Link ($9.99 a month) so you can change the link anytime." }
    ],
    faqs: [
      { question: "Which review sites matter for a law firm?", answer: "Start with Google, because its reviews show in search and on Google Maps. Many people also check Avvo, Martindale and Lawyers.com when they choose an attorney. The Rate Your Experience stand can list your review pages in one place." },
      { question: "Can a law firm ask clients for reviews?", answer: "Google allows it if you ask everyone, not only happy clients, and offer nothing in return. State bars have their own rules about reviews and testimonials, so check yours first. When you reply to a review, never share case details or confirm that the person is a client." },
      { question: "Can visitors send confidential documents through the stand?", answer: "No. The stand only opens a web page. It does not collect or store documents. Use your firm’s secure systems for confidential files, and link the stand to general information." },
      { question: "Can the stand link to a consultation booking page?", answer: "Yes. Link to a page that includes your booking tool. Your scheduling provider handles times and details. Tapping the stand does not book a meeting or make someone a client." },
      { question: "Should the link represent an attorney or the whole firm?", answer: "It depends on where the stand goes. A shared reception desk usually needs firm or office information. At an event, an attorney’s own profile can work. Make sure the design and the page match." },
      { question: "Can multiple offices use consistent branding?", answer: "Yes. Every stand can carry the firm’s name and logo while each one opens its own office page. Check each office’s address and contact details before you order, and label the stands so they don’t get mixed up." },
      { question: "Is there a monthly fee?", answer: "None. A stand opens one page you choose, with no monthly fee. Each stand is $39. Your firm keeps that page up to date. If you want several links on one page, add Multi-Link for $9.99 a month. It is a link page, not a client portal." }
    ]
  },
  "real-estate": {
    headline: "Review & Open House Stands for Real Estate Agents",
    seoTitle: "Real Estate Review Stands with NFC & QR Code",
    seoDescription: "Make client reviews easy. Custom NFC and QR code stands for real estate agents and open houses open Google, Zillow or your listings in one tap.",
    keywords: ["real estate reviews", "real estate agent reviews", "real estate review stand", "Zillow review stand", "open house QR code stand"],
    introduction: "Make real estate reviews easy at closings, and share your listings at open houses. A stand opens your Google review page, your Zillow profile or your listings page on a phone. Choose a page that stays useful after the visit, and make sure it shows the right agent or office. Every stand has your logo, NFC and a printed QR code.",
    recommendationsTitle: "Review & Open House Stands for Your Business",
    placementTitle: "Where to Place Real Estate Stands",
    howItWorksTitle: "How Your Real Estate Stand Works",
    faqTitle: "Real Estate Stand FAQs",
    recommendations: [
      { productSlug: "google-review-stand", goal: "Make your Google review page easy to find", reason: "Clients tap or scan to open your Google review page. They choose whether to leave a review and what to write.", placement: "On the closing table or at your office reception." },
      { productSlug: "zillow-review-stand", goal: "Open your Zillow professional profile", reason: "Give visitors a route to the profile you already maintain. Verify that the supplied URL identifies the right professional or business and shows the public information you intend to share.", placement: "At your office reception or client meeting table." },
      { productSlug: "check-our-information-stand", goal: "Share public property and office information", reason: "Open a property overview or agent website that visitors can revisit after a tour. Use a stable public destination and keep the available listing information current through your existing website.", placement: "On the welcome table at an open house." }
    ],
    placements: [
      { title: "Open house welcome table", productSlug: "check-our-information-stand", body: "Let visitors open a mobile property overview while collecting a brochure at the welcome table. Include the public listing details and agent contact options you want them to revisit after the tour. The printed stand always opens the same link, so if it moves between properties, link it to a listings page that stays at the same address." },
      { title: "Agency reception", productSlug: "zillow-review-stand", body: "Make your Zillow professional profile easy to find when clients meet you at the agency. Confirm that the destination identifies the intended agent or team and displays the public information you want visitors to explore. Label shared reception displays clearly when several agents use the same office." },
      { title: "Property displays and local events", productSlug: "instagram-follow-stand", body: "Keep a neighborhood or property conversation going through the Instagram profile where you publish listings and local updates. Place the stand beside your agent display or brochures. A profile URL stays useful longer than a single property post, but still needs checking when account details change." }
    ],
    steps: [
      { title: "Choose a lasting visitor destination", body: "Decide whether the stand should open one property, your broader website, or a professional profile. Consider how long the destination will remain useful. The printed stand always opens the same link. A listings page suits a stand you reuse; a single-property link stops being useful once the home sells. Add Multi-Link ($9.99 a month) if you want to change the link for each open house." },
      { title: "Confirm identity and content", body: "Test the public link on a phone and confirm the agent, office, and property details. Check that photos and descriptions are appropriate to share. Review the business name and logo in the preview so the physical stand and online destination clearly belong together." },
      { title: "Test before every event", body: "Set up the stand where a visitor can reach it without moving brochures or other materials. Try NFC and the printed QR if included. Make the link check part of your open house preparation, especially when you change properties or update a website’s listing addresses." }
    ],
    faqs: [
      { question: "Which review sites matter for a real estate agent?", answer: "Start with Google, because its reviews show in search and on Google Maps. Many buyers and sellers also check Zillow, Realtor.com and Homes.com. The Rate Your Experience stand can list your review pages in one place." },
      { question: "When should an agent ask for a review?", answer: "Right after closing, while the client is still with you. Ask every client, not only the happy ones, and offer nothing in return. Each review site has its own rules, so check them first." },
      { question: "Can I use the same stand at different open houses?", answer: "Yes, if it opens a page that stays the same, such as your listings page. The printed stand always opens the same link, so it cannot be pointed at each new property. To do that, add Multi-Link ($9.99 a month) and update the link anytime." },
      { question: "Does tapping the stand register a lead?", answer: "Opening a link does not automatically register a visitor or submit contact details. If your destination includes a form, your existing website or form provider manages that process. Make the purpose of any sign-up clear and keep the stand’s wording consistent with what a visitor actually sees." },
      { question: "Can visitors open a listing without following my social account?", answer: "Yes, if the stand points directly to a public property or website page that allows it. A social profile may have different viewing or sign-in requirements. Choose a destination based on the information visitors need, and test it from a phone that is not signed into your own accounts." },
      { question: "Which design suits an open house?", answer: "Every stand shows your name and logo with an NFC tap area and a printed QR code, so visitors can tap or scan at the welcome table. Place the stand within reach rather than expecting guests to interact with it from across a room." },
      { question: "Can one stand offer listings, contact details, and social links?", answer: "Yes, with Multi-Link. For $9.99 a month the stand opens one page with up to 20 links, such as listings, contact details and social profiles, and you can change them anytime. Without it, the stand opens one page, which can be your website." }
    ]
  },
  "beauty-salon-wellness": {
    headline: "Review, Booking & Instagram Stands for Salons & Spas",
    seoTitle: "Salon Review & Booking Stands with NFC & QR Code",
    seoDescription: "Make salon reviews easy. Custom NFC and QR code stands for hair salons, nail salons, barbershops and spas open Google, Instagram or booking in one tap.",
    keywords: ["salon review stand", "salon reviews", "hair salon review stand", "nail salon QR code stand", "barbershop NFC stand"],
    introduction: "Make salon reviews and rebooking easy at your hair salon, nail salon, barbershop or spa. Tap Rater stands open your Google review page, booking or service page, or Instagram profile from the reception desk. Give each stand a clear role so clients know whether they are browsing treatments, viewing your work, or sharing their experience. Every stand has your logo, NFC and a printed QR code for clients who prefer scanning.",
    recommendationsTitle: "Review, Service & Instagram Stands for Your Salon",
    placementTitle: "Where to Place Stands in Your Salon or Spa",
    howItWorksTitle: "How Your Salon Stand Works",
    faqTitle: "Salon, Spa, and Beauty Stand FAQs",
    recommendations: [
      { productSlug: "google-review-stand", goal: "Make your Google review page easy to find", reason: "Give clients a convenient way to find the correct location’s review page. Leave the timing, wording, and rating up to them rather than making feedback part of a discount or reward.", placement: "Beside checkout after the appointment is complete." },
      { productSlug: "instagram-follow-stand", goal: "Share your latest work and inspiration", reason: "Open your public Instagram portfolio so clients can explore styles and updates after their visit. Use a profile your team actively maintains and show work you have permission to share.", placement: "At checkout or beside the retail product display." },
      { productSlug: "explore-our-services-stand", goal: "Make your service information easy to browse", reason: "Link to your existing service menu with descriptions, prices, or a route to booking. Your website or booking provider remains responsible for availability and appointment confirmations.", placement: "At reception or in the waiting area." }
    ],
    placements: [
      { title: "Reception and waiting area", productSlug: "explore-our-services-stand", body: "Let salon and spa clients browse your current treatment menu, prices, and available service information while waiting. Link to the page for that location, with a clear route to your existing booking provider if offered. The provider continues to manage appointments and confirmations." },
      { title: "Checkout counter", productSlug: "google-review-stand", body: "Make your salon’s Google review page available once the appointment is complete. Leave enough space beside checkout for a phone to reach the stand, separate from payment and tipping instructions. Offer the same optional invitation to all clients without connecting feedback to a discount." },
      { title: "Retail display or portfolio area", productSlug: "instagram-follow-stand", body: "Help clients discover your latest styles, finished work, and salon updates on Instagram while browsing aftercare products. Place the stand beside the retail display or portfolio, away from wet treatment surfaces. Use the salon’s maintained public profile so clients can choose whether to follow." }
    ],
    steps: [
      { title: "Choose the client action", body: "Pick service browsing, social connection, or reviews as the first use. Match the product to the point in the visit where that action makes sense. One well-placed stand can be easier for staff to explain than a collection of unrelated links at reception." },
      { title: "Check the salon and provider details", body: "Open the destination as a client would and verify the location, service menu, and public profile. If booking is available, confirm that it leads to the right team or provider. Review your logo and business name in the design preview before approval." },
      { title: "Make the stand part of reception setup", body: "Test a tap and a QR scan from the client side of the desk. Show staff which page opens and how to describe it briefly. The printed stand always opens the same link, so if your booking or profile address may change, add Multi-Link ($9.99 a month) and update the link anytime." }
    ],
    faqs: [
      { question: "Which review sites matter for a salon or spa?", answer: "Start with Google, because its reviews show in search and on Google Maps. Many clients also read Yelp, and some booking apps show reviews too. Yelp asks businesses not to request reviews, so use a Yelp stand only to help clients find your page." },
      { question: "Does it work for nail salons and barbershops?", answer: "Yes. It works for hair salons, nail salons, barbershops, spas and beauty studios. All you need is a counter to put it on and a page to open, such as your Google review page, booking page or Instagram profile." },
      { question: "Can clients book their next appointment from a stand?", answer: "A service page can include a link to your existing booking provider. The provider handles available times, deposits, cancellations, and confirmations; the stand does not manage those functions. Choose a destination that clearly identifies the salon location and service provider so clients can take the next step without guessing." },
      { question: "Can separate stylists use different destinations?", answer: "Yes. You can configure stands for different public profiles or service pages. Decide whether a shared reception stand should represent the whole salon or a specific provider. Use clear branding and placement. A printed stand always opens the same link, so if a stylist’s booking or profile address may change, add Multi-Link to update it anytime." },
      { question: "Should I choose Instagram or a Google Review stand first?", answer: "Choose based on the conversation you want to support. Instagram suits showing your portfolio and keeping clients connected with updates. Google suits making the review destination accessible after a visit. Neither action happens automatically; clients decide whether to follow, sign in, or submit feedback when the page opens." },
      { question: "Can the stand match my salon branding?", answer: "Yes. Every stand carries your logo, an NFC tap area and a printed QR code, and you can add a short line, like your salon name, a welcome or a quote. You review the design preview before you pay. Each stand is $39." },
      { question: "Can I combine my service menu and social profiles?", answer: "Yes. Link to your website if it already has those choices, or add Multi-Link for $9.99 a month to put up to 20 links on one page you can change anytime. Your booking platform still handles appointments." }
    ]
  },
  "ecommerce-online-brand": {
    headline: "NFC & QR Stands for Online Brands & Pop-Up Shops",
    seoTitle: "NFC & QR Stands for Online Brands & Pop-Up Shops",
    seoDescription: "Bring your online brand to markets and pop-ups with NFC stands for store information, Instagram, and TikTok. Compare logo stands and event setup tips.",
    introduction: "Connect an in-person product discovery with the online brand you have built. Tap Rater stands help shoppers at pop-ups, markets, and showrooms open your existing store information or social profiles on their phones. Choose a destination they can revisit after the event, rather than making them remember an account name. Custom stands include NFC, your logo and a printed QR code. Your ecommerce platform continues to manage shopping, payments, shipping, and customer accounts.",
    recommendationsTitle: "Recommended Stands for Online Brands",
    placementTitle: "Where to Place Stands at Pop-Ups and Markets",
    howItWorksTitle: "How Your Brand’s NFC Stand Works",
    faqTitle: "Online Brand and Pop-Up Stand FAQs",
    recommendations: [
      { productSlug: "check-our-information-stand", goal: "Open your brand’s public store information", reason: "Send shoppers to a useful website page with product information, store links, or care guidance. Choose a stable destination that remains helpful when the event is over.", placement: "Beside your main product display or information table." },
      { productSlug: "instagram-follow-stand", goal: "Connect visitors to your Instagram brand page", reason: "Give shoppers a route to product photography, launches, and updates you publish. This supports an ongoing connection without requiring visitors to search through similarly named accounts.", placement: "At the checkout or packing counter." },
      { productSlug: "tiktok-follow-stand", goal: "Share your demonstrations and brand stories", reason: "Open the TikTok profile where you publish product videos or behind-the-scenes content. Check how the public profile appears on a phone before using it as the event destination.", placement: "Near a product demonstration or discovery display." }
    ],
    placements: [
      { title: "Product discovery table", productSlug: "check-our-information-stand", body: "Connect a pop-up display to your online brand’s product information, care guidance, or store page. Choose a destination that remains useful after the event and when individual items sell out. Keep it beside the relevant products so shoppers understand what they will find before tapping." },
      { title: "Checkout and packing station", productSlug: "instagram-follow-stand", body: "Give customers waiting for gift wrapping or packing a way to find your brand’s launches and product photography on Instagram. Place the stand on the shopper’s side of the counter with room for bags and receipts. Make clear that opening the profile is optional and separate from paying for the order." },
      { title: "Demonstration area", productSlug: "tiktok-follow-stand", body: "Let shoppers revisit the product demonstrations and behind-the-scenes videos you share on TikTok after leaving your booth. Place the stand next to the demonstration table and test the public profile on a phone. The profile should support the explanation your team gives at the event." }
    ],
    steps: [
      { title: "Choose what happens after discovery", body: "Decide whether visitors should explore your website or find a social profile. Choose the stand that matches that next step. Avoid a destination tied to one shopping cart or a temporary session; the same public link should work for different visitors throughout the event." },
      { title: "Review the mobile brand experience", body: "Test your link on a phone without using a store administrator login. Confirm the brand name, page loading, and navigation back to relevant products. Approve the business details and logo in the design preview before payment." },
      { title: "Include a link test in event setup", body: "After arranging the display, try the stand from the shopper’s side of the table. Check NFC and the printed QR if included. Make sure staff know the destination and recheck it before the next pop-up, especially after a store redesign or social account change." }
    ],
    faqs: [
      { question: "Does Tap Rater process online orders from the stand?", answer: "No. The stand opens your supplied destination, and your ecommerce platform handles products, carts, payments, shipping, and customer accounts. Choose a public store or information page that works for new visitors. A stand is a way to reach that experience, not a replacement for your online checkout." },
      { question: "Can shoppers use the link after the pop-up ends?", answer: "They can revisit a public page through their browser history or other ways they save it. Choose a destination you intend to maintain after the event, such as your main store information or social profile. Avoid building the experience around a temporary promotion that will leave visitors at an expired page." },
      { question: "Can one stand connect to multiple social channels?", answer: "A stand opens one page. To offer several channels and your store together, link to a page on your own website or add Multi-Link for $9.99 a month, with up to 20 links you can change anytime." },
      { question: "Will tapping automatically subscribe someone to updates?", answer: "No. Opening a website or social profile does not automatically subscribe a visitor or submit their contact information. Any newsletter form belongs to your existing provider, and a social follow is the visitor’s choice. Describe the destination clearly rather than implying that tapping completes a sign-up." },
      { question: "Which design should I take to a market?", answer: "Every stand gives shoppers both a tap and a camera-scan option and shows your logo. Plan for a reachable tabletop position. Check the venue connection before relying on any online destination as your only source of product information." }
    ]
  },
  "retail-local-business": {
    headline: "Review & Social Stands for Retail Stores & Local Shops",
    seoTitle: "Retail Store Review Stands with NFC & QR Code",
    seoDescription: "Make customer reviews easy. Custom NFC and QR code stands for retail stores, boutiques and local shops open Google, Instagram or your website in one tap.",
    keywords: ["store reviews", "customer reviews", "retail review stand", "shop review stand", "retail QR code stand"],
    introduction: "Make customer reviews easy while shoppers are still at your counter. A stand opens your store’s Google review page, Instagram profile or website on their phone. Give each stand one clear job, like reviews at checkout or new arrivals by the entrance. Every stand has your logo, NFC and a printed QR code. Your website and store systems still handle sales.",
    recommendationsTitle: "Review & Social Stands for Your Shop",
    placementTitle: "Where to Place Stands in Your Shop",
    howItWorksTitle: "How Your Retail Stand Works",
    faqTitle: "Retail and Local Business Stand FAQs",
    recommendations: [
      { productSlug: "google-review-stand", goal: "Make your store’s Google review page easy to find", reason: "Offer shoppers a route to the review destination for the branch they visited. Keep feedback optional and separate from discounts, returns decisions, or any request for a particular rating.", placement: "Beside checkout, clear of the payment terminal." },
      { productSlug: "instagram-follow-stand", goal: "Share new arrivals and store updates", reason: "Open the Instagram profile you use for product launches and shop news. A visible account destination helps shoppers find the correct store without remembering its exact social handle.", placement: "Near a new-arrivals display or packing area." },
      { productSlug: "check-our-information-stand", goal: "Answer routine store information questions", reason: "Link to a public page with hours, contact details, services, or collection information. Keep those details up to date on your existing website so shoppers can revisit them later.", placement: "At the service counter or collection desk." }
    ],
    placements: [
      { title: "Checkout counter", productSlug: "google-review-stand", body: "Offer shoppers a direct route to this store’s Google review page after their purchase. Place the stand beside checkout with space for bags and the card terminal. For a chain or local business with several branches, verify that the link opens the location the shopper actually visited." },
      { title: "Service and collection desks", productSlug: "check-our-information-stand", body: "Help shoppers find store hours, collection instructions, and public returns information while waiting at the service desk. Keep the destination focused on this branch’s processes. Staff and your existing order systems still handle individual collections, refunds, and private order details." },
      { title: "Seasonal and new-arrivals displays", productSlug: "instagram-follow-stand", body: "Connect a seasonal collection or new-arrivals display to the shop’s Instagram updates. A stable store profile can stay useful as featured products change. Position the stand where customers can reach it without moving merchandise, and check that the account represents the right store." }
    ],
    steps: [
      { title: "Match the stand to the counter", body: "Choose reviews for a completed visit, information for a service desk, or a social profile for product discovery. Start with one clear invitation. If you have multiple checkout lanes, decide whether each needs the same destination or a different customer action." },
      { title: "Verify the store location", body: "Open the link as a shopper and check the branch name, address, and public information. Test how it works without a staff account. Check your store name and logo in the design preview before you approve it." },
      { title: "Test it and choose a lasting link", body: "Try the finished stand from the customer side of the counter and demonstrate it to the team. The printed stand always opens the same link, so choose a page or profile address that will not change. If it might, add Multi-Link ($9.99 a month) so you can change the link anytime." }
    ],
    faqs: [
      { question: "Which review sites matter for a store?", answer: "Start with Google, because its reviews show in search and on Google Maps. Facebook reviews help too if your shoppers follow you there. Many shoppers also read Yelp, but Yelp asks businesses not to request reviews, so use a Yelp stand only to help people find your page." },
      { question: "Does it work for boutiques and small shops?", answer: "Yes. One stand by the register is enough to start. It works for boutiques, gift shops, pet stores, markets and other local shops. All you need is a counter to put it on and a page to open." },
      { question: "Can each store branch open a different review page?", answer: "Yes. Configure each stand with the destination for the correct location, then verify the name and address shown on the page. Keep stands organized by branch when distributing them. Similar branding does not mean the links are interchangeable, particularly when individual shops have separate Google profiles or public service pages." },
      { question: "Can I use a stand for collection or returns information?", answer: "An information stand can open a public page explaining your store’s processes. Your own systems and staff continue to handle individual orders, refunds, and returns. Avoid using a customer-specific order link as the shared destination, and make clear whether the page provides instructions or offers an actual service request form." },
      { question: "Does a Google Review stand guarantee more positive ratings?", answer: "No. It makes the review destination easier to reach, but customers decide whether to leave a review and what rating to give. Offer the option consistently and do not tie it to rewards or a favorable outcome. The platform may also require the shopper to sign in before submitting." },
      { question: "Can shoppers scan instead of using NFC?", answer: "Yes. Every stand has a printed QR code as well as NFC. Position the stand within comfortable reach and let customers choose the connection method their phone supports." },
      { question: "Can a stand show several store links at once?", answer: "A stand opens one page, such as your store information page. To show several links, add Multi-Link for $9.99 a month. It holds up to 20 links, such as store information and social profiles, and you can change them anytime." }
    ]
  }
};
