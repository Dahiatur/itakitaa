import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PolicyArticle } from "@/components/policies/PolicyArticle";
import { getPolicy, policyHref } from "@/config/policies";
import { getAppUrl } from "@/lib/env";

/**
 * The shared header reads the session for display, and the header catches a
 * failed session read so a public page never crashes. That catch would also
 * swallow Next's dynamic-rendering signal, so render these pages per request
 * explicitly; otherwise they are cached with the logged-out header.
 *
 * Deliberately no `generateStaticParams` or `dynamicParams = false`: Next 14
 * keeps prerendering the known slugs even with `force-dynamic`, which bakes
 * the logged-out header into the HTML. Unknown slugs still hit `notFound()`.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const policy = getPolicy(slug);
  if (!policy) return { title: "Policy not found", robots: { index: false } };

  const canonical = `${getAppUrl()}${policyHref(policy.slug)}`;
  return {
    title: policy.title,
    description: policy.description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      url: canonical,
      title: `${policy.title} · itakitaa`,
      description: policy.description,
    },
  };
}

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const policy = getPolicy(slug);
  if (!policy) notFound();

  return <PolicyArticle policy={policy} />;
}
