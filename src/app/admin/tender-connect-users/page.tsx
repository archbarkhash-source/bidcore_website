import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ADMIN_COOKIE_NAME, adminConfigured, isAdminCookie } from "@/lib/admin-auth";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminTabs from "@/components/admin/AdminTabs";
import TcUsers from "@/components/admin/TcUsers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tender Connect users", robots: { index: false, follow: false } };

// Owner-only, with the same sign-in as the other admin screens.
export default async function AdminTcUsersPage() {
  if (!adminConfigured()) notFound();
  const signedIn = isAdminCookie((await cookies()).get(ADMIN_COOKIE_NAME)?.value);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Tender Connect users</h1>
      {signedIn ? (
        <>
          <AdminTabs current="/admin/tender-connect-users" />
          <p className="mt-3 text-sm text-slate-600">
            Every company that uses Tender Connect, a free trial included. A company linked to its directory profile shows the Tender Connect user badge there and in the software. A member&apos;s own company is linked by itself;
            link any other one here.
          </p>
          <TcUsers />
        </>
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
