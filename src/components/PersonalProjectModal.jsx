'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ExternalLink, Github, Copy, Check, Key, ChevronLeft, ChevronRight } from 'lucide-react';

export default function PersonalProjectModal({ project, onClose }) {
  const [imgIdx, setImgIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setImgIdx(0);
    setCopied(false);
  }, [project?.id]);

  useEffect(() => {
    if (!project) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [project, onClose]);

  if (!project) return null;

  const images =
    project.screenshots && project.screenshots.length > 0
      ? project.screenshots
      : project.banner
      ? [project.banner]
      : [];

  const copyDemo = () => {
    navigator.clipboard.writeText(project.demo);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-[#070B10]/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      >
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl rounded-3xl border shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
          style={{
            backgroundColor: 'var(--bg)',
            borderColor: 'var(--card-border)',
          }}
        >
          {/* Header */}
          <div
            className="px-6 py-4 border-b flex items-center justify-between gap-4"
            style={{ borderColor: 'var(--card-border)' }}
          >
            <div>
              <p className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                {project.tagline}
              </p>
              <h3 className="font-display text-xl sm:text-2xl font-bold" style={{ color: 'var(--text)' }}>
                {project.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border transition hover:opacity-80"
              style={{ borderColor: 'var(--card-border)', color: 'var(--text)' }}
              aria-label="Close project details"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="overflow-y-auto p-6 space-y-6">
            {/* Screenshot Carousel */}
            {images.length > 0 && (
              <div className="space-y-3">
                <div
                  className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden border bg-slate-950"
                  style={{ borderColor: 'var(--card-border)' }}
                >
                  <Image
                    src={images[imgIdx]}
                    alt={`${project.title} screenshot ${imgIdx + 1}`}
                    fill
                    className="object-contain"
                    sizes="(max-width: 1024px) 100vw, 900px"
                  />
                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setImgIdx((imgIdx - 1 + images.length) % images.length)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 text-white hover:bg-emerald-600 flex items-center justify-center transition"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setImgIdx((imgIdx + 1) % images.length)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 text-white hover:bg-emerald-600 flex items-center justify-center transition"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </div>

                {images.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {images.map((src, i) => (
                      <button
                        key={src + i}
                        type="button"
                        onClick={() => setImgIdx(i)}
                        className={`relative w-24 aspect-video rounded-lg overflow-hidden border-2 shrink-0 transition ${
                          i === imgIdx ? 'border-emerald-500' : 'border-transparent opacity-60 hover:opacity-100'
                        }`}
                      >
                        <Image src={src} alt="" fill className="object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Description */}
            <div className="space-y-4">
              <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {project.description}
              </p>

              {/* Tech Stack */}
              <div className="flex flex-wrap gap-2">
                {project.tech.map((t) => (
                  <span
                    key={t}
                    className="px-3 py-1 rounded-lg text-xs font-mono border"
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

              {/* Demo Credentials */}
              {project.demo && (
                <div
                  className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--accent-subtle)',
                    borderColor: 'var(--accent-border)',
                  }}
                >
                  <div className="flex items-center gap-2 text-xs font-mono" style={{ color: 'var(--text)' }}>
                    <Key className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Demo Credentials: {project.demo}</span>
                  </div>
                  <button
                    type="button"
                    onClick={copyDemo}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono bg-emerald-800 text-white hover:opacity-90 transition"
                  >
                    {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Footer Action Links */}
            <div className="pt-4 border-t flex flex-wrap gap-3" style={{ borderColor: 'var(--card-border)' }}>
              {project.link && (
                <a
                  href={project.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-800 text-white font-semibold text-sm hover:opacity-90 transition"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Live Demo</span>
                </a>
              )}
              {project.github && (
                <a
                  href={project.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border font-semibold text-sm hover:opacity-80 transition"
                  style={{ borderColor: 'var(--card-border)', color: 'var(--text)' }}
                >
                  <Github className="w-4 h-4" />
                  <span>GitHub Repository</span>
                </a>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
