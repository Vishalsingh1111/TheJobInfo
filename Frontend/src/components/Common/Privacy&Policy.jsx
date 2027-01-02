import { Shield } from "lucide-react";
import LegalInfoPage from "./LegalInfoPage";
import { siteConfig } from "../../siteConfig";

const sections = [
    {
        title: "Information we collect",
        paragraphs: [
            "If you sign in with Google, we receive your account identifier, name, email address, and profile photo. If you contact us or subscribe to the newsletter, we receive the details you submit. Our hosting provider may also process basic request and device information needed to operate and protect the site.",
        ],
    },
    {
        title: "Saved activity and device storage",
        paragraphs: [
            "When you are signed in, saved jobs, application statuses, job-alert preferences, completed cheat sheets, and roadmap progress are stored with your account so they can sync across devices. When you are signed out, saved jobs and their statuses are stored in your browser’s local storage on that device. Job alerts and learning progress require an account.",
            "The site also uses a session cookie for sign-in and local storage for preferences such as theme and cookie choices.",
        ],
    },
    {
        title: "How information is used and shared",
        paragraphs: [
            "We use submitted information to provide account features, maintain the site, and respond to messages. We do not sell or rent your personal information. Google, hosting and database providers, and authorized administrators may process or access information as needed to operate the services.",
        ],
    },
    {
        title: "Advertising and external websites",
        paragraphs: [
            "The site loads Adsterra advertising code and opens a sponsored external link in a separate tab on the first Apply Now click in each five-hour period per browser. Advertising providers and their partners may use cookies or similar technologies and process device or connection information under their own privacy policies. You can manage cookies in your browser and review the choices offered by advertising providers.",
            "Job application links lead to external websites. Those sites have their own privacy practices; review them before sharing personal information.",
        ],
    },
    {
        title: "Your choices and data requests",
        paragraphs: [
            <>You can remove locally saved jobs by clearing this site’s browser storage. To request access to, correction of, or deletion of account or contact information, email us at <a href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a>. We may need to verify your request.</>,
        ],
    },
    {
        title: "Changes and questions",
        paragraphs: [
            "We may update this policy as the site changes. The date above shows when it was last revised. For privacy questions, contact us using the email address below.",
        ],
    },
];

export default function PrivacyPolicy() {
    return (
        <LegalInfoPage
            title="Privacy Policy"
            eyebrow="Privacy & data"
            description="A short guide to the information TheJobInfo uses and the choices available to you."
            Icon={Shield}
            sections={sections}
            contactHeading="Questions about your privacy?"
            contactDescription="Contact us about your information or a privacy request."
        />
    );
}
