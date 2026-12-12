import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminTabs from "@/components/admin/AdminTabs";
import ProfileCompletion from "@/components/admin/ProfileCompletion";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Profile completion", robots: { index: false, follow: false } };

// Owner-only, with the same sign-in as the other admin screens.
export default async function AdminProfilesPage() {
  if (!adminConfigured()) notFound();
  const signedIn = isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Profile completion</h1>
      {signedIn ? (
        <>
          <AdminTabs current="/admin/profiles" />
          <p className="mt-3 text-sm text-slate-600">
            See how complete each company profile is and ask the company, by e-mail, to finish it. You can also invite new companies to Tender Connect in Bidcore&apos;s name.
          </p>
          <ProfileCompletion />
        </>
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
