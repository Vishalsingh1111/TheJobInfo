import { ClipboardCheck } from "lucide-react";
import { Link } from "react-router-dom";
import LegalInfoPage from "./LegalInfoPage";

const sections = [
    {
        title: "Job listings",
        paragraphs: [
            "Listings may be added by an administrator or imported from a third-party source. We aim to present useful details, but roles and requirements can change. The employer’s current posting is the authoritative source.",
        ],
    },
    {
        title: "Career resources",
        paragraphs: [
            "Interview guides, cheat sheets, and roadmaps are general learning resources, not employer-approved requirements. Some summaries or learning material may be AI-assisted; confirm important facts with the original source.",
        ],
    },
    {
        title: "Corrections",
        paragraphs: [
            <>Report inaccurate, expired, or suspicious information through our <Link to="/Contact">contact page</Link>. Include the page or listing link so we can review it.</>,
        ],
    },
    {
        title: "Advertising and independence",
        paragraphs: [
            <>Advertising or affiliate links may support the site, but do not guarantee a listing, endorsement, or hiring outcome. See our <Link to="/affiliate-disclosure">Affiliate Disclosure</Link>.</>,
        ],
    },
];

export default function EditorialPolicy() {
    return (
        <LegalInfoPage
            title="Editorial Policy"
            eyebrow="Our publishing standards"
            description="How we share job information, maintain resources, and handle corrections."
            Icon={ClipboardCheck}
            sections={sections}
            contactHeading="Need a correction?"
            contactDescription="Send us a listing or resource to review."
        />
    );
}
