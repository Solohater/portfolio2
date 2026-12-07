'use client';

import { useState } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { personalProjects } from '@/data/portfolioData';
import { Code2, ExternalLink, Github, Eye, ArrowUpRight } from 'lucide-react';
import PersonalProjectModal from '@/components/PersonalProjectModal';
import GitHubHeatmap from '@/components/GitHubHeatmap';

export default function PersonalProjects() {
  const [showAll, setShowAll] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);

  const displayedProjects = showAll ? personalProjects : personalProjects.slice(0, 3);

  return (
    <section id="projects" className="py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
            <Code2 className="w-4 h-4" />
            <span>Engineering Bento &amp; Personal Projects</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
            Personal &amp; Showcase Platforms
          </h2>
          <p className="text-base max-w-2xl" style={{ color: 'var(--text-muted)' }}>
            Click any project to open its full detail view with multi-screen previews, demo credentials, and source code.
          </p>
        </div>

        <span
          className="px-3.5 py-1.5 rounded-full text-xs font-mono font-semibold border self-start md:self-auto"
          style={{
            borderColor: 'var(--accent-border)',
            background: 'var(--accent-subtle)',
            color: 'var(--accent-text)',
          }}
        >
          Showing {displayedProjects.length} of {personalProjects.length} Projects
        </span>
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
        {displayedProjects.map((project, idx) => (
          <motion.div
            key={project.id}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.25, delay: Math.min(idx * 0.05, 0.2) }}
            onClick={() => setSelectedProject(project)}
            className="glass-card rounded-2xl overflow-hidden flex flex-col justify-between border transition-all duration-300 hover:shadow-xl group cursor-pointer"
            style={{ borderColor: 'var(--card-border)' }}
          >
            <div>
              {project.banner && (
                <div className="relative w-full h-48 bg-slate-950 overflow-hidden">
                  <Image
                    src={project.banner}
                    alt={`${project.title} preview`}
                    fill
                    className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex items-end justify-between p-3.5">
                    <span className="text-[11px] text-white font-mono bg-black/60 px-2.5 py-1 rounded-lg backdrop-blur-sm inline-flex items-center gap-1.5">
                      <Eye className="w-3 h-3 text-emerald-400" />
                      Open Case Study
                    </span>
                    <span className="w-7 h-7 rounded-full bg-white/15 text-white flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-slate-950 transition-colors">
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              )}

              <div className="p-5 sm:p-6 space-y-2">
                <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                  {project.tagline}
                </p>
                <h3 className="font-bold text-lg" style={{ color: 'var(--text)' }}>
                  {project.title}
                </h3>
                <p className="text-sm leading-relaxed line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                  {project.description}
                </p>
              </div>
            </div>

            <div className="px-5 sm:px-6 pb-5 pt-3 border-t space-y-3" style={{ borderColor: 'var(--card-border)' }}>
              <div className="flex flex-wrap gap-1.5">
                {project.tech.slice(0, 4).map((t) => (
                  <span
                    key={t}
                    className="px-2.5 py-0.5 rounded-lg text-[11px] font-mono border"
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

              <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                {project.link && (
                  <a
                    href={project.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-800 text-white text-xs font-semibold hover:opacity-90 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Live Demo</span>
                  </a>
                )}
                {project.github && (
                  <a
                    href={project.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold hover:opacity-80 transition"
                    style={{ borderColor: 'var(--card-border)', color: 'var(--text)' }}
                  >
                    <Github className="w-3.5 h-3.5" />
                    <span>GitHub</span>
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Show All Toggle */}
      {personalProjects.length > 3 && (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border glass-card transition hover:opacity-90"
            style={{ borderColor: 'var(--card-border)', color: 'var(--text)' }}
          >
            {showAll ? 'Show Fewer Projects' : `View All ${personalProjects.length} Personal Projects`}
          </button>
        </div>
      )}

      {/* GitHub Contribution Heatmap Card */}
      <div className="mt-10">
        <GitHubHeatmap />
      </div>

      <PersonalProjectModal project={selectedProject} onClose={() => setSelectedProject(null)} />
    </section>
  );
}
