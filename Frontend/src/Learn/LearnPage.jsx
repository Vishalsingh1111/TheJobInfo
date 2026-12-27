import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import PropTypes from "prop-types";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowDownToLine, ArrowRight, BookOpen, Check, Download, FileText, House, LockKeyhole, Map, Maximize, Minus, Plus, Search, Trophy } from "lucide-react";
import { siteConfig } from "../siteConfig";
import { useSeo } from "../hooks/useSeo";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import SocialFollowCard from "../components/Common/SocialFollowCard";
import { LearnJobsSection } from "./LearnConnections";
import { learnApiBaseUrl } from "./learnApi";
import { useUserData } from "../Context/UserDataContext";
import toast from "react-hot-toast";
import "./learn.css";

const topicLabel = (topic = "") => topic.toUpperCase() === "DSA" ? "DSA" : topic === "hr" ? "HR" : `${topic.slice(0, 1).toUpperCase()}${topic.slice(1)}`;
const publishedCheatSheets = (sheets) => (Array.isArray(sheets) ? sheets : []).filter((sheet) => sheet.status === "published");
const endpoint = `${learnApiBaseUrl}/api/learn`;
const publicApi = `${learnApiBaseUrl}/api`;
const errorText = (error) => error.response?.data?.error || "Learn resources could not be loaded. Please try again.";
const CompletionContext = createContext(null);

function CompletionProvider({ children }) {
    const { activity, markCheatSheetComplete } = useUserData();
    const value = useMemo(() => ({
        completedCheatSheets: activity.completedCheatSheets,
        markCheatSheetComplete,
    }), [activity.completedCheatSheets, markCheatSheetComplete]);
    return <CompletionContext.Provider value={value}>{children}</CompletionContext.Provider>;
}
CompletionProvider.propTypes = { children: PropTypes.node };

function useCompletion() {
    const completion = useContext(CompletionContext);
    if (!completion) throw new Error("Completion controls must be used within CompletionProvider.");
    return completion;
}

const cheatSheetCompletionId = (sheet) => `${sheet.languageSlug || sheet.topic || ""}/${sheet.slug}`;
function getRoadmapCompletion(phases, checked) {
    const total = phases.reduce((count, phase) => count + (phase.topics?.length || phase.items?.length || 0), 0);
    const completed = phases.reduce((count, phase, phaseIndex) => count + (phase.topics || phase.items || []).filter((_, topicIndex) => Boolean(checked[`${phaseIndex}-${topicIndex}`])).length, 0);
    return { total, completed, isComplete: total > 0 && completed === total };
}

function isRoadmapComplete(roadmap, roadmapProgress = {}) {
    const phases = roadmap.phases?.length ? roadmap.phases : (roadmap.steps || []).map((step) => ({
        ...step,
        topics: step.topics?.length ? step.topics : step.items || [],
    }));
    const checked = roadmapProgress[roadmap.slug] || {};
    return getRoadmapCompletion(phases, checked).isComplete;
}
const languageTopics = {
    java: ["Basics", "OOP", "Collections", "Strings", "Exceptions", "Multithreading", "Streams", "Spring Boot", "Interview"],
    python: ["Basics", "Data types", "OOP", "Functions", "Collections", "Files", "Exceptions", "Modules", "Interview"],
    sql: ["Basics", "Queries", "Joins", "Indexes", "Functions", "Subqueries", "Transactions", "Interview"],
    javascript: ["ES6", "Async", "DOM", "Functions", "Arrays", "Promises", "Interview"],
    react: ["Hooks", "State", "Router", "Components", "Forms", "Effects", "Interview"],
    cpp: ["Basics", "STL", "Pointers", "OOP", "Memory", "Algorithms", "Interview"],
    dsa: ["Arrays", "Trees", "Graphs", "Sorting", "Searching", "Dynamic programming"],
    "html-css": ["Flexbox", "Grid", "Forms", "Selectors", "Responsive design"],
    git: ["Commands", "Branches", "Merging", "Remote", "Workflow"],
    "node-js": ["Express", "APIs", "Auth", "Modules", "Async"],
    "spring-boot": ["REST", "JPA", "Security", "Testing", "Configuration"],
    aptitude: ["Quant", "Logic", "Verbal", "Reasoning", "Data interpretation"],
};
const topicAliases = {
    Basics: "basic|fundament|syntax",
    OOP: "oop|object.oriented|class",
    "Data types": "data type|type",
    Collections: "collection|list|set|map|array",
    Strings: "string",
    Exceptions: "exception|error",
    Multithreading: "thread|concurr",
    Streams: "stream|lambda",
    Interview: "interview",
    Queries: "query|select",
    Joins: "join",
    Indexes: "index",
    Subqueries: "subquer",
    Transactions: "transaction",
    ES6: "es6|ecmascript",
    Async: "async|promise|await",
    DOM: "dom|document",
    Hooks: "hook|effect",
    State: "state",
    Router: "router|routing",
    Components: "component",
    Forms: "form",
    Arrays: "array",
    Trees: "tree",
    Graphs: "graph",
    Flexbox: "flexbox|flex",
    Grid: "grid",
    Commands: "command",
    Branches: "branch",
    Express: "express",
    APIs: "api",
    Auth: "auth",
    REST: "rest|controller",
    JPA: "jpa|entity",
    Security: "security",
    Quant: "quant|number|percentage",
    Logic: "logic|reason",
    Verbal: "verbal|language",
};
const breadcrumbJsonLd = (items) => ({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: item.url,
    })),
});

function LearnBreadcrumb({ items = [], currentLabel }) {
    return <nav className="learn-breadcrumb" aria-label="Breadcrumb">
        <div className="learn-breadcrumb__items">
            <Link to="/" aria-label="Home" title="Home"><House size={16} aria-hidden="true" /></Link>
            {items.map((item) => <span className="learn-breadcrumb__item" key={item.to}>
                <span aria-hidden="true">/</span><Link to={item.to}>{item.label}</Link>
            </span>)}
            {currentLabel && <span className="learn-breadcrumb__item" aria-current="page"><span aria-hidden="true">/</span><strong>{currentLabel}</strong></span>}
        </div>
    </nav>;
}
LearnBreadcrumb.propTypes = {
    items: PropTypes.arrayOf(PropTypes.shape({ label: PropTypes.string, to: PropTypes.string })),
    currentLabel: PropTypes.string,
};

function EmptyState({ children = "No resources are available here yet." }) {
    return <div className="learn-empty" role="status"><BookOpen size={22} /><p>{children}</p></div>;
}
EmptyState.propTypes = { children: PropTypes.node };

function ResourceThumbnail({ title, topic, compact = false }) {
    return <div className={`learn-resource-art learn-resource-art--${topic} ${compact ? "learn-resource-art--compact" : ""}`}>
        <span><BookOpen size={14} /> THEJOBINFO LEARN</span>
        <strong>{title}</strong>
        {!compact && <i>{topicLabel(topic)} learning resource</i>}
    </div>;
}
ResourceThumbnail.propTypes = { title: PropTypes.string, topic: PropTypes.string, compact: PropTypes.bool };

function CheatSheetCard({ sheet }) {
    const { completedCheatSheets } = useCompletion();
    const isCompleted = completedCheatSheets.includes(cheatSheetCompletionId(sheet));
    const languageSlug = sheet.languageSlug || sheet.topic || "";
    const hasGeneratedContent = sheet.contentPages?.length > 0;
    const hasImages = sheet.kind === "images" || sheet.pages?.length > 0 ||
        sheet.assets?.some((asset) => asset.type === "image") || sheet.assetType === "image";
    const pageCount = hasGeneratedContent ? sheet.contentPages.length + 2 : sheet.pageCount || sheet.pages?.length || sheet.assets?.length || 0;
    const badge = hasGeneratedContent ? "Pages" : hasImages ? null : "PDF";
    return <article className="learn-resource-card learn-sheet-card">
        <Link className={`learn-sheet-tile__art learn-sheet-tile__art--${languageSlug}`} to={`/cheatsheet/${languageSlug}/${sheet.slug}`} aria-label={`Open ${sheet.title}`}>
            <span className="learn-sheet-tile__brand">THEJOBINFO</span>
            {isCompleted
                ? <span className="learn-sheet-tile__badge learn-sheet-tile__badge--completed">Completed</span>
                : badge && <span className="learn-sheet-tile__badge">{badge}</span>}
            <span className="learn-sheet-tile__copy">
                <small>{(sheet.languageName || topicLabel(languageSlug)).toUpperCase()}</small>
                <strong>{sheet.title}</strong>
            </span>
            <small className="learn-sheet-tile__pages">{pageCount} pages</small>
        </Link>
        <footer className="learn-sheet-tile__footer">
            <Link to={`/cheatsheet/${languageSlug}/${sheet.slug}`}>View sheet</Link>
            <Link to={`/cheatsheet/${languageSlug}/${sheet.slug}`}>Open</Link>
        </footer>
    </article>;
}
CheatSheetCard.propTypes = {
    sheet: PropTypes.shape({
        slug: PropTypes.string,
        title: PropTypes.string,
        topic: PropTypes.string,
        summary: PropTypes.string,
        assetType: PropTypes.string,
        assetUrl: PropTypes.string,
        pdfUrl: PropTypes.string,
        assets: PropTypes.array,
        pages: PropTypes.arrayOf(PropTypes.string),
        contentPages: PropTypes.array,
        pageCount: PropTypes.number,
        kind: PropTypes.oneOf(["pdf", "images"]),
        languageSlug: PropTypes.string,
        languageName: PropTypes.string,
    }).isRequired,
};

