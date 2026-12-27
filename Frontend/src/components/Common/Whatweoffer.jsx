import { Link } from "react-router-dom";
import { ArrowRight, Compass } from "lucide-react";
import Navbar from "../Navbar";
import Footer from "../Footer";
import SocialFollowCard from "./SocialFollowCard";
import { siteConfig } from "../../siteConfig";
import { useSeo } from "../../hooks/useSeo";
import "./PublicInfoPages.css";

const About = () => {
    useSeo({
        title: "About TheJobInfo",
        description: "Learn how TheJobInfo shares job opportunities and practical career resources for job seekers.",
    });

    return (
        <>
            <Navbar />
            <main className="public-page about-page">
                <section className="public-page__hero about-page__hero">
                    <div className="public-page__hero-inner about-page__hero-inner">
                        <span className="public-page__eyebrow"><Compass size={14} /> About TheJobInfo</span>
                        <h1>Find your next <em>opportunity.</em></h1>
                        <p>TheJobInfo is an India-based job information and career guidance platform for job seekers.</p>
                        <div className="about-hero__actions">
                            <Link className="public-page__button public-page__button--primary" to="/Job-Portal">
                                Explore jobs <ArrowRight size={15} />
                            </Link>
                            <Link className="public-page__button" to="/Contact">Contact us</Link>
                        </div>
                    </div>
                </section>

                <div className="public-page__container public-page__body about-page__body">
                    <div className="about-page__content">
                        <section className="about-page__section">
                            <h2>What you’ll find here</h2>
                            <p>
                                Browse fresher and experienced job listings, internships, and work-from-home roles.
                                You can also explore interview guides, cheat sheets, and learning roadmaps.
                            </p>
                            <p>
                                Save jobs and track application status. Signed-in activity syncs to your account;
                                saved jobs while signed out stay in your browser.
                            </p>
                        </section>

                        <section className="about-page__section">
                            <h2>How listings work</h2>
                            <p>
                                Listings may come from employer websites, administrators, or third-party job feeds.
                                Details can change, so verify eligibility, deadlines, and application instructions
                                on the employer’s official page before applying.
                            </p>
                        </section>

                        <section className="about-page__section">
                            <h2>Apply safely</h2>
                            <p>
                                TheJobInfo is an information platform, not a recruiter. Employers make all hiring
                                decisions, and we cannot guarantee a job or interview. We do not charge candidates
                                to browse listings; be cautious of anyone asking for money in exchange for a
                                guaranteed opportunity.
                            </p>
                            <p>
                                Some summaries or learning resources may be AI-assisted. Confirm important details
                                with the original source. Read our <Link to="/disclaimer">Disclaimer</Link> and{" "}
                                <Link to="/privacy-policy">Privacy Policy</Link>.
                            </p>
                        </section>

                        <p className="about-page__byline">Created by {siteConfig.founder} · {siteConfig.location}</p>
                    </div>
                    <aside className="about-page__sidebar" aria-label="Follow TheJobInfo">
                        <SocialFollowCard />
                    </aside>
                </div>
            </main>
            <Footer />
        </>
    );
};

export default About;
