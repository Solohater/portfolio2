'use client';

import { useState } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { ehealthProjects, saccoProjects } from '@/data/portfolioData';
import { Building2, Activity, Wallet, CheckCircle2, Layers } from 'lucide-react';
import ArchitectureModal from '@/components/ArchitectureModal';

export default function CompanyProjects() {
  const [activeTab, setActiveTab] = useState('all');
  const [showAll, setShowAll] = useState(false);
  const [selectedSystem, setSelectedSystem] = useState(null);

  const allProjects = [
    ...ehealthProjects.map((p) => ({ ...p, domain: 'eHealth' })),
    ...saccoProjects.map((p) => ({ ...p, domain: 'SACCO' })),
  ];

  const currentCategoryProjects =
    activeTab === 'all'
      ? allProjects
      : activeTab === 'ehealth'
      ? ehealthProjects.map((p) => ({ ...p, domain: 'eHealth' }))
      : saccoProjects.map((p) => ({ ...p, domain: 'SACCO' }));

  const displayedProjects =
    activeTab === 'all' && !showAll
      ? currentCategoryProjects.slice(0, 3)
      : currentCategoryProjects;

  return (
    <section id="company-work" className="py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
            <Building2 className="w-4 h-4" />
            <span>Enterprise Production Systems</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
            Company Work at eTech SC
          </h2>
          <p className="text-base max-w-2xl" style={{ color: 'var(--text-muted)' }}>
            Mission-critical enterprise software engineered across healthcare networks and financial cooperatives using{' '}
            <strong>Java Vert.x, Angular, and PostgreSQL</strong>.
          </p>
        </div>

        {/* Filter Tabs */}
        <div
          className="inline-flex p-1.5 rounded-xl glass-card border self-start md:self-auto shrink-0"
          style={{ borderColor: 'var(--card-border)' }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'all' ? 'bg-emerald-800 text-white shadow-sm' : 'hover:opacity-80'
            }`}
            style={{ color: activeTab === 'all' ? '#ffffff' : 'var(--text-muted)' }}
          >
            All Systems ({allProjects.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ehealth')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'ehealth' ? 'bg-emerald-800 text-white shadow-sm' : 'hover:opacity-80'
            }`}
            style={{ color: activeTab === 'ehealth' ? '#ffffff' : 'var(--text-muted)' }}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>eHealth ({ehealthProjects.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sacco')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'sacco' ? 'bg-emerald-800 text-white shadow-sm' : 'hover:opacity-80'
            }`}
            style={{ color: activeTab === 'sacco' ? '#ffffff' : 'var(--text-muted)' }}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>SACCO ({saccoProjects.length})</span>
          </button>
        </div>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
        {displayedProjects.map((project) => (
          <motion.div
            key={project.id}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.25 }}
            className="glass-card rounded-2xl p-6 border flex flex-col justify-between transition-all duration-300 hover:shadow-xl"
            style={{ borderColor: 'var(--card-border)' }}
          >
            <div>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  {project.logo && (
                    <div
                      className="relative w-11 h-11 rounded-xl overflow-hidden border bg-white shrink-0 p-1"
                      style={{ borderColor: 'var(--card-border)' }}
                    >
                      <Image
                        src={project.logo}
                        alt={project.title}
                        fill
                        className="object-contain p-1"
                      />
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-lg" style={{ color: 'var(--text)' }}>
                      {project.title}
                    </h3>
                    <p className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                      {project.category}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-xs font-semibold mb-2" style={{ color: 'var(--text)' }}>
                {project.tagline}
              </p>
              <p className="text-sm leading-relaxed mb-4" style={{ color: 'var(--text-muted)' }}>
                {project.description}
              </p>

              {/* First highlight preview */}
              {project.highlights?.[0] && (
                <div className="flex items-start gap-2 text-xs mb-4 p-2.5 rounded-xl bg-emerald-800/5 dark:bg-emerald-500/10 border border-emerald-800/15 dark:border-emerald-500/20">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span style={{ color: 'var(--text-muted)' }}>{project.highlights[0]}</span>
                </div>
              )}
            </div>

            <div className="space-y-4 pt-4 border-t" style={{ borderColor: 'var(--card-border)' }}>
              <div className="flex flex-wrap gap-1.5">
                {project.tech.map((t) => (
                  <span
                    key={t}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-mono border"
                    style={{
                      backgroundColor: 'var(--tag-bg)',
                      color: 'var(--tag-text)',
                      borderColor: 'var(--card-border)',
                    }}
                  >
                    {t}
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setSelectedSystem(project)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition hover:bg-emerald-800 hover:text-white hover:border-emerald-800 dark:hover:bg-emerald-500 dark:hover:text-slate-950"
                style={{
                  borderColor: 'var(--card-border)',
                  color: 'var(--text)',
                }}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>View Architecture &amp; Code</span>
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Show All / Show Less Toggle */}
      {activeTab === 'all' && allProjects.length > 3 && (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border glass-card transition hover:opacity-90"
            style={{ borderColor: 'var(--card-border)', color: 'var(--text)' }}
          >
            {showAll ? 'Show Fewer Systems' : `View All ${allProjects.length} Enterprise Systems`}
          </button>
        </div>
      )}

      <ArchitectureModal project={selectedSystem} onClose={() => setSelectedSystem(null)} />
    </section>
  );
}
