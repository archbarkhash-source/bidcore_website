// Questions and answers for /faq. The page shows these and the FAQ structured data is built from the very same text, so the two cannot drift apart.
// Every answer restates something the site already says (product pages, Tender Connect); nothing here states prices or results.

export interface FaqItem {
  q: string;
  a: string;
  link?: { label: string; href: string };
}

export const FAQ: FaqItem[] = [
  {
    q: "What is Bidcore?",
    a: "Bidcore brings BidcoreAI construction software, tenders and a company directory together in one platform for construction companies in India.",
    link: { label: "Explore the platform", href: "/products" },
  },
  {
    q: "What tenders are on Bidcore?",
    a: "Bidcore lists construction tenders, including private requirements and government tenders. You can search them by state, city, category and keywords. Where a tender has an e-tender or official portal, you submit your bid there.",
    link: { label: "Browse tenders", href: "/tenders" },
  },
  {
    q: "Does Bidcore have government tenders?",
    a: "Yes, government tenders can be listed alongside private requirements. You submit a government bid on its official portal. Sync helps you read the tender documents, check eligibility and prepare the bid, and Scale+ takes it through takeoff and cost estimating.",
    link: { label: "About Sync", href: "/products/sync" },
  },
  {
    q: "Can I use BidcoreAI for private tenders?",
    a: "Yes. A general contractor can send a work package to the companies it invites; it goes only to them and does not appear on the Tenders page. A tender package must belong to a project before it can be sent.",
    link: { label: "About Tender Connect", href: "/products/tender-connect" },
  },
  {
    q: "Does BidcoreAI help with the project itself after I win?",
    a: "Yes. Sync covers the WBS, productivity-based scheduling, budget and cost control, daily progress reports and schedule risk, plus purchase orders, a procurement log and change orders, and site operations: resource planning, work packages and subcontractor capacity. Each product page lists what is available and what is still planned.",
    link: { label: "See all software products", href: "/products" },
  },
  {
    q: "Who is Bidcore for?",
    a: "EPC contractors, general contractors, design-build contractors and subcontractors, and the suppliers and manufacturers who work with them. Companies that already use other software can also talk to us about a custom solution that integrates it with BidcoreAI.",
    link: { label: "Solutions for your construction company", href: "/solutions" },
  },
  {
    q: "How do I find suppliers or subcontractors for a package?",
    a: "In Tender Connect, search the Bidcore directory by trade and location, invite subcontractors and compare their item-wise quotations side by side. To look for contractors directly, use the contractor directory.",
    link: { label: "Find contractors", href: "/contractors" },
  },
  {
    q: "Is browsing free, and what does it cost to use the software?",
    a: "Browsing tenders and companies is free. Every BidcoreAI product (Tender Connect, Scale, Scale+ and Sync) starts with a free trial and needs no credit card: 30 days on the desktop, and 14 days for the web version of Tender Connect. You can see plan details on the Plans page, and request a demo to see the pricing of Starter and Pro.",
    link: { label: "View plans", href: "/pricing" },
  },
  {
    q: "What are Scale and Scale+?",
    a: "Scale is AI-powered takeoff and auto takeoff from PDF drawings. Scale+ is takeoff and cost estimating: it includes everything in Scale and adds cost estimation on the CPWD Civil, CPWD E&M and MoRTH cost models or your own Company cost model and rates, Auto Assign of rate analyses to BOQ lines, the BOQ and AI agents that propose and wait for your approval. Sync includes Scale+ and Tender Connect.",
    link: { label: "Scale and Scale+", href: "/products/scale#editions" },
  },
  {
    q: "How do I find a flooring, painting or waterproofing contractor?",
    a: "Open Specialty contractors and choose the trade, such as flooring, painting, waterproofing or home décor, and then a city. Each page lists the companies in the Bidcore directory that have listed that trade. A trade with no listed company yet has no list, so if yours is missing, add your company and choose your trades.",
    link: { label: "Specialty contractors", href: "/specialty-contractors" },
  },
  {
    q: "How do company reviews work?",
    a: "A signed-in member can give a company 1 to 5 stars and add a comment of up to 1,000 characters. Each member gives one review per company, and giving another one replaces it. You cannot review your own company. The reviewer is shown by first name and last initial only. A review appears at once and a Bidcore admin can hide or delete any review. The star average and the number of reviews show on the company's profile and on the company lists.",
    link: { label: "Find contractors", href: "/contractors" },
  },
  {
    q: "What are tender award results?",
    a: "Award results show who won a public or private tender, the contract value and the bids received, in one format. Bidcore publishes each result from the award notice or result of the tender, so check the source before relying on a figure. You can search results by state, category, department and company.",
    link: { label: "Tender award results", href: "/award-results" },
  },
  {
    q: "Is the free trial per person?",
    a: "No. It is per company, not per browser or login, so colleagues share one trial and creating another login does not start a new one.",
  },
  {
    q: "How do I request a demo?",
    a: "Use the Request a Demo form and pick a date and time (IST). A Bidcore team member is ready to give you a live demo.",
    link: { label: "Request a demo", href: "/request-demo" },
  },
  {
    q: "Is there a version of BidcoreAI for the United States?",
    a: "Yes. BidcoreAI software is used in both India and the United States. This site, Bidcore.in, serves India. Use the country selector in the top bar and choose US to go to the BidcoreAI website for the United States.",
  },
];
