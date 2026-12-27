

import Navbar from '../Navbar';
import Footer from '../Footer';
import {
    Shield, Eye, Lock, Database, Cookie, Mail,
    RefreshCw, UserCheck, ExternalLink, Send
} from 'lucide-react';
import { siteConfig } from '../../siteConfig';
import './PublicInfoPages.css';

const PrivacyPolicy = () => {
    const lastUpdated = siteConfig.policyUpdated;

    const sections = [
        {
            icon: Database,
            color: 'from-sky-500 to-blue-600',
            title: '1. Information We Collect',
            content: [
                {
                    subtitle: 'Google Account Information',
                    text: 'To use the website, you sign in with Google. We receive and store your Google account identifier, name, email address, and profile photo URL to create and maintain your account.'
                },
                {
                    subtitle: 'Account Activity',
                    text: 'When you are signed in, we store saved jobs, application statuses, job-alert preferences, completed cheat sheets, and roadmap checklist progress in your account so they are available across devices. When you are signed out, saved jobs and their application statuses are stored in your browser’s local storage on that device. Theme preference remains on your device.'
                },
                {
                    subtitle: 'Information You Provide',
                    text: 'If you submit the contact form, we receive the name, email address, optional phone number, and message you provide.'
                },
                {
                    subtitle: 'Usage Information',
                    text: 'Our hosting provider may process standard request and device information, such as IP address and browser details, to deliver and protect the website.'
                },
                {
                    subtitle: 'Device & Technical Data',
                    text: 'We may collect your browser type, operating system, IP address, and device identifiers to ensure our platform functions correctly across all devices.'
                },
            ],
        },
        {
            icon: Eye,
            color: 'from-blue-500 to-teal-600',
            title: '2. How We Use Your Information',
            content: [
                {
                    subtitle: 'To Provide & Improve Services',
                    text: 'We use Google account information to authenticate you and display your profile. We use saved jobs, alert preferences, and learning progress to provide and sync your account features. Submitted contact details are used to respond to messages.'
                },
                {
                    subtitle: 'To Communicate With You',
                    text: 'Job-alert preferences are saved to your account, but currently do not send email or Telegram notifications. You can contact us to request deletion of your account data.'
                },
                {
                    subtitle: 'For Analytics',
                    text: 'We do not claim to use analytics unless an analytics service is enabled and disclosed here.'
                },
            ],
        },
        {
            icon: UserCheck,
            color: 'from-emerald-500 to-teal-600',
            title: '3. How We Share Your Information',
            content: [
                {
                    subtitle: 'We Do Not Sell Your Data',
                    text: 'We do not sell, rent, or trade your personal information to third parties for their marketing purposes. Your data is not a product.'
                },
                {
                    subtitle: 'Service Providers',
                    text: 'Google processes sign-in requests under its own privacy terms. Hosting and database providers may process account and activity information as needed to operate the site. Authorized administrators can view accounts and deactivate or permanently remove an account and its stored activity. Employer application pages have their own privacy practices.'
                },
                {
                    subtitle: 'Legal Requirements',
                    text: 'We may disclose your information if required by law, court order, or governmental authority, or to protect the rights and safety of our users.'
                },
            ],
        },
        {
            icon: Cookie,
            color: 'from-teal-500 to-cyan-600',
            title: '4. Cookies & Tracking',
            content: [
                {
                    subtitle: 'What Are Cookies',
                    text: 'The site uses an HTTP-only session cookie to keep you signed in. Theme and consent preferences are stored locally on your device. Signing in is required to use the website.'
                },
                {
                    subtitle: 'Types of Cookies We Use',
                    text: 'The Monetag MultiTag script is installed sitewide and may display ads regardless of whether you accept or dismiss the cookie notice. Monetag and its partners may use cookies or similar technologies and process device or connection information for ad delivery, measurement, or personalization under their own policies and applicable law. Google AdSense placements are disabled by default; if enabled, they load only when the advertising preference is accepted.'
                },
                {
                    subtitle: 'Managing Cookies',
                    text: 'You can manage cookies in your browser. You can also review Google ad personalization settings and opt out of personalized advertising through Google Ads Settings and industry opt-out tools.'
                },
            ],
        },
        {
            icon: Lock,
            color: 'from-teal-500 to-cyan-600',
            title: '5. Data Security',
            content: [
                {
                    subtitle: 'Our Security Measures',
                    text: 'We use reasonable technical and organizational safeguards. No internet transmission or storage method can be guaranteed completely secure.'
                },
                {
                    subtitle: 'No Guarantee',
                    text: 'While we take data security seriously, no method of transmission over the internet is 100% secure. We commit to promptly addressing any breaches.'
                },
            ],
        },
        {
            icon: RefreshCw,
            color: 'from-teal-500 to-cyan-600',
            title: '6. Your Rights',
            content: [
                {
                    subtitle: 'Access & Correction',
                    text: 'You have the right to access the personal information we hold about you and request corrections if any information is inaccurate.'
                },
                {
                    subtitle: 'Deletion',
                    text: `You can request deletion of your account and its saved activity, or of contact messages, by emailing ${siteConfig.email}. We will verify and process requests as required by law.`
                },
                {
                    subtitle: 'Data Portability',
                    text: 'You may request a copy of your personal data in a structured, machine-readable format.'
                },
            ],
        },
        {
            icon: Shield,
            color: 'from-emerald-500 to-cyan-600',
            title: "7. Children's Privacy",
            content: [
                {
                    subtitle: 'Age Requirement',
                    text: 'Our platform is intended for users aged 13 and above. We do not knowingly collect personal information from children under 13. If we become aware that we have collected such data, we will delete it promptly.'
                },
            ],
        },
        {
            icon: RefreshCw,
            color: 'from-gray-500 to-gray-600',
            title: '8. Changes to This Policy',
            content: [
                {
                    subtitle: 'Policy Updates',
                    text: 'We may update this Privacy Policy from time to time. When we do, we will revise the "Last updated" date at the top. Continued use of the platform after changes are posted constitutes your acceptance of the updated policy.'
                },
            ],
        },
    ];

    const navItems = ['Information', 'Usage', 'Sharing', 'Cookies', 'Security', 'Your Rights', 'Children', 'Updates'];

    return (
        <>
            <Navbar />
            <main className="public-page policy-page">
                <header className="public-page__hero policy-page__hero page-hero-enter">
                    <div className="public-page__hero-inner policy-page__hero-inner">
                        <span className="public-page__eyebrow"><Shield size={14} /> Privacy & data</span>
                        <h1>Your privacy <em>matters</em></h1>
                        <p>Last updated: {lastUpdated}</p>
                    </div>
                </header>

                <div className="public-page__container public-page__body policy-page__body">
                    <aside className="public-page__card policy-toc">
                        <p className="policy-toc__label">On this page</p>
                        <nav aria-label="Privacy policy sections">
                            {navItems.map((item, i) => (
                                <a key={item} href={`#section-${i}`}>{item}</a>
                            ))}
                        </nav>
                    </aside>

                    <div className="policy-page__sections">
                        {sections.map((section, i) => {
                            return (
                                <section key={section.title} id={`section-${i}`} className="public-page__card policy-card">
                                    <span className="policy-card__number">{String(i + 1).padStart(2, '0')}</span>
                                    <div className="policy-card__content">
                                        <h2>{section.title.replace(/^\d+\.\s*/, '')}</h2>
                                        <p className="policy-card__summary">{section.content.map(({ subtitle }) => subtitle).join(' · ')}</p>
                                        <details className="policy-card__details">
                                            <summary>Read full section</summary>
                                            <div className="policy-card__blocks">
                                                {section.content.map((block) => (
                                                    <div className="policy-card__block" key={block.subtitle}>
                                                        <h3>{block.subtitle}</h3>
                                                        <p>{block.text}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        </details>
                                    </div>
                                </section>
                            );
                        })}

                        <section className="public-page__card policy-card" id="third-party-advertising">
                            <span className="policy-card__number"><ExternalLink size={15} /></span>
                            <div className="policy-card__content">
                                <h2>Third-party advertising</h2>
                                <p>The Monetag MultiTag script is installed sitewide and may display ads whether or not you accept the cookie notice. Monetag and its partners may use cookies or similar technologies and process device or connection information for ad delivery, measurement, and personalization. Google AdSense placements remain disabled by default and, if enabled, follow the advertising preference described above. Third-party providers process information under their own policies and applicable law.</p>
                                <p>
                                    You can opt out of personalized advertising through{' '}
                                    <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer">Google Ads Settings</a>
                                    {' '}or the{' '}
                                    <a href="https://www.networkadvertising.org/choices/" target="_blank" rel="noopener noreferrer">NAI opt-out page</a>.
                                </p>
                            </div>
                        </section>

                        <section className="policy-cta">
                            <h2>Questions about this policy?</h2>
                            <p>Reach us any time and we will reply within one to two working days.</p>
                            <div className="policy-cta__actions">
                                <a className="public-page__button" href={`mailto:${siteConfig.email}`}><Mail size={15} />{siteConfig.email}</a>
                                {siteConfig.telegram && <a className="public-page__button" href={siteConfig.telegram} target="_blank" rel="noopener noreferrer"><Send size={15} />Telegram</a>}
                            </div>
                        </section>
                    </div>
                </div>
            </main>
            <Footer />
        </>
    );
};

export default PrivacyPolicy;
