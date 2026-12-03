"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { BeforeAfterCanvas } from "@/components/studio/BeforeAfterCanvas";
import { ExportModal } from "@/components/studio/ExportModal";
import { QueueFilmstrip } from "@/components/studio/QueueFilmstrip";
import { StudioDrawer } from "@/components/studio/StudioDrawer";
import { StudioRail } from "@/components/studio/StudioRail";
import { StudioTopBar } from "@/components/studio/StudioTopBar";
import { UploadDropzone } from "@/components/studio/UploadDropzone";
import { getDirection, MESSAGES } from "@/lib/i18n";
import { naturalnessConfigKey, runLocalEnhancement } from "@/lib/image/enhanceClient";
import { exportStudioPhoto } from "@/lib/image/exportImage";
import {
  createGradeFromPreset,
  DEFAULT_GRADE,
  DEFAULT_NATURALNESS,
  DEFAULT_TRANSFORM,
} from "@/lib/image/presets";
import { canAddMoreToQueue } from "@/lib/quota/policy";
import type {
  CropRect,
  EditSnapshot,
  ExportFormat,
  GradePresetId,
  GradeSettings,
  HealSpot,
  Locale,
  NaturalnessSettings,
  StudioPhotoJob,
  StudioToolTab,
  TransformSettings,
} from "@/types/studio";

function readImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Invalid image file"));
    img.src = url;
  });
}

function takeSnapshot(job: StudioPhotoJob): EditSnapshot {
  return {
    naturalnessConfig: { ...job.naturalnessConfig },
    grade: { ...job.grade },
    transform: { ...job.transform, crop: { ...job.transform.crop } },
    healSpots: job.healSpots.map((s) => ({ ...s })),
  };
}

