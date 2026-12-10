import React from 'react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { AgriAssistantWidget } from '../components/AgriAssistantWidget';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col bg-[#f7f9f7] text-[#17201b]">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <AgriAssistantWidget />
    </div>
  );
};
