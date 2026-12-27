import { AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import LegalInfoPage from "./LegalInfoPage";
import { siteConfig } from "../../siteConfig";

const sections = [
    {
        title: "Job information",
        paragraphs: [
            "TheJobInfo shares job listings and career resources for general information. Listings may come from employer websites, administrators, or third-party feeds, and details can change or become outdated.",
            "Before applying, verify the role, eligibility, salary, deadline, and application instructions on the employer’s official website.",
        ],
    },
    {
        title: "No recruitment or placement guarantee",
        paragraphs: [
            "TheJobInfo is not an employer or recruitment agency. Employers manage applications and make all hiring decisions; we cannot guarantee an interview, job offer, or employment outcome.",
            "We do not charge candidates to browse job listings. Be cautious of anyone asking for money in exchange for a guaranteed job or interview.",
        ],
    },
    {
        title: "Content and external links",
        paragraphs: [
            "Some summaries or learning resources may be AI-assisted and are provided as general guidance, not as employer-approved requirements. Check important information against the original source.",
            "Links to employer, partner, or other third-party websites are provided for convenience. TheJobInfo does not control those sites, their content, or their privacy practices.",
        ],
    },
    {
        title: "Advertising and affiliate links",
        paragraphs: [
            <>The site may display third-party advertisements or use affiliate links. These do not guarantee an endorsement, job opportunity, or outcome. See our <Link to="/affiliate-disclosure">Affiliate Disclosure</Link> for details.</>,
        ],
    },
    {
        title: "Use of the site",
        paragraphs: [
            `We aim to keep information useful and current, but provide the site and its content without a guarantee that every listing is complete, accurate, or available. To report an issue, contact us at ${siteConfig.email}. Nothing in this notice limits rights that cannot be excluded under applicable law.`,
        ],
    },
];

export default function Disclaimer() {
    return (
        <LegalInfoPage
            title="Disclaimer"
            eyebrow="Important information"
            description="Please verify job details with the employer before applying."
            Icon={AlertTriangle}
            sections={sections}
            contactHeading="Spotted an issue?"
            contactDescription="Let us know about inaccurate, expired, or suspicious information."
        />
    );
}
