"use client";

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import BrandPage from '@/components/BrandPage';
import ServicesPage from '@/components/ServicesPage';
import BlogPage from '@/components/BlogPage';
import ReviewsPage from '@/components/ReviewsPage';
import ContactPage from '@/components/ContactPage';
import SiteFooter from '@/components/SiteFooter';
import type { Post } from '@/lib/articles/types';

export default function ClientHome({ posts }: { posts: Post[] }) {
  const [activeTab, setActiveTabState] = useState('brand');

  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    window.history.pushState(null, '', `#${tab}`);
  };

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.substring(1);
      if (['brand', 'services', 'blog', 'reviews', 'contact'].includes(hash)) {
        setActiveTabState(hash);
      }
    };
    
    // Run on initial mount
    handleHashChange();
    
    // Optional: listen for subsequent hash changes
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  return (
    <div className="font-sans antialiased text-slate-300">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />
      <main className="pt-16 pb-16 relative z-10 w-full overflow-x-hidden min-h-[calc(100vh-140px)]">
        {activeTab === 'brand' && <BrandPage setActiveTab={setActiveTab} />}
        {activeTab === 'services' && <ServicesPage />}
        {activeTab === 'blog' && <BlogPage posts={posts} />}
        {activeTab === 'reviews' && <ReviewsPage />}
        {activeTab === 'contact' && <ContactPage />}
      </main>

      {/* Global Gradient Backgrounds */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-blue-500/5 blur-[150px] rounded-full"></div>
        <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-orange-500/5 blur-[150px] rounded-full"></div>
      </div>

      <SiteFooter />
    </div>
  );
}