export default function StudioPage() {
  const [locale, setLocale] = useState<Locale>("ckb");
  const [jobs, setJobs] = useState<StudioPhotoJob[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StudioToolTab>("enhance");
  const [healToolActive, setHealToolActive] = useState(false);
  const [healBrushSize, setHealBrushSize] = useState(22);
  const [exportOpen, setExportOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const jobsRef = useRef<StudioPhotoJob[]>([]);
  jobsRef.current = jobs;

  const t = MESSAGES[locale];
  const dir = getDirection(locale);
  const activeJob = jobs.find((j) => j.id === activeId) ?? jobs[0] ?? null;

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  useEffect(() => {
    if (activeTab !== "enhance" && healToolActive) {
      setHealToolActive(false);
    }
  }, [activeTab, healToolActive]);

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
    async (
      jobId: string,
      originalUrl: string,
      settings: NaturalnessSettings,
      healSpots: HealSpot[],
    ) => {
      const prevController = controllersRef.current.get(jobId);
      prevController?.abort();

      const controller = new AbortController();
      controllersRef.current.set(jobId, controller);

      const targetKey = naturalnessConfigKey(settings, healSpots);
      const needsWorker = settings.enabled || healSpots.length > 0;

      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: needsWorker ? "enhancing" : "ready",
                progress: needsWorker ? 5 : 100,
                error: null,
              }
            : j,
        ),
      );

      try {
        const result = await runLocalEnhancement(
          originalUrl,
          settings,
          healSpots,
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
              enhancedUrl: needsWorker ? result.objectUrl : null,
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
            transform: { ...DEFAULT_TRANSFORM, crop: { ...DEFAULT_TRANSFORM.crop } },
            healSpots: [],
            undoStack: [],
            redoStack: [],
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

      for (const job of created) {
        void processEnhancement(
          job.id,
          job.originalUrl,
          job.naturalnessConfig,
          job.healSpots,
        );
      }
    },
    [processEnhancement],
  );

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

  const handleUndo = useCallback(() => {
    if (!activeJob || activeJob.undoStack.length === 0) return;
    const jobId = activeJob.id;
    const targetSnapshot = activeJob.undoStack[activeJob.undoStack.length - 1];
    const currentSnapshot = takeSnapshot(activeJob);
    const targetKey = naturalnessConfigKey(
      targetSnapshot.naturalnessConfig,
      targetSnapshot.healSpots,
    );
    const needsWorker = targetKey !== activeJob.enhancedConfigKey;

    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              naturalnessConfig: targetSnapshot.naturalnessConfig,
              grade: targetSnapshot.grade,
              transform: targetSnapshot.transform,
              healSpots: targetSnapshot.healSpots,
              undoStack: j.undoStack.slice(0, -1),
              redoStack: [...j.redoStack, currentSnapshot],
            }
          : j,
      ),
    );

    if (needsWorker) {
      void processEnhancement(
        jobId,
        activeJob.originalUrl,
        targetSnapshot.naturalnessConfig,
        targetSnapshot.healSpots,
      );
    }
  }, [activeJob, processEnhancement]);

  const handleRedo = useCallback(() => {
    if (!activeJob || activeJob.redoStack.length === 0) return;
    const jobId = activeJob.id;
    const targetSnapshot = activeJob.redoStack[activeJob.redoStack.length - 1];
    const currentSnapshot = takeSnapshot(activeJob);
    const targetKey = naturalnessConfigKey(
      targetSnapshot.naturalnessConfig,
      targetSnapshot.healSpots,
    );
    const needsWorker = targetKey !== activeJob.enhancedConfigKey;

    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              naturalnessConfig: targetSnapshot.naturalnessConfig,
              grade: targetSnapshot.grade,
              transform: targetSnapshot.transform,
              healSpots: targetSnapshot.healSpots,
              undoStack: [...j.undoStack, currentSnapshot],
              redoStack: j.redoStack.slice(0, -1),
            }
          : j,
      ),
    );

    if (needsWorker) {
      void processEnhancement(
        jobId,
        activeJob.originalUrl,
        targetSnapshot.naturalnessConfig,
        targetSnapshot.healSpots,
      );
    }
  }, [activeJob, processEnhancement]);

  // Global keyboard shortcuts: Ctrl+Z / Ctrl+Y
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.key.toLowerCase() === "z" && e.shiftKey) ||
        e.key.toLowerCase() === "y"
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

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
    const nextKey = naturalnessConfigKey(next, activeJob.healSpots);

    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              naturalnessConfig: next,
              undoStack: triggerReprocess
                ? [...j.undoStack.slice(-24), takeSnapshot(j)]
                : j.undoStack,
              redoStack: triggerReprocess ? [] : j.redoStack,
            }
          : j,
      ),
    );

    if (triggerReprocess && nextKey !== activeJob.enhancedConfigKey) {
      void processEnhancement(jobId, activeJob.originalUrl, next, activeJob.healSpots);
    }
  };

  const handleAddHealSpot = (origX: number, origY: number, normRadius: number) => {
    if (!activeJob) return;
    const jobId = activeJob.id;
    const spot: HealSpot = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x: origX,
      y: origY,
      radius: normRadius,
    };
    const nextSpots = [...activeJob.healSpots, spot];

    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              healSpots: nextSpots,
              undoStack: [...j.undoStack.slice(-24), takeSnapshot(j)],
              redoStack: [],
            }
          : j,
      ),
    );

    void processEnhancement(
      jobId,
      activeJob.originalUrl,
      activeJob.naturalnessConfig,
      nextSpots,
    );
  };

  const handleUndoHealSpot = () => {
    if (!activeJob || activeJob.healSpots.length === 0) return;
    const nextSpots = activeJob.healSpots.slice(0, -1);
    const jobId = activeJob.id;

    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              healSpots: nextSpots,
              undoStack: [...j.undoStack.slice(-24), takeSnapshot(j)],
              redoStack: [],
            }
          : j,
      ),
    );

    void processEnhancement(
      jobId,
      activeJob.originalUrl,
      activeJob.naturalnessConfig,
      nextSpots,
    );
  };

  const handleClearHealSpots = () => {
    if (!activeJob || activeJob.healSpots.length === 0) return;
    const jobId = activeJob.id;

    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              healSpots: [],
              undoStack: [...j.undoStack.slice(-24), takeSnapshot(j)],
              redoStack: [],
            }
          : j,
      ),
    );

    void processEnhancement(
      jobId,
      activeJob.originalUrl,
      activeJob.naturalnessConfig,
      [],
    );
  };

  const handleChangeGrade = (next: GradeSettings, recordHistory = false) => {
    if (!activeJob) return;
    const jobId = activeJob.id;
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              grade: next,
              undoStack: recordHistory
                ? [...j.undoStack.slice(-24), takeSnapshot(j)]
                : j.undoStack,
              redoStack: recordHistory ? [] : j.redoStack,
            }
          : j,
      ),
    );
  };

  const handleSelectPreset = (presetId: GradePresetId) => {
    handleChangeGrade(createGradeFromPreset(presetId), true);
  };

  const handleChangeTransform = (next: TransformSettings) => {
    if (!activeJob) return;
    const jobId = activeJob.id;
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              transform: next,
              undoStack: [...j.undoStack.slice(-24), takeSnapshot(j)],
              redoStack: [],
            }
          : j,
      ),
    );
  };

  const handleChangeCrop = (crop: CropRect) => {
    if (!activeJob) return;
    const jobId = activeJob.id;
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId ? { ...j, transform: { ...j.transform, crop } } : j,
      ),
    );
  };

  const handleResetCurrent = () => {
    if (!activeJob) return;
    const jobId = activeJob.id;
    const resetNat = { ...DEFAULT_NATURALNESS };
    const resetGrade = { ...DEFAULT_GRADE };
    const resetTransform = {
      ...DEFAULT_TRANSFORM,
      crop: { ...DEFAULT_TRANSFORM.crop },
    };

    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              naturalnessConfig: resetNat,
              grade: resetGrade,
              transform: resetTransform,
              healSpots: [],
              undoStack: [...j.undoStack.slice(-24), takeSnapshot(j)],
              redoStack: [],
            }
          : j,
      ),
    );
    if (naturalnessConfigKey(resetNat, []) !== activeJob.enhancedConfigKey) {
      void processEnhancement(jobId, activeJob.originalUrl, resetNat, []);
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

    setJobs((prev) =>
      prev.map((j) => ({ ...j, naturalnessConfig: { ...templateNat } })),
    );

    for (const job of jobs) {
      const targetKey = naturalnessConfigKey(templateNat, job.healSpots);
      if (job.enhancedConfigKey !== targetKey || job.status !== "ready") {
        void processEnhancement(job.id, job.originalUrl, templateNat, job.healSpots);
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
      className="h-dvh flex flex-col bg-[#080a0e] text-zinc-100 overflow-hidden"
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
        photoName={activeJob?.fileName}
        canUndo={Boolean(activeJob && activeJob.undoStack.length > 0)}
        canRedo={Boolean(activeJob && activeJob.redoStack.length > 0)}
        onUndo={handleUndo}
        onRedo={handleRedo}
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
          <StudioRail
            t={t}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
          />

          <StudioDrawer
            t={t}
            activeTab={activeTab}
            job={activeJob}
            totalPhotos={jobs.length}
            healToolActive={healToolActive}
            healBrushSize={healBrushSize}
            onToggleHealTool={() => setHealToolActive((v) => !v)}
            onChangeHealBrushSize={setHealBrushSize}
            onUndoHealSpot={handleUndoHealSpot}
            onClearHealSpots={handleClearHealSpots}
            onChangeNaturalness={handleChangeNaturalness}
            onChangeGrade={handleChangeGrade}
            onSelectPreset={handleSelectPreset}
            onChangeTransform={handleChangeTransform}
            onResetCurrent={handleResetCurrent}
            onApplyGradeToAll={handleApplyGradeToAll}
            onEnhanceAll={handleEnhanceAll}
          />

          <div className="order-1 lg:order-none flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden">
            <BeforeAfterCanvas
              t={t}
              job={activeJob}
              activeTab={activeTab}
              healToolActive={healToolActive}
              healBrushSize={healBrushSize}
              onAddHealSpot={handleAddHealSpot}
              onChangeCrop={handleChangeCrop}
            />
            <QueueFilmstrip
              t={t}
              jobs={jobs}
              activeId={activeJob.id}
              onSelect={setActiveId}
              onRemove={handleRemoveJob}
              onAddClick={() => fileInputRef.current?.click()}
            />
          </div>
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
