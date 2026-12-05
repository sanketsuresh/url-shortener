import React from 'react';
import { ArrowLeft, Clock3, Link2Off } from 'lucide-react';
import { Link } from 'react-router-dom';
import Brand from '../components/Brand';

export function ExpiredPage() {
  return (
    <StatusPage
      icon={<Clock3 size={25} />}
      title="This short link has expired."
      description="The owner set an expiration date for this link. If you think this is a mistake, reach out to them for a fresh link."
    />
  );
}

export function NotFoundPage() {
  return (
    <StatusPage
      icon={<Link2Off size={25} />}
      title="Short link not found."
      description="This link may have been removed or the address may be incorrect."
    />
  );
}

function StatusPage({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <main className="status-page">
      <Link className="status-brand" to="/">
        <Brand />
      </Link>
      <section className="status-card">
        <div className="status-icon">{icon}</div>
        <p className="eyebrow">LINK UNAVAILABLE</p>
        <h1>{title}</h1>
        <p className="status-description">{description}</p>
        <Link className="button button-primary" to="/">
          <ArrowLeft size={17} /> Go to SnapLink
        </Link>
      </section>
    </main>
  );
}
