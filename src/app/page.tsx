"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { BeforeAfterCanvas } from "@/components/studio/BeforeAfterCanvas";
import { ControlPanel } from "@/components/studio/ControlPanel";
import { ExportModal } from "@/components/studio/ExportModal";
import { QueueFilmstrip } from "@/components/studio/QueueFilmstrip";
import { StudioTopBar } from "@/components/studio/StudioTopBar";
import { UploadDropzone } from "@/components/studio/UploadDropzone";
import { getDirection, MESSAGES } from "@/lib/i18n";
import { naturalnessConfigKey, runLocalEnhancement } from "@/lib/image/enhanceClient";
import { exportStudioPhoto } from "@/lib/image/exportImage";
import {
  createGradeFromPreset,
  DEFAULT_GRADE,
  DEFAULT_NATURALNESS,
} from "@/lib/image/presets";
import { canAddMoreToQueue } from "@/lib/quota/policy";
import type {
  ExportFormat,
  GradePresetId,
  GradeSettings,
  Locale,
  NaturalnessSettings,
  StudioPhotoJob,
} from "@/types/studio";

function readImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Invalid image file"));
    img.src = url;
  });
}

export default function StudioPage() {
  const [locale, setLocale] = useState<Locale>("ckb");
  const [jobs, setJobs] = useState<StudioPhotoJob[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const jobsRef = useRef<StudioPhotoJob[]>([]);
  jobsRef.current = jobs;

  const t = MESSAGES[locale];
  const dir = getDirection(locale);
  const activeJob = jobs.find((j) => j.id === activeId) ?? jobs[0] ?? null;

  // Sync document direction & language dynamically when toggling ckb <-> en
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  // Revoke all in-memory Object URLs cleanly on unmount
  useEffect(() => {
    const controllers = controllersRef.current;
    return () => {
      controllers.forEach((ctrl) => ctrl.abort());
      controllers.clear();
      for (const job of jobsRef.current) {
        URL.revokeObjectURL(job.originalUrl);
        if (job.enhancedUrl && job.enhancedUrl !== job.originalUrl) {
          URL.revokeObjectURL(job.enhancedUrl);
        }
      }
    };
  }, []);

  const processEnhancement = useCallback(
    async (jobId: string, originalUrl: string, settings: NaturalnessSettings) => {
      const prevController = controllersRef.current.get(jobId);
      prevController?.abort();

      const controller = new AbortController();
      controllersRef.current.set(jobId, controller);

      const targetKey = naturalnessConfigKey(settings);

      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: settings.enabled ? "enhancing" : "ready",
                progress: settings.enabled ? 5 : 100,
                error: null,
              }
            : j,
        ),
      );

      try {
        const result = await runLocalEnhancement(
          originalUrl,
          settings,
          (progress) => {
            setJobs((prev) =>
              prev.map((j) => (j.id === jobId ? { ...j, progress } : j)),
            );
          },
          controller.signal,
        );

        if (controller.signal.aborted) return;

        setJobs((prev) =>
          prev.map((j) => {
            if (j.id !== jobId) return j;
            if (
              j.enhancedUrl &&
              j.enhancedUrl !== j.originalUrl &&
              j.enhancedUrl !== result.objectUrl
            ) {
              URL.revokeObjectURL(j.enhancedUrl);
            }
            return {
              ...j,
              enhancedUrl: settings.enabled ? result.objectUrl : null,
              enhancedConfigKey: targetKey,
              status: "ready",
              progress: 100,
              processingMs: result.processingMs,
              error: null,
            };
          }),
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? {
                  ...j,
                  status: "error",
                  error: err instanceof Error ? err.message : "Enhancement failed",
                }
              : j,
          ),
        );
      }
    },
    [],
  );

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const candidates = Array.from(fileList).filter((f) =>
        f.type.startsWith("image/"),
      );
      if (candidates.length === 0) return;

      const created: StudioPhotoJob[] = [];
      let currentLen = jobsRef.current.length;

      for (const file of candidates) {
        if (!canAddMoreToQueue(currentLen)) break;
        const originalUrl = URL.createObjectURL(file);
        try {
          const { width, height } = await readImageDimensions(originalUrl);
          const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          created.push({
            id,
            fileName: file.name || "portrait.png",
            fileSize: file.size,
            mimeType: file.type,
            width,
            height,
            originalUrl,
            enhancedUrl: null,
            enhancedConfigKey: null,
            naturalnessConfig: { ...DEFAULT_NATURALNESS },
            grade: { ...DEFAULT_GRADE },
            status: "idle",
            progress: 0,
            processingMs: null,
            error: null,
          });
          currentLen++;
        } catch {
          URL.revokeObjectURL(originalUrl);
        }
      }

      if (created.length === 0) return;

      setJobs((prev) => [...prev, ...created]);
      setActiveId((prev) => prev ?? created[0].id);

      // Process newly added photos automatically (preserving naturalness default 82%)
      for (const job of created) {
        void processEnhancement(job.id, job.originalUrl, job.naturalnessConfig);
      }
    },
    [processEnhancement],
  );

  // Support Ctrl+V image pasting straight into the studio
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        void handleFilesSelected(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleFilesSelected]);

  const handleRemoveJob = (id: string) => {
    controllersRef.current.get(id)?.abort();
    controllersRef.current.delete(id);

    setJobs((prev) => {
      const target = prev.find((j) => j.id === id);
      if (target) {
        URL.revokeObjectURL(target.originalUrl);
        if (target.enhancedUrl && target.enhancedUrl !== target.originalUrl) {
          URL.revokeObjectURL(target.enhancedUrl);
        }
      }
      const remaining = prev.filter((j) => j.id !== id);
      if (activeId === id) {
        setActiveId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
  };

  const handleClearAll = () => {
    controllersRef.current.forEach((ctrl) => ctrl.abort());
    controllersRef.current.clear();
    for (const job of jobs) {
      URL.revokeObjectURL(job.originalUrl);
      if (job.enhancedUrl && job.enhancedUrl !== job.originalUrl) {
        URL.revokeObjectURL(job.enhancedUrl);
      }
    }
    setJobs([]);
    setActiveId(null);
  };

  const handleChangeNaturalness = (
    next: NaturalnessSettings,
    triggerReprocess: boolean,
  ) => {
    if (!activeJob) return;
    const jobId = activeJob.id;
    const origUrl = activeJob.originalUrl;
    const nextKey = naturalnessConfigKey(next);

    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, naturalnessConfig: next } : j)),
    );

    if (triggerReprocess && nextKey !== activeJob.enhancedConfigKey) {
      void processEnhancement(jobId, origUrl, next);
    }
  };

  const handleChangeGrade = (next: GradeSettings) => {
    if (!activeJob) return;
    const jobId = activeJob.id;
    setJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, grade: next } : j)),
    );
  };

  const handleSelectPreset = (presetId: GradePresetId) => {
    handleChangeGrade(createGradeFromPreset(presetId));
  };

  const handleResetCurrent = () => {
    if (!activeJob) return;
    const jobId = activeJob.id;
    const origUrl = activeJob.originalUrl;
    const resetNat = { ...DEFAULT_NATURALNESS };
    const resetGrade = { ...DEFAULT_GRADE };

    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? { ...j, naturalnessConfig: resetNat, grade: resetGrade }
          : j,
      ),
    );
    if (naturalnessConfigKey(resetNat) !== activeJob.enhancedConfigKey) {
      void processEnhancement(jobId, origUrl, resetNat);
    }
  };

  const handleApplyGradeToAll = () => {
    if (!activeJob) return;
    const templateGrade = { ...activeJob.grade };
    setJobs((prev) => prev.map((j) => ({ ...j, grade: { ...templateGrade } })));
  };

  const handleEnhanceAll = () => {
    if (!activeJob) return;
    const templateNat = { ...activeJob.naturalnessConfig };
    const targetKey = naturalnessConfigKey(templateNat);

    setJobs((prev) =>
      prev.map((j) => ({ ...j, naturalnessConfig: { ...templateNat } })),
    );

    for (const job of jobs) {
      if (job.enhancedConfigKey !== targetKey || job.status !== "ready") {
        void processEnhancement(job.id, job.originalUrl, templateNat);
      }
    }
  };

  const handleExportOne = async (format: ExportFormat, quality: number) => {
    if (!activeJob) return;
    await exportStudioPhoto(activeJob, format, quality);
  };

  const handleExportAll = async (format: ExportFormat, quality: number) => {
    for (const job of jobs) {
      await exportStudioPhoto(job, format, quality);
    }
  };

  return (
    <div
      dir={dir}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        if (!activeJob) return;
        e.preventDefault();
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          void handleFilesSelected(e.dataTransfer.files);
        }
      }}
      className="h-dvh flex flex-col bg-[#090b0f] text-zinc-100 overflow-hidden"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            void handleFilesSelected(e.target.files);
            e.target.value = "";
          }
        }}
      />

      <StudioTopBar
        t={t}
        locale={locale}
        hasPhotos={Boolean(activeJob)}
        photoCount={jobs.length}
        onToggleLocale={() => setLocale((l) => (l === "ckb" ? "en" : "ckb"))}
        onAddPhotosClick={() => fileInputRef.current?.click()}
        onOpenExport={() => setExportOpen(true)}
        onClearAll={handleClearAll}
      />

      {!activeJob ? (
        <UploadDropzone
          t={t}
          onSelectFiles={(files) => void handleFilesSelected(files)}
          onBrowseClick={() => fileInputRef.current?.click()}
        />
      ) : (
        <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden">
            <BeforeAfterCanvas t={t} job={activeJob} />
            <QueueFilmstrip
              t={t}
              jobs={jobs}
              activeId={activeJob.id}
              onSelect={setActiveId}
              onRemove={handleRemoveJob}
              onAddClick={() => fileInputRef.current?.click()}
            />
          </div>

          <ControlPanel
            t={t}
            job={activeJob}
            totalPhotos={jobs.length}
            onChangeNaturalness={handleChangeNaturalness}
            onChangeGrade={handleChangeGrade}
            onSelectPreset={handleSelectPreset}
            onResetCurrent={handleResetCurrent}
            onApplyGradeToAll={handleApplyGradeToAll}
            onEnhanceAll={handleEnhanceAll}
          />
        </main>
      )}

      {exportOpen && activeJob && (
        <ExportModal
          t={t}
          job={activeJob}
          totalPhotos={jobs.length}
          onClose={() => setExportOpen(false)}
          onExportOne={handleExportOne}
          onExportAll={handleExportAll}
        />
      )}
    </div>
  );
}
