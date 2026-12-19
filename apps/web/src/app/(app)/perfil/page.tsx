import { Suspense } from 'react';
import { ProfilePage } from '@/features/profile/pages/profile-page';

export const metadata = { title: 'Perfil' };

export default function Page() {
  return (
    <Suspense>
      <ProfilePage />
    </Suspense>
  );
}