function RoadmapCard({ roadmap }) {
    const { activity } = useUserData();
    const phaseCount = roadmap.phases?.length || roadmap.steps?.length || 0;
    const phaseSegments = Array.from({ length: Math.min(phaseCount, 8) }, (_, index) => index);
    const isComplete = isRoadmapComplete(roadmap, activity.roadmapProgress);
    return <Link className="learn-roadmap-tile" to={`/roadmap/${roadmap.slug}`}>
        <span className="learn-roadmap-card__art">
            <small>{String(roadmap.type || "Languages").toUpperCase()} ROADMAP</small>
            {isComplete && <span className="learn-roadmap-card__status">Completed</span>}
            <span className="learn-roadmap-card__track" aria-hidden="true">{phaseSegments.map((segment) => <i key={segment} />)}</span>
        </span>
        <span className="learn-roadmap-card__body">
            <strong>{roadmap.title}</strong>
            <span className="learn-roadmap-card__meta"><i>{roadmap.weeks} weeks</i><i>{phaseCount} phases</i><i>{roadmap.level || "Beginner"}</i></span>
            <span className="learn-roadmap-card__footer"><span>Step-by-step learning path</span><b>Open <ArrowRight size={13} /></b></span>
        </span>
    </Link>;
}
RoadmapCard.propTypes = {
    roadmap: PropTypes.shape({ slug: PropTypes.string, title: PropTypes.string, weeks: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), steps: PropTypes.array, phases: PropTypes.array, summary: PropTypes.string, type: PropTypes.string, level: PropTypes.string, topic: PropTypes.string }).isRequired,
};

function LearnAdSlot({ enabled, position }) {
    return enabled ? <aside className={`learn-ad learn-ad--${position}`} aria-label="Advertisement">Advertisement</aside> : null;
}
LearnAdSlot.propTypes = { enabled: PropTypes.bool, position: PropTypes.string };

function CheatSheetHomePage({ home, loading, error }) {
    const [query, setQuery] = useState("");
    const { completedCheatSheets } = useCompletion();
    const navigate = useNavigate();
    const schema = useMemo(() => breadcrumbJsonLd([
        { name: "Home", url: siteConfig.url },
        { name: "Cheatsheet", url: `${siteConfig.url}/cheatsheet` },
    ]), []);
    const demoOnly = home?.cheatSheets?.length > 0 && home.cheatSheets.every((sheet) => sheet.isDemo);
    useSeo({ title: "Cheat Sheets", description: "Browse quick-reference cheat sheets by language and topic.", canonical: `${siteConfig.url}/cheatsheet`, robots: demoOnly ? "noindex, nofollow" : "index, follow", jsonLd: schema });
    const languages = home?.languages || [];
    const normalizedQuery = query.trim().toLowerCase();
    const matchingSheet = normalizedQuery
        ? (home?.cheatSheets || []).find((sheet) => sheet.title.toLowerCase().includes(normalizedQuery))
        : null;
    const filteredLanguages = languages.filter((language) =>
        language.name.toLowerCase().includes(normalizedQuery) ||
        (home?.cheatSheets || []).some((sheet) =>
            (sheet.languageSlug || sheet.topic) === language.slug && sheet.title.toLowerCase().includes(normalizedQuery),
        ),
    );
    const allSheets = home?.cheatSheets || [];
    const latest = allSheets.slice(0, 4);
    const completedSheetCount = allSheets.filter((sheet) => completedCheatSheets.includes(cheatSheetCompletionId(sheet))).length;
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weeklyCount = allSheets.filter((sheet) => new Date(sheet.publishedAt || sheet.updatedAt || 0).getTime() >= weekAgo).length;
    const libraryStats = [
        { label: "Languages", count: languages.length, Icon: Map },
        { label: "Cheat sheets", count: home?.totals?.cheatSheets || 0, Icon: BookOpen },
        { label: "Completed sheets", count: `${completedSheetCount}/${allSheets.length}`, Icon: Check },
    ];
    if (loading) return <main className="learn-shell"><div className="learn-loading" role="status">Loading cheat sheets…</div></main>;
    if (error) return <main className="learn-shell"><div className="learn-empty" role="alert">{error}</div></main>;
    return <main className="learn-shell learn-library-page">
        <header className="learn-cheatsheet-hero">
            <div className="learn-home-hero__copy learn-roadmap-hero__copy learn-cheatsheet-hero__copy">
                <LearnBreadcrumb items={[{ label: "Learning Resources", to: "/learn" }]} currentLabel="Cheat Sheets" />
                <span className="learn-pill learn-cheatsheet-hero__eyebrow"><BookOpen size={15} aria-hidden="true" /> QUICK REFERENCE LEARNING</span>
                <h1>Cheat sheets for every <em>language</em></h1>
                <p>Explore page-by-page guides alongside uploaded images and PDFs. Choose a language and topic to start reading.</p>
                <form className="learn-search learn-roadmap-search" role="search" onSubmit={(event) => {
                    event.preventDefault();
                    const match = languages.find((language) => language.name.toLowerCase().includes(normalizedQuery));
                    if (normalizedQuery && match) navigate(`/cheatsheet/${match.slug}`);
                    else if (matchingSheet) navigate(`/cheatsheet/${matchingSheet.languageSlug || matchingSheet.topic}/${matchingSheet.slug}`);
                }}>
                    <Search size={16} aria-hidden="true" />
                    <input aria-label="Search a language or topic" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a language or topic, for example Java collections" />
                    <button type="submit">Search</button>
                </form>
            </div>
            <aside className="learn-roadmap-summary learn-cheatsheet-summary" aria-label="Cheat-sheet library totals">
                <div className="learn-roadmap-summary__heading">
                    <span><BookOpen size={17} aria-hidden="true" /></span>
                    <strong>Cheat-sheet library totals</strong>
                </div>
                <div className="learn-roadmap-home-stats">
                    {libraryStats.map(({ label, count, Icon }) => <div key={label}>
                        <span className="learn-roadmap-summary__icon"><Icon size={15} aria-hidden="true" /></span>
                        <strong>{count}</strong>
                        <span>{label}</span>
                    </div>)}
                </div>
                <small className="learn-cheatsheet-summary__updated"><Check size={13} aria-hidden="true" /> {weeklyCount} updated this week</small>
                <div className="learn-roadmap-summary__path" aria-hidden="true">
                    {Array.from({ length: Math.min(allSheets.length, 6) }, (_, index) => <span key={index} />)}
                </div>
            </aside>
        </header>
        <section className="learn-section">
            <div className="learn-section-heading"><div><h2>Choose a language</h2><p>Every sheet is grouped by language and topic.</p></div></div>
            <div className="learn-language-grid">
                {filteredLanguages.map((language) => <Link className={`learn-language-card learn-language-card--${language.slug}`} key={language.slug} to={`/cheatsheet/${language.slug}`}>
                    <div className="learn-language-card__art"><strong>{language.name}</strong><b>{language.symbol || language.name.slice(0, 2)}</b></div>
                    <span>
                        <strong>{language.topicCount || 0} {language.topicCount === 1 ? "cheat sheet" : "cheat sheets"} <ArrowRight size={14} /></strong>
                        <small>{language.tags?.length ? language.tags.join(", ") : (languageTopics[language.slug] || []).slice(0, 3).join(", ")}</small>
                    </span>
                </Link>)}
                {!filteredLanguages.length && <EmptyState>No matching language found.</EmptyState>}
            </div>
        </section>
        <section className="learn-section">
            <div className="learn-section-heading"><div>            <h2>Latest cheat sheets</h2><p>Added this week</p></div><Link to="/cheatsheet">View all</Link></div>
            {latest.length ? <div className="learn-resource-grid">{latest.map((sheet) => <CheatSheetCard key={sheet.slug} sheet={sheet} />)}</div> : <EmptyState>No cheat sheets have been published yet.</EmptyState>}
        </section>
        <LearnJobsSection jobs={home?.jobs} relatedJobCount={home?.relatedJobCount} relatedLabel="your learning interests" variant="home" title="Put your new skills to work" description="Browse current openings and take the next step when you are ready." />
        <LearnAdSlot enabled={home?.adsEnabled === true} position="content" />
    </main>;
}
CheatSheetHomePage.propTypes = { home: PropTypes.object, loading: PropTypes.bool, error: PropTypes.string };

