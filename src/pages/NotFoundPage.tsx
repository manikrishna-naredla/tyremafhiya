import React from 'react';
import {Link} from 'react-router-dom';
import {AlertTriangle, ArrowLeft} from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-6 text-center">
      <div className="w-12 h-12 rounded-2xl bg-[#ffd60a]/15 text-[#ffd60a] flex items-center justify-center mb-4">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h1 className="customer-section-title text-4xl text-[#ffd60a]">404 · Page Not Found</h1>
      <p className="text-xs text-neutral-400 mt-2 max-w-md leading-relaxed">
        The route you requested does not exist. Use the links below to view the Tyre Mafia Siddipet
        New Year Special Offer or sign in to the Business Owner Portal.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/o/tyre-mafia-siddipet/new-year-special-offer"
          className="px-4 py-2.5 rounded-lg bg-[#ffd60a] text-black font-bold text-xs uppercase inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Public Offer Page</span>
        </Link>
        <Link
          to="/admin"
          className="px-4 py-2.5 rounded-lg border border-neutral-700 text-neutral-200 hover:bg-neutral-900 font-semibold text-xs"
        >
          Owner Dashboard (/admin)
        </Link>
      </div>
    </div>
  );
}
