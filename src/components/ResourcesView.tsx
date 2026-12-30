import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { VIDEO_RESOURCES } from '../data/resources';
import type { CEFRLevel, ResourceSkill } from '../types/learning';
import { ResourceCard } from './ResourceCard';

interface ResourcesViewProps {
  defaultLevel: CEFRLevel;
}

const SKILLS: ('All' | ResourceSkill)[] = ['All', 'Speaking', 'Accent', 'Vocabulary', 'Listening', 'Grammar'];
const LEVELS: ('All' | CEFRLevel)[] = ['All', 'A1', 'A2', 'B1', 'B2', 'C1'];
const PLATFORMS: ('All' | 'YouTube' | 'TikTok')[] = ['All', 'YouTube', 'TikTok'];

export const ResourcesView: React.FC<ResourcesViewProps> = ({ defaultLevel }) => {
  const [skillFilter, setSkillFilter] = useState<'All' | ResourceSkill>('All');
  const [levelFilter, setLevelFilter] = useState<'All' | CEFRLevel>('All');
  const [platformFilter, setPlatformFilter] = useState<'All' | 'YouTube' | 'TikTok'>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return VIDEO_RESOURCES.filter((res) => {
      if (skillFilter !== 'All' && res.skill !== skillFilter) return false;
      if (levelFilter !== 'All' && res.level !== levelFilter) return false;
      if (platformFilter !== 'All' && res.platform !== platformFilter) return false;
      if (q) {
        const hay = `${res.title} ${res.creator} ${res.summary} ${res.skill}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [skillFilter, levelFilter, platformFilter, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700">Curated Video Library</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
            YouTube & TikTok Resources
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Hand-picked lessons tagged by skill and CEFR level. Current placement level: {defaultLevel}.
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

      {/* Filters */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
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

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              {PLATFORMS.map((plat) => (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setPlatformFilter(plat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    platformFilter === plat
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {plat}
                </button>
              ))}
            </div>
          </div>
        </div>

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
              setPlatformFilter('All');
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
            <ResourceCard key={res.id} resource={res} />
          ))}
        </div>
      )}
    </div>
  );
};
