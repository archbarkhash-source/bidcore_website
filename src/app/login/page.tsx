import AccessForm from "@/components/AccessForm";

// Only same-site paths are allowed as a post-login destination.
function safeNext(raw: string | undefined): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/contractors";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <h1 className="text-2xl font-bold text-brand-navy sm:text-3xl">Sign In or Join Free</h1>
      <p className="mt-2 text-slate-600">
        Enter your email and we&apos;ll send you a one-time code. If you are new to Bidcore, we&apos;ll ask a few details to create your free account.
      </p>

      <div className="mt-8">
        <AccessForm next={safeNext(next)} />
      </div>
    </div>
  );
}
