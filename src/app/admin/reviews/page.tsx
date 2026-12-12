import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminTabs from "@/components/admin/AdminTabs";
import Reviews from "@/components/admin/Reviews";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Reviews", robots: { index: false, follow: false } };

// Owner-only, with the same sign-in as the other admin screens.
export default async function AdminReviewsPage() {
  if (!adminConfigured()) notFound();
  const signedIn = isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Reviews</h1>
      {signedIn ? (
        <>
          <AdminTabs current="/admin/reviews" />
          <p className="mt-3 text-sm text-slate-600">
            Signed-in members rate companies from 1 to 5 stars and may add a comment. A review shows at once. Hide one that is abusive, off topic or not genuine: it disappears from the company page, but its writer still sees it
            marked as hidden. Delete removes it for good.
          </p>
          <Reviews />
        </>
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
