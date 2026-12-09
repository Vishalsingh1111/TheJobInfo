import { useEffect, useState } from "react";
import axios from "axios";
import PropTypes from "prop-types";
import { ArrowRight, ArrowUpRight, BookOpen, BriefcaseBusiness, Clock3, FileText, Map, MapPin, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { learnApiBaseUrl } from "./learnApi";
import "./LearnConnections.css";

const resourceError = (error) => error.response?.data?.error || "Learning resources are temporarily unavailable.";
const phaseCount = (roadmap) => roadmap?.phases?.length || roadmap?.steps?.length || 0;
const sheetPath = (sheet) => `/cheatsheet/${sheet.languageSlug || sheet.topic}/${sheet.slug}`;
const sheetPages = (sheet) => sheet.pageCount || sheet.pages?.length || sheet.assets?.length || 0;

function ResourceError({ compact, message }) {
    return <div className={compact ? "job-learning-error job-learning-error--compact" : "job-learning-error"} role="alert">
        <p>{message}</p>
        <Link to="/learn">Open the learning hub <ArrowRight size={14} /></Link>
    </div>;
}
ResourceError.propTypes = { compact: PropTypes.bool, message: PropTypes.string };

function CompactHub({ roadmap, sheets }) {
    return <aside className="job-learning-compact" aria-label="Learning resources">
        <section className="job-learning-compact__roadmap">
            <div className="job-learning-compact__icon job-learning-compact__icon--roadmap"><Map size={17} /></div>
            <div className="job-learning-compact__copy">
                <span>BUILD A SKILL</span>
                <h2>{roadmap?.title || "Learning roadmaps"}</h2>
                <p>{roadmap ? `${roadmap.weeks || "Flexible"} weeks · ${phaseCount(roadmap)} guided phases` : "Structured paths to help you prepare."}</p>
                <Link to={roadmap?.slug ? `/roadmap/${roadmap.slug}` : "/learn/roadmaps"}>Explore roadmap <ArrowRight size={14} /></Link>
            </div>
        </section>
        <section className="job-learning-compact__sheets">
            <div className="job-learning-compact__heading">
                <div className="job-learning-compact__icon job-learning-compact__icon--sheet"><FileText size={17} /></div>
                <div><span>REVISE QUICKLY</span><h2>Cheat sheets</h2></div>
                <Link to="/cheatsheet" aria-label="Browse all cheat sheets"><ArrowRight size={16} /></Link>
            </div>
            {sheets.length ? <div className="job-learning-compact__list">
                {sheets.slice(0, 2).map((sheet) => <Link key={sheet.slug} to={sheetPath(sheet)}>
                    <span className="job-learning-compact__language">{(sheet.languageName || sheet.languageSlug || "?").slice(0, 2).toUpperCase()}</span>
                    <span><strong>{sheet.title}</strong><small>{sheet.languageName || sheet.languageSlug} · {sheetPages(sheet)} pages</small></span>
                    <ArrowRight size={14} />
                </Link>)}
            </div> : <p className="job-learning-compact__empty">New revision sheets are on the way.</p>}
        </section>
    </aside>;
}
CompactHub.propTypes = { roadmap: PropTypes.object, sheets: PropTypes.arrayOf(PropTypes.object) };

function ShowcaseHub({ roadmap, sheets }) {
    const featuredSheets = sheets.slice(0, 3);
    return <section className="job-learning-showcase" aria-labelledby="job-learning-heading">
        <div className="job-learning-showcase__heading">
            <div>
                <span className="job-learning-eyebrow"><Sparkles size={14} /> CAREER-READY LEARNING</span>
                <h2 id="job-learning-heading">Build skills for your next opportunity</h2>
                <p>Choose a guided path or revise a topic before you apply.</p>
            </div>
            <Link to="/learn" className="job-learning-showcase__all">Explore learning <ArrowRight size={15} /></Link>
        </div>
        <div className="job-learning-showcase__rows">
            <article className="job-learning-roadmap">
                <div className="job-learning-roadmap__top">
                    <span className="job-learning-roadmap__icon"><Map size={19} /></span>
                    <span className="job-learning-roadmap__label">LEARN WITH A PLAN</span>
                    {roadmap && <div className="job-learning-roadmap__track" aria-label={`${phaseCount(roadmap)} roadmap phases`}>
                        {Array.from({ length: Math.min(phaseCount(roadmap), 6) }, (_, index) => <i key={index} />)}
                    </div>}
                </div>
                <div className="job-learning-roadmap__body">
                    <h3>{roadmap?.title || "Find your learning roadmap"}</h3>
                    <p>{roadmap?.summary || "Turn your career goal into manageable steps with a roadmap you can follow at your own pace."}</p>
                    {roadmap && <div className="job-learning-roadmap__meta">
                        <span><Clock3 size={14} /> {roadmap.weeks || "Flexible"} weeks</span>
                        <span>{phaseCount(roadmap)} phases</span>
                        <span>{roadmap.level || "Beginner"}</span>
                    </div>}
                </div>
                <Link className="job-learning-roadmap__action" to={roadmap?.slug ? `/roadmap/${roadmap.slug}` : "/learn/roadmaps"}>
                    <span>{roadmap ? "View featured roadmap" : "Browse roadmaps"}</span><ArrowUpRight size={17} />
                </Link>
            </article>
            <article className="job-learning-sheets">
                <div className="job-learning-sheets__heading">
                    <span className="job-learning-sheets__icon"><BookOpen size={19} /></span>
                    <div><span className="job-learning-sheets__label">QUICK REVISION, ZERO FRICTION</span><h3>Cheat sheets</h3><p>Keep useful concepts close while you build your next skill.</p></div>
                    <Link to="/cheatsheet" aria-label="Browse all cheat sheets"><span>Explore library</span><ArrowRight size={17} /></Link>
                </div>
                {featuredSheets.length ? <div className="job-learning-sheets__list">
                    {featuredSheets.map((sheet, index) => <Link key={sheet.slug} to={sheetPath(sheet)} className="job-learning-sheet" style={{ "--card-index": index }}>
                        <span className="job-learning-sheet__language">{(sheet.languageName || sheet.languageSlug || "?").slice(0, 2).toUpperCase()}</span>
                        <span className="job-learning-sheet__copy"><small>{sheet.languageName || sheet.languageSlug} · {sheetPages(sheet)} pages</small><strong>{sheet.title}</strong></span>
                        <span className="job-learning-sheet__open" aria-hidden="true"><ArrowUpRight size={16} /></span>
                    </Link>)}
                </div> : <p className="job-learning-sheets__empty">New cheat sheets will appear here as they are published.</p>}
            </article>
        </div>
    </section>;
}
ShowcaseHub.propTypes = { roadmap: PropTypes.object, sheets: PropTypes.arrayOf(PropTypes.object) };

export function LearningResourcesHub({ variant = "showcase" }) {
    const [resources, setResources] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let mounted = true;
        axios.get(`${learnApiBaseUrl}/api/learn/home`)
            .then(({ data }) => { if (mounted) { setResources(data); setError(""); } })
            .catch((requestError) => {
                console.error("Could not load learning resources for job pages:", requestError);
                if (mounted) setError(resourceError(requestError));
            });
        return () => { mounted = false; };
    }, []);

    if (error) return <ResourceError compact={variant === "compact"} message={error} />;
    if (!resources) return <div className={`job-learning-loading${variant === "compact" ? " job-learning-loading--compact" : ""}`} role="status" aria-label="Loading learning resources"><span /><span /></div>;

    const roadmap = resources.roadmaps?.[0] || null;
    const sheets = resources.cheatSheets || [];
    return variant === "compact"
        ? <CompactHub roadmap={roadmap} sheets={sheets} />
        : <ShowcaseHub roadmap={roadmap} sheets={sheets} />;
}
LearningResourcesHub.propTypes = { variant: PropTypes.oneOf(["showcase", "compact"]) };

