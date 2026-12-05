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
    a: "Bidcore brings BidcoreAI construction software, public tenders and a company directory together in one platform for construction companies in India.",
    link: { label: "Explore the platform", href: "/products" },
  },
  {
    q: "What are public tenders on Bidcore?",
    a: "General contractors and EPC companies publish tenders publicly to get more quotes for their tender packages. These are not government tenders. If you are a subcontractor or supplier, you can search them by state, city, category and keywords, check your eligibility, prepare item-wise quotations against the tender's BOQ and submit them.",
    link: { label: "Browse public tenders", href: "/tenders" },
  },
  {
    q: "Does Bidcore have government tenders?",
    a: "No. The public tenders on Bidcore are published by EPC companies and general contractors for their own packages, not by government bodies. If you are preparing a bid on a government tender yourself, BidcoreAI Sync helps you read the tender documents, check eligibility and prepare the bid, and BidcoreAI Scale takes it through takeoff and estimating.",
    link: { label: "About BidcoreAI Sync", href: "/products/sync" },
  },
  {
    q: "Can I use BidcoreAI for private tenders?",
    a: "Yes. A general contractor can send a work package privately to the companies it invites; a private tender goes only to those companies and never appears on Bidcore.in. The same package can also be published as a public tender to reach more contractors. A tender package must belong to a project before it can be published or sent.",
    link: { label: "About Tender Connect", href: "/products/tender-connect" },
  },
  {
    q: "Does BidcoreAI help with the project itself after I win?",
    a: "Yes. BidcoreAI Sync covers the WBS, productivity-based scheduling, budget and cost control, daily progress reports and schedule risk, plus purchase orders, a procurement log and change orders, and site operations: resource planning, work packages and subcontractor capacity. Each product page lists what is available and what is still planned.",
    link: { label: "See all software products", href: "/products" },
  },
  {
    q: "Who is Bidcore for?",
    a: "EPC contractors, general contractors, design-build contractors and subcontractors, and the suppliers and manufacturers who work with them. Companies that already use other software can also talk to us about a custom solution that integrates it with BidcoreAI.",
    link: { label: "Solutions for your construction company", href: "/solutions" },
  },
  {
    q: "How do I find suppliers or subcontractors for a package?",
    a: "Publish the package on Tender Connect to invite subcontractors privately or openly, and compare their item-wise quotations side by side. To look for contractors directly, use the contractor directory.",
    link: { label: "Find contractors", href: "/contractors" },
  },
  {
    q: "Is browsing free, and what does it cost to use the software?",
    a: "Browsing tenders and companies is free. Every BidcoreAI product (Tender Connect, Scale and Sync) starts with a 30-day free trial and needs no credit card. You can see plan details on the Plans page, and request a demo to see the pricing of Starter and Pro.",
    link: { label: "View plans", href: "/pricing" },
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
