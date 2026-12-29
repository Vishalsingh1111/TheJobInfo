

import { useEffect, useRef, useState } from 'react';
import { Menu, X, Sun, Moon, ChevronDown, Bookmark, Search, Bell } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { baseUrl } from '../Baseurl';
import { learnApiBaseUrl } from '../Learn/learnApi';
import { useUserData } from '../Context/UserDataContext';
import { getGoogleSignInReturnTo, startGoogleSignIn } from '../utils/googleSignIn';

const GLOBAL_SEARCH_PAGES = [
    { title: 'All jobs', detail: 'Browse current job listings', type: 'Jobs', href: '/Job-Portal', keywords: 'jobs openings careers' },
    { title: 'Fresher jobs', detail: 'Entry-level opportunities', type: 'Jobs', href: '/Fresher-Jobs', keywords: 'graduate entry level' },
    { title: 'Experienced jobs', detail: 'Roles for experienced professionals', type: 'Jobs', href: '/Experienced-Jobs', keywords: 'professional senior' },
    { title: 'Internships', detail: 'Student and trainee opportunities', type: 'Jobs', href: '/Internships', keywords: 'intern student trainee' },
    { title: 'Interview articles', detail: 'Career and interview guidance', type: 'Articles', href: '/blogs', keywords: 'blog interview guide articles' },
    { title: 'Cheat sheets', detail: 'Quick technical revision notes', type: 'Learn', href: '/cheatsheet', keywords: 'learn notes revision' },
    { title: 'Learning roadmaps', detail: 'Guided paths to build skills', type: 'Learn', href: '/learn/roadmaps', keywords: 'learn roadmap skill' },
    { title: 'About TheJobInfo', detail: 'Learn about our platform', type: 'Page', href: '/About', keywords: 'about company platform' },
    { title: 'Contact us', detail: 'Get in touch with our team', type: 'Page', href: '/Contact', keywords: 'contact support help' },
];

const escapeSearchRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const searchScore = (query, title, detail = '') => {
    const normalizedQuery = query.toLowerCase();
    const normalizedTitle = String(title || '').toLowerCase();
    const normalizedDetail = String(detail || '').toLowerCase();
    if (normalizedTitle === normalizedQuery) return 100;
    if (normalizedTitle.startsWith(normalizedQuery)) return 80;
    if (normalizedTitle.includes(normalizedQuery)) return 65;
    if (normalizedDetail.includes(normalizedQuery)) return 40;
    const queryWords = normalizedQuery.split(/\s+/).filter(Boolean);
    const matchedWords = queryWords.filter((word) => `${normalizedTitle} ${normalizedDetail}`.includes(word));
    return matchedWords.length === queryWords.length ? 35 : matchedWords.length * 10;
};