export function LearnJobsSection({
    jobs = [],
    title = "Current openings",
    description = "Put your learning into practice with current opportunities.",
    className = "",
    variant = "overview",
    relatedLabel = "",
    relatedJobCount,
}) {
    const currentJobs = Array.isArray(jobs) ? jobs.slice(0, 8) : [];
    const matchedCount = Number.isFinite(relatedJobCount)
        ? Math.min(currentJobs.length, Math.max(0, relatedJobCount))
        : currentJobs.filter((job) => job.relevance === "matched").length;
    const label = relatedLabel.trim();
    const matchSummary = matchedCount === 1 ? "1 role matches" : `${matchedCount} roles match`;
    return <section className={`learn-opportunities learn-opportunities--${variant} ${className}`.trim()} aria-labelledby="learn-opportunities-heading">
        <div className="learn-opportunities__heading">
            <div>
                <span className="learn-opportunities__eyebrow"><Sparkles size={14} /> {matchedCount && label ? `CURATED FOR ${label}` : label ? "MORE OPENINGS TO EXPLORE" : "YOUR NEXT STEP"}</span>
                <h2 id="learn-opportunities-heading">{title}</h2>
                <p>{matchedCount && label ? `${matchSummary} ${label}. ${description}` : description}</p>
            </div>
            <Link to="/Job-Portal" className="learn-opportunities__all"><span>{currentJobs.length ? `${currentJobs.length} openings` : "Explore opportunities"}</span><ArrowRight size={15} /></Link>
        </div>
        {currentJobs.length ? <div className="learn-opportunities__grid">
            {currentJobs.map((job, index) => <Link key={job._id || job.slug} to={`/jobdetail/${job.slug || job._id}`} className="learn-opportunity-card" style={{ "--card-index": index }}>
                <span className="learn-opportunity-card__top">
                    <span className="learn-opportunity-card__index">{String(index + 1).padStart(2, "0")}</span>
                    <span className={`learn-opportunity-card__match${job.relevance === "matched" ? " is-matched" : ""}`}>
                        <Sparkles size={12} /> {job.relevance === "matched"
                            ? label && !label.toLowerCase().startsWith("your ") ? `${label} match` : "Skill match"
                            : job.relevance === "more-openings" ? "More openings" : "Open role"}
                    </span>
                </span>
                <span className="learn-opportunity-card__main">
                    <span className="learn-opportunity-card__icon">{(job.company || "J").slice(0, 1).toUpperCase()}</span>
                    <span className="learn-opportunity-card__body"><strong>{job.title}</strong><small>{job.company || "Hiring company"}</small></span>
                    <ArrowUpRight className="learn-opportunity-card__arrow" size={18} />
                </span>
                <span className="learn-opportunity-card__footer">
                    <span><MapPin size={13} /> {job.city || job.location || "Location not listed"}</span>
                    <span><BriefcaseBusiness size={13} /> {job.level || job.jobType || "Opportunity"}</span>
                </span>
            </Link>)}
        </div> : <div className="learn-opportunities__empty">
            <span className="learn-opportunities__empty-icon"><BriefcaseBusiness size={20} /></span>
            <p>No current listings are available right now. Check back soon for new opportunities.</p>
            <Link to="/Job-Portal">Check all jobs <ArrowRight size={14} /></Link>
        </div>}
    </section>;
}
LearnJobsSection.propTypes = {
    jobs: PropTypes.arrayOf(PropTypes.object),
    title: PropTypes.string,
    description: PropTypes.string,
    className: PropTypes.string,
    variant: PropTypes.oneOf(["overview", "home", "library", "roadmap-library", "roadmap", "topic", "cheatsheet"]),
    relatedLabel: PropTypes.string,
    relatedJobCount: PropTypes.number,
};
