"use client";

import React from "react";
import { Plus, X } from "lucide-react";
import { formatMsg } from "@/lib/i18n";
import type { StudioMessages } from "@/lib/i18n/ckb";
import type { StudioPhotoJob } from "@/types/studio";

interface QueueFilmstripProps {
  t: StudioMessages;
  jobs: StudioPhotoJob[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onAddClick: () => void;
}

export function QueueFilmstrip({
  t,
  jobs,
  activeId,
  onSelect,
  onRemove,
  onAddClick,
}: QueueFilmstripProps) {
  if (jobs.length === 0) return null;

  const statusLabel = (job: StudioPhotoJob): string => {
    switch (job.status) {
      case "enhancing":
        return t.queue.statusEnhancing;
      case "ready":
        return t.queue.statusReady;
      case "error":
        return t.queue.statusError;
      default:
        return t.queue.statusIdle;
    }
  };

  return (
    <div className="border-t border-zinc-800/80 bg-[#0b0e14] px-3 py-2 flex items-center gap-3 overflow-x-auto">
      <div className="shrink-0 hidden sm:flex flex-col text-[11px] pe-2 border-e border-zinc-800/80">
        <span className="font-semibold text-zinc-200">{t.queue.heading}</span>
        <span className="text-zinc-500">
          {formatMsg(t.queue.count, { n: jobs.length })}
        </span>
      </div>

      <div className="flex items-center gap-2 min-w-0">
        {jobs.map((job) => {
          const isActive = job.id === activeId;
          const thumbUrl = job.enhancedUrl ?? job.originalUrl;
          return (
            <div
              key={job.id}
              onClick={() => onSelect(job.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") onSelect(job.id);
              }}
              className={`group relative w-20 h-14 rounded-lg overflow-hidden shrink-0 border transition-all cursor-pointer ${
                isActive
                  ? "border-amber-400 ring-2 ring-amber-400/25"
                  : "border-zinc-800 hover:border-zinc-600"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumbUrl}
                alt={job.fileName}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 px-1 py-0.5 bg-black/70 text-[9px] text-zinc-200 truncate text-center">
                {statusLabel(job)}
              </div>

              <button
                type="button"
                aria-label={t.actions.removePhoto}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(job.id);
                }}
                className="absolute top-1 end-1 w-4.5 h-4.5 rounded-full bg-black/75 text-zinc-300 hover:text-white hover:bg-rose-600 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onAddClick}
          title={t.actions.addPhotos}
          className="w-14 h-14 rounded-lg border border-dashed border-zinc-700 hover:border-amber-400/70 hover:bg-zinc-900/70 flex items-center justify-center text-zinc-400 hover:text-amber-300 transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