function HomePage({ home, loading, error }) {
    useSeo({ title: "Learn", description: "Explore language cheat sheets and practical learning roadmaps.", canonical: `${siteConfig.url}/learn` });
    if (loading) return <main className="learn-shell"><div className="learn-loading" role="status">Loading Learn resources…</div></main>;
    if (error) return <main className="learn-shell"><div className="learn-empty" role="alert">{error}</div></main>;

    return <main className="learn-shell learn-home">
        <header className="learn-library-hero learn-resource-hub">
            <LearnBreadcrumb currentLabel="Learning Resources" />
            <h1>Pick a way to <em>keep learning.</em></h1>
            <p>Browse visual cheat sheets and practical roadmaps. Each resource has its own focused library.</p>
        </header>
        <section className="learn-resource-choices" aria-label="Learning resource types">
            <Link className="learn-resource-choice" to="/learn/cheat-sheets">
                <span className="learn-resource-choice__icon"><FileText size={22} /></span>
                <span className="learn-kicker">QUICK REFERENCES</span>
                <strong>Cheat Sheets</strong>
                <span>Browse by language, choose a topic, and read generated pages or uploaded files.</span>
                <b>{home?.totals?.cheatSheets || 0} published resources <ArrowRight size={15} /></b>
            </Link>
            <Link className="learn-resource-choice learn-resource-choice--roadmap" to="/learn/roadmaps">
                <span className="learn-resource-choice__icon"><Map size={22} /></span>
                <span className="learn-kicker">STEP-BY-STEP LEARNING</span>
                <strong>Roadmaps</strong>
                <span>Follow a focused learning path, check off steps, and save progress on this device.</span>
                <b>{home?.totals?.roadmaps || 0} published paths <ArrowRight size={15} /></b>
            </Link>
        </section>
        <LearnJobsSection jobs={home?.jobs} relatedJobCount={home?.relatedJobCount} relatedLabel="your learning interests" variant="library" title="Skills meet opportunity" description="Explore current roles while you build your next set of skills." />
    </main>;
}
HomePage.propTypes = { home: PropTypes.object, loading: PropTypes.bool, error: PropTypes.string };

function CheatSheetLibraryPage({ home, loading, error }) {
    useSeo({ title: "Cheat Sheets", description: "Browse quick-reference cheat sheets by language and topic.", canonical: `${siteConfig.url}/cheatsheet` });
    if (loading) return <main className="learn-shell"><div className="learn-loading" role="status">Loading cheat sheets…</div></main>;
    if (error) return <main className="learn-shell"><div className="learn-empty" role="alert">{error}</div></main>;

    const languages = home?.languages || [];
    return <main className="learn-shell learn-library-page">
        <header className="learn-library-hero">
            <LearnBreadcrumb items={[{ label: "Learning Resources", to: "/learn" }]} currentLabel="Cheat Sheets" />
            <h1>Cheat sheets, <em>organized by language.</em></h1>
            <p>Select a language to explore its topics. Open any resource to read generated pages, uploaded images, or PDFs.</p>
        </header>
        <section className="learn-section">
            <div className="learn-section-heading"><div><h2>Select Language</h2><p>Browse cheat sheets by the language or skill you want to learn</p></div></div>
            <div className="learn-topic-grid">
                {languages.map((language) => <Link className="learn-category" key={language.slug} to={`/cheatsheet/${language.slug}`}>
                    <span className="learn-category__icon"><FileText size={17} /></span>
                    <span><strong>{language.name}</strong><small>Generated guides and uploaded cheat sheets</small></span>
                    <b>{language.topicCount || 0}</b>
                </Link>)}
                {!languages.length && <EmptyState>No cheat-sheet languages have been published yet.</EmptyState>}
            </div>
        </section>
        <LearnJobsSection jobs={home?.jobs} relatedJobCount={home?.relatedJobCount} variant="library" />
    </main>;
}
CheatSheetLibraryPage.propTypes = { home: PropTypes.object, loading: PropTypes.bool, error: PropTypes.string };

function CheatSheetTopicPage({ topic, data, home, loading, error }) {
    const { completedCheatSheets } = useCompletion();
    const label = data?.language?.name || topicLabel(topic);
    const sheets = publishedCheatSheets(data?.topics);
    const completedSheetCount = sheets.filter((sheet) => completedCheatSheets.includes(cheatSheetCompletionId(sheet))).length;
    const updatedLabel = sheets.length
        ? new Date(Math.max(...sheets.map((sheet) => new Date(sheet.publishedAt || sheet.updatedAt || 0).getTime()))).toLocaleDateString(undefined, { month: "short", year: "numeric" })
        : "—";
    const summaryStats = [
        [sheets.length, "Topics", BookOpen],
        [`${completedSheetCount}/${sheets.length}`, "Completed", Check],
        [updatedLabel, "Updated", Check],
    ];
    const [selectedTopic, setSelectedTopic] = useState("All");
    const [sortOrder, setSortOrder] = useState("newest");
    const [currentPage, setCurrentPage] = useState(1);
    const topicFilters = data?.language?.tags?.length ? data.language.tags : languageTopics[topic] || [];
    const topics = ["All", ...topicFilters];
    const matchingRoadmap = (home?.roadmaps || []).find((roadmap) => String(roadmap.topic || "").toLowerCase() === topic.toLowerCase());
    useEffect(() => {
        setSelectedTopic("All");
        setSortOrder("newest");
        setCurrentPage(1);
    }, [topic]);
    const schema = useMemo(() => breadcrumbJsonLd([
        { name: "Home", url: siteConfig.url },
        { name: "Cheatsheet", url: `${siteConfig.url}/cheatsheet` },
        { name: label, url: `${siteConfig.url}/cheatsheet/${topic}` },
    ]), [label, topic]);
    const demoOnly = sheets.length > 0 && sheets.every((sheet) => sheet.isDemo);
    const filteredSheets = sheets
        .filter((sheet) => {
            if (selectedTopic === "All") return true;
            const haystack = [
                sheet.title,
                sheet.summary,
                sheet.description,
                ...(sheet.tags || []),
                ...(sheet.sections || []).flatMap((section) => [section.title, ...(section.items || [])]),
            ].join(" ").toLowerCase();
            const aliases = topicAliases[selectedTopic] || selectedTopic.toLowerCase();
            return new RegExp(aliases, "i").test(haystack);
        })
        .slice()
        .sort((a, b) => sortOrder === "oldest"
            ? new Date(a.publishedAt || a.updatedAt || 0) - new Date(b.publishedAt || b.updatedAt || 0)
            : new Date(b.publishedAt || b.updatedAt || 0) - new Date(a.publishedAt || a.updatedAt || 0));
    const pageSize = 12;
    const pageCount = Math.max(1, Math.ceil(filteredSheets.length / pageSize));
    const pagedSheets = filteredSheets.slice((currentPage - 1) * pageSize, currentPage * pageSize);
    const pageItems = Array.from({ length: pageCount }, (_, index) => index + 1);
    const selectTopic = (nextTopic) => {
        setSelectedTopic(nextTopic);
        setCurrentPage(1);
    };
    useSeo({ title: `${label} Cheat Sheets`, description: `Browse ${label} cheat sheets and topic resources.`, canonical: `${siteConfig.url}/cheatsheet/${topic}`, robots: demoOnly ? "noindex, nofollow" : "index, follow", jsonLd: schema });
    if (loading) return <main className="learn-shell"><LearnBreadcrumb items={[{ label: "Cheat Sheets", to: "/learn/cheat-sheets" }]} currentLabel={label} /><div className="learn-loading" role="status">Loading {label} cheat sheets…</div></main>;
    if (error) return <main className="learn-shell"><LearnBreadcrumb items={[{ label: "Cheat Sheets", to: "/learn/cheat-sheets" }]} currentLabel={label} /><div className="learn-empty" role="alert">{error}</div></main>;
    return <main className="learn-shell learn-topic-page">
        <header className="learn-library-hero learn-library-hero--roadmaps learn-language-library-hero">
            <div className="learn-roadmap-hero__copy">
                <LearnBreadcrumb items={[{ label: "Cheat sheets", to: "/cheatsheet" }]} currentLabel={label} />
                <span className="learn-pill learn-roadmap-hero__eyebrow"><BookOpen size={15} aria-hidden="true" /> LANGUAGE CHEAT SHEETS</span>
                <h1><em>{label}</em> cheat sheets</h1>
                <p>Choose a topic to read its guide, view uploaded images, or open a PDF.</p>
                <div className="learn-filter-row learn-language-filters learn-language-hero__filters" aria-label="Filter cheat sheets by topic">
                    {topics.map((item) => <button key={item} type="button" className={selectedTopic === item ? "is-active" : ""} onClick={() => selectTopic(item)}>{item}</button>)}
                </div>
            </div>
            <aside className="learn-roadmap-summary" aria-label={`${label} cheat-sheet totals`}>
                <div className="learn-roadmap-summary__heading">
                    <span><BookOpen size={17} aria-hidden="true" /></span>
                    <strong>{label} library totals</strong>
                </div>
                <div className="learn-roadmap-home-stats">
                    {summaryStats.map(([value, name, Icon]) => <div key={name}>
                        <span className="learn-roadmap-summary__icon"><Icon size={15} aria-hidden="true" /></span>
                        <strong>{value}</strong>
                        <span>{name}</span>
                    </div>)}
                </div>
                <div className="learn-roadmap-summary__path" aria-hidden="true">
                    {Array.from({ length: Math.min(sheets.length, 6) }, (_, index) => <span key={index} />)}
                </div>
            </aside>
        </header>
        <section className="learn-section">
            <div className="learn-sheet-toolbar">
                <div className="learn-section-heading"><h2>{filteredSheets.length} {filteredSheets.length === 1 ? "topic" : "topics"}</h2></div>
                <label>Sort: <select value={sortOrder} onChange={(event) => { setSortOrder(event.target.value); setCurrentPage(1); }}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
            </div>
            {pagedSheets.length
                ? <>
                    <div className="learn-resource-grid">{pagedSheets.slice(0, 8).map((sheet) => <CheatSheetCard key={sheet.slug} sheet={sheet} />)}</div>
                    {pagedSheets.length > 8 && <LearnAdSlot enabled={home?.adsEnabled === true} position="between-results" />}
                    {pagedSheets.length > 8 && <div className="learn-resource-grid">{pagedSheets.slice(8).map((sheet) => <CheatSheetCard key={sheet.slug} sheet={sheet} />)}</div>}
                </>
                : <EmptyState>No cheat sheets are published for {label} yet.</EmptyState>}
            {pageCount > 1 && <nav className="learn-topic-pagination" aria-label="Cheat sheet pages">
                <button type="button" disabled={currentPage === 1} onClick={() => setCurrentPage((page) => page - 1)}>Previous</button>
                {pageItems.map((page) => <button key={page} type="button" className={currentPage === page ? "is-active" : ""} aria-current={currentPage === page ? "page" : undefined} onClick={() => setCurrentPage(page)}>{page}</button>)}
                <button type="button" disabled={currentPage === pageCount} onClick={() => setCurrentPage((page) => page + 1)}>Next</button>
            </nav>}
        </section>
        <section className="learn-topic-cta learn-topic-cta--single" aria-label="Related roadmap">
            <article><span className={`learn-topic-cta__mark learn-topic-cta__mark--${topic}`} /><div><strong>{matchingRoadmap?.title || `${label} developer roadmap`}</strong><small>{matchingRoadmap ? `A ${matchingRoadmap.weeks}-week plan that uses these cheat sheets.` : `Explore a step-by-step ${label} learning plan.`}</small></div><Link className="learn-button" to={matchingRoadmap ? `/roadmap/${matchingRoadmap.slug}` : "/roadmap"}>Open roadmap <ArrowRight size={14} /></Link></article>
        </section>
        <LearnJobsSection jobs={data?.jobs} relatedJobCount={data?.relatedJobCount} relatedLabel={label} variant="topic" title={`${label} and your next role`} description={`Explore roles connected to ${label} and the topics in these cheat sheets.`} />
    </main>;
}
CheatSheetTopicPage.propTypes = { topic: PropTypes.string, data: PropTypes.object, home: PropTypes.object, loading: PropTypes.bool, error: PropTypes.string };

