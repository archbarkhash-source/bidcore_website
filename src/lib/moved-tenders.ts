// Tender pages whose address was changed: old slug -> new slug, so links already shared keep working.
// The tender page follows an entry only when the old address no longer shows a tender and the new one does.
export const MOVED_TENDERS: Record<string, string> = {
  // The MSRDC tender was entered over an older record and kept that record's address.
  "hospital-civil-works-f96b0e62-1665": "msrdc-epc-tender-5-expressway-projects-maharashtra",
};
