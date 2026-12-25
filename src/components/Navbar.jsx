'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTheme } from '@/context/ThemeContext';
import { Sun, Moon, Menu, X, Github, Download, Search } from 'lucide-react';
import { personalInfo } from '@/data/portfolioData';
import YALogo from '@/components/YALogo';

const navItems = [
  { label: 'Overview', href: '#hero' },
  { label: 'Systems', href: '#company-work' },
  { label: 'Projects', href: '#projects' },
  { label: 'Stack', href: '#skills' },
  { label: 'Contact', href: '#contact' },
];

export default function Navbar() {
  const { theme, toggleTheme, mounted } = useTheme();
  const [activeSection, setActiveSection] = useState('hero');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const sections = ['hero', 'company-work', 'projects', 'skills', 'contact'];
      const scrollPos = window.scrollY + 220;

      for (let i = sections.length - 1; i >= 0; i--) {
        const el = document.getElementById(sections[i]);
        if (el && el.offsetTop <= scrollPos) {
          setActiveSection(sections[i]);
          break;
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const triggerCommandPalette = () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }));
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 px-4 sm:px-6 lg:px-8 py-4 transition-all">
      <div className="max-w-5xl mx-auto rounded-full glass-nav px-4 sm:px-5 py-2 shadow-xl flex items-center justify-between">
        {/* Custom Geometric YA.dev Logo */}
        <Link href="#hero" className="flex items-center group hover:opacity-90 transition-opacity">
          <YALogo className="w-8 h-8" showWordmark />
        </Link>

        {/* Center Pill Menu */}
        <nav className="hidden md:flex items-center gap-1 bg-black/5 dark:bg-white/5 p-1 rounded-full border border-black/5 dark:border-white/5">
          {navItems.map((item) => {
            const id = item.href.replace('#', '');
            const isActive = activeSection === id;
            return (
              <a
                key={item.href}
                href={item.href}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-emerald-800 text-white font-semibold shadow-sm'
                    : 'hover:text-black dark:hover:text-white'
                }`}
                style={{
                  color: isActive ? '#ffffff' : 'var(--text-muted)',
                }}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Right Actions: Cmd+K + Download CV + GitHub + Theme Toggle */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={triggerCommandPalette}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono border transition hover:opacity-80"
            style={{
              borderColor: 'var(--card-border)',
              color: 'var(--text-muted)',
              backgroundColor: 'var(--chip-bg)',
            }}
            title="Quick Jump (Cmd+K)"
          >
            <Search className="w-3 h-3" />
            <span>⌘K</span>
          </button>

          <a
            href="/cv.pdf"
            download="Yoseph_Ayalew_CV.pdf"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition hover:opacity-90 shadow-sm"
            style={{
              borderColor: 'var(--accent)',
              color: 'var(--accent-text)',
              backgroundColor: 'var(--accent-subtle)',
            }}
            title="Download Yoseph Ayalew CV (PDF)"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download CV</span>
            <span className="sm:hidden">CV</span>
          </a>

          <a
            href={personalInfo.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub Profile"
            className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            style={{ color: 'var(--text)' }}
          >
            <Github className="w-4 h-4" />
          </a>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            style={{ color: 'var(--text)' }}
          >
            {mounted && theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-zinc-950 dark:text-white" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10"
            style={{ color: 'var(--text)' }}
            aria-label="Toggle mobile menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden max-w-5xl mx-auto mt-2 glass-nav rounded-2xl p-3 shadow-2xl flex flex-col gap-1">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-800/10"
              style={{ color: 'var(--text)' }}
            >
              {item.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
}
