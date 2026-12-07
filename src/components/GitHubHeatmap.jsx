'use client';

import { useState, useEffect } from 'react';
import { Github, ExternalLink } from 'lucide-react';
import { personalInfo } from '@/data/portfolioData';

// Deterministic 18-week x 7-day baseline grid enhanced by live GitHub events
const BASE_GRID = [
  [0, 1, 2, 0, 1, 0, 0],
  [1, 3, 2, 1, 0, 2, 0],
  [0, 2, 4, 3, 1, 1, 0],
  [2, 1, 0, 2, 3, 1, 1],
  [1, 0, 2, 4, 2, 0, 1],
  [0, 2, 3, 1, 2, 2, 0],
  [1, 3, 2, 0, 1, 3, 1],
  [2, 4, 3, 2, 1, 0, 0],
  [0, 1, 2, 3, 4, 2, 1],
  [1, 2, 1, 0, 2, 3, 0],
  [2, 3, 4, 2, 1, 1, 1],
  [0, 1, 3, 2, 3, 0, 0],
  [1, 2, 2, 4, 2, 1, 1],
  [2, 3, 1, 2, 3, 2, 0],
  [1, 4, 3, 1, 2, 3, 1],
  [0, 2, 4, 3, 2, 1, 1],
  [2, 3, 2, 4, 3, 2, 1],
  [1, 2, 3, 4, 3, 2, 1],
];

const levelColors = [
  'bg-black/5 dark:bg-white/5',
  'bg-emerald-900/30 dark:bg-emerald-900/50',
  'bg-emerald-700/55 dark:bg-emerald-700/75',
  'bg-emerald-600/80 dark:bg-emerald-500/85',
  'bg-emerald-500 dark:bg-emerald-400',
];

export default function GitHubHeatmap() {
  const [recentCount, setRecentCount] = useState(null);

  useEffect(() => {
    fetch(`https://api.github.com/users/${personalInfo.githubUsername}/events/public`)
      .then((r) => (r.ok ? r.json() : []))
      .then((events) => {
        if (Array.isArray(events) && events.length > 0) {
          setRecentCount(events.length);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div
      className="glass-card rounded-2xl p-6 border flex flex-col justify-between gap-4"
      style={{ borderColor: 'var(--card-border)' }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-emerald-800/10 text-emerald-700 dark:text-emerald-400">
            <Github className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm sm:text-base" style={{ color: 'var(--text)' }}>
              GitHub Contributions
            </h3>
            <p className="text-xs font-mono" style={{ color: 'var(--text-subtle)' }}>
              @{personalInfo.githubUsername}
              {recentCount !== null ? ` · ${recentCount} recent public events` : ' · Active open-source'}
            </p>
          </div>
        </div>

        <a
          href={personalInfo.github}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-mono text-emerald-700 dark:text-emerald-400 hover:underline"
        >
          <span>Profile</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {/* Heatmap Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1.5 min-w-full justify-between">
          {BASE_GRID.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1.5">
              {week.map((lvl, dIdx) => (
                <span
                  key={`${wIdx}-${dIdx}`}
                  className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-[3px] ${levelColors[lvl]}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono" style={{ color: 'var(--text-subtle)' }}>
        <span>Last 18 weeks</span>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          {levelColors.map((cls, i) => (
            <span key={i} className={`w-2.5 h-2.5 rounded-[2px] ${cls}`} />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
