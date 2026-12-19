import { permanentRedirect } from "next/navigation";

// The earlier hub of city pages: the directory's states, cities and trades are now linked from /contractors and /contractors/trade.
export default function CitiesHub() {
  permanentRedirect("/contractors");
}