function RoadmapsPage({ home, loading, error }) {
    const { activity } = useUserData();
    const [selectedTopic, setSelectedTopic] = useState("all");
    const [query, setQuery] = useState("");
    const allRoadmaps = useMemo(() => home?.roadmaps || [], [home?.roadmaps]);
    const phaseCount = allRoadmaps.reduce((count, roadmap) => count + (roadmap.phases?.length || roadmap.steps?.length || 0), 0);
    const completedRoadmapCount = useMemo(
        () => allRoadmaps.filter((roadmap) => isRoadmapComplete(roadmap, activity.roadmapProgress)).length,
        [allRoadmaps, activity.roadmapProgress]
    );
    const featuredRoadmap = allRoadmaps[0];
    const schema = useMemo(() => breadcrumbJsonLd([
        { name: "Home", url: siteConfig.url },
        { name: "Learning Resources", url: `${siteConfig.url}/learn` },
        { name: "Roadmaps", url: `${siteConfig.url}/roadmap` },
    ]), []);
    const demoOnly = allRoadmaps.length > 0 && allRoadmaps.every((roadmap) => roadmap.isDemo);
    const matchingRoadmaps = allRoadmaps.filter((roadmap) => {
        const type = String(roadmap.type || "languages").toLowerCase();
        const matchesType = selectedTopic === "all" || type === selectedTopic || (selectedTopic === "languages" && type === "language");
        const matchesQuery = !query.trim() || `${roadmap.title} ${roadmap.topic || ""} ${roadmap.summary || ""}`.toLowerCase().includes(query.trim().toLowerCase());
        return matchesType && matchesQuery;
    });
    const nonFeaturedRoadmaps = matchingRoadmaps.filter((roadmap) => roadmap.slug !== featuredRoadmap?.slug);
    const roadmaps = nonFeaturedRoadmaps.length ? nonFeaturedRoadmaps : matchingRoadmaps;
    useSeo({ title: "Learning Roadmaps", description: "Follow practical, step-by-step learning roadmaps.", canonical: `${siteConfig.url}/roadmap`, robots: demoOnly ? "noindex, nofollow" : "index, follow", jsonLd: schema });
    if (loading) return <main className="learn-shell"><div className="learn-loading" role="status">Loading roadmaps…</div></main>;
    if (error) return <main className="learn-shell"><div className="learn-empty" role="alert">{error}</div></main>;
    return <main className="learn-shell learn-library-page">
        <header className="learn-library-hero learn-library-hero--roadmaps">
            <div className="learn-roadmap-hero__copy">
                <LearnBreadcrumb items={[{ label: "Learning Resources", to: "/learn" }]} currentLabel="Roadmaps" />
                <span className="learn-pill learn-roadmap-hero__eyebrow"><Map size={15} aria-hidden="true" /> STEP-BY-STEP LEARNING</span>
                <h1>A clear path from <em>curiosity to confidence.</em></h1>
                <p>Follow focused, week-by-week plans, track your progress, and keep moving forward at your own pace.</p>
                <form className="learn-roadmap-search" role="search" onSubmit={(event) => event.preventDefault()}>
                    <Search size={18} aria-hidden="true" />
                    <label className="sr-only" htmlFor="roadmap-search">Search roadmaps</label>
                    <input id="roadmap-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a language, role or skill…" />
                    <button type="submit">Search</button>
                </form>
            </div>
            <aside className="learn-roadmap-summary" aria-label="Roadmap library totals">
                <div className="learn-roadmap-summary__heading">
                    <span><Map size={17} aria-hidden="true" /></span>
                    <strong>Roadmap library totals</strong>
                </div>
                <div className="learn-roadmap-home-stats">
                    <div><span className="learn-roadmap-summary__icon"><Map size={15} aria-hidden="true" /></span><strong>{allRoadmaps.length}</strong><span>Roadmaps</span></div>
                    <div><span className="learn-roadmap-summary__icon"><Check size={15} aria-hidden="true" /></span><strong>{phaseCount}</strong><span>Learning phases</span></div>
                    <div><span className="learn-roadmap-summary__icon"><Check size={15} aria-hidden="true" /></span><strong>{completedRoadmapCount}/{allRoadmaps.length}</strong><span>Roadmaps completed</span></div>
                </div>
                <div className="learn-roadmap-summary__path" aria-hidden="true">
                    {Array.from({ length: Math.min(phaseCount, 6) }, (_, index) => <span key={index} />)}
                </div>
            </aside>
        </header>
        <section className="learn-section">
            <div className="learn-section-heading"><div><h2>Explore roadmaps</h2><p>Pick a learning path and make steady progress</p></div></div>
            {featuredRoadmap && <article className="learn-featured-roadmap">
                <div className="learn-roadmap-featured-art"><ResourceThumbnail title={featuredRoadmap.title} topic={featuredRoadmap.topic} /><span>FEATURED</span><b>{featuredRoadmap.weeks}<small>WEEKS</small></b></div>
                <div className="learn-roadmap-featured-copy"><span className="learn-kicker">Featured roadmap</span><h2>{featuredRoadmap.title}</h2><p>{featuredRoadmap.summary || "A practical, step-by-step learning plan with milestones you can track."}</p><div className="learn-roadmap-featured-meta"><span>{featuredRoadmap.level || "Beginner friendly"}</span><span>{featuredRoadmap.phases?.length || featuredRoadmap.steps?.length || 0} phases</span></div><Link className="learn-button" to={`/roadmap/${featuredRoadmap.slug}`}>Start this roadmap <ArrowRight size={14} /></Link></div>
            </article>}
            <div className="learn-filter-row" aria-label="Filter roadmaps by topic">
                <button type="button" className={selectedTopic === "all" ? "is-active" : ""} onClick={() => setSelectedTopic("all")}>All</button>
                {["Languages", "Roles", "Skills", "Career"].map((type) => <button key={type} type="button" className={selectedTopic === type.toLowerCase() ? "is-active" : ""} onClick={() => setSelectedTopic(type.toLowerCase())}>{type}</button>)}
            </div>
            {roadmaps.length
                ? <div className="learn-roadmap-grid">{roadmaps.map((roadmap) => <RoadmapCard key={roadmap.slug} roadmap={roadmap} />)}</div>
                : <EmptyState>No roadmaps are published for this topic yet.</EmptyState>}
        </section>
        <section className="learn-section"><div className="learn-section-heading"><div><h2>How roadmaps work</h2></div></div><div className="learn-how-grid">{[["1", "Pick a roadmap", "Choose a language, role or career goal."], ["2", "Follow each phase", "Tick topics as you finish them. Progress stays on your device."], ["3", "Revise with cheat sheets", "Every topic can link to a sheet you can read or download."]].map(([number, title, copy]) => <article key={number}><b>{number}</b><h3>{title}</h3><p>{copy}</p></article>)}</div></section>
        <LearnJobsSection jobs={home?.jobs} relatedJobCount={home?.relatedJobCount} relatedLabel="your roadmap skills" variant="roadmap-library" title="Find roles for the skills you are building" />
        <LearnAdSlot enabled={home?.adsEnabled === true} position="content" />
    </main>;
}
RoadmapsPage.propTypes = { home: PropTypes.object, loading: PropTypes.bool, error: PropTypes.string };

