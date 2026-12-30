import React from 'react';
import { ExternalLink, Play } from 'lucide-react';
import type { VideoResource } from '../types/learning';

interface ResourceCardProps {
  resource: VideoResource;
  compact?: boolean;
  onOpen?: (resource: VideoResource) => void;
}

export const ResourceCard: React.FC<ResourceCardProps> = ({
  resource,
  compact = false,
  onOpen,
}) => {
  const isYouTube = resource.platform === 'YouTube';
  const hasEmbed = Boolean(resource.youtubeId);

  const innerContent = (
    <div className="flex items-start gap-4 text-left">
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${
          isYouTube ? 'bg-indigo-50 text-indigo-600' : 'bg-emerald-50 text-emerald-700'
        }`}
        aria-hidden="true"
      >
        <Play className="h-5 w-5 fill-current" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
          <span className={isYouTube ? 'font-medium text-indigo-700' : 'font-medium text-emerald-700'}>
            {resource.platform}
          </span>
          <span aria-hidden="true">·</span>
          <span>{resource.skill}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{resource.level}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{resource.duration}</span>
        </div>
        <h3 className="mt-1.5 font-display text-base font-semibold leading-snug text-slate-900 group-hover:text-indigo-700 transition-colors">
          {resource.title}
        </h3>
        {!compact && <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{resource.summary}</p>}
        <div className="mt-3 flex items-center justify-between gap-3 text-xs font-medium text-slate-600">
          <span className="truncate">{resource.creator}</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-indigo-600 group-hover:text-indigo-800">
            {onOpen && hasEmbed ? (
              <>
                Watch in app
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              </>
            ) : (
              <>
                Watch externally
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </span>
        </div>
      </div>
    </div>
  );

  if (onOpen) {
    return (
      <button
        type="button"
        onClick={() => onOpen(resource)}
        className="group w-full rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 transition-colors hover:border-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        {innerContent}
      </button>
    );
  }

  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group block rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 transition-colors hover:border-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
    >
      {innerContent}
    </a>
  );
};
