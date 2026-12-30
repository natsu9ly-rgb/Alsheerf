import { getPublicPhones, readDb } from '@/lib/store';
import { CatalogClient } from '@/components/CatalogClient';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const db = readDb();
  const phones = getPublicPhones();
  return <CatalogClient phones={phones} brands={db.brands} />;
}