const Navbar = () => {
    const location = useLocation();
    const { pathname } = location;
    const navigate = useNavigate();
    const { user, googleSignInRequired, activity, addAlert } = useUserData();
    const [globalSearch, setGlobalSearch] = useState('');
    const [searchSuggestions, setSearchSuggestions] = useState([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const [searchError, setSearchError] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
    const [theme, setTheme] = useState(() => {
        try {
            return localStorage.getItem("theme") || "dark";
        } catch (error) {
            console.error("Could not read the theme preference:", error);
            return "dark";
        }
    });
    const [sticky, setSticky] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [openDropdown, setOpenDropdown] = useState(null);
    const [dropdownPinned, setDropdownPinned] = useState(false);
    const [alertOpen, setAlertOpen] = useState(false);
    const [alertError, setAlertError] = useState('');
    const [supporterClock, setSupporterClock] = useState(Date.now());
    const supporterActive = Boolean(
        user?.supporterLifetime ||
        (user?.isSupporter && user?.supporterUntil && new Date(user.supporterUntil).getTime() > supporterClock)
    );

    const dropdownRefs = useRef({});
    const mobileMenuRef = useRef(null);
    const desktopSearchRef = useRef(null);
    const mobileSearchRef = useRef(null);
    const mobileSearchInputRef = useRef(null);
    const focusMobileSearchOnOpen = useRef(false);

    useEffect(() => {
        if (!supporterActive || user?.supporterLifetime || !user?.supporterUntil) return undefined;
        const expiresAt = new Date(user.supporterUntil).getTime();
        if (!Number.isFinite(expiresAt)) return undefined;
        const timer = window.setTimeout(
            () => setSupporterClock(Date.now()),
            Math.min(Math.max(0, expiresAt - Date.now()) + 1, 2_147_000_000)
        );
        return () => window.clearTimeout(timer);
    }, [supporterActive, supporterClock, user?.supporterLifetime, user?.supporterUntil]);

    // Theme handler
    useEffect(() => {
        const el = document.documentElement;
        if (theme === "dark") {
            el.classList.add("dark");
            document.body.classList.add("dark");
        } else {
            el.classList.remove("dark");
            document.body.classList.remove("dark");
        }
        try {
            localStorage.setItem("theme", theme);
        } catch (error) {
            console.error("Could not save the theme preference:", error);
        }
    }, [theme]);

    useEffect(() => {
        const handleScroll = () => setSticky(window.scrollY > 0);
        handleScroll();
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        const openAlertModal = () => setAlertOpen(true);
        window.addEventListener('open-job-alert', openAlertModal);
        return () => window.removeEventListener('open-job-alert', openAlertModal);
    }, []);

    // Close desktop dropdowns on outside click
    useEffect(() => {
        const handleClickOutside = (event) => {
            const clickedOutside = Object.values(dropdownRefs.current).every(
                ref => ref && !ref.contains(event.target)
            );
            if (clickedOutside) {
                setOpenDropdown(null);
                setDropdownPinned(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (!openDropdown) return undefined;
        const closeOnEscape = (event) => {
            if (event.key === "Escape") {
                setOpenDropdown(null);
                setDropdownPinned(false);
            }
        };
        document.addEventListener("keydown", closeOnEscape);
        return () => document.removeEventListener("keydown", closeOnEscape);
    }, [openDropdown]);

    // Lock body scroll when mobile menu is open
    useEffect(() => {
        if (mobileMenuOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => { document.body.style.overflow = ''; };
    }, [mobileMenuOpen]);

    useEffect(() => {
        if (mobileMenuOpen && focusMobileSearchOnOpen.current) {
            mobileSearchInputRef.current?.focus();
            focusMobileSearchOnOpen.current = false;
        }
    }, [mobileMenuOpen]);

    const toggleDropdown = (name) => {
        if (openDropdown === name && dropdownPinned) {
            setOpenDropdown(null);
            setDropdownPinned(false);
            return;
        }
        setOpenDropdown(name);
        setDropdownPinned(true);
    };

    const closeMobile = () => {
        setMobileMenuOpen(false);
        setOpenDropdown(null);
        setDropdownPinned(false);
        setSearchOpen(false);
        setActiveSuggestionIndex(-1);
        focusMobileSearchOnOpen.current = false;
    };

    const openMobileSearch = () => {
        if (mobileMenuOpen) {
            mobileSearchInputRef.current?.focus();
            return;
        }
        focusMobileSearchOnOpen.current = true;
        setOpenDropdown(null);
        setDropdownPinned(false);
        setMobileMenuOpen(true);
    };

    useEffect(() => {
        const query = globalSearch.trim();
        if (query.length < 2) {
            setSearchSuggestions([]);
            setSearchLoading(false);
            setSearchError('');
            setActiveSuggestionIndex(-1);
            return undefined;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setSearchLoading(true);
            setSearchError('');
            const blogQuery = escapeSearchRegex(query);
            const results = await Promise.allSettled([
                axios.get(`${baseUrl}/job`, { params: { q: query, sort: 'newest', page: 1, limit: 5 }, signal: controller.signal }),
                axios.get(`${baseUrl}/blog`, { params: { search: blogQuery, sort: 'newest', page: 1, limit: 5 }, signal: controller.signal }),
                axios.get(`${learnApiBaseUrl}/api/learn/cheat-sheets`, { params: { topic: query, page: 1 }, signal: controller.signal }),
                axios.get(`${learnApiBaseUrl}/api/roadmaps`, { signal: controller.signal }),
            ]);
            if (controller.signal.aborted) return;

            const suggestions = [];
            const addSuggestion = (suggestion) => {
                const score = searchScore(query, suggestion.title, `${suggestion.detail} ${suggestion.keywords || ''}`);
                if (score > 0) suggestions.push({ ...suggestion, score });
            };
            const failures = results.filter((result) => result.status === 'rejected');
            results.forEach((result, index) => {
                if (result.status === 'rejected') {
                    console.error(`Global search source ${index + 1} failed:`, result.reason);
                }
            });

            const jobResult = results[0];
            if (jobResult.status === 'fulfilled') {
                const jobs = Array.isArray(jobResult.value.data)
                    ? jobResult.value.data
                    : jobResult.value.data?.jobs || [];
                jobs.forEach((job) => {
                    const identifier = job.slug || job._id;
                    if (!identifier || !job.title) return;
                    addSuggestion({
                        id: `job-${identifier}`,
                        title: job.title,
                        detail: [job.company, job.city || job.location].filter(Boolean).join(' · '),
                        type: 'Job',
                        href: `/jobdetail/${identifier}`,
                    });
                });
            }

            const blogResult = results[1];
            if (blogResult.status === 'fulfilled') {
                (blogResult.value.data?.blogs || []).forEach((blog) => {
                    if (!blog.slug || !blog.title) return;
                    addSuggestion({
                        id: `blog-${blog.slug}`,
                        title: blog.title,
                        detail: blog.category || blog.excerpt || 'Interview article',
                        keywords: `${blog.excerpt || ''} ${(blog.tags || []).join(' ')} ${blog.author || ''}`,
                        type: 'Article',
                        href: `/blogs/${blog.slug}`,
                    });
                });
            }

            const sheetResult = results[2];
            if (sheetResult.status === 'fulfilled') {
                (sheetResult.value.data?.cheatSheets || []).forEach((sheet) => {
                    if (!sheet.slug || !sheet.title) return;
                    addSuggestion({
                        id: `sheet-${sheet.slug}`,
                        title: sheet.title,
                        detail: sheet.languageName || sheet.languageSlug || sheet.topic || 'Cheat sheet',
                        type: 'Cheat sheet',
                        href: `/cheatsheet/${sheet.languageSlug || sheet.topic || sheet.language}/${sheet.slug}`,
                    });
                });
            }

            const roadmapResult = results[3];
            if (roadmapResult.status === 'fulfilled') {
                (roadmapResult.value.data?.roadmaps || []).forEach((roadmap) => {
                    if (!roadmap.slug || !roadmap.title) return;
                    addSuggestion({
                        id: `roadmap-${roadmap.slug}`,
                        title: roadmap.title,
                        detail: roadmap.topic || 'Learning roadmap',
                        type: 'Roadmap',
                        href: `/roadmap/${roadmap.slug}`,
                    });
                });
            }

            GLOBAL_SEARCH_PAGES.forEach((page) => addSuggestion({ ...page, id: `page-${page.href}` }));
            suggestions.sort((left, right) => right.score - left.score || left.title.localeCompare(right.title));
            const uniqueSuggestions = suggestions.filter((item, index, list) => list.findIndex((candidate) => candidate.href === item.href) === index);
            setSearchSuggestions(uniqueSuggestions.slice(0, 5));
            setSearchError(failures.length === results.length ? 'Some suggestions could not be loaded.' : '');
            setActiveSuggestionIndex(-1);
            setSearchLoading(false);
        }, 250);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [globalSearch]);

    useEffect(() => {
        const closeSearchOnOutsideClick = (event) => {
            const insideSearch = [desktopSearchRef.current, mobileSearchRef.current]
                .some((element) => element?.contains(event.target));
            if (!insideSearch) {
                setSearchOpen(false);
                setActiveSuggestionIndex(-1);
            }
        };
        document.addEventListener('mousedown', closeSearchOnOutsideClick);
        return () => document.removeEventListener('mousedown', closeSearchOnOutsideClick);
    }, []);

    const closeGlobalSearch = () => {
        setSearchOpen(false);
        setActiveSuggestionIndex(-1);
    };

    const openSearchSuggestion = (suggestion) => {
        navigate(suggestion.href);
        setGlobalSearch('');
        setSearchSuggestions([]);
        closeGlobalSearch();
        closeMobile();
    };

    const handleGlobalSearchChange = (event) => {
        const value = event.target.value;
        const shouldSearch = value.trim().length >= 2;
        setGlobalSearch(value);
        setSearchOpen(true);
        setSearchLoading(shouldSearch);
        setSearchSuggestions([]);
        setSearchError('');
        setActiveSuggestionIndex(-1);
    };

    const handleGlobalSearchKeyDown = (event) => {
        if (event.key === 'Escape') {
            closeGlobalSearch();
            return;
        }
        if (!searchOpen || searchSuggestions.length === 0) return;
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActiveSuggestionIndex((index) => (index + 1) % searchSuggestions.length);
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActiveSuggestionIndex((index) => (index <= 0 ? searchSuggestions.length - 1 : index - 1));
        }
    };

    const handleGlobalSearch = (event) => {
        event.preventDefault();
        const selectedSuggestion = activeSuggestionIndex >= 0
            ? searchSuggestions[activeSuggestionIndex]
            : searchSuggestions[0];
        if (searchOpen && selectedSuggestion) {
            openSearchSuggestion(selectedSuggestion);
            return;
        }
        setSearchOpen(true);
    };

    const renderSearchSuggestions = (mobile = false) => {
        if (!searchOpen || globalSearch.trim().length < 2) return null;
        const optionIdPrefix = mobile ? 'mobile-global-search-option' : 'global-search-option';
        const positionClasses = mobile
            ? 'relative mt-2 w-full'
            : 'absolute right-0 top-full mt-2 w-[360px] max-w-[calc(100vw-2rem)]';
        return (
            <div
                id={mobile ? 'mobile-global-search-results' : 'global-search-results'}
                role="listbox"
                aria-label="Search suggestions"
                className={`${positionClasses} z-[70] max-h-[min(70vh,420px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-gray-700 dark:bg-gray-900`}
            >
                {searchSuggestions.map((suggestion, index) => (
                    <button
                        key={suggestion.id}
                        type="button"
                        role="option"
                        aria-selected={activeSuggestionIndex === index}
                        id={`${optionIdPrefix}-${index}`}
                        onMouseEnter={() => setActiveSuggestionIndex(index)}
                        onMouseDown={(event) => { if (!mobile) event.preventDefault(); }}
                        onClick={() => openSearchSuggestion(suggestion)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${activeSuggestionIndex === index ? 'bg-emerald-50 dark:bg-gray-800' : 'hover:bg-slate-50 dark:hover:bg-gray-800'}`}
                    >
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-bold text-slate-900 dark:text-gray-100">{suggestion.title}</span>
                            <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-gray-400">{suggestion.detail}</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600 dark:bg-gray-800 dark:text-gray-300">{suggestion.type}</span>
                    </button>
                ))}
                {searchLoading && <p className="px-3 py-3 text-sm text-slate-500 dark:text-gray-400">Searching the site...</p>}
                {!searchLoading && searchSuggestions.length === 0 && (
                    <p className="px-3 py-3 text-sm text-slate-500 dark:text-gray-400">
                        {searchError || 'No matching pages or content found.'}
                    </p>
                )}
            </div>
        );
    };

    const isDropdownItemActive = (item) => {
        const currentPath = pathname.toLowerCase();
        const itemPath = item.href.toLowerCase();
        if (currentPath === itemPath || currentPath.startsWith(`${itemPath}/`)) return true;
        if (item.href === '/learn/cheat-sheets' && currentPath.startsWith('/learn/cheat-sheet/')) return true;
        return item.href === '/learn/roadmaps' && currentPath.startsWith('/learn/roadmap/');
    };
    const isDropdownActive = (link) => {
        const currentPath = pathname.toLowerCase();
        const linkPath = link.href.toLowerCase();
        return link.dropdown.some(isDropdownItemActive) || currentPath === linkPath || currentPath.startsWith(`${linkPath}/`);
    };

    const navLinks = [
        { name: 'Home', href: '/' },
        {
            name: 'Jobs',
            href: '/Fresher-Jobs',
            menuId: 'jobs-menu',
            dropdown: [
                { name: 'Fresher Jobs', href: '/Fresher-Jobs' },
                { name: 'Experienced Jobs', href: '/Experienced-Jobs' },
                { name: 'Internships', href: '/Internships' },
            ],
        },
        {
            name: 'Resources',
            href: '/cheatsheet',
            menuId: 'learn-resource-menu',
            dropdown: [
                { name: 'Cheat Sheets', href: '/cheatsheet' },
                { name: 'Roadmaps', href: '/roadmap' },
            ],
        },
        { name: 'About', href: '/About' },
        { name: 'Contact', href: '/Contact' },
    ];

    return (
        <>
            <nav className={`fixed top-0 left-0 right-0 z-50 border-b border-slate-200/80 bg-white/95 shadow-[0_4px_20px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all duration-300 dark:border-gray-800 dark:bg-gray-950/95 ${sticky || mobileMenuOpen ? 'shadow-[0_8px_24px_rgba(15,23,42,0.10)]' : ''}`}>
                <div className="site-navbar__inner">
                    <div className="flex h-[72px] items-center gap-6">
                        <div className="flex min-w-0 flex-1 items-center gap-6">
                            <Link to='/' className="flex flex-shrink-0 items-center gap-3">
                                <span className="text-[19px] font-extrabold tracking-[0.04em] text-[#0B3D2E] dark:text-emerald-100">THEJOBINFO</span>
                            </Link>

                            <div className="hidden min-w-0 flex-1 items-center justify-center gap-0 xl:flex">
                            {navLinks.map((link) => (
                                <div
                                    key={link.name}
                                    className="relative shrink-0"
                                    ref={el => dropdownRefs.current[link.name] = el}
                                    onMouseEnter={() => {
                                        if (!link.dropdown) return;
                                        if (dropdownPinned && openDropdown !== link.name) setDropdownPinned(false);
                                        setOpenDropdown(link.name);
                                    }}
                                    onMouseLeave={() => {
                                        if (link.dropdown && !dropdownPinned) setOpenDropdown(null);
                                    }}
                                >
                                    {link.dropdown ? (
                                        <>
                                            <div className={`flex items-center rounded-lg transition-colors hover:bg-emerald-50 hover:text-emerald-800 dark:hover:bg-gray-800 dark:hover:text-emerald-200 ${isDropdownActive(link) ? 'bg-sky-100/80 text-sky-800 dark:bg-sky-900/30 dark:text-sky-200' : 'text-gray-700 dark:text-gray-200'}`}>
                                                <Link to={link.href} className="whitespace-nowrap rounded-l-lg px-2 py-2 text-sm font-semibold uppercase transition-colors">
                                                    {link.name}
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleDropdown(link.name)}
                                                    className="rounded-r-lg px-2 py-2 text-sm transition-colors"
                                                    aria-label={`${openDropdown === link.name ? 'Close' : 'Open'} ${link.name} menu`}
                                                    aria-expanded={openDropdown === link.name}
                                                    aria-haspopup="menu"
                                                    aria-controls={link.menuId}
                                                >
                                                    <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${openDropdown === link.name ? 'rotate-180' : ''}`} />
                                                </button>
                                            </div>

                                            {openDropdown === link.name && (
                                                <div id={link.menuId} role="menu" className="absolute top-full left-0 z-50 w-56 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-800"
                                                    style={{ animation: 'fadeInDown 0.18s ease-out' }}>
                                                    {link.dropdown.map((item, idx) => (
                                                        <Link
                                                            key={idx}
                                                            to={item.href}
                                                            role="menuitem"
                                                            className={`flex items-center gap-3 px-4 py-3 text-sm font-semibold uppercase transition-all hover:bg-emerald-50 hover:text-emerald-800 dark:hover:bg-emerald-900/20 dark:hover:text-emerald-200 ${isDropdownItemActive(item) ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200' : 'text-gray-700 dark:text-gray-200'}`}
                                                            onClick={() => { setOpenDropdown(null); setDropdownPinned(false); }}
                                                        >
                                                            {item.name}
                                                        </Link>
                                                    ))}
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <Link
                                            to={link.href}
                                            className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-sm font-semibold uppercase text-gray-700 transition-colors hover:bg-emerald-50 hover:text-emerald-800 dark:text-gray-100 dark:hover:bg-gray-800 dark:hover:text-emerald-200 ${pathname.toLowerCase() === link.href.toLowerCase() ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100' : ''}`}
                                        >
                                            {link.name}
                                        </Link>
                                    )}
                                </div>
                            ))}
                            </div>
                            <form ref={desktopSearchRef} onSubmit={handleGlobalSearch} className="relative hidden h-10 w-[200px] shrink-0 items-center gap-2 rounded-[12px] border border-[#D6E9DD] bg-white px-3 text-sm text-[#7B8C83] transition hover:border-[#B9D3C4] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300 xl:flex">
                                <Search className="h-4 w-4 shrink-0" />
                                <input
                                    role="combobox"
                                    aria-label="Search the site"
                                    aria-autocomplete="list"
                                    aria-expanded={searchOpen && globalSearch.trim().length >= 2}
                                    aria-controls="global-search-results"
                                    aria-activedescendant={activeSuggestionIndex >= 0 ? `global-search-option-${activeSuggestionIndex}` : undefined}
                                    value={globalSearch}
                                    onChange={handleGlobalSearchChange}
                                    onFocus={() => globalSearch.trim().length >= 2 && setSearchOpen(true)}
                                    onKeyDown={handleGlobalSearchKeyDown}
                                    placeholder="Search the site"
                                    className="min-w-0 flex-1 bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400 dark:text-gray-100 dark:placeholder:text-gray-500"
                                />
                                {renderSearchSuggestions()}
                            </form>
                        </div>

                        {/* ── Right: search, alerts, saved jobs, theme + hamburger ── */}
                        <div className="flex shrink-0 items-center gap-1">
                            <button type="button" onClick={openMobileSearch} className="flex h-9 w-9 items-center justify-center rounded-[12px] border border-[#D6E9DD] bg-white text-[#14532D] dark:border-gray-700 dark:bg-gray-900 dark:text-emerald-300 xl:hidden" aria-label="Search the site">
                                <Search className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => { setAlertError(''); setAlertOpen(true); }} className="relative flex h-9 w-9 items-center justify-center rounded-[12px] bg-white text-[#14532D] dark:bg-transparent dark:text-emerald-300 sm:h-10 sm:w-10" aria-label="Job alerts">
                                <Bell className="h-4 w-4" />
                                {activity.alerts.length > 0 && <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-[#059669] text-[9px] font-extrabold text-white">{activity.alerts.length}</span>}
                            </button>
                            {/* Theme toggle */}
                            <button
                                onClick={() => setTheme(t => t === "light" ? "dark" : "light")}
                                className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-white p-0 text-[#14532D] dark:bg-transparent dark:text-emerald-300 sm:h-10 sm:w-10"
                                aria-label="Toggle theme"
                            >
                                {theme === "light"
                                    ? <Moon className="w-5 h-5 text-gray-700 dark:text-gray-200" />
                                    : <Sun className="w-5 h-5 text-gray-700 dark:text-gray-200" />
                                }
                            </button>

                            <Link to="/saved-jobs" className="relative hidden h-10 w-10 items-center justify-center rounded-[12px] bg-white text-[#14532D] dark:bg-transparent dark:text-emerald-300 sm:flex" aria-label="Saved jobs" title="Saved jobs">
                                <Bookmark className="h-4 w-4" />
                                {activity.savedJobs.length > 0 && <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-emerald-700 text-[9px] font-extrabold text-white">{activity.savedJobs.length}</span>}
                            </Link>

                            {!googleSignInRequired && !user && (
                                <button
                                    type="button"
                                    onClick={() => startGoogleSignIn(getGoogleSignInReturnTo(location))}
                                    className="flex h-9 items-center justify-center rounded-[12px] bg-emerald-700 px-3 text-sm font-bold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 sm:h-10 sm:px-4"
                                    aria-label="Sign in with Google"
                                    title="Sign in with Google"
                                >
                                    Log in
                                </button>
                            )}

                            {(googleSignInRequired || user) && (
                                <Link
                                    to="/profile"
                                    className={`box-border flex h-10 w-10 min-h-10 min-w-10 flex-none aspect-square items-center justify-center overflow-hidden rounded-full bg-emerald-50 text-sm font-bold text-emerald-800 dark:bg-gray-800 dark:text-emerald-200 sm:h-11 sm:w-11 sm:min-h-11 sm:min-w-11 ${supporterActive ? "supporter-gradient-border supporter-gradient-border--navbar" : "border border-emerald-200 p-0 dark:border-gray-700"}`}
                                    aria-label="Manage profile"
                                    title={supporterActive ? "Manage profile · Supporter" : "Manage profile"}
                                >
                                    {user?.picture
                                        ? <img src={user.picture} alt="" referrerPolicy="no-referrer" className="block h-full w-full rounded-full object-cover" />
                                        : (user?.name || user?.email || "U").slice(0, 1).toUpperCase()}
                                </Link>
                            )}

                            {/* Hamburger — only on < lg */}
                            <button
                                onClick={() => mobileMenuOpen ? closeMobile() : setMobileMenuOpen(true)}
                                className="rounded-lg bg-gray-100 p-2 transition-colors hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 xl:hidden"
                                aria-label="Toggle mobile menu"
                                aria-expanded={mobileMenuOpen}
                            >
                                {mobileMenuOpen
                                    ? <X className="w-6 h-6 text-gray-700 dark:text-gray-200" />
                                    : <Menu className="w-6 h-6 text-gray-700 dark:text-gray-200" />
                                }
                            </button>
                        </div>
                    </div>
                </div>

                {/* ── Mobile Menu — rendered inside nav so it sits below the bar ── */}
                <div
                    ref={mobileMenuRef}
                    className={`xl:hidden overflow-hidden transition-all duration-300 ease-in-out ${mobileMenuOpen ? 'max-h-screen opacity-100' : 'max-h-0 opacity-0'
                        }`}
                    style={{ background: 'inherit' }}
                >
                    {/* Solid background regardless of sticky state */}
                    <div className="bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 shadow-xl">
                        <div className="max-h-[calc(100vh-72px)] space-y-1 overflow-y-auto px-4 py-5">

                            <div ref={mobileSearchRef} className="relative mb-4 xl:hidden">
                                <form onSubmit={handleGlobalSearch} className="flex items-center gap-2 rounded-xl border border-[#D6E9DD] bg-white p-2 dark:border-gray-700 dark:bg-gray-900">
                                    <Search className="ml-2 h-4 w-4 shrink-0 text-gray-500 dark:text-gray-400" />
                                    <input
                                        ref={mobileSearchInputRef}
                                        role="combobox"
                                        aria-label="Search the site"
                                        aria-autocomplete="list"
                                        aria-expanded={searchOpen && globalSearch.trim().length >= 2}
                                        aria-controls="mobile-global-search-results"
                                        aria-activedescendant={activeSuggestionIndex >= 0 ? `mobile-global-search-option-${activeSuggestionIndex}` : undefined}
                                        value={globalSearch}
                                        onChange={handleGlobalSearchChange}
                                        onFocus={() => globalSearch.trim().length >= 2 && setSearchOpen(true)}
                                        onKeyDown={handleGlobalSearchKeyDown}
                                        placeholder="Search jobs, articles, and learning"
                                        className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-gray-800 outline-none placeholder:text-gray-400 dark:text-gray-100 dark:placeholder:text-gray-500"
                                    />
                                    <button type="submit" className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800">Search</button>
                                </form>
                                {renderSearchSuggestions(true)}
                            </div>

                            {navLinks.map((link) => (
                                <div key={link.name}>
                                    {link.dropdown ? (
                                        <div>
                                            <div className={`flex items-center justify-between rounded-xl transition-colors hover:bg-emerald-50 hover:text-emerald-800 dark:hover:bg-gray-800 dark:hover:text-emerald-200 ${isDropdownActive(link) ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-200' : 'text-gray-800 dark:text-gray-100'}`}>
                                                <Link to={link.href} onClick={closeMobile} className="flex-1 rounded-l-xl px-4 py-3.5 text-sm font-semibold uppercase">
                                                    {link.name}
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleDropdown(link.name)}
                                                    className="rounded-r-xl px-4 py-3.5"
                                                    aria-label={`${openDropdown === link.name ? 'Close' : 'Open'} ${link.name} menu`}
                                                    aria-expanded={openDropdown === link.name}
                                                    aria-controls={`mobile-${link.menuId}`}
                                                >
                                                    <ChevronDown className={`w-5 h-5 text-current transition-transform duration-200 ${openDropdown === link.name ? 'rotate-180' : ''}`} />
                                                </button>
                                            </div>

                                            {/* Dropdown items — CSS transition, no conditional unmount */}
                                            <div id={`mobile-${link.menuId}`} className={`overflow-hidden transition-all duration-200 ease-in-out ${openDropdown === link.name ? 'max-h-60 opacity-100' : 'max-h-0 opacity-0'
                                                }`}>
                                                <div className="ml-4 mt-1 mb-1 space-y-1 border-l-2 border-sky-100 dark:border-sky-900/40 pl-3">
                                                    {link.dropdown.map((item, idx) => (
                                                        <Link
                                                            key={idx}
                                                            to={item.href}
                                                            className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold uppercase transition-colors hover:bg-emerald-50 hover:text-emerald-800 dark:hover:bg-emerald-900/20 dark:hover:text-emerald-200 ${isDropdownItemActive(item) ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200' : 'text-gray-600 dark:text-gray-300'}`}
                                                            onClick={closeMobile}
                                                        >
                                                            {item.name}
                                                        </Link>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <Link
                                            to={link.href}
                                            className={`flex items-center rounded-xl px-4 py-3.5 text-sm font-semibold uppercase text-gray-800 transition-colors hover:bg-emerald-50 hover:text-emerald-800 dark:text-gray-100 dark:hover:bg-gray-800 dark:hover:text-emerald-200 ${pathname.toLowerCase() === link.href.toLowerCase() ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/30 dark:text-emerald-200' : ''}`}
                                            onClick={closeMobile}
                                        >
                                            {link.name}
                                        </Link>
                                    )}
                                </div>
                            ))}

                            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 dark:border-blue-900/40 dark:bg-blue-950/20 sm:hidden">
                                <p className="mb-2 flex items-center gap-2 text-sm font-bold text-blue-800 dark:text-blue-200"><Bookmark className="h-4 w-4" /> Saved jobs ({activity.savedJobs.length})</p>
                                {activity.savedJobs.length ? activity.savedJobs.slice(0, 4).map(job => <Link key={job._id} to={`/jobdetail/${job.slug || job._id}`} onClick={closeMobile} className="block truncate py-2 text-sm text-gray-700 dark:text-gray-200">{job.title}</Link>) : <p className="text-xs text-gray-500 dark:text-gray-400">Tap the bookmark on a listing to save it here.</p>}
                                <Link to="/saved-jobs" onClick={closeMobile} className="mt-2 block rounded-lg bg-teal-700 px-3 py-2 text-center text-sm font-bold text-white">View saved jobs</Link>
                            </div>

                            {/* Divider + branding footer */}
                            <div className="pt-4 mt-2 border-t border-gray-100 dark:border-gray-800">
                                <p className="text-center text-xs font-medium text-gray-400 dark:text-gray-600 pb-2">
                                    Job listings and career guidance
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </nav>

            {/* Overlay — closes menu on tap outside */}
            {mobileMenuOpen && (
                <div
                    className="fixed inset-0 z-40 bg-black/20 dark:bg-black/40 xl:hidden"
                    onClick={closeMobile}
                    aria-hidden="true"
                />
            )}

            {alertOpen && (
                <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/30 px-4" role="dialog" aria-modal="true" aria-labelledby="alert-modal-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setAlertOpen(false); }}>
                    <form
                        className="w-full max-w-md rounded-[16px] border border-[#D6E9DD] bg-white p-6 shadow-[0_20px_50px_rgba(11,61,46,.18)] dark:border-gray-700 dark:bg-gray-900"
                        onSubmit={async (event) => {
                            event.preventDefault();
                            const data = new FormData(event.currentTarget);
                            try {
                                await addAlert({ role: data.get('role'), city: data.get('city'), level: data.get('level'), delivery: data.get('delivery') });
                                setAlertError('');
                                setAlertOpen(false);
                            } catch (error) {
                                console.error('Could not save job alert:', error);
                                setAlertError(error.response?.data?.error || 'Could not save this alert. Please try again.');
                            }
                        }}
                    >
                        <h2 id="alert-modal-title" className="text-xl font-extrabold text-[#06281D] dark:text-emerald-100">Create job alert</h2>
                        <p className="mt-1 text-sm text-[#5A6B62] dark:text-gray-300">Choose where and how you want to receive job updates.</p>
                        {alertError && <p className="mt-3 text-sm text-red-600" role="alert">{alertError}</p>}
                        <div className="mt-5 grid gap-3">
                            <label className="grid gap-1 text-sm font-semibold text-[#0E1F17] dark:text-gray-200">Role<input name="role" required placeholder="e.g. Software Engineer" className="h-[46px] rounded-[12px] border border-[#D6E9DD] bg-white px-[14px] font-normal text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100" /></label>
                            <label className="grid gap-1 text-sm font-semibold text-[#0E1F17] dark:text-gray-200">City<input name="city" required placeholder="e.g. Bengaluru" className="h-[46px] rounded-[12px] border border-[#D6E9DD] bg-white px-[14px] font-normal text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100" /></label>
                            <label className="grid gap-1 text-sm font-semibold text-[#0E1F17] dark:text-gray-200">Level<select name="level" className="h-[46px] rounded-[12px] border border-[#D6E9DD] bg-white px-[14px] text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"><option>Fresher</option><option>Experienced</option><option>Internship</option></select></label>
                            <label className="grid gap-1 text-sm font-semibold text-[#0E1F17] dark:text-gray-200">Delivery<select name="delivery" className="h-[46px] rounded-[12px] border border-[#D6E9DD] bg-white px-[14px] text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"><option>Telegram</option><option>Email</option></select></label>
                        </div>
                        <div className="mt-6 flex justify-end gap-2">
                            <button type="button" onClick={() => setAlertOpen(false)} className="rounded-[12px] border border-[#D6E9DD] px-5 py-[11px] text-sm font-bold text-[#14532D] dark:border-gray-700 dark:text-emerald-200">Cancel</button>
                            <button type="submit" className="rounded-[12px] bg-gradient-to-br from-[#14532D] to-[#059669] px-5 py-[11px] text-sm font-bold text-white">Create alert</button>
                        </div>
                    </form>
                </div>
            )}

            <style>{`
                @keyframes fadeInDown {
                    from { opacity: 0; transform: translateY(-8px); }
                    to   { opacity: 1; transform: translateY(0); }
                }
            `}</style>
        </>
    );
};

export default Navbar;
