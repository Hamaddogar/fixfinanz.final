// src/app/(admin)/admin/get-new-clients/page.tsx
'use client';

import FunnelListPage from '@/components/admin/myMarketing/funnelManager';
import { MyOfferSection } from '@/components/admin/myMarketing/myOfferSection';
import { Button } from '@/components/ui/button';
import { useState } from 'react';

const Page = () => {
  const [selectedMode, setSelectedMode] = useState<'myOffer' | 'funnelManaget'>(
    'myOffer',
  );

  return (
    <div className="min-h-screen  bg-slate-50 font-sans">
      <div className="px-6 pt-6 flex gap-2">
        <Button
          onClick={() => setSelectedMode('myOffer')}
          variant={selectedMode === 'myOffer' ? 'default' : 'outline'}
        >
          My Offer
        </Button>
        <Button
          onClick={() => setSelectedMode('funnelManaget')}
          variant={selectedMode === 'funnelManaget' ? 'default' : 'outline'}
        >
          Funnel Manager
        </Button>
      </div>
      <div className="max-w-7xl mx-auto p-6">
        {selectedMode === 'myOffer' ? <MyOfferSection /> : <FunnelListPage />}
      </div>
    </div>
  );
};

export default Page;
