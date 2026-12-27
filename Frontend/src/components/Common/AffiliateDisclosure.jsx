import { BadgePercent } from "lucide-react";
import { Link } from "react-router-dom";
import LegalInfoPage from "./LegalInfoPage";

const sections = [
    {
        title: "Affiliate links",
        paragraphs: [
            "Some links on TheJobInfo may be affiliate or referral links. If you follow one and make a purchase or sign up, we may receive a commission where the program provides for it. This does not add a charge from TheJobInfo; the third party’s own pricing and terms still apply.",
            "When affiliate links are used, we aim to make that clear near the relevant link or content. Not every external link is an affiliate link.",
        ],
    },
    {
        title: "Advertising",
        paragraphs: [
            <>The site may also display third-party advertisements. Ad placements are separate from affiliate links, and advertising partners may use their own technologies and privacy practices. See our <Link to="/privacy-policy">Privacy Policy</Link> for more information.</>,
        ],
    },
    {
        title: "Our commitment to readers",
        paragraphs: [
            "Affiliate relationships do not guarantee that a job listing is current, that a product or service is suitable for you, or that you will get a particular result. Review the provider’s details and terms before taking action. TheJobInfo does not accept payment to guarantee employment or interviews.",
        ],
    },
];

export default function AffiliateDisclosure() {
    return (
        <LegalInfoPage
            title="Affiliate Disclosure"
            eyebrow="How this site is supported"
            description="A clear note about affiliate links and advertising on TheJobInfo."
            Icon={BadgePercent}
            sections={sections}
            contactHeading="Questions about a link?"
            contactDescription="Contact us if you need clarification about a link or disclosure."
        />
    );
}