function TopicPage({ topic, data, loading, error }) {
    const label = topicLabel(topic);
    const cheatSheets = publishedCheatSheets(data?.cheatSheets);
    useSeo({ title: `Learn ${label}`, description: `Explore ${label} cheat sheets and learning roadmaps.`, canonical: `${siteConfig.url}/learn/topic/${topic}` });
    if (loading) return <main className="learn-shell"><LearnBreadcrumb items={[{ label: "Learn", to: "/learn" }]} currentLabel={label} /><div className="learn-loading" role="status">Loading {label} resources…</div></main>;
    if (error) return <main className="learn-shell"><LearnBreadcrumb items={[{ label: "Learn", to: "/learn" }]} currentLabel={label} /><div className="learn-empty" role="alert">{error}</div></main>;
    return <main className="learn-shell learn-topic-page">
        <header className="learn-topic-hero">
            <LearnBreadcrumb items={[{ label: "Learning Resources", to: "/learn" }]} currentLabel={label} />
            <div><div className="learn-topic-avatar">{label.slice(0, 1)}</div><h1>Learn <em>{label}</em></h1><p>Find practical {label} roadmaps and cheat sheets in one place.</p></div>
            <div className="learn-topic-stats">{[["Roadmaps", data?.roadmaps?.length || 0], ["Cheat sheets", data?.cheatSheets?.length || 0], ["Open jobs", data?.jobs?.length || 0]].map(([name, count]) => <div key={name}><strong>{count}</strong><span>{name}</span></div>)}</div>
        </header>
        <div className="learn-topic-columns">
            <section className="learn-roadmap-panel">
                <span className="learn-kicker">ROADMAPS</span><h2>{label} learning plans</h2>
                {data?.roadmaps?.length ? data.roadmaps.map((roadmap) => {
                    const steps = roadmap.steps?.length ? roadmap.steps : roadmap.phases || [];
                    return <div className="learn-topic-roadmap" key={roadmap.slug}>
                        <h3>{roadmap.title}</h3>
                        {steps.slice(0, 5).map((step, index) => <div className="learn-step-preview" key={`${step.title}-${index}`}><b>{index + 1}</b><div><strong>{step.title}</strong><small>{step.weekLabel}</small><p>{step.description || (step.topics || step.items || []).slice(0, 3).join(", ")}</p></div></div>)}
                        <Link className="learn-button" to={`/learn/roadmap/${roadmap.slug}`}>Open roadmap <ArrowRight size={14} /></Link>
                    </div>;
                }) : <EmptyState>No roadmap is available for this topic.</EmptyState>}
            </section>
            <section className="learn-topic-sheets">
                <div className="learn-section-heading"><div><h2>{label} cheat sheets</h2><p>Concise notes to keep your learning on track</p></div></div>
                {cheatSheets.length ? <div className="learn-resource-grid">{cheatSheets.map((sheet) => <CheatSheetCard sheet={sheet} key={sheet.slug} />)}</div> : <EmptyState>No cheat sheets are available for this topic yet.</EmptyState>}
            </section>
        </div>
        <LearnJobsSection
            jobs={data?.jobs}
            relatedJobCount={data?.relatedJobCount}
            relatedLabel={label}
            variant="topic"
            title={`${label} openings`}
            description={`Explore opportunities connected to ${label} and put your learning into practice.`}
        />
    </main>;
}
TopicPage.propTypes = { topic: PropTypes.string, data: PropTypes.object, loading: PropTypes.bool, error: PropTypes.string };

function CheatSheetContentPage({ sheet, page, index, total }) {
    if (page === 1) return <article className="learn-content-page learn-content-page--cover">
        <span className="learn-content-page__eyebrow">{sheet.languageName || "LEARNING GUIDE"} · CHEAT SHEET</span>
        <div className="learn-content-page__cover-mark" aria-hidden="true">{(sheet.languageName || "LEARN").slice(0, 2).toUpperCase()}</div>
        <h2>{sheet.title}</h2>
        <p>{sheet.summary || sheet.description}</p>
        <div className="learn-content-page__cover-footer"><span>{sheet.level || "All levels"}</span><span>Practical reference · Learn at your pace</span></div>
    </article>;
    if (page === total) return <article className="learn-content-page learn-content-page--back">
        <span className="learn-content-page__eyebrow">KEEP LEARNING</span><div className="learn-content-page__back-rule" />
        <h2>{sheet.title}</h2>
        <p>Revisit the key ideas, practise the examples, and build confidence one concept at a time.</p>
        <span className="learn-content-page__back-tag">{sheet.languageName || "Learning resources"} · {sheet.level || "All levels"}</span>
    </article>;
    const content = sheet.contentPages[page - 2];
    return <article className="learn-content-page">
        <header><span className="learn-content-page__eyebrow">{sheet.languageName || "CHEAT SHEET"} · {String(index).padStart(2, "0")}</span><h2>{content.heading}</h2>{content.subheading && <p className="learn-content-page__subtitle">{content.subheading}</p>}</header>
        <div className="learn-content-page__sections">{(content.sections || []).map((section, sectionIndex) => <section key={`${section.heading}-${sectionIndex}`}>
            <h3>{section.heading}</h3>
            {(section.paragraphs || []).map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}
            {!!section.bullets?.length && <ol>{section.bullets.map((bullet, bulletIndex) => <li key={bulletIndex}>{bullet}</li>)}</ol>}
            {section.definition?.term && <aside className="learn-content-page__definition"><strong>{section.definition.term}</strong><p>{section.definition.explanation}</p></aside>}
            {section.example && (section.example.code || section.example.explanation) && <div className="learn-content-page__example">{section.example.title && <strong>{section.example.title}</strong>}{section.example.code && <pre><code>{section.example.code}</code></pre>}{section.example.explanation && <p>{section.example.explanation}</p>}</div>}
        </section>)}</div>
        <footer><span>{sheet.title}</span><span>{page} / {total}</span></footer>
    </article>;
}
CheatSheetContentPage.propTypes = { sheet: PropTypes.object.isRequired, page: PropTypes.number.isRequired, index: PropTypes.number.isRequired, total: PropTypes.number.isRequired };

