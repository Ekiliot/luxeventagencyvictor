import { getDictionary } from '../../dictionaries';
import { getB2BItems } from '@/lib/db';
import { Navigation } from '@/components/Navigation';
import { Footer } from '@/components/Footer';
import { B2BClient } from '@/components/B2BClient';

export const dynamic = 'force-dynamic';

export default async function B2BPage({
  params,
}: {
  params: Promise<{ lang: 'en' | 'ro' | 'ru' }>;
}) {
  const resolvedParams = await params;
  const [dict, b2bItems] = await Promise.all([
    getDictionary(resolvedParams.lang),
    getB2BItems(),
  ]);

  return (
    <main
      style={{
        overflow: 'visible',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Navigation lang={resolvedParams.lang} dict={dict.navigation} />
      <div style={{ flex: 1, paddingTop: '100px' }}>
        <B2BClient items={b2bItems} lang={resolvedParams.lang} />
      </div>
      <Footer dict={dict.footer} />
    </main>
  );
}
