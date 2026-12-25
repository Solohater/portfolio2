'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Copy, Check, CheckCircle2, ArrowRight, Server, Database, Monitor } from 'lucide-react';

const codeTemplates = {
  eHealth: {
    filename: 'PatientRecordVerticle.java',
    code: `package com.etech.ehealth.verticle;

import io.vertx.core.AbstractVerticle;
import io.vertx.ext.web.Router;
import io.vertx.sqlclient.Pool;
import io.vertx.sqlclient.Tuple;

public class PatientRecordVerticle extends AbstractVerticle {
    private final Pool pgPool;

    public PatientRecordVerticle(Pool pgPool) {
        this.pgPool = pgPool;
    }

    @Override
    public void start() {
        Router router = Router.router(vertx);

        // Non-blocking reactive dispatch to PostgreSQL pool
        router.get("/api/v1/patients/:id/records")
            .handler(ctx -> {
                String patientId = ctx.pathParam("id");
                pgPool.preparedQuery("SELECT * FROM patient_records WHERE id = $1")
                    .execute(Tuple.of(patientId))
                    .onSuccess(rows -> ctx.json(rows))
                    .onFailure(err -> ctx.fail(500, err));
            });
    }
}`,
  },
  SACCO: {
    filename: 'SaccoLedgerVerticle.java',
    code: `package com.etech.sacco.ledger;

import io.vertx.core.AbstractVerticle;
import io.vertx.ext.web.Router;
import io.vertx.sqlclient.Pool;
import io.vertx.sqlclient.Tuple;

public class SaccoLedgerVerticle extends AbstractVerticle {
    private final Pool pgPool;

    public SaccoLedgerVerticle(Pool pgPool) {
        this.pgPool = pgPool;
    }

    @Override
    public void start() {
        Router router = Router.router(vertx);

        // Transactional double-entry ledger posting
        router.post("/api/v1/ledger/transfer")
            .handler(ctx -> pgPool.withTransaction(conn ->
                conn.preparedQuery("CALL post_double_entry($1, $2, $3)")
                    .execute(Tuple.of(
                        ctx.body().asJsonObject().getString("debitAcc"),
                        ctx.body().asJsonObject().getString("creditAcc"),
                        ctx.body().asJsonObject().getDouble("amount")
                    ))
            ).onSuccess(res -> ctx.response().setStatusCode(201).end())
             .onFailure(err -> ctx.fail(409, err)));
    }
}`,
  },
};

export default function ArchitectureModal({ project, onClose }) {
  const [copied, setCopied] = useState(false);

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

  const isSacco = project.domain === 'SACCO' || project.category?.includes('SACCO');
  const snippet = isSacco ? codeTemplates.SACCO : codeTemplates.eHealth;

  const handleCopy = () => {
    navigator.clipboard.writeText(snippet.code);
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
          className="w-full max-w-5xl rounded-3xl bg-[#0F171E] text-slate-100 border border-emerald-500/25 shadow-2xl overflow-hidden my-auto"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              <div>
                <h3 className="font-bold text-base sm:text-lg text-white">
                  {project.title} — System Architecture &amp; Code
                </h3>
                <p className="text-xs font-mono text-zinc-950 dark:text-white">{project.tagline}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-white/10 text-slate-400 hover:text-white hover:bg-white/5 transition"
              aria-label="Close architecture modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body: Left Architecture Flow + Right Code Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6">
            {/* Left 6 Cols: Node Diagram + Highlights */}
            <div className="lg:col-span-6 space-y-6">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-widest text-slate-400 mb-3">
                  Production Request Flow
                </p>

                <div className="rounded-2xl bg-[#0A0F14] border border-white/10 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="w-full sm:w-auto flex-1 p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/30 text-center">
                      <Monitor className="w-4 h-4 text-zinc-950 dark:text-white mx-auto mb-1" />
                      <p className="text-xs font-semibold text-white">Angular SPA</p>
                      <p className="text-[10px] font-mono text-slate-400">RBAC UI</p>
                    </div>

                    <ArrowRight className="w-4 h-4 text-zinc-950 dark:text-white rotate-90 sm:rotate-0 shrink-0" />

                    <div className="w-full sm:w-auto flex-1 p-3 rounded-xl bg-emerald-950/70 border border-emerald-400/50 text-center">
                      <Server className="w-4 h-4 text-zinc-950 dark:text-white mx-auto mb-1" />
                      <p className="text-xs font-semibold text-white">Java Vert.x</p>
                      <p className="text-[10px] font-mono text-slate-400">Reactive Router</p>
                    </div>

                    <ArrowRight className="w-4 h-4 text-zinc-950 dark:text-white rotate-90 sm:rotate-0 shrink-0" />

                    <div className="w-full sm:w-auto flex-1 p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/30 text-center">
                      <Database className="w-4 h-4 text-zinc-950 dark:text-white mx-auto mb-1" />
                      <p className="text-xs font-semibold text-white">PostgreSQL</p>
                      <p className="text-[10px] font-mono text-slate-400">Async Pool</p>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-mono uppercase tracking-widest text-slate-400 mb-3">
                  Engineering Highlights
                </p>
                <ul className="space-y-2.5">
                  {project.highlights?.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm text-slate-300 bg-white/5 border border-white/10 rounded-xl p-3"
                    >
                      <CheckCircle2 className="w-4 h-4 text-zinc-950 dark:text-white shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Right 6 Cols: Syntax-Highlighted Verticle Code */}
            <div className="lg:col-span-6 flex flex-col rounded-2xl bg-[#0A0F14] border border-white/10 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
                <span className="text-xs font-mono text-zinc-950 dark:text-white">{snippet.filename}</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 transition"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-zinc-950 dark:text-white" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 text-[11px] sm:text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed flex-1">
                <code>{snippet.code}</code>
              </pre>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
