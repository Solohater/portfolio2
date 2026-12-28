'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTheme } from '@/context/ThemeContext';
import { Sun, Moon, Menu, X, Github, Download, Search } from 'lucide-react';
import { personalInfo } from '@/data/portfolioData';
import YALogo from '@/components/YALogo';
import HeaderShards from '@/components/HeaderShards';

const navItems = [
  { id: 'hero', label: 'Overview', href: '#hero' },
  { id: 'company-work', label: 'Systems', href: '#company-work' },
  { id: 'projects', label: 'Projects', href: '#projects' },
  { id: 'skills', label: 'Stack', href: '#skills' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];

export default function Navbar() {
  const { theme, toggleTheme, mounted } = useTheme();
  const [activeSection, setActiveSection] = useState('hero');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);
  const [focusedId, setFocusedId] = useState(null);
  const rowRef = useRef(null);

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

  const renderItem = (id, opts = {}) => {
    const { clone = false, style: posStyle, hoveredId: hover, focusedId: focused } = opts;
    const active = clone && (hover === id || focused === id);

    const attrs = clone
      ? { 'aria-hidden': true, tabIndex: -1 }
      : {
          'data-shard-item': id,
          onMouseEnter: () => setHoveredId(id),
          onMouseLeave: () => setHoveredId((cur) => (cur === id ? null : cur)),
          onFocus: () => setFocusedId(id),
          onBlur: () => setFocusedId((cur) => (cur === id ? null : cur)),
        };

    const style = (base, hoverStyle) => {
      if (!clone) {
        return base && Object.keys(base).length ? base : undefined;
      }
      return {
        ...(base || {}),
        ...(active && hoverStyle ? hoverStyle : null),
        ...(posStyle || {}),
      };
    };

    const glowHover = {
      filter: 'drop-shadow(0 0 8px var(--accent-subtle))',
      textShadow: '0 0 0.5px currentColor',
    };
    const iconHover = {
      filter: 'drop-shadow(0 0 8px var(--accent-subtle))',
    };

    if (id === 'logo') {
      return (
        <Link
          key={id}
          href="#hero"
          {...attrs}
          className={`hex-tile-btn px-4 py-2 flex items-center group hover:opacity-95 transition-opacity${active ? ' shard-hover' : ''}`}
          style={style({}, { opacity: 0.95, ...glowHover })}
        >
          <YALogo className="w-7 h-7" showWordmark />
        </Link>
      );
    }

    if (id.startsWith('nav-')) {
      const item = navItems.find((nav) => `nav-${nav.id}` === id);
      if (!item) return null;
      const isActive = activeSection === item.id;
      return (
        <a
          key={id}
          href={item.href}
          {...attrs}
          className={`hex-tile-btn px-4 py-2 text-xs transition-all duration-200 ${
            isActive ? 'font-semibold shadow-sm' : 'font-medium hover:text-black dark:hover:text-white'
          }${active ? ' shard-hover' : ''}`}
          style={style(
            {
              backgroundColor: isActive ? 'var(--accent)' : 'var(--card-bg)',
              color: isActive ? '#ffffff' : 'var(--text-muted)',
            },
            isActive
              ? glowHover
              : { ...glowHover, color: theme === 'dark' ? '#ffffff' : '#000000' }
          )}
        >
          {item.label}
        </a>
      );
    }

    if (id === 'action-search') {
      return (
        <button
          key={id}
          type="button"
          {...attrs}
          onClick={clone ? undefined : triggerCommandPalette}
          className={`hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-mono hex-tile-btn transition hover:opacity-90${active ? ' shard-hover' : ''}`}
          style={style({ color: 'var(--text-muted)' }, { opacity: 0.9, ...glowHover })}
          title="Quick Jump (Cmd+K)"
        >
          <Search className="w-3 h-3" />
          <span>⌘K</span>
        </button>
      );
    }

    if (id === 'action-cv') {
      return (
        <a
          key={id}
          href="/cv.pdf"
          download="Yoseph_Ayalew_CV.pdf"
          {...attrs}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold hex-tile-btn transition hover:opacity-90${active ? ' shard-hover' : ''}`}
          style={style(
            { color: 'var(--accent-text)', backgroundColor: 'var(--accent-subtle)' },
            { opacity: 0.9, ...glowHover }
          )}
          title="Download Yoseph Ayalew CV (PDF)"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Download CV</span>
          <span className="sm:hidden">CV</span>
        </a>
      );
    }

    if (id === 'action-github') {
      return (
        <a
          key={id}
          href={personalInfo.github}
          target="_blank"
          rel="noopener noreferrer"
          {...attrs}
          aria-label={clone ? undefined : 'GitHub Profile'}
          className={`w-9 h-8 flex items-center justify-center hex-tile-icon transition-colors${active ? ' shard-hover' : ''}`}
          style={style({ color: 'var(--text)' }, iconHover)}
        >
          <Github className="w-4 h-4" />
        </a>
      );
    }

    if (id === 'action-theme') {
      return (
        <button
          key={id}
          type="button"
          {...attrs}
          onClick={clone ? undefined : toggleTheme}
          aria-label={clone ? undefined : 'Toggle color theme'}
          className={`w-9 h-8 flex items-center justify-center hex-tile-icon transition-colors${active ? ' shard-hover' : ''}`}
          style={style({ color: 'var(--text)' }, iconHover)}
        >
          {mounted && theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-zinc-950 dark:text-white" />
          )}
        </button>
      );
    }

    if (id === 'action-menu') {
      return (
        <button
          key={id}
          type="button"
          {...attrs}
          onClick={clone ? undefined : () => setMobileMenuOpen((prev) => !prev)}
          className={`md:hidden w-9 h-8 flex items-center justify-center hex-tile-icon${active ? ' shard-hover' : ''}`}
          style={style({ color: 'var(--text)' }, iconHover)}
          aria-label={clone ? undefined : 'Toggle mobile menu'}
        >
          {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      );
    }

    return null;
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 px-3 sm:px-6 lg:px-8 py-3.5 transition-all">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-24 hex-header-backdrop"
      />
      <div ref={rowRef} className="relative z-10 max-w-5xl mx-auto flex items-center justify-between gap-2">
        {renderItem('logo')}

        <nav className="hidden md:flex items-center gap-1.5">
          {navItems.map((item) => renderItem(`nav-${item.id}`))}
        </nav>

        <div className="flex items-center gap-1.5">
          {renderItem('action-search')}
          {renderItem('action-cv')}
          {renderItem('action-github')}
          {renderItem('action-theme')}
          {renderItem('action-menu')}
        </div>
      </div>

      <HeaderShards
        rowRef={rowRef}
        layoutKey={`${activeSection}|${theme}|${mounted}|${mobileMenuOpen}`}
        renderClone={(id, style) =>
          renderItem(id, { clone: true, style, hoveredId, focusedId })
        }
      />

      {/* Mobile Dropdown */}
      {mobileMenuOpen && (
        <div className="relative z-20 md:hidden max-w-5xl mx-auto mt-2 glass-nav rounded-2xl p-3 shadow-2xl flex flex-col gap-1">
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
