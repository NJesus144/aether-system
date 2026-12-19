import { notFound } from 'next/navigation';
import { DesignSystemPage } from '@/features/design-system/pages/design-system-page';

export const metadata = { title: 'Guia visual' };

/** Guia visual do projeto: só em desenvolvimento. */
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <DesignSystemPage />;
}
