import { Suspense } from 'react';
import { TodayPage } from '@/features/today/pages/today-page';

export default function Page() {
  return (
    <Suspense>
      <TodayPage />
    </Suspense>
  );
}
