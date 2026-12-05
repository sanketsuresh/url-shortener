import React from 'react';
import { LoaderCircle } from 'lucide-react';

export default function LoadingScreen() {
  return (
    <div className="loading-screen" role="status" aria-label="Loading">
      <LoaderCircle className="spin" size={28} />
    </div>
  );
}
