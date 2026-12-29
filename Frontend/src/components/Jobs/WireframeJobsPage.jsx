import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { Bell, ChevronDown, ChevronUp, MapPin, Search } from "lucide-react";
import Jobcard, { SkeletonGrid } from "./Jobscard";
import { CATEGORY_OPTIONS, LOCATION_OPTIONS, matchesJobLocation } from "../Common/Filterbar";
import { baseUrl } from "../../Baseurl";
import { getLevelJobCount, getRecentLevelJobCount, matchExperience } from "../Common/FilterHelpers";
import { useSeo } from "../../hooks/useSeo";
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

const PAGE_CONFIG = {
    experienced: {
        breadcrumb: "Experienced",
        title: "Experienced",
        description: "Mid-level and senior roles for experienced professionals.",
        levelNames: ["experienced", "dual"],
        empty: "No experienced jobs found",
        prepLevel: "experienced",
    },
    internship: {
        breadcrumb: "Internship",
        title: "Internship",
        description: "Roles for students and trainees.",
        levelNames: ["internship"],
        empty: "No internships found",
        prepLevel: "internship",
    },
};

export default function WireframeJobsPage() {
    const { pathname } = useLocation();
    const level = pathname.toLowerCase().includes("internship") ? "internship" : "experienced";
    const config = PAGE_CONFIG[level];
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState(null);
    const [statsError, setStatsError] = useState(false);
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
    const [sortBy, setSortBy] = useState("Newest");
    const [selectedLocations, setSelectedLocations] = useState([]);
    const [selectedTypes, setSelectedTypes] = useState([]);
    const [selectedExperience, setSelectedExperience] = useState([]);
    const [selectedPosted, setSelectedPosted] = useState([]);
    const [selectedSkills, setSelectedSkills] = useState([]);
    const [openFilter, setOpenFilter] = useState("Location");

    const {
        search, setSearch,
        filterCategory, setFilterCategory,
        filterLocation, setFilterLocation,
        filterExp, setFilterExp,
        isFiltered,
    } = useJobPageFilters();
    const navigate = useNavigate();

    useEffect(() => {
        axios.get(`${baseUrl}/job`)
            .then((response) => {
                const jobs = Array.isArray(response.data) ? response.data : [];
                setData(jobs.filter((job) => config.levelNames.includes(String(job.level || "").toLowerCase())));
            })
            .catch(console.error)
            .finally(() => setLoading(false));
    }, [config.levelNames]);

    useEffect(() => {
        axios.get(`${baseUrl}/job/stats`)
            .then((response) => setStats(response.data))
            .catch((error) => {
                setStatsError(true);
                console.error("Could not load job counts:", error);
            });
    }, []);

    useEffect(() => {
        setVisibleCount(PAGE_SIZE);
    }, [search, filterCategory, filterLocation, filterExp, sortBy, selectedLocations, selectedTypes, selectedExperience, selectedPosted, selectedSkills]);

    const filtered = useMemo(() => {
        const query = search.toLowerCase();
        return data.filter((job) => {
            const matchesSearch = !search
                || job.title?.toLowerCase().includes(query)
                || job.company?.toLowerCase().includes(query)
                || job.location?.toLowerCase().includes(query)
                || job.description?.toLowerCase().includes(query)
                || job.requiredSkills?.toLowerCase().includes(query);
            const matchesCategory = filterCategory === CATEGORY_OPTIONS[0]
                || job.category?.toLowerCase().includes(filterCategory.toLowerCase());
            const locationQuery = String(filterLocation || "").trim().toLowerCase();
            const matchesLocation = filterLocation === LOCATION_OPTIONS[0]
                || (locationQuery && (
                    matchesJobLocation(job, filterLocation)
                    || String(job.city || "").toLowerCase().includes(locationQuery)
                    || String(job.location || "").toLowerCase().includes(locationQuery)
                ));
            const matchesSidebarLocation = selectedLocations.length === 0
                || selectedLocations.some((location) => String(job.city || job.location || "").toLowerCase().includes(location.toLowerCase()));
            const matchesType = selectedTypes.length === 0
                || selectedTypes.some((type) => String(job.workMode || job.jobType || "").toLowerCase().includes(type.toLowerCase()));
            const matchesExperience = selectedExperience.length === 0
                || selectedExperience.some((experience) => {
                    const value = String(job.experience || "").toLowerCase();
                    if (experience === "0-1 years") return value.includes("0") || value.includes("1");
                    if (experience === "1-3 years") return value.includes("1") || value.includes("2") || value.includes("3");
                    if (experience === "3+ years") return value.includes("3") || value.includes("4") || value.includes("5");
                    return value.includes(experience.toLowerCase());
                });
            const matchesSkills = selectedSkills.length === 0
                || selectedSkills.some((skill) => `${job.title || ""} ${job.requiredSkills || ""} ${job.description || ""}`.toLowerCase().includes(skill.toLowerCase()));
            let matchesPosted = true;
            if (selectedPosted.length) {
                const postedAt = new Date(job.postedAt || job.createdAt).getTime();
                const hours = (Date.now() - postedAt) / 36e5;
                matchesPosted = selectedPosted.some((value) => {
                    if (value === "Last 24 hours") return hours <= 24;
                    if (value === "Last 3 days") return hours <= 72;
                    if (value === "Last 7 days") return hours <= 168;
                    return true;
                });
            }
            return matchesSearch && matchesCategory && matchesLocation && matchesSidebarLocation
                && matchesType && matchesExperience && matchesSkills && matchesPosted
                && matchExperience(job.experience, filterExp);
        }).sort((a, b) => sortBy === "Newest" ? (b.id || 0) - (a.id || 0) : (a.id || 0) - (b.id || 0));
    }, [data, search, filterCategory, filterLocation, filterExp, sortBy, selectedLocations, selectedTypes, selectedExperience, selectedPosted, selectedSkills]);

    const visible = filtered.slice(0, visibleCount);
    const hasMore = visibleCount < filtered.length;
    const allShown = visibleCount >= filtered.length && visibleCount > PAGE_SIZE;
    const activeCount = getLevelJobCount(stats, level);
    const recentCount = getRecentLevelJobCount(stats, level);

    useSeo({
        title: `${config.title} Jobs`,
        description: config.description,
        robots: filtered.length && !isFiltered ? "index, follow" : "noindex, follow",
    });

    const go = (job) => {
        window.scrollTo({ top: 0, behavior: "instant" });
        navigate(`/jobdetail/${job.slug || job._id}`);
    };

    const toggleFilter = (value, setter) => {
        setter((current) => current.includes(value)
            ? current.filter((item) => item !== value)
            : [...current, value]);
    };

    const clearFilters = () => {
        setSearch("");
        setFilterCategory(CATEGORY_OPTIONS[0]);
        setFilterLocation(LOCATION_OPTIONS[0]);
        setFilterExp("All Experience");
        setSelectedLocations([]);
        setSelectedTypes([]);
        setSelectedExperience([]);
        setSelectedPosted([]);
        setSelectedSkills([]);
        setSortBy("Newest");
    };

    const checkboxFilter = (label, checked, onChange) => (
        <label className="fresher-checkbox" key={label}>
            <input type="checkbox" checked={checked} onChange={onChange} />
            <span className="fresher-checkbox__box" aria-hidden="true" />
            <span>{label}</span>
        </label>
    );

    const locationFilters = ["Bengaluru", "Hyderabad", "Pune", "Chennai", "Remote"];
    const typeFilters = ["Onsite", "Hybrid", "Remote"];
    const experienceFilters = ["0-1 years", "1-3 years", "3+ years"];
    const postedFilters = ["Last 24 hours", "Last 3 days", "Last 7 days"];
    const skillFilters = ["Java", "Python", "SQL", "React"];

    return (
        <>
            <Navbar />
            <div className="fresher-page relative min-h-screen">
                <div className="fresher-page__inner relative mx-auto pb-16 pt-[94px]">
                    <p className="fresher-breadcrumb mb-3 text-xs text-slate-500 dark:text-gray-400">
                        <Link to="/">Home</Link><span className="mx-2">/</span><span>{config.breadcrumb}</span>
                    </p>
                    <div className="page-hero-enter mb-6">
                        <h1 className="text-[34px] font-extrabold tracking-tight text-[#0E1F17] dark:text-white">
                            {config.title} <span className="text-[#00986F] dark:text-teal-400">jobs</span>
                        </h1>
                        <p className="mt-1 max-w-2xl text-[14px] text-slate-600 dark:text-gray-300">{config.description}</p>
                        <p className="mt-1 text-[12px] text-slate-500 dark:text-gray-400">
                            {stats ? `${activeCount} active listings · ${recentCount} added in the last 48 hours` : statsError ? "Job counts are temporarily unavailable." : "Loading job counts…"}
                        </p>
                    </div>

                    <div className="fresher-category-tabs" aria-label="Job categories">
                        {[
                            ["All Jobs", "/Job-Portal"],
                            ["Freshers", "/Fresher-Jobs"],
                            ["Internships", "/Internships"],
                            ["Experienced", "/Experienced-Jobs"],
                        ].map(([label, route]) => (
                            <button
                                key={label}
                                type="button"
                                className={(level === "experienced" && label === "Experienced") || (level === "internship" && label === "Internships") ? "active" : ""}
                                onClick={() => navigate(route)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <form className="fresher-search-row" role="search" onSubmit={(event) => {
                        event.preventDefault();
                        setSearch(search.trim());
                        document.getElementById("job-page-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}>
                        <div className="fresher-search-input">
                            <Search className="h-4 w-4" />
                            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, company or skill" />
                        </div>
                        <div className="fresher-location-input">
                            <MapPin className="h-4 w-4" />
                            <input value={filterLocation === "All Locations" ? "" : filterLocation} onChange={(event) => setFilterLocation(event.target.value || "All Locations")} placeholder="Location" />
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
                                    ["Location", locationFilters, selectedLocations, setSelectedLocations],
                                    ["Job type", typeFilters, selectedTypes, setSelectedTypes],
                                    ["Experience", experienceFilters, selectedExperience, setSelectedExperience],
                                    ["Posted", postedFilters, selectedPosted, setSelectedPosted],
                                    ["Skill", skillFilters, selectedSkills, setSelectedSkills],
                                ].map(([label, options, selected, setter]) => (
                                    <div className="fresher-filter-section" key={label}>
                                        <button type="button" className="fresher-filter-section__title" onClick={() => setOpenFilter(openFilter === label ? "" : label)}>
                                            <span>{label}</span><ChevronDown className={openFilter === label ? "open" : ""} />
                                        </button>
                                        {openFilter === label && (
                                            <div className="fresher-filter-options">
                                                {options.map((option) => checkboxFilter(option, selected.includes(option), () => toggleFilter(option, setter)))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                                <button type="button" className="fresher-apply-button" onClick={() => document.getElementById("job-page-results")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Apply filters</button>
                            </section>

                            <section className="fresher-alert-card">
                                <span className="fresher-alert-card__badge">NEW · ALERTS</span>
                                <h2>Get alerts for this search</h2>
                                <p>Telegram or email, whenever matching jobs are added.</p>
                                <button type="button" onClick={() => window.open(siteConfig.telegram, "_blank", "noopener,noreferrer")}><Bell className="h-4 w-4" /> Create alert</button>
                            </section>

                            <SocialFollowCard />
                        </aside>

                        <section className="fresher-results">
                            <div id="job-page-results" className="flex items-center justify-between mb-6 scroll-mt-24">
                                <p className="text-base font-medium text-gray-600 dark:text-gray-400">
                                    Showing <span className="font-bold text-gray-900 dark:text-white">{Math.min(visibleCount, filtered.length)}</span> of{" "}
                                    <span className="font-bold text-gray-900 dark:text-white">{filtered.length}</span> {level === "internship" ? "internship jobs" : "experienced jobs"}
                                </p>
                                <div className="flex items-center gap-1.5">
                                    <span aria-hidden="true" className="inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
                                    <span className="text-sm font-bold text-green-600 dark:text-green-400">Check employer page for current availability</span>
                                    <select className="fresher-sort" value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort jobs">
                                        <option>Newest</option>
                                        <option>Oldest</option>
                                    </select>
                                </div>
                            </div>

                            {loading ? (
                                <SkeletonGrid count={PAGE_SIZE} />
                            ) : filtered.length === 0 ? (
                                <div className="text-center py-20 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800">
                                    <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-green-50 dark:bg-green-900/20 flex items-center justify-center">
                                        <Search className="w-10 h-10 text-green-500 dark:text-green-400" />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{config.empty}</h3>
                                    <p className="text-base font-medium text-gray-500 dark:text-gray-400">Try adjusting your search or filters</p>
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
                                            <button onClick={() => { setVisibleCount(PAGE_SIZE); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="job-load-more-button">
                                                Show less <ChevronUp className="h-4 w-4" />
                                            </button>
                                        )}
                                    </div>
                                </>
                            )}
                        </section>
                        <div className="fresher-prep-grid">
                            <JobPrepFaq level={config.prepLevel} />
                        </div>
                    </div>
                </div>
            </div>
            <Footer />
        </>
    );
}
