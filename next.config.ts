import type { NextConfig } from "next";

// www.bidcore.in is the public front door of Bidcore Tender Connect: tenders first, the contractor directory (/contractors, /contractor/<name>) under Explore.
// The old addresses (/companies, /company/<name>) and the old registry-based directory pages (states, cities, near me ...) land on the contractor directory.
const toContractors = [
  "/companies",
  "/developers",
  "/general-contractors",
  "/architects",
  "/suppliers",
  "/states",
  "/states/:path*",
  "/cities",
  "/company-types",
  "/specializations",
  "/near-me",
  "/companies/:state/:company",
];

const nextConfig: NextConfig = {
  output: "standalone",
  distDir: process.env.NEXT_DIST_DIR || ".next", // lets a verification build run beside a running dev server
  async redirects() {
    return [
      // One address per page for search engines: bidcore.in (no www) goes to www.bidcore.in
      { source: "/:path*", has: [{ type: "host", value: "bidcore.in" }], destination: "https://www.bidcore.in/:path*", permanent: true },
      { source: "/bid-board", destination: "/tenders", permanent: true }, // Tender Connect = the public published tenders
      // The earlier product pages were folded into BidcoreAI Scale (takeoff and estimating) and BidcoreAI Sync (the whole lifecycle).
      { source: "/products/tender-management", destination: "/products/scale", permanent: true },
      { source: "/products/project-management", destination: "/products/sync", permanent: true },
      { source: "/products/procurement", destination: "/products/sync", permanent: true },
      { source: "/products/procurement-management", destination: "/products/sync", permanent: true },
      { source: "/products/site-management", destination: "/products/sync", permanent: true },
      { source: "/company/:slug", destination: "/contractor/:slug", permanent: true },      // the old address of a contractor's page
      // The products & services marketplace was removed (see docs/marketplace.md); its old addresses go to the contractor directory.
      { source: "/supply", destination: "/contractors", permanent: true },
      { source: "/supply/:path*", destination: "/contractors", permanent: true },
      { source: "/marketplace", destination: "/contractors", permanent: true },
      { source: "/marketplace/:path*", destination: "/contractors", permanent: true },
      ...toContractors.map((source) => ({ source, destination: "/contractors", permanent: false })),
    ];
  },
};

export default nextConfig;
