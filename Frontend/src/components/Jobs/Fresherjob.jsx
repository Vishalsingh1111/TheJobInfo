

import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Jobcard, { SkeletonGrid } from './Jobscard';
import { CATEGORY_OPTIONS, LOCATION_OPTIONS, matchesJobLocation } from '../Common/Filterbar';
import { baseUrl } from "../../Baseurl";
import {
    ChevronDown, ChevronUp, Search, MapPin, Bell
} from "lucide-react";
import { getLevelJobCount, getRecentLevelJobCount, matchExperience } from '../Common/FilterHelpers';
import { useSeo } from '../../hooks/useSeo';
import useJobPageFilters from "./useJobPageFilters";
import Navbar from "../Navbar";
import Footer from "../Footer";
import AdSlot from "../AdSlot";
import AdsterraAd from "../AdsterraAd";
import AdsterraNativeAd from "../AdsterraNativeAd";
import SocialFollowCard from "../Common/SocialFollowCard";
import JobPrepFaq from "./JobPrepFaq";
import { siteConfig } from "../../siteConfig";

const PAGE_SIZE = 6;

const FreshersJobs = () => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState(null);
    const [statsError, setStatsError] = useState(false);
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
    const [sortBy, setSortBy] = useState('Newest');
    const [selectedLocations, setSelectedLocations] = useState([]);
    const [selectedTypes, setSelectedTypes] = useState([]);
    const [selectedExperience, setSelectedExperience] = useState([]);
    const [selectedPosted, setSelectedPosted] = useState([]);
    const [selectedSkills, setSelectedSkills] = useState([]);
    const [openFilter, setOpenFilter] = useState('Location');

    const {
        search, setSearch, filterCategory, setFilterCategory,
        filterLocation, setFilterLocation,         filterExp, setFilterExp, isFiltered,
    } = useJobPageFilters();

    const navigate = useNavigate();

    useEffect(() => {
        axios.get(`${baseUrl}/job`)
            .then(res => {
                const jobs = Array.isArray(res.data) ? res.data : [];
                setData(jobs.filter(j => j.level === 'fresher' || j.level === 'dual'));
            })
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);
    useEffect(() => {
        axios.get(`${baseUrl}/job/stats`).then((response) => setStats(response.data)).catch((error) => {
            setStatsError(true);
            console.error('Could not load job counts:', error);
        });
    }, []);

    useEffect(() => { setVisibleCount(PAGE_SIZE); }, [search, filterCategory, filterLocation, filterExp, sortBy, selectedLocations, selectedTypes, selectedExperience, selectedPosted, selectedSkills]);

    const filtered = useMemo(() => {
        const q = search.toLowerCase();
        return data.filter(j => {
            const mS = !search || j.title?.toLowerCase().includes(q) || j.company?.toLowerCase().includes(q) || j.location?.toLowerCase().includes(q) || j.description?.toLowerCase().includes(q);
            const mC = filterCategory === CATEGORY_OPTIONS[0] || j.category?.toLowerCase().includes(filterCategory.toLowerCase());
            const locationQuery = String(filterLocation || '').trim().toLowerCase();
            const mL = filterLocation === LOCATION_OPTIONS[0]
                || (locationQuery && (
                    matchesJobLocation(j, filterLocation)
                    || String(j.city || '').toLowerCase().includes(locationQuery)
                    || String(j.location || '').toLowerCase().includes(locationQuery)
                ));
            const locationsMatch = selectedLocations.length === 0 || selectedLocations.some(location => (
                String(j.city || j.location || '').toLowerCase().includes(location.toLowerCase())
            ));
            const typesMatch = selectedTypes.length === 0 || selectedTypes.some(type => (
                String(j.workMode || j.jobType || '').toLowerCase().includes(type.toLowerCase())
            ));
            const experienceMatch = selectedExperience.length === 0 || selectedExperience.some(exp => {
                const value = String(j.experience || '').toLowerCase();
                if (exp === '0-1 years') return value.includes('0') || value.includes('1');
                if (exp === '1-3 years') return value.includes('1') || value.includes('2') || value.includes('3');
                if (exp === '3+ years') return value.includes('3') || value.includes('4') || value.includes('5');
                return value.includes(exp.toLowerCase());
            });
            const skillsMatch = selectedSkills.length === 0 || selectedSkills.some(skill => (
                `${j.title || ''} ${j.requiredSkills || ''} ${j.description || ''}`.toLowerCase().includes(skill.toLowerCase())
            ));
            let postedMatch = true;
            if (selectedPosted.length) {
                const postedAt = new Date(j.postedAt || j.createdAt).getTime();
                const hours = (Date.now() - postedAt) / 36e5;
                postedMatch = selectedPosted.some(value => {
                    if (value === 'Last 24 hours') return hours <= 24;
                    if (value === 'Last 3 days') return hours <= 72;
                    if (value === 'Last 7 days') return hours <= 168;
                    return true;
                });
            }
            return mS && mC && mL && locationsMatch && typesMatch && experienceMatch && skillsMatch && postedMatch && matchExperience(j.experience, filterExp);
        }).sort((a, b) => sortBy === 'Newest' ? (b.id || 0) - (a.id || 0) : (a.id || 0) - (b.id || 0));
    }, [data, search, filterCategory, filterLocation, filterExp, sortBy, selectedLocations, selectedTypes, selectedExperience, selectedPosted, selectedSkills]);

    const visible = filtered.slice(0, visibleCount);
    const hasMore = visibleCount < filtered.length;
    const allShown = visibleCount >= filtered.length && visibleCount > PAGE_SIZE;
    const activeCount = getLevelJobCount(stats, 'fresher');
    const recentCount = getRecentLevelJobCount(stats, 'fresher');
    useSeo({ title: "Fresher Jobs", description: "Browse current fresher and graduate job listings.", robots: filtered.length && !isFiltered ? "index, follow" : "noindex, follow" });

    // ✅ FIXED: pass full job object, use slug with _id fallback
    const go = (job) => {
        window.scrollTo({ top: 0, behavior: 'instant' });
        navigate(`/jobdetail/${job.slug || job._id}`);
    };

    const toggleFilter = (value, setter) => {
        setter(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value]);
    };

    const clearFilters = () => {
        setSearch('');
        setFilterCategory(CATEGORY_OPTIONS[0]);
        setFilterLocation(LOCATION_OPTIONS[0]);
        setFilterExp('All Experience');
        setSelectedLocations([]);
        setSelectedTypes([]);
        setSelectedExperience([]);
        setSelectedPosted([]);
        setSelectedSkills([]);
        setSortBy('Newest');
    };

    const locationFilters = ['Bengaluru', 'Hyderabad', 'Pune', 'Chennai', 'Remote'];
    const typeFilters = ['Onsite', 'Hybrid', 'Remote'];
    const experienceFilters = ['0-1 years', '1-3 years', '3+ years'];
    const postedFilters = ['Last 24 hours', 'Last 3 days', 'Last 7 days'];
    const skillFilters = ['Java', 'Python', 'SQL', 'React'];

    const checkboxFilter = (label, checked, onChange) => (
        <label className="fresher-checkbox" key={label}>
            <input type="checkbox" checked={checked} onChange={onChange} />
            <span className="fresher-checkbox__box" aria-hidden="true" />
            <span>{label}</span>
        </label>
    );

    return (
        <>
            <Navbar />
            <div className="fresher-page relative min-h-screen bg-[#F5F8FB] dark:bg-gray-950">
                <div className="fresher-page__inner relative mx-auto pb-16 pt-[94px]">
                    <p className="fresher-breadcrumb mb-3 text-xs text-slate-500 dark:text-gray-400"><Link to="/">Home</Link><span className="mx-2">/</span><span>Fresher</span></p>

                    {/* ── Hero ── */}
                    <div className="page-hero-enter mb-6">
                        <h1 className="text-[34px] font-extrabold tracking-tight text-[#0E1F17] dark:text-white">
                            Fresher <span className="text-[#00986F] dark:text-teal-400">jobs</span>
                        </h1>
                        <p className="mt-1 max-w-2xl text-[14px] text-slate-600 dark:text-gray-300">
                            Entry-level and off-campus roles for fresh graduates.
                        </p>
                        <p className="mt-1 text-[12px] text-slate-500 dark:text-gray-400">
                            {stats ? `${activeCount} active listings · ${recentCount} added in the last 48 hours` : statsError ? "Job counts are temporarily unavailable." : "Loading job counts…"}
                        </p>
                    </div>

                    <div className="fresher-category-tabs" aria-label="Job categories">
                        {[
                            ['All Jobs', '/Job-Portal'],
                            ['Freshers', '/Fresher-Jobs'],
                            ['Internships', '/Internships'],
                            ['Experienced', '/Experienced-Jobs'],
                        ].map(([label, route]) => (
                            <button key={label} type="button" className={label === 'Freshers' ? 'active' : ''} onClick={() => label !== 'Freshers' && navigate(route)}>{label}</button>
                        ))}
                    </div>

                    <form className="fresher-search-row" role="search" onSubmit={(event) => {
                        event.preventDefault();
                        setSearch(search.trim());
                        document.getElementById('job-page-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}>
                        <div className="fresher-search-input">
                            <Search className="h-4 w-4" />
                            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search title, company or skill" />
                        </div>
                        <div className="fresher-location-input">
                            <MapPin className="h-4 w-4" />
                            <input value={filterLocation === 'All Locations' ? '' : filterLocation} onChange={event => setFilterLocation(event.target.value || 'All Locations')} placeholder="Location" />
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
                            <p className="fresher-filter-subtitle">Select multiple options in any group.</p>
                            {[
                                ['Location', locationFilters, selectedLocations, setSelectedLocations],
                                ['Job type', typeFilters, selectedTypes, setSelectedTypes],
                                ['Experience', experienceFilters, selectedExperience, setSelectedExperience],
                                ['Posted', postedFilters, selectedPosted, setSelectedPosted],
                                ['Skill', skillFilters, selectedSkills, setSelectedSkills],
                            ].map(([label, options, selected, setter]) => (
                                <div className="fresher-filter-section" key={label}>
                                    <button type="button" className="fresher-filter-section__title" onClick={() => setOpenFilter(openFilter === label ? '' : label)}>
                                        <span>{label}</span><ChevronDown className={openFilter === label ? 'open' : ''} />
                                    </button>
                                    {openFilter === label && (
                                        <div className="fresher-filter-options">
                                            {options.map(option => checkboxFilter(option, selected.includes(option), () => toggleFilter(option, setter)))}
                                        </div>
                                    )}
                                </div>
                            ))}
                            <button type="button" className="fresher-apply-button" onClick={() => document.getElementById('job-page-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Apply filters</button>
                        </section>

                        <section className="fresher-alert-card">
                            <span className="fresher-alert-card__badge">NEW · ALERTS</span>
                            <h2>Get alerts for this search</h2>
                            <p>Telegram or email, whenever matching jobs are added.</p>
                            <button type="button" onClick={() => window.open(siteConfig.telegram, '_blank', 'noopener,noreferrer')}><Bell className="h-4 w-4" /> Create alert</button>
                        </section>

                        <SocialFollowCard />
                    </aside>
                    <section className="fresher-results">
                    {/* ── Results count ── */}
                    <div id="job-page-results" className="flex items-center justify-between mb-6 scroll-mt-24">
                        <p className="text-base font-medium text-gray-600 dark:text-gray-400">
                            Showing <span className="font-bold text-gray-900 dark:text-white">{Math.min(visibleCount, filtered.length)}</span> of{' '}
                            <span className="font-bold text-gray-900 dark:text-white">{filtered.length}</span> fresher jobs
                        </p>
                        <div className="flex items-center gap-1.5">
                            <span aria-hidden="true" className="inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
                            <span className="text-sm font-bold text-green-600 dark:text-green-400">Check employer page for current availability</span>
                            <select className="fresher-sort" value={sortBy} onChange={event => setSortBy(event.target.value)} aria-label="Sort jobs">
                                <option>Newest</option>
                                <option>Oldest</option>
                            </select>
                        </div>
                    </div>

                    {/* ── Cards / Skeleton / Empty ── */}
                    {loading ? (
                        <SkeletonGrid count={PAGE_SIZE} />
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-20 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800">
                            <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-green-50 dark:bg-green-900/20 flex items-center justify-center">
                                <Search className="w-10 h-10 text-green-500 dark:text-green-400" />
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No fresher jobs found</h3>
                            <p className="text-base font-medium text-gray-500 dark:text-gray-400">Try adjusting your search or filters</p>
                        </div>
                    ) : (
                        <>
                            <div className="fresher-card-grid mb-8">
                                {/* ✅ FIXED: pass item object, not item._id */}
                                {visible.map((item, index) => (
                                    <Jobcard key={item._id} item={item} index={index} onClick={() => go(item)} />
                                ))}
                            </div>
                            {!isFiltered && visible.length > 0 && <AdSlot name="jobList" />}

                            <AdsterraNativeAd />
                            <div className="flex justify-center pb-4">
                                {hasMore && (
                                    <button
                                        onClick={() => setVisibleCount(v => v + PAGE_SIZE)}
                                        className="job-load-more-button"
                                    >
                                        Show more jobs <ChevronDown className="h-4 w-4" />
                                    </button>
                                )}
                                {allShown && !hasMore && (
                                    <button
                                        onClick={() => { setVisibleCount(PAGE_SIZE); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                                        className="job-load-more-button"
                                    >
                                        Show less <ChevronUp className="h-4 w-4" />
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                    </section>
                    <div className="fresher-prep-grid">
                        <JobPrepFaq level="fresher" />
                    </div>
                    </div>
                </div>

                <div className="fresher-page__glow fixed top-0 right-0 w-96 h-96 bg-green-500/5 rounded-full blur-3xl pointer-events-none" />
                <div className="fresher-page__glow fixed bottom-0 left-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
            </div>
            <Footer />
        </>
    );
};

export default FreshersJobs;