function CheatSheetPage({ slug, home }) {
    const { language } = useParams();
    const { completedCheatSheets, markCheatSheetComplete } = useCompletion();
    const [sheet, setSheet] = useState(null);
    const [error, setError] = useState("");
    const [page, setPage] = useState(1);
    const [zoom, setZoom] = useState(50);
    const [spread, setSpread] = useState(false);
    const [isMobileViewport, setIsMobileViewport] = useState(() => window.matchMedia("(max-width: 767px)").matches);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [siblings, setSiblings] = useState([]);
    const [shareMessage, setShareMessage] = useState("");
    const autoCompletionRef = useRef("");
    const viewerRef = useRef(null);
    useEffect(() => {
        let mounted = true;
        axios.get(language ? `${publicApi}/cheatsheets/${language}/${slug}` : `${endpoint}/cheat-sheets/${slug}`)
            .then(({ data }) => {
                if (!mounted) return;
                if (data.status !== "published") {
                    setSheet(null);
                    setError("Cheat sheet not found or not published.");
                    return;
                }
                setSheet(data);
                setError("");
            })
            .catch((requestError) => { if (mounted) setError(errorText(requestError)); });
        return () => { mounted = false; };
    }, [language, slug]);
    useEffect(() => {
        setPage(1);
        autoCompletionRef.current = "";
    }, [language, slug]);
    useEffect(() => {
        if (!sheet) return undefined;
        let mounted = true;
        axios.get(`${publicApi}/cheatsheets?language=${encodeURIComponent(sheet.languageSlug || sheet.topic)}`)
            .then(({ data }) => { if (mounted) setSiblings((data.cheatSheets || []).filter((item) => item.slug !== slug)); })
            .catch((requestError) => { if (mounted) console.error("Could not load related cheat sheets:", requestError); });
        return () => { mounted = false; };
    }, [sheet, slug]);
    useSeo({
        title: sheet?.title || "Learn cheat sheet",
        description: sheet?.summary || sheet?.description,
        canonical: `${siteConfig.url}/cheatsheet/${sheet?.languageSlug || sheet?.topic || ""}/${slug}`,
        robots: sheet?.isDemo ? "noindex, nofollow" : "index, follow",
        jsonLd: sheet ? { "@context": "https://schema.org", "@type": "LearningResource", name: sheet.title, description: sheet.summary || sheet.description, learningResourceType: "Cheat sheet", educationalLevel: sheet.level || "Beginner", breadcrumb: { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Cheatsheet", item: `${siteConfig.url}/cheatsheet` }, { "@type": "ListItem", position: 2, name: sheet.languageName || sheet.languageSlug, item: `${siteConfig.url}/cheatsheet/${sheet.languageSlug || sheet.topic}` }, { "@type": "ListItem", position: 3, name: sheet.title }] } } : undefined,
    });
    const topic = sheet?.languageSlug || sheet?.topic || "";
    const assets = sheet?.assets?.length ? sheet.assets : sheet?.assetUrl || sheet?.pdfUrl ? [{
        url: sheet.assetUrl || sheet.pdfUrl,
        type: sheet.assetType || (sheet.pdfUrl ? "application/pdf" : ""),
        originalName: "",
    }] : [];
    const selectedAsset = assets[0];
    const assetUrl = selectedAsset?.url;
    const assetType = selectedAsset?.type;
    const imagePages = sheet?.pages?.length ? sheet.pages : assets.filter((asset) => asset.type === "image").map((asset) => asset.url);
    const contentPages = Array.isArray(sheet?.contentPages) ? sheet.contentPages : [];
    const downloadablePdf = sheet?.pdfUrl || (assetType === "application/pdf" && assetUrl);
    const pageCount = contentPages.length ? contentPages.length + 2 : imagePages.length || sheet?.pageCount || 1;
    const completionId = sheet ? cheatSheetCompletionId(sheet) : "";
    const sheetIsCompleted = Boolean(completionId && completedCheatSheets.includes(completionId));
    const isPdfViewer = Boolean(sheet && assetUrl && assetType !== "image" && !contentPages.length && !imagePages.length);
    const mobileSinglePage = isPdfViewer && isMobileViewport;
    const activeSpread = spread && !mobileSinglePage;
    const lastVisiblePage = activeSpread ? Math.min(pageCount, page + 1) : page;
    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 767px)");
        const updateViewport = () => setIsMobileViewport(mediaQuery.matches);
        mediaQuery.addEventListener("change", updateViewport);
        return () => mediaQuery.removeEventListener("change", updateViewport);
    }, []);
    useEffect(() => {
        const updateFullscreen = () => setIsFullscreen(document.fullscreenElement === viewerRef.current);
        document.addEventListener("fullscreenchange", updateFullscreen);
        return () => document.removeEventListener("fullscreenchange", updateFullscreen);
    }, []);
    useEffect(() => {
        if (mobileSinglePage) setSpread(false);
    }, [mobileSinglePage]);
    const saveCompletion = useCallback(() => markCheatSheetComplete(completionId).catch((saveError) => {
        console.error("Could not save cheat-sheet completion:", saveError);
        toast.error("Could not save completion. Please try again.");
    }), [completionId, markCheatSheetComplete]);
    useEffect(() => {
        const sheetMatchesRoute = sheet?.slug === slug && (!language || (sheet.languageSlug || sheet.topic) === language);
        if (!isPdfViewer || !sheetMatchesRoute || lastVisiblePage < pageCount || autoCompletionRef.current === completionId) return;
        autoCompletionRef.current = completionId;
        if (!sheetIsCompleted) saveCompletion();
    }, [completionId, isPdfViewer, language, lastVisiblePage, pageCount, saveCompletion, sheet, sheetIsCompleted, slug]);
    useEffect(() => { setZoom(50); setSpread(false); }, [imagePages.length, slug]);
    useEffect(() => {
        const exitFallbackFullscreen = (event) => {
            if (event.key === "Escape" && isFullscreen && !document.fullscreenElement) setIsFullscreen(false);
        };
        window.addEventListener("keydown", exitFallbackFullscreen);
        return () => window.removeEventListener("keydown", exitFallbackFullscreen);
    }, [isFullscreen]);
    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setShareMessage("Link copied");
        } catch (copyError) {
            console.error("Could not copy the cheat sheet link:", copyError);
            setShareMessage("Copy is not available in this browser");
        }
    };
    const toggleFullscreen = async () => {
        const viewer = viewerRef.current;
        if (isFullscreen) {
            try {
                if (document.fullscreenElement) await document.exitFullscreen();
                else setIsFullscreen(false);
            } catch (fullscreenError) {
                console.error("Could not exit viewer fullscreen state:", fullscreenError);
            }
            return;
        }
        if (!viewer?.requestFullscreen) {
            setIsFullscreen(true);
            return;
        }
        try {
            await viewer.requestFullscreen();
            setIsFullscreen(true);
        } catch (fullscreenError) {
            if (isMobileViewport) {
                console.warn("Native fullscreen is unavailable; using in-page fullscreen:", fullscreenError);
                setIsFullscreen(true);
            } else console.error("Could not change viewer fullscreen state:", fullscreenError);
        }
    };
    if (error) return <main className="learn-shell"><LearnBreadcrumb items={[{ label: "Learn", to: "/learn" }]} currentLabel="Cheat sheet" /><div className="learn-empty" role="alert">{error}</div></main>;
    if (!sheet) return <main className="learn-shell"><LearnBreadcrumb items={[{ label: "Learn", to: "/learn" }]} currentLabel="Cheat sheet" /><div className="learn-loading" role="status">Loading cheat sheet…</div></main>;
    return <main className="learn-shell learn-resource-page">
        <header className="learn-viewer-hero">
            <LearnBreadcrumb items={[{ label: "Cheatsheet", to: "/cheatsheet" }, { label: sheet.languageName || topicLabel(topic), to: `/cheatsheet/${topic}` }]} currentLabel={sheet.title} />
            <h1>{sheet.languageName || topicLabel(topic)} <em>{sheet.title}</em> cheat sheet</h1>
            <div className="learn-viewer-hero__meta learn-hero-meta" aria-label="Cheat sheet details">
                <span>{contentPages.length ? "Interactive pages" : sheet.kind === "images" || imagePages.length ? "Image-based" : "PDF"}</span>
                <span>{pageCount} pages</span>
                {sheet.publishedAt && <span>Updated {new Date(sheet.publishedAt).toLocaleDateString()}</span>}
            </div>
        </header>
        <div className="learn-viewer-layout">
            <section ref={viewerRef} className={`learn-viewer-panel${isPdfViewer ? " learn-viewer-panel--pdf" : ""}${isFullscreen ? " learn-viewer-panel--fullscreen" : ""}`} aria-label={`${sheet.title} viewer`}>
                    <div className="learn-viewer-toolbar">
                        <strong>{sheet.title}</strong>
                        <div className="learn-viewer-toolbar__controls">
                            <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => { if (activeSpread) { setSpread(false); setPage((current) => Math.max(1, current - 1)); } else setPage((current) => Math.max(1, current - 1)); }}>‹</button>
                            <span className="learn-viewer-page-count">{activeSpread ? `${page}-${Math.min(pageCount, page + 1)}` : page} <i>/</i> {pageCount}</span>
                            <button type="button" aria-label="Next page" disabled={page >= pageCount} onClick={() => { if (mobileSinglePage) { setSpread(false); setPage((current) => Math.min(pageCount, current + 1)); } else if (activeSpread) setPage((current) => Math.min(pageCount - (pageCount > current + 1 ? 1 : 0), current + 2)); else { setSpread(pageCount > 1); setPage((current) => Math.min(pageCount - 1, current + 1)); } }}>›</button>
                            <span className="learn-viewer-control-divider" aria-hidden="true" />
                            <button type="button" aria-label="Zoom out" onClick={() => setZoom((current) => Math.max(50, current - 10))}><Minus size={15} /></button>
                            <span className="learn-viewer-zoom">{zoom}%</span>
                            <button type="button" aria-label="Zoom in" onClick={() => setZoom((current) => Math.min(150, current + 10))}><Plus size={15} /></button>
                            <button type="button" aria-label={isFullscreen ? "Exit fullscreen" : "Toggle fullscreen"} onClick={toggleFullscreen}><Maximize size={15} /><span>{isFullscreen ? "Exit full screen" : "Full screen"}</span></button>
                        </div>
                        <button type="button" className="learn-viewer-completion" aria-label={sheetIsCompleted ? "Cheat sheet completed" : "Mark cheat sheet complete"} aria-pressed={sheetIsCompleted} disabled={sheetIsCompleted} onClick={saveCompletion}><Check size={15} />{sheetIsCompleted ? "Completed" : "Mark complete"}</button>
                    </div>
                    <div className="learn-viewer-stage">
                        <nav className="learn-page-strip" aria-label="Page thumbnails">{Array.from({ length: pageCount }, (_, index) => <button key={index} type="button" className={page === index + 1 ? "is-active" : ""} aria-label={`Go to page ${index + 1}`} aria-current={page === index + 1 ? "page" : undefined} onClick={() => { setSpread(false); setPage(index + 1); }}>{imagePages[index] ? <img width="612" height="792" src={imagePages[index]} alt="" loading="lazy" /> : <span>{contentPages.length ? index === 0 ? "Cover" : index === pageCount - 1 ? "End" : String(index).padStart(2, "0") : index + 1}</span>}</button>)}</nav>
                        {contentPages.length
                            ? <div className={`learn-content-viewer ${spread ? "learn-content-viewer--spread" : ""}`}>{spread ? [page, Math.min(pageCount, page + 1)].map((spreadPage) => <CheatSheetContentPage key={spreadPage} sheet={sheet} page={spreadPage} index={spreadPage - 1} total={pageCount} />) : <CheatSheetContentPage sheet={sheet} page={page} index={page - 1} total={pageCount} />}</div>
                            : imagePages.length
                            ? <div className={`learn-image-viewer ${spread ? "learn-image-viewer--spread" : ""}`}>{spread ? [page, Math.min(imagePages.length, page + 1)].map((spreadPage) => <img key={spreadPage} width="612" height="792" style={{ width: `${zoom}%` }} src={imagePages[spreadPage - 1]} alt={`${sheet.title}, page ${spreadPage}`} />) : <img width="612" height="792" style={{ width: `${zoom}%` }} src={imagePages[page - 1]} alt={`${sheet.title}, page ${page}`} />}</div>
                            : assetUrl && assetType !== "image"
                                ? <div className="learn-pdf-viewer"><iframe title={`${sheet.title} PDF viewer`} src={`${assetUrl}#toolbar=${mobileSinglePage ? 0 : 1}&navpanes=0&page=${page}&zoom=${mobileSinglePage ? "page-fit" : zoom}`} /></div>
                                : <div className="learn-demo-page"><ResourceThumbnail title={sheet.title} topic={topic} /><small>Demo placeholder page</small></div>}
                    </div>
            </section>
            <aside className="learn-viewer-aside">
                <SocialFollowCard />
                <section className="learn-sidebar-card">
                    <span className="learn-kicker">STUDY RESOURCE</span><h2>Get this sheet</h2><p>{downloadablePdf ? "Read it page by page, download the PDF, or save the link for later." : contentPages.length ? "Read this page-by-page guide and save the link to continue later." : "Save the link to return to this learning resource later."}</p>
                    {downloadablePdf && <a className="learn-button" href={downloadablePdf} target="_blank" rel="noreferrer" download><ArrowDownToLine size={15} /> Download PDF</a>}
                    <div className="learn-viewer-share"><button type="button" onClick={copyLink}>Copy link</button>{siteConfig.telegram && <a href={`https://t.me/share/url?url=${encodeURIComponent(typeof window !== "undefined" ? window.location.href : "")}`} target="_blank" rel="noreferrer">Telegram</a>}</div>
                    <small role="status" aria-live="polite">{shareMessage}</small>
                </section>
                <section className="learn-sidebar-card"><h2>More {sheet.languageName || topicLabel(topic)} topics</h2>{siblings.slice(0, 6).map((item) => <Link className="learn-related-link" key={item.slug} to={`/cheatsheet/${topic}/${item.slug}`}>{item.title}<span>{item.pageCount || item.assets?.length || 0} pages</span></Link>)}</section>
                <LearnAdSlot enabled={home?.adsEnabled === true} position="sidebar" />
            </aside>
        </div>
        <section className="learn-sheet-details">
            <span className="learn-kicker">INSIDE THIS CHEAT SHEET</span>
            <h2>What is on this sheet?</h2>
            <p>{sheet.summary || sheet.description || `Review key ${sheet.languageName || topicLabel(topic)} concepts in one concise resource.`}</p>
            {sheet.sections?.length > 0 && <div className="learn-resource-sections">{sheet.sections.map((section) => <section key={section.title}><h3>{section.title}</h3><ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul></section>)}</div>}
        </section>
        {siblings.length > 0 && <section className="learn-related-sheets">
            <div className="learn-section-heading"><div><span className="learn-kicker">KEEP LEARNING</span><h2>More {sheet.languageName || topicLabel(topic)} cheat sheets</h2></div><Link to={`/cheatsheet/${topic}`}>View all <ArrowRight size={14} /></Link></div>
            <div className="learn-resource-grid">{siblings.slice(0, 4).map((item) => <CheatSheetCard sheet={item} key={item.slug} />)}</div>
        </section>}
        <LearnJobsSection jobs={sheet?.jobs} relatedJobCount={sheet?.relatedJobCount} relatedLabel={sheet?.languageName || topicLabel(topic)} variant="cheatsheet" title="Take a cheat sheet skill into your next role" description="These openings connect with the skills and concepts covered here." />
    </main>;
}
CheatSheetPage.propTypes = { slug: PropTypes.string, home: PropTypes.object };

