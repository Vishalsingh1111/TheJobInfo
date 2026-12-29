

import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import Jobcard, { SkeletonGrid } from './Jobscard';
import {
    CATEGORY_OPTIONS, JOB_TYPE_OPTIONS, LOCATION_OPTIONS, getActiveJobLocations, matchesJobLocation,
    EXPERIENCE_OPTIONS, SALARY_OPTIONS, SORT_OPTIONS
} from '../Common/Filterbar';
import { baseUrl } from "../../Baseurl";
import {
    Bell, ChevronDown, ChevronUp, MapPin, Search
} from "lucide-react";
import { getLevelJobCount, getRecentLevelJobCount, matchExperience, matchSalary } from '../Common/FilterHelpers';
import { useSeo } from '../../hooks/useSeo';
import useJobPageFilters from "./useJobPageFilters";
import JobCategoryLinks from "./JobCategoryLinks";
import AdSlot from "../AdSlot";
import AdsterraAd from "../AdsterraAd";
import AdsterraNativeAd from "../AdsterraNativeAd";
import SocialFollowCard from "../Common/SocialFollowCard";
import JobPrepFaq from "./JobPrepFaq";
import { siteConfig } from "../../siteConfig";

const PAGE_SIZE = 6;

// ── Helper: navigate using slug, fallback to _id ─────────────────────────────
const getJobPath = (job) => {
    const identifier = job.slug || job._id;
    return `/jobdetail/${identifier}`;
};

