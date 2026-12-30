import { notFound } from 'next/navigation';
import { getPublicPhoneBySlug, getPublicPhones, readDb } from '@/lib/store';
import { PhoneDetailClient } from '@/components/PhoneDetailClient';

export const dynamic = 'force-dynamic';

export default async function PhoneDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const phone = getPublicPhoneBySlug(slug);
  if (!phone) notFound();

  const db = readDb();
  const related = getPublicPhones()
    .filter((p) => p.id !== phone.id && (p.brandId === phone.brandId || p.tags.some((t) => phone.tags.includes(t))))
    .slice(0, 3);
  const initialReviews = (db.reviews || []).filter((r) => r.phoneId === phone.id);

  return <PhoneDetailClient phone={phone} plans={db.installmentPlans} related={related} initialReviews={initialReviews} />;
}
