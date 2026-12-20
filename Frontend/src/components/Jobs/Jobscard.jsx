
import React from 'react';
import { MapPin, ArrowRight, Sparkles, Bookmark, ArrowUpDown } from 'lucide-react';
import { isJobRecent } from '../Common/jobDateHelpers';

// ── Gradients ──────────────────────────────────────────────────────────────
const GRADIENTS = [
    { gradient: 'thumbnail-gradient-green' },
    { gradient: 'thumbnail-gradient-cyan' },
    { gradient: 'thumbnail-gradient-blue' },
    { gradient: 'thumbnail-gradient-teal' },
    { gradient: 'thumbnail-gradient-emerald' },
    { gradient: 'thumbnail-gradient-deep-blue' },
];

const formatTimeAgo = (dateValue) => {
    if (!dateValue) return 'today';
    const postedAt = new Date(dateValue).getTime();
    if (!Number.isFinite(postedAt)) return 'recently';
    const hours = Math.max(0, Math.floor((Date.now() - postedAt) / 3600000));
    if (hours < 1) return 'just now';
    if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'yesterday';
    if (days < 7) return `${days} days ago`;
    return new Date(postedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

export const SkeletonJobCard = () => (
    <>
        <div className="bg-white dark:bg-[var(--color-surface)] rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden flex flex-col">
            <div className="relative bg-gray-200 dark:bg-gray-800" style={{ minHeight: '176px' }}>
                <div className="absolute -top-6 -right-6 w-28 h-28 rounded-full bg-gray-300/50 dark:bg-gray-700/50" />
                <div className="absolute -bottom-8 -left-8 w-32 h-32 rounded-full bg-gray-300/50 dark:bg-gray-700/50" />
                <div className="absolute bottom-3 left-3 w-20 h-7 rounded-full bg-gray-300 dark:bg-gray-700" />
                <div className="absolute top-3 right-3 w-14 h-7 rounded-full bg-gray-300 dark:bg-gray-700" />
            </div>
            <div className="p-5 flex flex-col gap-3">
                <div className="h-3 w-2/5 rounded-full bg-gray-200 dark:bg-gray-700" />
                <div className="space-y-2">
                    <div className="h-5 w-4/5 rounded-lg bg-gray-200 dark:bg-gray-700" />
                    <div className="h-5 w-3/5 rounded-lg bg-gray-200 dark:bg-gray-700" />
                </div>
                <div className="space-y-1.5 pt-1">
                    <div className="h-3.5 w-full rounded bg-gray-100 dark:bg-gray-800" />
                    <div className="h-3.5 w-11/12 rounded bg-gray-100 dark:bg-gray-800" />
                </div>
                <div className="space-y-2 pt-1">
                    {[60, 45, 70].map((w, i) => (
                        <div key={i} className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded-full bg-gray-200 dark:bg-gray-700 flex-shrink-0" />
                            <div className="h-3.5 rounded bg-gray-100 dark:bg-gray-800" style={{ width: `${w}%` }} />
                        </div>
                    ))}
                </div>
                <div className="h-11 w-full rounded-xl bg-gray-200 dark:bg-gray-700 mt-1" />
            </div>
        </div>
    </>
);

export const SkeletonGrid = ({ count = 8 }) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 mb-8">
        {Array.from({ length: count }).map((_, i) => (
            <SkeletonJobCard key={i} />
        ))}
    </div>
);

// ── Main Jobcard ───────────────────────────────────────────────────────────
const Jobcard = ({ item, onClick, index }) => {
    const { gradient } = GRADIENTS[index % GRADIENTS.length];
    const isRecent = isJobRecent(item);
    const workMode = item.workMode || (/remote|work from home|wfh/i.test(item.location || '') ? 'Remote' : 'Onsite');
    const posted = formatTimeAgo(item.postedAt || item.createdAt);
    const [saved, setSaved] = React.useState(() => {
        try {
            const jobs = JSON.parse(localStorage.getItem('savedJobs') || '[]');
            return Array.isArray(jobs) && jobs.some((job) => (job._id || job.slug) === (item._id || item.slug));
        } catch {
            return false;
        }
    });

    const toggleSave = (event) => {
        event.stopPropagation();
        let jobs = [];
        try { jobs = JSON.parse(localStorage.getItem('savedJobs') || '[]'); } catch { jobs = []; }
        if (!Array.isArray(jobs)) jobs = [];
        const key = item._id || item.slug;
        const exists = jobs.some((job) => (job._id || job.slug) === key);
        const next = exists ? jobs.filter((job) => (job._id || job.slug) !== key) : [item, ...jobs];
        localStorage.setItem('savedJobs', JSON.stringify(next));
        setSaved(!exists);
        window.dispatchEvent(new Event('saved-jobs-updated'));
    };

    return (
        <article onClick={onClick} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onClick(); } }} role="link" tabIndex={0} className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.08)] transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-[0_14px_32px_rgba(15,23,42,0.14)] dark:border-gray-800 dark:bg-[var(--color-surface)] dark:hover:border-blue-800">
            <div className={`relative h-[118px] overflow-hidden bg-gradient-to-br ${gradient} px-[18px] py-4 text-white`}>
                <div aria-hidden="true" className="absolute -right-[30px] -top-[30px] h-[130px] w-[130px] rounded-full border-[16px] border-white/10" />
                <div className="relative flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] bg-white text-xs font-extrabold text-[#14532D] shadow">{(item.company || 'C').slice(0, 1).toUpperCase()}</span>
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold">{item.company}</span>
                    {isRecent && <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-orange-700"><Sparkles aria-hidden="true" className="h-3 w-3" />New</span>}
                </div>
                <p className="relative mt-3 text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/80">WE ARE HIRING</p>
                <h2 className="job-card-thumbnail-title relative mt-1 line-clamp-2 text-[17px] font-extrabold leading-[1.2] text-white dark:text-white" style={{ color: '#ffffff', textShadow: '0 1px 1px rgba(0,0,0,.12)' }}>{item.title}</h2>
            </div>

            <div className="job-card-body flex min-h-[145px] flex-col px-[18px] pb-4 pt-[14px]">
                <h3 className="line-clamp-2 text-[15px] font-bold leading-[1.35] text-[#0E1F17] transition-colors group-hover:text-[#14532D] dark:text-white">{item.title}</h3>
                <div className="mt-2 flex items-center gap-3 text-xs text-slate-600 dark:text-gray-300">
                    <p className="flex min-w-0 items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                        <span className="truncate">{item.city || item.location || 'India'}</span>
                    </p>
                    {item.experience && (
                        <p className="flex shrink-0 items-center gap-1.5">
                            <span aria-hidden="true" className="h-3.5 w-3.5 rounded-[3px] border-2 border-slate-400" />
                            <span>{item.experience}</span>
                        </p>
                    )}
                </div>
                <div className="job-card-body-tags mt-3 flex flex-wrap gap-2">
                    <span>Freshers</span>
                    <span>{workMode}</span>
                </div>
                <div className="job-card-posted mt-3">
                    Posted {posted}
                </div>
                <div className="job-card-actions mt-auto flex items-center justify-between pt-3">
                    <div className="flex items-center gap-1.5">
                        <button type="button" onClick={toggleSave} aria-label={saved ? 'Remove saved job' : 'Save job'} aria-pressed={saved} className="job-card-icon-button grid place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                            <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current text-teal-700' : ''}`} />
                        </button>
                        <button type="button" onClick={(event) => event.stopPropagation()} aria-label="Compare job" className="job-card-icon-button grid place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                            <ArrowUpDown className="h-3.5 w-3.5" />
                        </button>
                    </div>
                    <span className="job-card-view-button">View details <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></span>
                </div>
            </div>
        </article>
    );
};

export default Jobcard;
