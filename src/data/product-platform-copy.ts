/**
 * Platform-specific copy for product pages: who uses each stand and where it works best.
 * Keeps each product page distinct from the shared template text. Keyed by product slug.
 * The Google Review Stand has its own longer sections and is not listed here.
 * Keep claims factual and policy-safe: no incentives, no review gating, and no requests for
 * reviews where the platform forbids them (Yelp).
 */
export type ProductPlatformCopy = {
  audience: string;
  placement: string;
  setup?: {
    heading: string;
    instructions: string;
    businessHref: string;
    businessLabel: string;
    originalDescription: string;
    description: string;
  };
};

export const productPlatformCopy: Record<string, ProductPlatformCopy> = {
  "yelp-review-stand": {
    audience: "Restaurants, salons, auto shops and home service businesses whose customers look them up on Yelp. Yelp asks businesses not to request reviews, so this stand simply helps people find your Yelp page, where they can see photos, hours and what others say.",
    placement: "Somewhere customers pause on their own, such as the host stand, the waiting area or beside the register. Avoid handing it over with the bill or pointing customers to it, since Yelp discourages businesses from steering people toward reviews."
  },
  "facebook-review-stand": {
    audience: "Local businesses with an active Facebook Page, such as cafés, gyms, salons and community services. Facebook uses recommendations rather than star ratings, and customers must be logged in to Facebook to recommend your Page.",
    placement: "At checkout or the front desk, where customers already have their phone out. A recommendation takes a minute, so a counter where people wait for a receipt or an order works better than a busy doorway."
  },
  "tripadvisor-review-stand": {
    audience: "Restaurants, hotels, attractions and tour operators that travelers compare on Tripadvisor. Tripadvisor allows businesses to invite reviews from every guest, as long as nothing is offered in return and no one is singled out.",
    placement: "Where a visit naturally ends: the hotel front desk at checkout, the restaurant host stand, or the meeting point where a tour finishes. Guests can tap before they leave and finish the review later."
  },
  "airbnb-review-stand": {
    audience: "Airbnb hosts with entire homes, guest suites or rooms. Only guests who stayed can review a listing, and they do it through Airbnb after checkout, within 14 days.",
    placement: "Inside the rental, next to the house manual or checkout instructions. The stand opens your listing, so guests can also save it for their next trip or share it with friends."
  },
  "vrbo-review-stand": {
    audience: "Vacation rental owners and property managers who list on Vrbo, from beach houses to cabins. Vrbo collects reviews from guests who booked and stayed, so the stand reminds them where your property lives on Vrbo.",
    placement: "On the kitchen counter or entry table beside the welcome book. Families often split tasks at checkout, so a spot everyone passes works better than a bedroom."
  },
  "agoda-review-stand": {
    setup: {
      heading: "Which Agoda link should go on the hotel stand?",
      instructions: "Open your public Agoda property page in a private browser window. Check the address and photos, especially if you operate nearby hotels under the same brand. Copy the property link without guest or reservation details. The stand opens your listing. Guests who booked through Agoda can follow their own post-stay review invitation.",
      businessHref: "/business/hotel-travel",
      businessLabel: "Compare NFC stands for hotels and guesthouses",
      originalDescription: "Help guests find the right property on Agoda when they plan their next stay. Custom logo, NFC tap and QR code. Ready to use.",
      description: "Give hotel guests a direct link to your Agoda property listing with a custom NFC review stand. Add your logo and a QR code for the front desk."
    },
    audience: "Hotels, hostels and guesthouses that get bookings through Agoda, which is especially popular with travelers from Asia. Agoda invites guests who booked through it to review after their stay.",
    placement: "At the front desk where guests return keys and settle extras, or in the lobby near the elevators. Keep it on the guest side of the desk, away from registration forms."
  },
  "hotels-review-stand": {
    audience: "Hotels and inns listed on Hotels.com. Its reviews come from guests who booked and stayed, so the stand helps those guests find your property page again after checkout.",
    placement: "On the front desk at checkout, or in a guest room beside the TV or welcome card. A room placement suits properties with express checkout, where guests may never see the desk."
  },
  "zillow-review-stand": {
    audience: "Real estate agents, teams and property managers with a Zillow profile. Reviews on an agent profile come from past buyers, sellers and renters, and they are often the first thing new clients read.",
    placement: "At the closing table, an open house sign-in desk or the brokerage reception. Closing day suits it: the client has just finished working with you and has a moment to share honest feedback."
  },
  "realtor-review-stand": {
    setup: {
      heading: "Should you link to an agent or a brokerage?",
      instructions: "For a closing appointment, use the public Realtor.com profile of the agent who worked with the client. For a shared reception desk, use the office profile if the whole team serves visitors. Check the name, photo and service area on a phone before approving the design.",
      businessHref: "/business/real-estate",
      businessLabel: "Compare stands for agents and brokerages",
      originalDescription: "Give buyers a shortcut to your Realtor.com page after meeting you in person. Custom logo, NFC tap and QR code. Ready to use.",
      description: "Share your Realtor.com agent or brokerage profile at closings and client meetings. Customize an NFC review stand with your logo and a printed QR code."
    },
    audience: "Agents and brokerages with a Realtor.com agent profile, where buyers and sellers can see ratings and recommendations from past clients alongside current listings.",
    placement: "At the brokerage front desk, on the table during listing presentations, or at closing. Agents who meet clients in cafés can keep a stand in the car for signing appointments."
  },
  "homes-review-stand": {
    setup: {
      heading: "Choose a Homes.com link for your open house",
      instructions: "For a sign that travels with you each weekend, link to your Homes.com agent profile so visitors can find your current listings. For a stand dedicated to one property, open the listing on a second phone and check the street address and unit number. Recheck the destination before moving that stand to a new showing.",
      businessHref: "/business/real-estate",
      businessLabel: "Explore NFC stands for open houses",
      originalDescription: "Let visitors return to your chosen Homes.com page after an open house. Custom logo, NFC tap and QR code. Ready to use.",
      description: "Help open house visitors save your Homes.com listing or find your agent profile. Add your logo to a custom real estate stand with NFC and a QR code."
    },
    audience: "Agents and brokerages listed on Homes.com, where buyers browsing homes can also read about the agent behind each listing.",
    placement: "At open houses beside the sign-in sheet and at the brokerage reception. Open house visitors can tap to see your other listings even if they are not ready to buy."
  },
  "apartments-review-stand": {
    audience: "Apartment communities and property management companies with a listing on Apartments.com. Reviews come from current and former residents, and renters read them closely before touring.",
    placement: "In the leasing office, the mail room or the fitness center: places residents visit regularly. Avoid the lobby door, where people pass quickly with their hands full."
  },
  "zocdoc-review-stand": {
    audience: "Doctors, dentists and specialists who take bookings through Zocdoc. Zocdoc only accepts reviews from patients who booked through it, and the same profile lets new patients book their next visit.",
    placement: "At checkout after the appointment, on the patient side of the counter. Keep it away from forms, screens and anything showing patient information."
  },
  "healthgrades-review-stand": {
    audience: "Physicians, specialists and group practices with a Healthgrades profile, where patients compare doctors by experience, ratings and patient survey results.",
    placement: "At the checkout window after the visit. Staff should never ask about or reply with any patient's health details, so keep the invitation general: share your experience if you would like to."
  },
  "vitals-review-stand": {
    audience: "Doctors and practices whose patients look them up on Vitals, which shows ratings for things like wait time, bedside manner and staff friendliness.",
    placement: "At the front desk when patients check out, or in the waiting room if they wait for prescriptions or paperwork. Keep it clear of sign-in sheets and anything with patient details."
  },
  "ratemds-review-stand": {
    audience: "Doctors and dentists in the U.S. and Canada with a RateMDs profile. Patients rate staff, punctuality, helpfulness and knowledge, so the reviews often mention the whole visit, not just the doctor.",
    placement: "Beside the checkout counter, where patients book their next appointment. Make the invitation the same for every patient and do not offer anything in return."
  },
  "opencare-review-stand": {
    audience: "Dental practices that receive new patients through Opencare, which matches people with dentists and shows reviews on each practice profile.",
    placement: "At the reception desk when patients schedule their next cleaning. The stand works best on a counter facing the patient, separate from payment terminals and treatment plans."
  },
  "cars-review-stand": {
    audience: "Franchise and independent dealerships with a Cars.com dealer profile. Cars.com owns DealerRater, so shoppers comparing inventory also see what past customers say about your sales and service.",
    placement: "In the vehicle delivery area, where buyers wait while paperwork is finished, or at the service advisor desk when customers collect their car."
  },
  "autotrader-review-stand": {
    audience: "Dealerships that advertise inventory on Autotrader. Dealer reviews sit next to your listings, so shoppers judge the dealership as well as the car.",
    placement: "On the sales desk or in the finance office waiting area. A second stand at the service drive reaches customers who return for maintenance."
  },
  "cargurus-review-stand": {
    audience: "Dealerships listed on CarGurus, where shoppers see deal ratings for each car and reviews of the dealership that sells it.",
    placement: "At the delivery desk where buyers sign and collect keys. Customers usually have their phone out to set up the car, which makes a quick tap easy."
  },
  "dealerrater-review-stand": {
    audience: "Dealerships with a DealerRater profile. Reviews can name the salesperson, finance manager or service advisor who helped, which makes them useful for recognizing staff.",
    placement: "In the finance office, the delivery bay and the service lane. Each department can keep its own stand so customers review the team they worked with."
  },
  "edmunds-review-stand": {
    audience: "Dealerships whose customers research on Edmunds, where shoppers read vehicle reviews and dealer reviews for both sales and service.",
    placement: "At the service checkout counter and the sales delivery area. Service customers return several times a year, so the service counter often reaches more people."
  },
  "carfax-review-stand": {
    audience: "Dealerships and independent repair shops with a CARFAX profile. Service shops on CARFAX can be found by drivers looking for maintenance, and their reviews sit beside the shop's details.",
    placement: "At the service counter where customers pay and collect keys. A stand in the customer lounge also works for people waiting on an oil change or inspection."
  },
  "angi-review-stand": {
    audience: "Contractors, cleaners, landscapers and other home service pros with an Angi profile. Homeowners compare pros by their ratings before requesting a quote.",
    placement: "Most work happens at the customer's home, so technicians can carry the stand and show it during the final walkthrough. Businesses with a showroom can also keep one at the front desk."
  },
  "thumbtack-review-stand": {
    audience: "Local pros hired through Thumbtack, such as movers, photographers, tutors, handymen and personal trainers. Reviews on your profile help you win the next quote request.",
    placement: "Bring it to the end of the job, or keep it in your studio or office for clients who visit. A tap at the end of a session is easier than a follow-up email weeks later."
  },
  "houzz-review-stand": {
    audience: "Interior designers, architects, remodelers and builders who show their portfolio on Houzz. Homeowners read reviews alongside project photos before hiring.",
    placement: "On the table in your design studio or showroom, where clients review samples and plans. It can also come along to the final walkthrough of a finished project."
  },
  "porch-review-stand": {
    audience: "Home improvement and repair pros listed on Porch, from plumbers and electricians to painters and handymen. Homeowners often find Porch pros while arranging work around a move.",
    placement: "Technicians can show it when the job is done and the customer has checked the work. Businesses with an office can also place one at the counter where customers pay."
  },
  "fresha-review-stand": {
    audience: "Salons, barbers, spas and beauty studios that take bookings on Fresha. Fresha collects reviews from clients who booked through it, and the same page lets them book again.",
    placement: "At reception, where clients pay and choose their next appointment. A stand at each station also works for longer services like color or nails."
  },
  "booksy-review-stand": {
    audience: "Barbers, stylists and beauty pros who run their bookings on Booksy. Clients who booked through Booksy can review their appointment, and your profile shows those reviews to new clients.",
    placement: "At the chair, below the mirror, so clients see it while you finish the cut. It also works at the front counter in shops with several barbers."
  },
  "vagaro-review-stand": {
    audience: "Salons, spas, fitness studios and wellness businesses that use Vagaro for bookings. Reviews from clients who booked appear on your Vagaro business profile.",
    placement: "At the front desk where clients check out, or in the relaxation room after a spa service. Fitness studios can place it by the exit where members leave class."
  },
  "styleseat-review-stand": {
    audience: "Independent stylists, braiders, barbers and lash artists who book clients through StyleSeat. Your StyleSeat profile is your storefront, and reviews help new clients choose you.",
    placement: "On your station, so clients see it while you finish their look. Stylists who rent a suite can keep it at the suite door or beside the mirror."
  },
  "avvo-review-stand": {
    audience: "Lawyers and law firms with an Avvo profile, where people looking for legal help read client reviews and practice details. Rules on client testimonials vary by state, so check your state bar's guidance.",
    placement: "At the reception desk or in the client lounge, not in meeting rooms during a consultation. Invite feedback after a matter ends, never in exchange for a fee reduction."
  },
  "findlaw-review-stand": {
    audience: "Law firms and attorneys with a FindLaw directory profile, used by people searching for a lawyer by practice area and location.",
    placement: "At the firm's front desk, where clients collect documents or settle invoices. Keep it separate from confidential paperwork and follow your state bar's rules on testimonials."
  },
  "martindale-review-stand": {
    audience: "Attorneys and firms listed on Martindale-Hubbell, known for peer review ratings from other lawyers and client review ratings from people the firm has represented.",
    placement: "At reception in the firm's office, where clients pass on the way out. Ask every client the same way once their matter is complete, and check your state bar's rules first."
  },
  "nextdoor-review-stand": {
    audience: "Neighborhood businesses such as cafés, cleaners, pet groomers and repair services. Nextdoor neighbors recommend local businesses to each other, and recommendations show on your business page.",
    placement: "At the checkout counter of a local shop, where regulars from the neighborhood pay. Service businesses can bring it to the customer's door at the end of the job."
  },
  "bbb-review-stand": {
    audience: "Contractors, auto repair shops, movers and other businesses with a Better Business Bureau profile. Customers check BBB reviews and complaint history before trusting a business with a large job.",
    placement: "At the office counter where customers sign paperwork or pay. For field work, technicians can show it after the customer has signed off on the job."
  },
  "ubereats-review-stand": {
    audience: "Restaurants, cafés and ghost kitchens with a store on Uber Eats. The stand opens your Uber Eats store, so walk-in customers can order delivery or pickup from you next time.",
    placement: "At the pickup counter and on dine-in tables. Customers who enjoyed their meal in person can save your store and order again from home."
  },
  "instagram-follow-stand": {
    audience: "Boutiques, cafés, bakeries, salons and tattoo studios with work worth photographing. Customers can follow your Instagram profile in a tap and see new products, styles or specials.",
    placement: "Next to the display case, a photo wall or a mirror station, where people already take pictures. A stand at the register also catches customers while they wait."
  },
  "facebook-follow-stand": {
    audience: "Restaurants, bars, churches, gyms and community organizations that post events and specials on a Facebook Page. Following the Page keeps customers up to date.",
    placement: "Near the event board, the bar, or the front desk. If you post weekly specials, place it where customers see the current special so they know what they will get by following."
  },
  "tiktok-follow-stand": {
    audience: "Food spots, boutiques, barbers and fitness studios that post short videos on TikTok. Customers who follow see new menu items, drops and behind-the-scenes clips.",
    placement: "In the line or at the pickup counter, where customers wait a few minutes with their phone in hand. It suits places where the space itself appears in your videos."
  },
  "linkedin-follow-stand": {
    audience: "Consultancies, recruiters, agencies, law and accounting firms and other B2B businesses. Visitors can follow your LinkedIn company page or connect with you after a meeting.",
    placement: "At office reception, on conference and trade show booths, and on meeting room tables. At events it saves swapping business cards."
  },
  "youtube-follow-stand": {
    audience: "Businesses that publish how-to or behind-the-scenes videos: gyms, cooking schools, auto shops, music teachers and craft studios. Visitors can subscribe to your YouTube channel in a tap.",
    placement: "Where your videos are most relevant: by the equipment a tutorial covers, at a class check-in desk, or in the waiting area of a shop that films repairs."
  },
  "x-follow-stand": {
    audience: "Bars with live events, sports venues, local media and businesses that post fast updates on X, such as daily specials, wait times or closures.",
    placement: "Near the screens or schedule board at a venue, or at the front counter. It works best where you post updates people want in real time."
  },
  "pinterest-follow-stand": {
    audience: "Florists, bakeries, wedding vendors, interior designers and craft shops whose work inspires saved ideas. Customers can follow your Pinterest profile and browse your boards.",
    placement: "On a consultation table, next to sample books, or by the display a board features. Pinterest is used for planning, so it fits places where customers are deciding what they want."
  },
  "snapchat-follow-stand": {
    audience: "Cafés, dessert shops, campus businesses and venues popular with younger customers who use Snapchat daily. The stand opens your Snapchat profile so they can add you.",
    placement: "In the line, at the pickup counter or by a selfie spot. Keep it at eye level on a counter, where people are already holding their phone."
  },
  "rate-your-experience-stand": {
    audience: "Any business that wants feedback through a link it chooses: a survey, a feedback form, or a review page. It suits hotels, clinics, gyms and offices that run their own customer surveys.",
    placement: "At the exit, the front desk or on tables, depending on when the visit feels complete. Invite every customer the same way; do not send unhappy customers to a private form and happy ones to a public review site."
  },
  "follow-us-social-media-stand": {
    audience: "Businesses active on several social networks that want one stand for all of them, linking to a profile or a page that lists each account.",
    placement: "Where customers wait: at the counter while an order is prepared, in a waiting room, or at a table. Changing which network you push is easy when the link points to a page you control."
  },
  "menu-and-order-stand": {
    audience: "Restaurants, cafés, bars and food trucks with an online menu or ordering page. Guests open the menu on their phone and, where your system allows, order from the table.",
    placement: "On each table, at the bar, and at the front of the line. One stand per table means guests do not wait for a printed menu."
  },
  "connect-with-us-stand": {
    audience: "Offices, agencies, real estate teams and event exhibitors that want visitors to save their contact details or reach the right person later.",
    placement: "At reception, on a trade show booth or on the desk in a shared office. It replaces a stack of business cards that would otherwise run out."
  },
  "check-our-information-stand": {
    audience: "Hotels, clinics, gyms, coworking spaces and venues that share opening hours, house rules, Wi-Fi details or policies on a web page.",
    placement: "In the lobby, guest rooms or the entrance, where people would otherwise ask staff the same questions. Update the page when details change, and the stand stays current."
  },
  "explore-our-services-stand": {
    audience: "Salons, spas, auto shops, agencies and clinics with a services and price page. Customers browse everything you offer while they wait.",
    placement: "In the waiting area or at the reception counter, where customers have a few minutes. Shops can place it near the service menu board."
  },
  "patient-resources-stand": {
    audience: "Medical, dental, physical therapy and veterinary practices that share forms, aftercare instructions or a patient portal link online.",
    placement: "At reception and in exam or treatment rooms. Link only to public pages or the portal login, never to a page that shows an individual patient's information."
  }
};

export function getProductPlatformCopy(slug: string): ProductPlatformCopy | undefined {
  return productPlatformCopy[slug];
}