function buildRoadmapPath(phaseCount) {
    if (!phaseCount) return "M50 18 C50 48 50 68 50 100";

    const firstPhaseY = 205;
    const phaseSpacing = 380;
    let path = "M50 18 C50 58 37 128 37 205";

    for (let phaseIndex = 1; phaseIndex < phaseCount; phaseIndex += 1) {
        const previousX = (phaseIndex - 1) % 2 === 0 ? 37 : 63;
        const x = phaseIndex % 2 === 0 ? 37 : 63;
        const y = firstPhaseY + phaseIndex * phaseSpacing;
        const previousY = y - phaseSpacing;
        path += ` C${previousX} ${previousY + 60} ${x} ${y - 60} ${x} ${y}`;
    }

    const lastPhaseX = (phaseCount - 1) % 2 === 0 ? 37 : 63;
    const lastPhaseY = firstPhaseY + (phaseCount - 1) * phaseSpacing;
    const finishY = 110 + phaseCount * phaseSpacing;
    path += ` C${lastPhaseX} ${lastPhaseY + 55} 50 ${finishY - 55} 50 ${finishY}`;
    return path;
}

function RoadmapPage({ slug }) {
    const { activity, setRoadmapProgress } = useUserData();
    const [roadmap, setRoadmap] = useState(null);
    const [error, setError] = useState("");
    const checked = activity.roadmapProgress[slug] || {};
    const [pathReady, setPathReady] = useState(false);
    useEffect(() => {
        let mounted = true;
        axios.get(`${publicApi}/roadmaps/${slug}`)
            .then(({ data }) => { if (mounted) { setRoadmap(data); setError(""); } })
            .catch((requestError) => { if (mounted) setError(errorText(requestError)); });
        return () => { mounted = false; };
    }, [slug]);
    const phases = useMemo(() => (roadmap?.phases?.length ? roadmap.phases : (roadmap?.steps || []).map((step) => ({
        ...step,
        topics: step.topics?.length ? step.topics : step.items || [],
        cheatSheetSlugs: step.cheatSheetSlugs?.length ? step.cheatSheetSlugs : step.cheatSheetSlug ? [step.cheatSheetSlug] : [],
    }))), [roadmap]);
    const roadmapCompletion = getRoadmapCompletion(phases, checked);
    const { total, completed: completedTopics } = roadmapCompletion;
    const progress = total ? Math.round((completedTopics / total) * 100) : 0;
    const pathComplete = roadmapCompletion.isComplete;
    const completedPhases = phases.filter((phase, phaseIndex) => {
        const topics = phase.topics || phase.items || [];
        return topics.length > 0 && topics.every((_, topicIndex) => checked[`${phaseIndex}-${topicIndex}`]);
    }).length;
    const currentPhase = phases.findIndex((phase, phaseIndex) => (phase.topics || phase.items || []).some((_, topicIndex) => !checked[`${phaseIndex}-${topicIndex}`]));
    useEffect(() => {
        const frame = requestAnimationFrame(() => setPathReady(true));
        return () => cancelAnimationFrame(frame);
    }, []);
    useSeo({
        title: roadmap?.title || "Learning roadmap",
        description: roadmap?.summary || `A ${roadmap?.weeks || ""}-week learning roadmap with a checklist saved to your account.`,
        canonical: `${siteConfig.url}/roadmap/${slug}`,
        robots: roadmap?.isDemo ? "noindex, nofollow" : "index, follow",
        jsonLd: roadmap ? { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Roadmap", item: `${siteConfig.url}/roadmap` }, { "@type": "ListItem", position: 2, name: roadmap.title, item: `${siteConfig.url}/roadmap/${slug}` }] } : undefined,
    });
    if (error) return <main className="learn-shell"><LearnBreadcrumb items={[{ label: "Learn", to: "/learn" }]} currentLabel="Roadmap" /><div className="learn-empty" role="alert">{error}</div></main>;
    if (!roadmap) return <main className="learn-shell"><LearnBreadcrumb items={[{ label: "Learn", to: "/learn" }]} currentLabel="Roadmap" /><div className="learn-loading" role="status">Loading roadmap…</div></main>;
    return <main className="learn-shell learn-roadmap-page">
        <header className="learn-roadmap-hero learn-roadmap-detail-hero">
            <div className="learn-roadmap-detail-copy">
                <LearnBreadcrumb items={[{ label: "Roadmap", to: "/roadmap" }]} currentLabel={roadmap.title} />
                <h1>{roadmap.title}</h1><p>{roadmap.summary}</p>
                <div className="learn-hero-meta" aria-label="Roadmap details"><span>{roadmap.weeks} weeks</span><span>{phases.length} phases</span><span>{roadmap.level || "Beginner"}</span></div>
                <div className="learn-roadmap-actions"><button type="button" onClick={() => window.print()}><Download size={15} /> Download PDF</button><Link to="/Fresher-Jobs">Open jobs <ArrowRight size={14} /></Link></div>
            </div>
            <div className="learn-roadmap-hero-stats">
                <header className="learn-roadmap-summary__heading">
                    <span><Map size={17} aria-hidden="true" /></span>
                    <strong>Your roadmap progress</strong>
                </header>
                <p className="learn-roadmap-progress-description">Your checklist is saved to your account and syncs across devices.</p>
                <div className="learn-progress-ring" style={{ "--progress": `${progress}%` }} aria-label={`${progress}% complete`}><strong>{progress}%</strong></div>
                <div><strong>{completedPhases}/{phases.length}</strong><span>phases done</span></div>
                <div><strong>{phases.reduce((count, phase) => count + (phase.cheatSheetSlugs?.length || (phase.cheatSheetSlug ? 1 : 0)), 0)}</strong><span>cheat sheets</span></div>
            </div>
        </header>
        <div className="learn-roadmap-legend" aria-label="Roadmap step statuses"><span><Check size={14} /> Done</span><span><i className="learn-legend-current" /> In progress</span><span><LockKeyhole size={13} /> Next</span></div>
        <div className="learn-roadmap-path" style={{ "--progress": `${progress}%` }}>
            <svg className="learn-roadmap-svg" viewBox={`0 0 100 ${192 + phases.length * 380}`} preserveAspectRatio="none" aria-hidden="true">
                <path className="learn-roadmap-path-base" d={buildRoadmapPath(phases.length)} pathLength="1000" />
                <path className="learn-roadmap-path-base-dashes" d={buildRoadmapPath(phases.length)} pathLength="1000" />
                <path className="learn-roadmap-path-progress" d={buildRoadmapPath(phases.length)} pathLength="1000" strokeDasharray={pathReady && pathComplete ? "none" : "1000"} strokeDashoffset={pathReady ? 1000 - progress * 10 : 1000} />
                <path className="learn-roadmap-path-progress-dashes" d={buildRoadmapPath(phases.length)} pathLength="1000" style={{ strokeDashoffset: pathReady ? 1000 - progress * 10 : 1000 }} />
            </svg>
            <span className="learn-floating-shape learn-floating-shape--circle" aria-hidden="true" /><span className="learn-floating-shape learn-floating-shape--hex" aria-hidden="true" />
            <span className="learn-roadmap-start">START</span>
            {phases.map((phase, phaseIndex) => {
                const topics = phase.topics || phase.items || [];
                const isDone = topics.length > 0 && topics.every((_, topicIndex) => checked[`${phaseIndex}-${topicIndex}`]);
                const isCurrent = !isDone && phaseIndex === currentPhase;
                const state = isDone ? "done" : isCurrent ? "current" : "next";
                const linkedSheet = phase.cheatSheetSlugs?.[0] || phase.cheatSheetSlug || "";
                const sheetHref = linkedSheet ? `/cheatsheet/${roadmap.topic}/${linkedSheet}` : `/cheatsheet/${roadmap.topic}`;
                return <section className={`learn-roadmap-phase learn-roadmap-phase--${phaseIndex % 2 ? "right" : "left"} learn-roadmap-phase--${state}`} key={phase.title}>
                    <span className="learn-roadmap-node" aria-hidden="true">{isDone ? <Check size={18} /> : isCurrent ? phaseIndex + 1 : <LockKeyhole size={15} />}</span>
                    <article className="learn-roadmap-phase__card">
                        <span className="learn-kicker">{phase.weekLabel || `Phase ${phaseIndex + 1}`}</span><span className={`learn-phase-status learn-phase-status--${state}`}>{state === "current" ? <ArrowRight aria-hidden="true" size={12} /> : state === "done" ? <Check aria-hidden="true" size={12} /> : <LockKeyhole aria-hidden="true" size={12} />}{state === "current" ? "In progress" : state === "done" ? "Done" : "Next"}</span>
                        <h2>{phase.title}</h2>
                        <div className="learn-checklist learn-phase-checklist">{topics.map((item, topicIndex) => { const id = `${phaseIndex}-${topicIndex}`; return <label key={item} className={checked[id] ? "is-done" : ""}><input type="checkbox" checked={Boolean(checked[id])} onChange={(event) => setRoadmapProgress(slug, { ...checked, [id]: event.target.checked }).catch((saveError) => { console.error("Could not save roadmap progress:", saveError); toast.error("Could not save roadmap progress. Please try again."); })} /><span>{item}</span></label>; })}</div>
                        <div className="learn-phase-project"><h3>Mini project</h3><p>{phase.project || phase.description || "Build a small project using the topics in this phase."}</p></div>
                        <div className="learn-phase-actions"><Link to={sheetHref}>Open matching cheat sheet</Link></div>
                    </article>
                </section>;
            })}
            <div className="learn-roadmap-finish"><strong><Trophy size={21} /></strong><span>Job ready</span></div>
        </div>
        <LearnJobsSection jobs={roadmap.jobs} relatedJobCount={roadmap.relatedJobCount} relatedLabel={topicLabel(roadmap.topic)} variant="roadmap" title="Turn this roadmap into your next opportunity" description="Roles are selected from the skills and milestones in this learning path." />
    </main>;
}
RoadmapPage.propTypes = { slug: PropTypes.string };

export default function LearnPage() {
    const location = useLocation();
    const { topic, language, slug } = useParams();
    const selectedLanguage = language || topic;
    const [home, setHome] = useState(null);
    const [homeError, setHomeError] = useState("");
    const [homeLoading, setHomeLoading] = useState(true);
    useEffect(() => {
        let mounted = true;
        axios.get(`${endpoint}/home`)
            .then(({ data }) => { if (mounted) { setHome(data); setHomeError(""); } })
            .catch((requestError) => { if (mounted) setHomeError(errorText(requestError)); })
            .finally(() => { if (mounted) setHomeLoading(false); });
        return () => { mounted = false; };
    }, []);

    const viewType = useMemo(() => {
        const path = location.pathname.replace(/\/+$/, "").toLowerCase();
        if (path === "/cheatsheet") return "cheatsheet-home";
        if (path.startsWith("/cheatsheet/") && slug) return "cheat-sheet";
        if (path.startsWith("/cheatsheet/")) return "cheat-sheet-topic";
        if (path === "/roadmap") return "roadmaps";
        if (path.startsWith("/roadmap/")) return "roadmap";
        if (path === "/learn/cheat-sheets") return "cheat-sheets";
        if (path.startsWith("/learn/cheat-sheets/")) return "cheat-sheet-topic";
        if (path === "/learn/roadmaps") return "roadmaps";
        if (location.pathname.includes("/topic/")) return "topic";
        if (location.pathname.includes("/roadmap/") || location.pathname.includes("/roadmaps/")) return "roadmap";
        if (location.pathname.includes("/cheat-sheet/")) return "cheat-sheet";
        return "home";
    }, [location.pathname, slug]);
    const [topicData, setTopicData] = useState(null);
    const [topicError, setTopicError] = useState("");
    const [topicLoading, setTopicLoading] = useState(false);
    useEffect(() => {
        if (viewType !== "topic" && viewType !== "cheat-sheet-topic") return;
        let mounted = true;
        setTopicData(null);
        setTopicLoading(true);
        const requestUrl = viewType === "cheat-sheet-topic"
            ? `${endpoint}/languages/${selectedLanguage}/topics`
            : `${endpoint}/topics/${topic}`;
        axios.get(requestUrl)
            .then(({ data }) => { if (mounted) { setTopicData(data); setTopicError(""); } })
            .catch((requestError) => { if (mounted) setTopicError(errorText(requestError)); })
            .finally(() => { if (mounted) setTopicLoading(false); });
        return () => { mounted = false; };
    }, [selectedLanguage, topic, viewType]);
    const content = viewType === "cheatsheet-home"
        ? <CheatSheetHomePage home={home} loading={homeLoading} error={homeError} />
        : viewType === "cheat-sheets"
        ? <CheatSheetLibraryPage home={home} loading={homeLoading} error={homeError} />
        : viewType === "cheat-sheet-topic"
            ? <CheatSheetTopicPage topic={selectedLanguage} data={topicData} home={home} loading={topicLoading} error={topicError} />
            : viewType === "roadmaps"
                ? <RoadmapsPage home={home} loading={homeLoading} error={homeError} />
                : viewType === "topic"
        ? <TopicPage topic={topic} data={topicData} loading={topicLoading} error={topicError} />
        : viewType === "roadmap"
            ? <RoadmapPage key={slug} slug={slug} />
            : viewType === "cheat-sheet"
                ? <CheatSheetPage key={slug} slug={slug} home={home} />
                : <HomePage home={home} loading={homeLoading} error={homeError} />;
    return <CompletionProvider><Navbar />{content}<Footer /></CompletionProvider>;
}
