import PropTypes from "prop-types";
import Navbar from "../Navbar";
import Footer from "../Footer";
import SocialFollowCard from "./SocialFollowCard";
import { siteConfig } from "../../siteConfig";
import "./PublicInfoPages.css";

export default function LegalInfoPage({
    title,
    eyebrow,
    description,
    Icon,
    sections,
    contactHeading,
    contactDescription,
}) {
    const titleParts = title.split(" ");
    const titleAccent = titleParts.pop();

    return (
        <>
            <Navbar />
            <main className="public-page policy-page legal-info-page">
                <header className="public-page__hero policy-page__hero page-hero-enter">
                    <div className="public-page__hero-inner policy-page__hero-inner">
                        <span className="public-page__eyebrow"><Icon size={14} /> {eyebrow}</span>
                        <h1>{titleParts.length > 0 && `${titleParts.join(" ")} `}<em>{titleAccent}</em></h1>
                        <p>{description}</p>
                        <p className="legal-info-page__updated">Last updated: {siteConfig.policyUpdated}</p>
                    </div>
                </header>

                <div className="public-page__container public-page__body legal-info-page__body">
                    <div className="legal-info-page__sections">
                        {sections.map(({ title: sectionTitle, paragraphs }) => (
                            <section className="legal-info-page__section" key={sectionTitle}>
                                <h2>{sectionTitle}</h2>
                                {paragraphs.map((paragraph, paragraphIndex) => (
                                    <p key={paragraphIndex}>{paragraph}</p>
                                ))}
                            </section>
                        ))}

                        <section className="legal-info-page__contact">
                            <h2>{contactHeading}</h2>
                            <p>{contactDescription} <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>.</p>
                        </section>
                    </div>
                    <aside className="legal-info-page__sidebar" aria-label="Follow TheJobInfo">
                        <SocialFollowCard />
                    </aside>
                </div>
            </main>
            <Footer />
        </>
    );
}

LegalInfoPage.propTypes = {
    title: PropTypes.string.isRequired,
    eyebrow: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    Icon: PropTypes.elementType.isRequired,
    sections: PropTypes.arrayOf(PropTypes.shape({
        title: PropTypes.string.isRequired,
        paragraphs: PropTypes.arrayOf(PropTypes.node).isRequired,
    })).isRequired,
    contactHeading: PropTypes.string.isRequired,
    contactDescription: PropTypes.string.isRequired,
};
