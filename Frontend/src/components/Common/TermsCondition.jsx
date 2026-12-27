import { FileText } from "lucide-react";
import { Link } from "react-router-dom";
import LegalInfoPage from "./LegalInfoPage";

const sections = [
    {
        title: "Using TheJobInfo",
        paragraphs: [
            "By using this site, you agree to these Terms of Use. If you do not agree, please stop using the site. Google sign-in may be required for access, depending on the site’s current settings.",
        ],
    },
    {
        title: "Job listings and applications",
        paragraphs: [
            "Listings and career resources are provided for general information. Details can change; check the employer’s current posting before applying. Employers manage applications and hiring decisions. TheJobInfo is not a recruitment agency and does not guarantee a job or interview.",
        ],
    },
    {
        title: "Accounts and acceptable use",
        paragraphs: [
            "Synced activity, job alerts, and learning progress require Google sign-in. When sign-in is optional, signed-out saved jobs may be stored in your browser. Keep your account secure and do not use the site to disrupt services, access data without permission, distribute harmful code, or commit fraud.",
        ],
    },
    {
        title: "External links and promotions",
        paragraphs: [
            <>Application links may take you to employer or third-party sites. Their content, terms, and privacy practices are their own. TheJobInfo may display advertising or affiliate links; these do not guarantee an endorsement or employment outcome. See our <Link to="/affiliate-disclosure">Affiliate Disclosure</Link>.</>,
        ],
    },
    {
        title: "Content and responsibility",
        paragraphs: [
            "TheJobInfo’s original branding, guides, and site materials may not be copied or redistributed in bulk without permission. We work to keep information useful, but provide the site as available and cannot guarantee that every listing is complete, accurate, or current. To the extent permitted by law, we are not responsible for decisions or losses resulting from reliance on site information.",
        ],
    },
    {
        title: "Changes and questions",
        paragraphs: [
            "We may update these terms as the site changes. Continued use after an update means you accept the revised terms. These terms are governed by the laws of India, subject to applicable law. For questions, contact us using the email below.",
        ],
    },
];

export default function TermsAndConditions() {
    return (
        <LegalInfoPage
            title="Terms of Use"
            eyebrow="Using TheJobInfo"
            description="The key terms for browsing job listings and using our career resources."
            Icon={FileText}
            sections={sections}
            contactHeading="Questions about these terms?"
            contactDescription="Contact us if you need clarification."
        />
    );
}