const Jobboard = () => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState(null);
    const [statsError, setStatsError] = useState(false);
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
    const [openFilter, setOpenFilter] = useState('Location');
    const [, setSearchParams] = useSearchParams();

    const {
        search, setSearch, filterCategory, setFilterCategory,
        filterType, setFilterType, filterLocation, setFilterLocation,
        filterSalary, setFilterSalary, filterExp, setFilterExp,
        sortBy, setSortBy, isFiltered,
    } = useJobPageFilters({ includeType: true });

    const navigate = useNavigate();

    useEffect(() => {
        axios.get(`${baseUrl}/job`)
            .then(res => setData(Array.isArray(res.data) ? res.data : []))
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);
    useEffect(() => {
        axios.get(`${baseUrl}/job/stats`).then((response) => setStats(response.data)).catch((error) => {
            setStatsError(true);
            console.error('Could not load job counts:', error);
        });
    }, []);

    useEffect(() => { setVisibleCount(PAGE_SIZE); }, [search, filterCategory, filterType, filterLocation, filterSalary, filterExp, sortBy]);

    const filtered = useMemo(() => {
        const q = search.toLowerCase();
        return data.filter(j => {
            const mS = !search || j.title?.toLowerCase().includes(q) || j.company?.toLowerCase().includes(q) || j.location?.toLowerCase().includes(q) || j.description?.toLowerCase().includes(q);
            const mC = filterCategory === CATEGORY_OPTIONS[0] || j.category?.toLowerCase().includes(filterCategory.toLowerCase());
            const mT = filterType === JOB_TYPE_OPTIONS[0] || j.jobType?.toLowerCase().includes(filterType.toLowerCase()) || filterType.toLowerCase().includes(j.jobType?.toLowerCase() || '~~');
            const mL = filterLocation === LOCATION_OPTIONS[0]
                || matchesJobLocation(j, filterLocation);
            return mS && mC && mT && mL && matchSalary(j.salary || j.salaryNote, filterSalary) && matchExperience(j.experience, filterExp);
        }).sort((a, b) => sortBy === SORT_OPTIONS[0] ? (b.id || 0) - (a.id || 0) : (a.id || 0) - (b.id || 0));
    }, [data, search, filterCategory, filterType, filterLocation, filterSalary, filterExp, sortBy]);

    const visible = filtered.slice(0, visibleCount);
    const locationOptions = useMemo(
        () => [...new Set([...LOCATION_OPTIONS, ...getActiveJobLocations(data)])],
        [data]
    );
    const categoryOptions = useMemo(
        () => [...new Set([...CATEGORY_OPTIONS, ...data.map((job) => job.category).filter(Boolean)])],
        [data]
    );
    const filterLocationOptions = filterLocation !== LOCATION_OPTIONS[0] && !locationOptions.includes(filterLocation)
        ? [...locationOptions, filterLocation]
        : locationOptions;
    const hasMore = visibleCount < filtered.length;
    const allShown = visibleCount >= filtered.length && visibleCount > PAGE_SIZE;
    const activeCount = getLevelJobCount(stats, 'all');
    const recentCount = getRecentLevelJobCount(stats, 'all');
    useSeo({ title: "All Jobs", description: "Browse current job listings across experience levels and locations.", robots: filtered.length && !isFiltered ? "index, follow" : "noindex, follow" });

    const go = (job) => {
        window.scrollTo({ top: 0, behavior: 'instant' });
        navigate(getJobPath(job));
    };

    const clearFilters = () => {
        setSearchParams((current) => {
            const next = new URLSearchParams(current);
            ['q', 'category', 'type', 'location', 'salary', 'experience', 'sort'].forEach((key) => next.delete(key));
            return next;
        }, { replace: true });
    };

    const filterSections = [
        { label: 'Location', options: filterLocationOptions, value: filterLocation, onChange: setFilterLocation },
        { label: 'Job type', options: JOB_TYPE_OPTIONS, value: filterType, onChange: setFilterType },
        { label: 'Category', options: categoryOptions, value: filterCategory, onChange: setFilterCategory },
        { label: 'Experience', options: EXPERIENCE_OPTIONS, value: filterExp, onChange: setFilterExp },
        { label: 'Salary', options: SALARY_OPTIONS, value: filterSalary, onChange: setFilterSalary },
        { label: 'Sort', options: SORT_OPTIONS, value: sortBy, onChange: setSortBy },
    ];

    return (
        <main className="job-portal-page fresher-page relative min-h-screen">
            <div className="fresher-page__inner relative mx-auto pb-16 pt-[94px]">
                <p className="fresher-breadcrumb mb-3 text-xs text-slate-500 dark:text-gray-400">
                    <Link to="/">Home</Link><span className="mx-2">/</span><span>All Jobs</span>
                </p>

                <header className="page-hero-enter mb-6">
                    <h1 className="text-[34px] font-extrabold tracking-tight text-[#0E1F17] dark:text-white">
                        All <span className="text-[#00986F] dark:text-teal-400">jobs</span>
                    </h1>
                    <p className="mt-1 max-w-2xl text-[14px] text-slate-600 dark:text-gray-300">
                        Browse current opportunities across experience levels, roles, and locations.
                    </p>
                    <p className="mt-1 text-[12px] text-slate-500 dark:text-gray-400">
                        {stats ? `${activeCount} active listings · ${recentCount} added in the last 48 hours` : statsError ? "Job counts are temporarily unavailable." : "Loading job counts…"}
                    </p>
                </header>

                <div className="fresher-category-tabs" aria-label="Job categories">
                    {[
                        ['All Jobs', '/Job-Portal'],
                        ['Freshers', '/Fresher-Jobs'],
                        ['Internships', '/Internships'],
                        ['Experienced', '/Experienced-Jobs'],
                    ].map(([label, route]) => (
                        <button key={label} type="button" className={label === 'All Jobs' ? 'active' : ''} onClick={() => navigate(route)}>
                            {label}
                        </button>
                    ))}
                </div>

                <form className="fresher-search-row" role="search" onSubmit={(event) => {
                    event.preventDefault();
                    setSearch(search.trim());
                    document.getElementById('job-page-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}>
                    <div className="fresher-search-input">
                        <Search className="h-4 w-4" />
                        <input aria-label="Search jobs" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, company or skill" />
                    </div>
                    <div className="fresher-location-input">
                        <MapPin className="h-4 w-4" />
                        <input aria-label="Location" value={filterLocation === LOCATION_OPTIONS[0] ? '' : filterLocation} onChange={(event) => setFilterLocation(event.target.value || LOCATION_OPTIONS[0])} placeholder="Location" />
                    </div>
                    <button type="submit" className="fresher-search-button">Search</button>
                </form>

                <AdsterraAd />

                <div className="fresher-content-grid">
                    <aside className="fresher-sidebar">
                        <section className="fresher-filter-card">
                            <div className="fresher-filter-heading">
                                <h2>Filters</h2>
                                <button type="button" onClick={clearFilters}>Clear all</button>
                            </div>
                            <p className="fresher-filter-subtitle">Choose options to refine all current listings.</p>
                            {filterSections.map(({ label, options, value, onChange }) => (
                                <div className="fresher-filter-section" key={label}>
                                    <button type="button" className="fresher-filter-section__title" onClick={() => setOpenFilter(openFilter === label ? '' : label)} aria-expanded={openFilter === label}>
                                        <span>{label}</span><ChevronDown className={openFilter === label ? 'open' : ''} />
                                    </button>
                                    {openFilter === label && (
                                        <div className="fresher-filter-options max-h-60 overflow-y-auto">
                                            {options.map((option) => (
                                                <label className="fresher-checkbox" key={option}>
                                                    <input type="radio" name={`all-jobs-${label}`} checked={value === option} onChange={() => onChange(option)} />
                                                    <span className="fresher-checkbox__box" aria-hidden="true" />
                                                    <span>{option}</span>
                                                </label>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                            <button type="button" className="fresher-apply-button" onClick={() => document.getElementById('job-page-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Apply filters</button>
                        </section>

                        <section className="fresher-alert-card">
                            <span className="fresher-alert-card__badge">NEW · ALERTS</span>
                            <h2>Get alerts for all jobs</h2>
                            <p>Follow updates on Telegram whenever new opportunities are added.</p>
                            <button type="button" onClick={() => window.open(siteConfig.telegram, '_blank', 'noopener,noreferrer')}><Bell className="h-4 w-4" /> Create alert</button>
                        </section>

                        <SocialFollowCard />
                    </aside>

                    <section className="fresher-results">
                        <div id="job-page-results" className="mb-6 flex items-center justify-between scroll-mt-24">
                            <p className="text-base font-medium text-gray-600 dark:text-gray-400">
                                Showing <span className="font-bold text-gray-900 dark:text-white">{Math.min(visibleCount, filtered.length)}</span> of{' '}
                                <span className="font-bold text-gray-900 dark:text-white">{filtered.length}</span> jobs
                            </p>
                            <div className="flex items-center gap-1.5">
                                <span aria-hidden="true" className="inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
                                <span className="text-sm font-bold text-green-600 dark:text-green-400">Check employer page for current availability</span>
                            </div>
                        </div>

                        {loading ? (
                            <SkeletonGrid count={PAGE_SIZE} />
                        ) : filtered.length === 0 ? (
                            <div className="rounded-2xl border border-gray-200 bg-white py-20 text-center dark:border-gray-800 dark:bg-gray-900">
                                <Search className="mx-auto mb-4 h-12 w-12 text-green-500 dark:text-green-400" />
                                <h3 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">No jobs found</h3>
                                <p className="text-base font-medium text-gray-500 dark:text-gray-400">Try adjusting your search or filters</p>
                                <JobCategoryLinks />
                            </div>
                        ) : (
                            <>
                                <div className="fresher-card-grid mb-8">
                                    {visible.map((item, index) => (
                                        <Jobcard key={item._id} item={item} index={index} onClick={() => go(item)} />
                                    ))}
                                </div>
                                {!isFiltered && visible.length > 0 && <AdSlot name="jobList" />}

                                <AdsterraNativeAd />
                                <div className="flex justify-center pb-4">
                                    {hasMore && (
                                        <button onClick={() => setVisibleCount((value) => value + PAGE_SIZE)} className="job-load-more-button">
                                            Show more jobs <ChevronDown className="h-4 w-4" />
                                        </button>
                                    )}
                                    {allShown && !hasMore && (
                                        <button onClick={() => { setVisibleCount(PAGE_SIZE); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="job-load-more-button">
                                            Show less <ChevronUp className="h-4 w-4" />
                                        </button>
                                    )}
                                </div>
                            </>
                        )}
                    </section>

                    <div className="fresher-prep-grid">
                        <JobPrepFaq level="all" />
                    </div>
                </div>
            </div>
        </main>
    );
};

export default Jobboard;
