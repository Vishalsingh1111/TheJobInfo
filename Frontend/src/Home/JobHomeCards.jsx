
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    MapPin, ArrowRight,
    Search, X, ChevronDown, TrendingUp, Sparkles,
    Filter,
    Bookmark, GraduationCap, BriefcaseBusiness, Compass
} from 'lucide-react';
import { baseUrl } from '../Baseurl';
import { jobListFaqs } from '../Content/faqs';
import { getActiveJobLocations, matchesJobLocation } from '../components/Common/Filterbar';
import SocialFollowCard from '../components/Common/SocialFollowCard';
import { LearningResourcesHub } from '../Learn/LearnConnections';
import { useUserData } from '../Context/UserDataContext';
import toast from 'react-hot-toast';
import AdsterraAd from '../components/AdsterraAd';
import AdsterraNativeAd from '../components/AdsterraNativeAd';
const HOME_JOBS_PAGE_SIZE = 9;

// ─────────────────────────────────────────────────────────────────────────────
// FORMAT DATE — shows "12 Jan 2025" or falls back gracefully
// ─────────────────────────────────────────────────────────────────────────────
const formatDate = (raw) => {
    if (!raw) return null;
    const d = new Date(raw);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
const formatVisitorCount = (count) => count >= 10000
    ? new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(count)
    : count.toLocaleString('en-IN');
const isNewlyPosted = (job) => {
    const posted = new Date(job.postedAt || job.createdAt || job.postedDate || job.date).getTime();
    return Number.isFinite(posted) && posted >= Date.now() - 48 * 60 * 60 * 1000;
};

// ─────────────────────────────────────────────────────────────────────────────
// FILTER OPTIONS
// ─────────────────────────────────────────────────────────────────────────────
const CATEGORY_OPTIONS = ['All Categories', 'IT Services', 'Software/IT', 'Data Science', 'Finance', 'Marketing', 'Design', 'Operations', 'HR', 'Any Graduate', 'Core Engineering'];
const JOB_TYPE_OPTIONS = ['All Types', 'Freshers', 'Experienced', 'Internship', 'Work From Home'];
const LOCATION_OPTIONS = ['All Locations', 'Pan India', 'Hyderabad', 'Bengaluru', 'Chennai', 'Pune', 'Mumbai', 'Delhi', 'Noida', 'Kolkata'];
const EXPERIENCE_OPTIONS = ['All Experience', 'Fresher (0)', 'Up to 1 Year', 'Up to 2 Years', '1-3 Years', '2-5 Years', '3-5 Years', '5+ Years'];
const SALARY_OPTIONS = ['All Salaries', 'Under ₹3 LPA', '₹3–5 LPA', '₹5–8 LPA', '₹8–12 LPA', '₹12+ LPA'];
const SORT_OPTIONS = ['Latest First', 'Oldest First'];

// ─────────────────────────────────────────────────────────────────────────────
// SMART RANGE MATCHERS
// ─────────────────────────────────────────────────────────────────────────────
const parseExpRange = (str) => {
    if (!str) return null;
    const lower = str.toLowerCase();
    if (lower.includes('fresher') && !lower.match(/\d/)) return { min: 0, max: 0 };
    const nums = lower.match(/(\d+(\.\d+)?)/g);
    if (!nums) return null;
    const parsed = nums.map(Number);
    if (parsed.length === 1) return { min: parsed[0], max: parsed[0] };
    return { min: Math.min(...parsed), max: Math.max(...parsed) };
};

const matchExperience = (jobExpStr, filterOpt) => {
    if (!filterOpt || filterOpt === EXPERIENCE_OPTIONS[0]) return true;
    const jobRange = parseExpRange(jobExpStr);
    if (!jobRange) return true;
    const map = {
        'Fresher (0)': { min: 0, max: 0 },
        'Up to 1 Year': { min: 0, max: 1 },
        'Up to 2 Years': { min: 0, max: 2 },
        '1-3 Years': { min: 1, max: 3 },
        '2-5 Years': { min: 2, max: 5 },
        '3-5 Years': { min: 3, max: 5 },
        '5+ Years': { min: 5, max: 99 },
    };
    const sel = map[filterOpt];
    if (!sel) return true;
    return jobRange.min <= sel.max && jobRange.max >= sel.min;
};

const parseSalaryLPA = (str) => {
    if (!str) return null;
    const lower = str.toLowerCase().replace(/,/g, '');
    const monthMatch = lower.match(/₹?(\d+(?:\.\d+)?)\s*\/?\s*month/);
    if (monthMatch) {
        const monthly = parseFloat(monthMatch[1]);
        return { min: (monthly * 12) / 100000, max: (monthly * 12) / 100000 };
    }
    const nums = lower.match(/(\d+(?:\.\d+)?)/g);
    if (!nums) return null;
    const parsed = nums.map(Number);
    if (lower.includes('up to') || lower.includes('upto')) return { min: 0, max: parsed[0] };
    if (parsed.length === 1) return { min: 0, max: parsed[0] };
    return { min: Math.min(...parsed), max: Math.max(...parsed) };
};

const matchSalary = (jobSalaryStr, filterOpt) => {
    if (!filterOpt || filterOpt === SALARY_OPTIONS[0]) return true;
    const jobSal = parseSalaryLPA(jobSalaryStr);
    if (!jobSal) return true;
    const buckets = {
        'Under ₹3 LPA': { min: 0, max: 3 },
        '₹3–5 LPA': { min: 3, max: 5 },
        '₹5–8 LPA': { min: 5, max: 8 },
        '₹8–12 LPA': { min: 8, max: 12 },
        '₹12+ LPA': { min: 12, max: 999 },
    };
    const bucket = buckets[filterOpt];
    if (!bucket) return true;
    return jobSal.min <= bucket.max && jobSal.max >= bucket.min;
};

// ─────────────────────────────────────────────────────────────────────────────
// CARD GRADIENTS
// ─────────────────────────────────────────────────────────────────────────────
const CARD_GRADS = [
    { bg: 'thumbnail-gradient-green' },
    { bg: 'thumbnail-gradient-cyan' },
    { bg: 'thumbnail-gradient-blue' },
    { bg: 'thumbnail-gradient-teal' },
    { bg: 'thumbnail-gradient-emerald' },
    { bg: 'thumbnail-gradient-deep-blue' },
];

// ─────────────────────────────────────────────────────────────────────────────
// FILTER DROPDOWN
// ─────────────────────────────────────────────────────────────────────────────
const FilterDropdown = ({ label, options, value, onChange, counts }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef();
    useEffect(() => {
        const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);
    const active = value !== options[0];
    return (
        <div ref={ref} className="relative">
            <button
                onClick={() => setOpen(o => !o)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-sm font-bold transition-all whitespace-nowrap ${active
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-emerald-300 dark:hover:border-emerald-700'
                    }`}
            >
                <span className="max-w-[120px] truncate">{active ? value : label}</span>
                <ChevronDown className={`w-3.5 h-3.5 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <div className="absolute top-full mt-1.5 left-0 z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl py-1 min-w-[175px]">
                    {options.map(opt => (
                        <button
                            key={opt}
                            onClick={() => { onChange(opt); setOpen(false); }}
                            className={`flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left text-sm font-medium transition-colors ${value === opt
                                ? 'text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-900/20'
                                : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                                }`}
                        >
                            <span>{opt}</span>
                            {counts && <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">{counts[opt] ?? 0}</span>}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

// ─────────────────────────────────────────────────────────────────────────────
// SKELETONS
// ─────────────────────────────────────────────────────────────────────────────
const SkeletonCard = () => (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        <div className="h-44 bg-gray-200 dark:bg-gray-800" />
        <div className="p-5 space-y-3">
            <div className="h-3 bg-gray-200 dark:bg-gray-800 rounded w-1/4" />
            <div className="h-5 bg-gray-200 dark:bg-gray-800 rounded w-3/4" />
            <div className="h-3 bg-gray-200 dark:bg-gray-800 rounded w-full" />
            <div className="h-3 bg-gray-200 dark:bg-gray-800 rounded w-2/3" />
            <div className="flex gap-2 pt-1">
                <div className="h-7 bg-gray-200 dark:bg-gray-800 rounded-lg w-20" />
                <div className="h-7 bg-gray-200 dark:bg-gray-800 rounded-lg w-20" />
            </div>
        </div>
    </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// VERTICAL JOB CARD  (grid)
// ─────────────────────────────────────────────────────────────────────────────
const JobCard = ({ job, index, onClick, saved, onToggleSave }) => {
    const { bg } = CARD_GRADS[index % CARD_GRADS.length];
    const postedDate = formatDate(job.createdAt || job.postedAt || job.postedDate || job.date);

    return (
        <div
            onClick={onClick}
            role="link"
            tabIndex={0}
            onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onClick(); } }}
            className="group cursor-pointer bg-white dark:bg-gray-800 rounded-2xl border border-slate-200 dark:border-gray-800 overflow-hidden hover:shadow-xl hover:border-blue-200 dark:hover:border-blue-800 transition-all duration-300 hover:-translate-y-1 flex flex-col h-full"
        >
            <div className={`relative min-h-[190px] overflow-hidden bg-gradient-to-br ${bg} p-4 text-white`}>
                <div aria-hidden="true" className="absolute -right-5 -top-14 h-36 w-36 rounded-full border-[24px] border-white/10" />
                <div className="relative flex items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-base font-black text-blue-700 shadow">{(job.company || 'C').slice(0, 1).toUpperCase()}</span>
                    <span className="min-w-0 flex-1 truncate text-xs font-bold">{job.company}</span>
                    {isNewlyPosted(job) && <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-orange-700"><Sparkles aria-hidden="true" className="h-3 w-3" />New</span>}
                    <button type="button" onClick={event => { event.stopPropagation(); onToggleSave(job); }} aria-label={saved ? 'Remove saved job' : 'Save job'} aria-pressed={saved} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25 focus-visible:outline-white">
                        <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                    </button>
                </div>
                <p className="relative mt-6 text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/85">We are hiring</p>
                <h2 className="job-card-thumbnail-title relative mt-1.5 line-clamp-2 text-lg font-extrabold leading-snug text-white dark:text-white" style={{ color: '#ffffff', textShadow: '0 1px 1px rgba(0,0,0,.12)' }}>{job.title}</h2>
                <div className="relative mt-3 flex flex-wrap gap-1">
                    {[job.jobType, job.location, job.workMode || 'Onsite'].filter(Boolean).slice(0, 3).map(tag => <span key={tag} className="rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-semibold text-white">{tag}</span>)}
                </div>
            </div>

            <div className="flex flex-1 flex-col p-4">
                <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-300">{job.title}</h3>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600 dark:text-gray-300"><MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" /><span className="truncate">{job.location || 'India'}{job.workMode ? ` · ${job.workMode}` : ''}</span></p>
                {job.experience && <p className="mt-1 text-xs text-slate-500 dark:text-gray-400">Experience: {job.experience}</p>}
                {job.salary && <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">{job.salary}</p>}
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-gray-700 dark:text-gray-400">
                    <span>{postedDate ? `Posted ${postedDate}` : 'Recently posted'}</span>
                    <span className="font-bold text-blue-700 dark:text-blue-300">View details <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></span>
                </div>
            </div>
        </div>
    );
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const JobsHeroSection = () => {
    const navigate = useNavigate();
    const [allJobs, setAllJobs] = useState([]);
    const { activity, toggleSavedJob } = useUserData();
    const [stats, setStats] = useState(null);
    const [learnStats, setLearnStats] = useState(null);
    const [totalVisitors, setTotalVisitors] = useState(null);
    const [todayVisitors, setTodayVisitors] = useState(null);
    const [loading, setLoading] = useState(true);

    const [search, setSearch] = useState('');
    const [heroLocation, setHeroLocation] = useState('');
    const [popularSelections, setPopularSelections] = useState([]);
    const [filterCategory, setFilterCategory] = useState(CATEGORY_OPTIONS[0]);
    const [filterType, setFilterType] = useState(JOB_TYPE_OPTIONS[0]);
    const [filterLocation, setFilterLocation] = useState(LOCATION_OPTIONS[0]);
    const [filterSalary, setFilterSalary] = useState(SALARY_OPTIONS[0]);
    const [filterExp, setFilterExp] = useState(EXPERIENCE_OPTIONS[0]);
    const [filterCompany, setFilterCompany] = useState('');
    const [sortBy, setSortBy] = useState(SORT_OPTIONS[0]);

    useEffect(() => {
        const fetchJobs = async () => {
            try {
                const [jobsResult, statsResult, learnResult, visitorsResult] = await Promise.allSettled([
                    axios.get(`${baseUrl}/job`, { params: { sort: 'newest' } }),
                    axios.get(`${baseUrl}/job/stats`),
                    axios.get(`${baseUrl}/api/learn/home`),
                    axios.get(`${baseUrl}/visitor`),
                ]);
                if (jobsResult.status === 'fulfilled') {
                    const jobs = jobsResult.value.data;
                    setAllJobs(Array.isArray(jobs) ? jobs : jobs.jobs || []);
                } else {
                    console.error('Failed to fetch jobs:', jobsResult.reason);
                }
                if (statsResult.status === 'fulfilled') {
                    setStats(statsResult.value.data);
                } else {
                    console.error('Could not load job statistics:', statsResult.reason);
                }
                if (learnResult.status === 'fulfilled') {
                    const learnData = learnResult.value.data;
                    setLearnStats(learnData?.totals ? {
                        ...learnData.totals,
                        featuredCheatSheet: learnData.cheatSheets?.[0]?.title,
                        featuredRoadmap: learnData.roadmaps?.[0]?.title,
                    } : null);
                }
                else console.error('Could not load learning-resource totals:', learnResult.reason);
                if (visitorsResult.status === 'fulfilled') {
                    setTotalVisitors(Number(visitorsResult.value.data?.totalVisitors || 0));
                    setTodayVisitors(Number(visitorsResult.value.data?.todayVisitors || 0));
                } else console.error('Could not load visitor counts:', visitorsResult.reason);
            } catch (err) {
                console.error('Unexpected error while loading homepage jobs:', err);
            } finally {
                setLoading(false);
            }
        };
        fetchJobs();
    }, []);

    const filtered = allJobs.filter(j => {
        const q = search.toLowerCase();
        const locationQuery = heroLocation.trim().toLowerCase();
        const matchSearch = !search
            || j.title?.toLowerCase().includes(q)
            || j.company?.toLowerCase().includes(q)
            || j.location?.toLowerCase().includes(q)
            || j.description?.toLowerCase().includes(q);
        const matchHeroLocation = !locationQuery
            || j.location?.toLowerCase().includes(locationQuery)
            || j.city?.toLowerCase().includes(locationQuery);
        const matchCategory = filterCategory === CATEGORY_OPTIONS[0]
            || j.category?.toLowerCase().includes(filterCategory.toLowerCase());
        const matchRemote = filterType === 'Work From Home'
            && (j.workMode?.toLowerCase() === 'remote' || j.location?.toLowerCase().includes('remote'));
        const matchType = filterType === JOB_TYPE_OPTIONS[0]
            || matchRemote
            || j.jobType?.toLowerCase().includes(filterType.toLowerCase())
            || filterType.toLowerCase().includes(j.jobType?.toLowerCase() || '~~');
        const matchLocation = filterLocation === LOCATION_OPTIONS[0]
            || matchesJobLocation(j, filterLocation);
        const matchCompany = !filterCompany
            || j.company?.trim().toLowerCase() === filterCompany.trim().toLowerCase();
        const matchSalaryVal = matchSalary(j.salary || j.salaryNote, filterSalary);
        const matchExpVal = matchExperience(j.experience, filterExp);
        const matchPopularSelections = popularSelections.length === 0 || popularSelections.some((selection) => {
            if (['Freshers', 'Experienced', 'Internship', 'Work From Home', 'Data analyst'].includes(selection.type)) {
                if (selection.type === 'Work From Home') {
                    return j.workMode?.toLowerCase() === 'remote' || j.location?.toLowerCase().includes('remote');
                }
                if (selection.type === 'Data analyst') {
                    return j.title?.toLowerCase().includes('data analyst') || j.category?.toLowerCase().includes('data');
                }
                return j.jobType?.toLowerCase().includes(selection.type.toLowerCase()) || j.level?.toLowerCase() === selection.type.toLowerCase();
            }
            return matchesJobLocation(j, selection.location);
        });
        return matchSearch && matchHeroLocation && matchCategory && matchType && matchLocation && matchPopularSelections && matchCompany && matchSalaryVal && matchExpVal;
    }).sort((a, b) => {
        const getTimestamp = job => {
            const date = new Date(job.postedAt || job.createdAt || job.postedDate || job.date).getTime();
            return Number.isFinite(date) ? date : Number(job.id) || 0;
        };
        return sortBy === 'Latest First' ? getTimestamp(b) - getTimestamp(a) : getTimestamp(a) - getTimestamp(b);
    });
    const displayedJobs = filtered.slice(0, HOME_JOBS_PAGE_SIZE);

    const cityLinks = useMemo(() => getActiveJobLocations(allJobs), [allJobs]);
    const locationOptions = useMemo(() => [...new Set([...LOCATION_OPTIONS, ...cityLinks])], [cityLinks]);
    const locationCounts = useMemo(() => Object.fromEntries(
        locationOptions.map((location) => [
            location,
            location === LOCATION_OPTIONS[0]
                ? allJobs.length
                : allJobs.filter((job) => matchesJobLocation(job, location)).length,
        ])
    ), [allJobs, locationOptions]);
    const popularCityLinks = useMemo(
        () => cityLinks.filter((city) => locationCounts[city] > 5),
        [cityLinks, locationCounts],
    );
    const typeCounts = useMemo(() => Object.fromEntries(
        JOB_TYPE_OPTIONS.map((type) => [
            type,
            type === JOB_TYPE_OPTIONS[0]
                ? allJobs.length
                : allJobs.filter((job) => {
                    if (type === 'Work From Home') {
                        return job.workMode?.toLowerCase() === 'remote' || job.location?.toLowerCase().includes('remote');
                    }
                    return job.jobType?.toLowerCase().includes(type.toLowerCase())
                        || type.toLowerCase().includes(job.jobType?.toLowerCase() || '~~');
                }).length,
        ])
    ), [allJobs]);
    const salaryCounts = useMemo(() => Object.fromEntries(
        SALARY_OPTIONS.map((salary) => [
            salary,
            salary === SALARY_OPTIONS[0] ? allJobs.length : allJobs.filter((job) => matchSalary(job.salary || job.salaryNote, salary)).length,
        ])
    ), [allJobs]);
    const experienceCounts = useMemo(() => Object.fromEntries(
        EXPERIENCE_OPTIONS.map((experience) => [
            experience,
            experience === EXPERIENCE_OPTIONS[0] ? allJobs.length : allJobs.filter((job) => matchExperience(job.experience, experience)).length,
        ])
    ), [allJobs]);

    const applyQuickFilter = ({ location = LOCATION_OPTIONS[0], type = JOB_TYPE_OPTIONS[0] }) => {
        setSearch('');
        setHeroLocation('');
        setPopularSelections([]);
        setFilterCategory(CATEGORY_OPTIONS[0]);
        setFilterCompany('');
        setFilterLocation(location);
        setFilterType(type);
        setFilterSalary(SALARY_OPTIONS[0]);
        setFilterExp(EXPERIENCE_OPTIONS[0]);
        setSortBy(SORT_OPTIONS[0]);
        document.getElementById('home-job-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const applyCompanyFilter = (company) => {
        setSearch('');
        setFilterCategory(CATEGORY_OPTIONS[0]);
        setFilterType(JOB_TYPE_OPTIONS[0]);
        setFilterLocation(LOCATION_OPTIONS[0]);
        setFilterSalary(SALARY_OPTIONS[0]);
        setFilterExp(EXPERIENCE_OPTIONS[0]);
        setSortBy(SORT_OPTIONS[0]);
        setFilterCompany(current => current === company ? '' : company);
        document.getElementById('home-job-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const activeCount = [
        [filterCompany, ''],
        [filterCategory, CATEGORY_OPTIONS[0]],
        [filterType, JOB_TYPE_OPTIONS[0]],
        [filterLocation, LOCATION_OPTIONS[0]],
        [filterSalary, SALARY_OPTIONS[0]],
        [filterExp, EXPERIENCE_OPTIONS[0]],
    ].filter(([v, def]) => v !== def).length;

    const clearAll = () => {
        setSearch('');
        setHeroLocation('');
        setPopularSelections([]);
        setFilterCategory(CATEGORY_OPTIONS[0]);
        setFilterType(JOB_TYPE_OPTIONS[0]);
        setFilterLocation(LOCATION_OPTIONS[0]);
        setFilterSalary(SALARY_OPTIONS[0]);
        setFilterExp(EXPERIENCE_OPTIONS[0]);
        setFilterCompany('');
        setSortBy(SORT_OPTIONS[0]);
    };

    // ✅ FIXED: pass full job object, use slug with _id fallback
    const go = (job) => {
        window.scrollTo({ top: 0, behavior: 'instant' });
        navigate(`/jobdetail/${job.slug || job._id}`);
    };

    const handleToggleSavedJob = async (job) => {
        try {
            await toggleSavedJob(job);
        } catch (error) {
            console.error('Could not update saved jobs:', error);
            toast.error(error.response?.data?.error || 'Could not update saved jobs. Please try again.');
        }
    };

    return (
        <div className="home-page min-h-screen bg-white dark:bg-[#050505]">

            {/* ══ HERO ══ */}
            <section className="home-page-hero relative isolate overflow-hidden bg-gradient-to-b from-[#D9F3E3] via-[#EEF9F2] to-white pt-[96px] pb-[56px] dark:bg-gray-950 dark:bg-none">
                <div aria-hidden="true" className="pointer-events-none absolute -right-36 -top-32 h-[28rem] w-[28rem] rounded-full bg-cyan-200/30 blur-3xl dark:bg-cyan-900/10" />
                <div className="mx-auto grid max-w-[1312px] items-center gap-12 px-3 pb-0 pt-0 sm:px-4 lg:grid-cols-[1.15fr_0.85fr]">
                    <div className="home-hero-enter min-w-0">
                        <div className="inline-flex h-8 items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-800 shadow-sm dark:border-emerald-900/70 dark:bg-gray-900 dark:text-emerald-300">
                            <span className="relative flex h-2.5 w-2.5">
                                <span className="home-hero-pulse absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-70" />
                                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                            </span>
                            Your next opportunity starts here
                        </div>
                        <h1 className="mt-4 max-w-[650px] text-4xl font-extrabold leading-[1.08] tracking-[-0.02em] text-[#06281D] dark:text-white sm:text-5xl lg:text-[50px]">
                            Find work that <span className="bg-gradient-to-r from-cyan-700 to-emerald-600 bg-clip-text text-transparent">moves you</span> <span className="bg-gradient-to-r from-cyan-700 to-emerald-600 bg-clip-text text-transparent">forward.</span>
                        </h1>
                        <p className="mt-4 max-w-[520px] text-[17px] leading-[1.5] text-[#5A6B62] dark:text-gray-300">
                            Find fresher roles, experienced positions, and internships from companies across India. Explore confidently, then apply directly with the employer.
                        </p>

                        <form
                            className="mt-7 flex h-[58px] items-stretch rounded-2xl border border-slate-200/80 bg-white/95 p-2 shadow-xl shadow-cyan-950/[0.08] transition duration-300 dark:border-gray-700 dark:bg-gray-900"
                            onSubmit={(event) => {
                                event.preventDefault();
                                setFilterLocation(heroLocation ? heroLocation : LOCATION_OPTIONS[0]);
                                document.getElementById('home-job-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }}
                            role="search"
                        >
                            <label className="flex min-w-0 flex-[1.15] items-center gap-3 px-3">
                                <Search className="h-5 w-5 shrink-0 text-slate-500 dark:text-gray-400" aria-hidden="true" />
                                <input
                                    type="search"
                                    aria-label="Search jobs by title, company, location, or keywords"
                                    placeholder="Job title or company"
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    className="min-w-0 flex-1 border-0 bg-transparent py-3 text-base font-medium text-gray-900 outline-none placeholder:text-gray-400 focus:ring-0 dark:[color-scheme:dark] dark:text-gray-100 dark:placeholder:text-gray-500"
                                />
                                {search && (
                                    <button type="button" onClick={() => setSearch('')} aria-label="Clear job search" className="rounded-full p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-100">
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                            </label>
                            <label className="flex min-w-0 flex-[0.85] items-center gap-3 border-l border-slate-200 px-3 dark:border-gray-700">
                                <svg aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
                                <input type="search" aria-label="Location" placeholder="Location" value={heroLocation} onChange={(event) => setHeroLocation(event.target.value)} className="min-w-0 flex-1 border-0 bg-transparent text-sm text-gray-900 outline-none placeholder:text-slate-400 focus:ring-0 dark:[color-scheme:dark] dark:text-gray-100 dark:placeholder:text-gray-500" />
                            </label>
                            <button type="submit" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 text-sm font-bold text-white shadow-md transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500">
                                Find jobs
                            </button>
                        </form>

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-gray-400">Popular:</span>
                            {[
                                { label: 'Fresher', type: 'Freshers' },
                                { label: 'Work from home', type: 'Work From Home' },
                                { label: 'Bengaluru', location: 'Bengaluru' },
                                { label: 'Hyderabad', location: 'Hyderabad' },
                                { label: 'Pune', location: 'Pune' },
                                { label: 'Data analyst', type: 'Data analyst' },
                            ].map(({ label, type }) => (
                                <button
                                    key={label}
                                    type="button"
                                    onClick={() => setPopularSelections((current) => {
                                        const key = type ? `type:${type}` : `location:${label}`;
                                        const exists = current.some((selection) => (type ? selection.type === type : selection.location === label));
                                        return exists
                                            ? current.filter((selection) => (type ? selection.type !== type : selection.location !== label))
                                            : [...current, type ? { type } : { location: label }];
                                    })}
                                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                                        popularSelections.some((selection) => (type ? selection.type === type : selection.location === label))
                                            ? 'bg-[#14532D] text-white dark:bg-emerald-700 dark:text-white'
                                            : 'border border-[#D6E9DD] bg-[#ECFDF5] text-[#14532D] dark:border-gray-700 dark:bg-gray-800 dark:text-emerald-200 dark:hover:bg-gray-700'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-slate-600 dark:text-gray-300">
                            {['Free for candidates', 'Direct employer links', 'Updated daily'].map((label) => (
                                <span key={label} className="inline-flex items-center gap-1.5">
                                    <span className="text-emerald-600">✓</span>{label}
                                </span>
                            ))}
                        </div>

                    </div>

                    <div className="home-hero-float relative w-full max-w-[440px] justify-self-end" style={{ animationDelay: '140ms' }}>
                        <div className="relative min-h-[390px] overflow-hidden rounded-[26px] border border-[#D6E9DD] bg-white p-6 shadow-[0_20px_50px_rgba(11,61,46,.14)] dark:border-gray-800 dark:bg-gray-900">
                            <div className="flex items-center justify-between gap-3">
                                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-sky-700 dark:text-sky-300">Website visitors</p>
                            </div>

                            <div className="mt-3 rounded-2xl bg-white p-1 dark:bg-gray-900">
                                <div className="flex items-end justify-between gap-3">
                                    <div className="flex items-end gap-3">
                                        <p className="text-[54px] font-extrabold leading-none tracking-tight text-[#14532D] dark:text-white">{totalVisitors === null ? '—' : formatVisitorCount(totalVisitors)}</p>
                                        <div className="mb-1 flex flex-col justify-end border-l border-slate-200 pl-3 dark:border-gray-700">
                                            <p className="text-lg font-extrabold leading-none text-[#14532D] dark:text-white">{todayVisitors === null ? '—' : formatVisitorCount(todayVisitors)}</p>
                                            <p className="mt-1.5 text-[10px] font-bold uppercase leading-none tracking-[0.12em] text-[#5A6B62] dark:text-gray-400">Today</p>
                                        </div>
                                    </div>
                                    <span className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                        <span className="home-hero-pulse h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                        Live
                                    </span>
                                </div>
                                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800">
                                    <div className="home-hero-progress h-full w-3/5 origin-left rounded-full bg-gradient-to-r from-sky-700 to-teal-500" />
                                </div>
                            </div>

                            <div className="mt-4 grid grid-cols-3 gap-3" aria-label="Website visitor, live listing, and learning resource details">
                                {[
                                    { value: stats ? Number(stats.addedLast48Hours || 0).toLocaleString('en-IN') : '—', label: 'Added recently', id: 'recent', surface: 'border-slate-200 bg-white' },
                                    { value: stats ? Number(stats.distinctCompanies || 0).toLocaleString('en-IN') : '—', label: 'Companies', id: 'companies', surface: 'border-slate-200 bg-white' },
                                    { value: stats ? Number(stats.byCity?.length || 0).toLocaleString('en-IN') : '—', label: 'Cities', id: 'cities', surface: 'border-slate-200 bg-white' },
                                    { value: stats ? Number(stats.total || 0).toLocaleString('en-IN') : '—', label: 'Open roles', id: 'roles', surface: 'border-slate-200 bg-white' },
                                ].map((item, index) => <div key={item.label} className={`home-hero-stat home-hero-stat--${item.id} min-h-[82px] min-w-0 rounded-[16px] border p-[16px] shadow-[0_1px_3px_rgba(11,61,46,.05)] dark:border-gray-700 dark:bg-gray-800 ${item.surface}`} style={{ animationDelay: `${220 + index * 90}ms` }}><p className="text-[26px] font-extrabold leading-none text-[#14532D] dark:text-white">{item.value}</p><p className="mt-2 text-[12px] leading-tight text-[#5A6B62] dark:text-white/75">{item.label}</p></div>)}
                                <Link to="/cheatsheet" className="home-hero-stat home-hero-stat--cheatsheet min-h-[82px] min-w-0 rounded-[16px] border border-[#D6E9DD] bg-white p-[16px] text-slate-950 shadow-[0_1px_3px_rgba(11,61,46,.05)] dark:border-gray-700 dark:bg-gray-800 dark:text-white">
                                    <p className="text-[26px] font-extrabold leading-none text-[#14532D] dark:text-white">{learnStats ? Number(learnStats.cheatSheets || 0).toLocaleString('en-IN') : '—'}</p>
                                    <p className="mt-2 text-[12px] leading-tight text-[#5A6B62] dark:text-white/75">Cheat sheets</p>
                                </Link>
                                <Link to="/learn/roadmaps" className="home-hero-stat home-hero-stat--roadmaps min-h-[82px] min-w-0 rounded-[16px] border border-[#D6E9DD] bg-white p-[16px] text-slate-950 shadow-[0_1px_3px_rgba(11,61,46,.05)] dark:border-gray-700 dark:bg-gray-800 dark:text-white">
                                    <p className="text-[26px] font-extrabold leading-none text-[#14532D] dark:text-white">{learnStats ? Number(learnStats.roadmaps || 0).toLocaleString('en-IN') : '—'}</p>
                                    <p className="mt-2 text-[12px] leading-tight text-[#5A6B62] dark:text-white/75">Roadmaps</p>
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="relative z-10 mx-auto -mt-7 grid max-w-[1312px] grid-cols-1 gap-6 px-3 sm:px-4 md:grid-cols-4" aria-label="Browse job categories">
                {[
                    { title: 'Fresher jobs', subtitle: 'Entry-level and graduate roles', type: 'Freshers', icon: GraduationCap, color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' },
                    { title: 'Experienced jobs', subtitle: 'Mid-level and senior roles', type: 'Experienced', icon: BriefcaseBusiness, color: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' },
                    { title: 'Internships', subtitle: 'Roles for students and trainees', type: 'Internship', icon: Compass, color: 'bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300' },
                    { title: 'Work from home', subtitle: 'Remote and flexible roles', type: 'Work From Home', icon: BriefcaseBusiness, color: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300' },
                ].map(item => <button key={item.type} type="button" onClick={() => applyQuickFilter({ type: item.type })} className="flex h-[96px] items-center gap-[16px] rounded-[26px] border border-[#E1EEE6] bg-white px-6 py-4 text-left shadow-[0_1px_3px_rgba(11,61,46,.05)] transition duration-300 hover:-translate-y-0.5 dark:border-gray-700 dark:bg-gray-800">
                    <span className={`flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] ${item.color}`}><item.icon className="h-[20px] w-[20px]" /></span>
                    <span className="min-w-0 flex-1">
                        <span className="block text-[18px] font-extrabold leading-[1.2] text-[#0E1F17] dark:text-white">{item.title.replace(' jobs', '').replace('Job', 'Job')}</span>
                        <span className="mt-2 block text-[14px] leading-[1.2] text-[#7B8C83] dark:text-gray-400">
                            {(typeCounts[item.type] ?? 0).toLocaleString('en-IN')} openings
                        </span>
                    </span>
                </button>)}
            </section>

            <div className="mx-auto max-w-[1312px] px-3 sm:px-4">
                <AdsterraAd />
            </div>

            {/* ══ MAIN LAYOUT ══ */}
            <div className="mx-auto max-w-[1312px] px-3 py-12 sm:px-4">
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">

                    {/* ── LEFT FEED ── */}
                    <div className="min-w-0 lg:col-span-9">

                        <div id="home-job-results" className="mb-5 flex scroll-mt-24 items-end justify-between gap-3">
                            <div>
                                <h2 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#06281D] dark:text-white">Latest <span className="text-[#059669]">openings</span></h2>
                                <p className="mt-1 text-[13px] text-[#5A6B62] dark:text-gray-400">Recently added roles from companies hiring across India.</p>
                            </div>
                            <button type="button" onClick={() => navigate('/Job-Portal')} className="shrink-0 text-[12px] font-extrabold text-[#059669] hover:text-[#14532D]">View all jobs →</button>
                        </div>

                        {/* Filters */}
                        <div className="mb-5 flex items-center justify-between gap-3">
                            <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1 hide-scrollbar">
                                {[
                                    ['All', JOB_TYPE_OPTIONS[0]],
                                    ['Freshers', 'Freshers'],
                                    ['Experienced', 'Experienced'],
                                    ['Internships', 'Internship'],
                                    ['Remote', 'Work From Home'],
                                    ['Today', 'Today'],
                                ].map(([label, value]) => (
                                    <button
                                        key={label}
                                        type="button"
                                        onClick={() => value === 'Today' ? clearAll() : setFilterType(value)}
                                        className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold ${filterType === value || (label === 'All' && filterType === JOB_TYPE_OPTIONS[0])
                                            ? 'bg-[#14532D] text-white'
                                            : 'border border-[#D6E9DD] bg-[#ECFDF5] text-[#14532D] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300'}`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                            <button type="button" onClick={() => setFilterType(JOB_TYPE_OPTIONS[0])} className="shrink-0 inline-flex h-[36px] items-center gap-1.5 rounded-[10px] border border-[#D6E9DD] bg-white px-3 text-[12px] font-bold text-[#14532D] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                                <Filter className="h-3.5 w-3.5" /> Filters
                            </button>
                        </div>

                        <div
                            id="home-job-cards"
                            className="mb-6"
                            aria-label="Job listings"
                        >
                            {loading ? (
                                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                                    {[...Array(9)].map((_, i) => <SkeletonCard key={i} />)}
                                </div>
                            ) : displayedJobs.length > 0 ? (
                                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                                    {displayedJobs.map((job, i) => (
                                        <JobCard key={job._id} job={job} index={i} onClick={() => go(job)} saved={activity.savedJobs.some(savedJob => (savedJob._id || savedJob.slug) === (job._id || job.slug))} onToggleSave={handleToggleSavedJob} />
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-800">
                                    <Search className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                                    <p className="text-xl font-bold text-gray-800 dark:text-gray-200 mb-2">No jobs found</p>
                                    <p className="text-base font-medium text-gray-700 dark:text-gray-400 mb-5">Try adjusting your search or filters</p>
                                    <button onClick={clearAll} className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-base font-bold hover:bg-emerald-700 transition-colors">
                                        Clear all filters
                                    </button>
                                </div>
                            )}
                        </div>
                        <AdsterraNativeAd />
                        {!loading && filtered.length > 0 && (
                            <div className="mb-6 flex justify-center">
                                <button
                                    type="button"
                                    onClick={() => navigate('/Job-Portal')}
                                    className="inline-flex h-[40px] items-center gap-2 rounded-[12px] border border-[#D6E9DD] bg-white px-5 text-[12px] font-bold text-[#14532D] shadow-sm transition hover:border-[#B9D3C4] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                                >
                                    Show more jobs <ChevronDown className="h-4 w-4" />
                                </button>
                            </div>
                        )}

                    </div>

                    {/* ── RIGHT SIDEBAR ── */}
                    <div className="lg:col-span-3">
                        <div className="sticky top-6 space-y-5">

                            <SocialFollowCard />

                            {/* Explore jobs by city */}
                            <div className="rounded-[16px] border border-[#E1EEE6] bg-white p-5 shadow-[0_1px_3px_rgba(11,61,46,.05)] dark:border-gray-800 dark:bg-gray-900">
                                <p className="mb-4 text-[17px] font-extrabold text-[#0E1F17] dark:text-white">Explore by city</p>
                                <div className="space-y-4">
                                    <div>
                                        <div className="max-h-[50vh] space-y-1 overflow-y-auto overscroll-contain pr-1 lg:max-h-none lg:overflow-visible lg:overscroll-auto lg:pr-0">
                                            {popularCityLinks.length ? popularCityLinks.map((city) => (
                                                    <div key={city}>
                                                    <button
                                                        type="button"
                                                        onClick={() => applyQuickFilter({ location: city })}
                                                        className={`flex w-full items-center justify-between gap-2 rounded-none border-0 border-none px-2 py-2 text-left text-[13px] font-semibold text-[#0E1F17] transition-colors hover:text-[#14532D] dark:text-gray-100 dark:hover:text-blue-300 ${filterLocation === city ? 'text-[#14532D] dark:text-blue-300' : ''}`}
                                                        aria-pressed={filterLocation === city}
                                                    >
                                                        <span>{city}</span>
                                                        <span className="ml-auto text-xs font-bold tabular-nums text-[#059669] dark:text-emerald-400">
                                                            {locationCounts[city] ?? 0}
                                                        </span>
                                                        <ArrowRight className="h-3.5 w-3.5 flex-shrink-0 opacity-50" />
                                                    </button>
                                                    </div>
                                                )) : (
                                                <p className="py-2 text-sm text-gray-500 dark:text-gray-400">Locations with more than 5 job listings appear here.</p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-[16px] bg-gradient-to-br from-[#14532D] to-[#0F766E] p-5 text-white shadow-[0_1px_3px_rgba(11,61,46,.05)]">
                                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#D1FAE5]">New · Job alerts</span>
                                <p className="mt-4 text-[17px] font-extrabold">Get alerts for your role</p>
                                <p className="mt-2 text-[12px] leading-5 text-white/80">Pick role, city and level. We notify you on Telegram or email.</p>
                                <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('open-job-alert'))} className="mt-4 h-[40px] w-full rounded-[12px] bg-white px-4 text-[13px] font-bold text-[#14532D]">Create alert</button>
                            </div>

                        </div>
                    </div>
                </div>
            </div>

            <LearningResourcesHub variant="showcase" />

            <div className="mx-auto mt-16 mb-0 max-w-[1312px] px-3 sm:px-4">
                <section className="grid min-h-[220px] grid-cols-1 gap-6 rounded-[26px] border border-[#14532D] bg-gradient-to-br from-[#14532D] to-[#0E7490] p-5 text-white md:grid-cols-[1fr_1fr] md:gap-16 md:p-[44px]">
                    <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/90">Our promise</p>
                        <h2 className="mt-3 text-[28px] font-extrabold leading-[1.2] tracking-[-0.02em] !text-white">How we keep listings useful and honest</h2>
                        <p className="mt-4 max-w-md text-[13px] leading-6 text-white/85">We are an independent site. We are not a recruiter and we never charge candidates.</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">{[
                        ['Linked to the source', "Every apply button opens the employer's own application page."],
                        ['Duplicates removed', 'The same role is not listed twice, and closed roles expire.'],
                        ['Honest details', 'If a salary or date is not published, we say so instead of guessing.'],
                        ['Free for candidates', 'No fees, no registration charges, no paid placements.'],
                    ].map(([title, description]) => <div key={title} className="rounded-[12px] bg-white/10 p-4"><h3 className="text-[12px] font-extrabold !text-white">{title}</h3><p className="mt-1 text-[11px] leading-4 text-white/80">{description}</p></div>)}</div>
                </section>
            </div>

        </div>
    );
};

export default JobsHeroSection;
