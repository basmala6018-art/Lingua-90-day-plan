import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MessageSquare,
  Play,
  Volume2,
  X,
} from 'lucide-react';
import { getSafeYouTubeEmbedUrl } from '../data/resources';
import { speakEnglish, stopBrowserSpeech } from '../utils/speech';
import type { VideoResource } from '../types/learning';

interface ResourceViewerModalProps {
  resource: VideoResource | null;
  playlist?: VideoResource[];
  onClose: () => void;
  onSelectResource?: (resource: VideoResource) => void;
  onAskTutor?: (prompt: string) => void;
}

export const ResourceViewerModal: React.FC<ResourceViewerModalProps> = ({
  resource,
  playlist = [],
  onClose,
  onSelectResource,
  onAskTutor,
}) => {
  const [isPlayingPractice, setIsPlayingPractice] = useState(false);

  useEffect(() => {
    if (!resource) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      stopBrowserSpeech();
    };
  }, [resource, onClose]);

  useEffect(() => {
    setIsPlayingPractice(false);
    stopBrowserSpeech();
  }, [resource?.id]);

  if (!resource) return null;

  const embedUrl = getSafeYouTubeEmbedUrl(resource.youtubeId);
  const currentIndex = playlist.findIndex((item) => item.id === resource.id);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < playlist.length - 1;

  const handleListenPractice = () => {
    if (!resource.practicePrompt) return;
    setIsPlayingPractice(true);
    void speakEnglish(resource.practicePrompt, {
      rate: 0.92,
      onEnd: () => setIsPlayingPractice(false),
      onError: () => setIsPlayingPractice(false),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="resource-viewer-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 sm:px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span className="font-medium text-indigo-700">{resource.platform}</span>
              <span aria-hidden="true">·</span>
              <span>{resource.skill}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{resource.level}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{resource.duration}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{resource.creator}</span>
            </div>
            <h2
              id="resource-viewer-title"
              className="mt-1 font-display text-lg sm:text-xl font-bold leading-snug text-slate-900"
            >
              {resource.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close video viewer"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1">
          {/* Embedded Player */}
          <div className="bg-slate-950 aspect-video w-full relative">
            {embedUrl ? (
              <iframe
                key={resource.id}
                src={embedUrl}
                title={resource.title}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center text-white">
                <Play className="h-10 w-10 text-indigo-300" aria-hidden="true" />
                <p className="text-sm text-slate-200 max-w-md">
                  This item cannot be embedded directly in this browser window. Use the link below to open it on its original platform.
                </p>
                <a
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Open Resource
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>

          {/* Study Companion Notes */}
          <div className="p-5 sm:p-6 space-y-5">
            <p className="text-sm leading-relaxed text-slate-600">{resource.summary}</p>

            {resource.keyTakeaways && resource.keyTakeaways.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Key Takeaways
                </h3>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {resource.keyTakeaways.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" aria-hidden="true" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {resource.practicePrompt && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-indigo-700">Try Saying This Out Loud</p>
                  <p className="mt-1 text-sm font-medium text-slate-900">
                    “{resource.practicePrompt}”
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleListenPractice}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white border border-indigo-200 px-4 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Volume2 className={`h-4 w-4 ${isPlayingPractice ? 'animate-pulse' : ''}`} aria-hidden="true" />
                  {isPlayingPractice ? 'Playing...' : 'Listen'}
                </button>
              </div>
            )}

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                {onAskTutor && (
                  <button
                    type="button"
                    onClick={() => {
                      const prompt = `I just watched "${resource.title}" (${resource.skill}, ${resource.level}). Give me 2 quick practice sentences to check that I understood it.`;
                      onClose();
                      onAskTutor(prompt);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    Practice with AI Tutor
                  </button>
                )}

                <a
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Open on YouTube
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>

                {resource.externalSearchUrl && (
                  <a
                    href={resource.externalSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    More on TikTok
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              {onSelectResource && playlist.length > 1 && currentIndex >= 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!hasPrev}
                    onClick={() => hasPrev && onSelectResource(playlist[currentIndex - 1])}
                    className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={!hasNext}
                    onClick={() => hasNext && onSelectResource(playlist[currentIndex + 1])}
                    className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
