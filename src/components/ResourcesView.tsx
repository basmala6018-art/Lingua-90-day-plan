import React, { useMemo, useState } from 'react';
import { Link2, Play, Search } from 'lucide-react';
import { VIDEO_RESOURCES, extractYouTubeId } from '../data/resources';
import type { CEFRLevel, ResourceSkill, VideoResource } from '../types/learning';
import { ResourceCard } from './ResourceCard';

interface ResourcesViewProps {
  defaultLevel: CEFRLevel;
  onOpenResource: (resource: VideoResource, playlist?: VideoResource[]) => void;
}

const SKILLS: ('All' | ResourceSkill)[] = ['All', 'Speaking', 'Accent', 'Vocabulary', 'Listening', 'Grammar'];
const LEVELS: ('All' | CEFRLevel)[] = ['All', 'A1', 'A2', 'B1', 'B2', 'C1'];

export const ResourcesView: React.FC<ResourcesViewProps> = ({ defaultLevel, onOpenResource }) => {
  const [skillFilter, setSkillFilter] = useState<'All' | ResourceSkill>('All');
  const [levelFilter, setLevelFilter] = useState<'All' | CEFRLevel>('All');
  const [query, setQuery] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customUrlError, setCustomUrlError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return VIDEO_RESOURCES.filter((res) => {
      if (skillFilter !== 'All' && res.skill !== skillFilter) return false;
      if (levelFilter !== 'All' && res.level !== levelFilter) return false;
      if (q) {
        const hay = `${res.title} ${res.creator} ${res.summary} ${res.skill}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [skillFilter, levelFilter, query]);

  const handleOpenCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomUrlError(null);
    const id = extractYouTubeId(customUrl);
    if (!id) {
      setCustomUrlError('Paste a valid YouTube link (for example youtube.com/watch?v=... or youtu.be/...).');
      return;
    }
    const customResource: VideoResource = {
      id: `custom-${id}`,
      title: 'Custom YouTube Lesson',
      creator: 'Your Link',
      platform: 'YouTube',
      duration: 'Video',
      skill: 'Listening',
      level: defaultLevel,
      phase: 'foundation',
      summary: 'Playing your custom YouTube link directly inside Cadence so you can keep studying without switching tabs.',
      youtubeId: id,
      url: `https://www.youtube.com/watch?v=${id}`,
    };
    setCustomUrl('');
    onOpenResource(customResource, [customResource]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700">In-App Video Library</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
            Watch & Practice Lessons
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Click any lesson to watch it right inside the app with key takeaways and spoken practice. Current level: {defaultLevel}.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search creators or topics..."
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>
      </div>

      {/* Filters + Watch Any YouTube Link */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
            {SKILLS.map((skill) => (
              <button
                key={skill}
                type="button"
                onClick={() => setSkillFilter(skill)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  skillFilter === skill
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {skill}
              </button>
            ))}
          </div>

          <form onSubmit={handleOpenCustomUrl} className="flex items-center gap-2 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-72">
              <Link2
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="url"
                value={customUrl}
                onChange={(e) => {
                  setCustomUrl(e.target.value);
                  if (customUrlError) setCustomUrlError(null);
                }}
                placeholder="Paste any YouTube link to watch in app..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700 whitespace-nowrap shrink-0"
            >
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
              Watch
            </button>
          </form>
        </div>

        {customUrlError && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            {customUrlError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1">CEFR level:</span>
            {LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium tabular-nums transition-colors ${
                  levelFilter === lvl
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-500 tabular-nums">
            Showing {filtered.length} of {VIDEO_RESOURCES.length} resources
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-slate-900">No resources match those filters</p>
          <p className="text-sm text-slate-500">Try clearing one filter or searching with a broader term.</p>
          <button
            type="button"
            onClick={() => {
              setSkillFilter('All');
              setLevelFilter('All');
              setQuery('');
            }}
            className="inline-flex h-10 items-center rounded-xl bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((res) => (
            <ResourceCard
              key={res.id}
              resource={res}
              onOpen={(selected) => onOpenResource(selected, filtered)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
