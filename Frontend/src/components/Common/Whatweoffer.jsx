import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Compass, LockKeyhole, ShieldCheck, Users } from "lucide-react";
import Navbar from "../Navbar";
import Footer from "../Footer";
import { baseUrl } from "../../Baseurl";
import { siteConfig } from "../../siteConfig";
import { useSeo } from "../../hooks/useSeo";
import "./PublicInfoPages.css";

const About = () => {
    const [stats, setStats] = useState(null);

    useEffect(() => {
        axios.get(`${baseUrl}/job/stats`)
            .then(({ data }) => setStats(data))
            .catch((error) => console.error("Could not load live job statistics:", error.message));
    }, []);

    const faqs = [
        ["Does TheJobInfo recruit candidates?", "No. TheJobInfo shares job information. Applications are submitted to the employer, and hiring decisions are made by that employer."],
        ["Does it cost anything to apply through TheJobInfo?", "TheJobInfo does not charge candidates to browse listings. Do not pay a person who claims they can guarantee a job or interview."],
        ["How are listings collected?", "Listings may be added by an administrator or collected from a third-party job feed. Check the employer's own application page for current details before applying."],
    ];
    useSeo({
        title: "About",
        description: "Who runs TheJobInfo, how listings are collected, and how candidates can use the site safely.",
        jsonLd: {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map(([question, answer]) => ({
                "@type": "Question",
                name: question,
                acceptedAnswer: { "@type": "Answer", text: answer },
            })),
        },
    });

    const statsCards = [
        { label: "Active job listings", value: stats?.total?.toLocaleString("en-IN") || "—" },
        { label: "Hiring companies", value: stats?.distinctCompanies?.toLocaleString("en-IN") || "—" },
        { label: "Cities covered", value: stats?.byCity?.length?.toString() || "—" },
        { label: "Based in", value: siteConfig.location },
    ];
    const approachSteps = [
        ["Job discovery", "Browse roles for freshers, experienced candidates, and interns."],
        ["Career guidance", "Explore roadmaps, cheat sheets, and interview guides."],
        ["Employer applications", "Follow the original link and apply with the employer."],
    ];
    const values = [
        { icon: ShieldCheck, title: "Honest", description: "Missing details are never guessed." },
        { icon: LockKeyhole, title: "Free", description: "No fees for candidates." },
        { icon: Users, title: "Useful", description: "Built for freshers first." },
    ];

    return (
        <>
            <Navbar />
            <main className="public-page about-page">
                <section className="public-page__hero">
                    <div className="public-page__hero-inner about-hero__layout">
                        <div className="about-hero__copy">
                            <span className="public-page__eyebrow"><Compass size={14} /> About TheJobInfo</span>
                            <h1>Find your next <em>opportunity.</em></h1>
                            <p>A job-discovery and career-guidance website sharing fresher, experienced, and internship listings—with clear links to employer application pages.</p>
                            <div className="about-hero__actions">
                                <Link className="public-page__button public-page__button--primary" to="/Job-Portal">Explore jobs <ArrowRight size={15} /></Link>
                                <Link className="public-page__button" to="/Contact">Contact us</Link>
                            </div>
                        </div>
                        <section className="public-page__card about-hero__panel" aria-labelledby="about-platform">
                            <h2 id="about-platform">Useful information. Direct applications.</h2>
                            <div className="about-hero__steps">
                                {approachSteps.map(([title, description], index) => (
                                    <div className="about-hero__step" key={title}>
                                        <span className="about-hero__step-number">{String(index + 1).padStart(2, "0")}</span>
                                        <div><strong>{title}</strong><p>{description}</p></div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    </div>
                </section>

                <div className="public-page__container public-page__body">
                    <section className="about-stats" aria-label="TheJobInfo at a glance">
                        {statsCards.map(({ label, value }) => (
                            <div className="public-page__card about-stat" key={label}>
                                <strong>{value}</strong><span>{label}</span>
                            </div>
                        ))}
                    </section>

                    <div className="about-info-grid">
                        <section className="public-page__card about-card">
                            <span className="about-card__eyebrow">Our approach</span>
                            <h2>How we work</h2>
                            <p>TheJobInfo is run by {siteConfig.founder} in {siteConfig.location}. Listings can be submitted by an administrator or imported from a job feed. We share the information available to us and direct applicants to the employer; vacancies and requirements can change after publication.</p>
                            <p>Some job summaries and preparation guides are AI-assisted using details from the source posting. They are editorial guidance, not employer-authored requirements; confirm important facts on the employer&apos;s current posting and report inaccuracies to us.</p>
                            <div className="about-check-list">
                                {[
                                    "We are a job-information platform, not a recruiter.",
                                    "Employers manage applications and make hiring decisions.",
                                    "Review the employer's current posting before sharing personal information.",
                                ].map((item) => <div className="about-check-list__item" key={item}><CheckCircle2 size={16} />{item}</div>)}
                            </div>
                            <p className="about-card__note">Report inaccurate or closed listings through our <Link to="/Contact">contact page</Link>. Advertising may support the site if enabled; it does not provide guaranteed placement.</p>
                        </section>

                        <section className="public-page__card about-card" aria-labelledby="about-faqs">
                            <span className="about-card__eyebrow">Good to know</span>
                            <h2 id="about-faqs">Frequently asked</h2>
                            <div className="about-faqs">
                                {faqs.map(([question, answer]) => <details key={question}>
                                    <summary>{question}</summary><p>{answer}</p>
                                </details>)}
                            </div>
                        </section>
                    </div>

                    <section className="about-values">
                        <h2>Our values</h2>
                        <div className="about-values__grid">
                            {values.map(({ icon: Icon, title, description }) => (
                                <article className="public-page__card about-value" key={title}>
                                    <span className="about-value__icon"><Icon size={20} /></span>
                                    <strong>{title}</strong><p>{description}</p>
                                </article>
                            ))}
                        </div>
                    </section>
                </div>
            </main>
            <Footer />
        </>
    );
};

export default About;
