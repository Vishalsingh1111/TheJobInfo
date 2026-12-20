
import Navbar from '../Navbar';
import Footer from '../Footer';
import {
    FileText, UserCheck, ShieldAlert, Copyright, Ban,
    AlertTriangle, Scale, Mail, RefreshCw, Globe,
    Send, CheckCircle
} from 'lucide-react';
import { siteConfig } from '../../siteConfig';
import './PublicInfoPages.css';

const TermsAndConditions = () => {
    const lastUpdated = siteConfig.policyUpdated;

    const sections = [
        {
            icon: UserCheck,
            color: 'from-blue-500 to-teal-600',
            title: '1. Acceptance of Terms',
            content: `By accessing or using our platform, you agree to be bound by these Terms and Conditions. If you do not agree with any part of these terms, you must not use our platform. These terms apply to all visitors, registered users, and anyone who accesses or uses our services.`
        },
        {
            icon: Globe,
            color: 'from-sky-500 to-blue-600',
            title: '2. About the Platform',
            content: `TheJobInfo publishes job information and career guidance. Listings may come from administrators or third-party feeds. Application links take visitors to employer or third-party websites.`
        },
        {
            icon: UserCheck,
            color: 'from-emerald-500 to-teal-600',
            title: '3. User Accounts & Registration',
            content: `Visitors do not need an account to browse public listings. Contact and newsletter forms are subject to the Privacy Policy.`
        },
        {
            icon: Copyright,
            color: 'from-teal-500 to-cyan-600',
            title: '4. Intellectual Property',
            content: `All content on our platform — including text, graphics, logos, icons, job listings, and articles — is protected by applicable copyright laws. You may not reproduce, distribute, modify, or create derivative works of our content without prior written permission.`
        },
        {
            icon: Ban,
            color: 'from-teal-600 to-cyan-600',
            title: '5. Prohibited Conduct',
            content: `You agree not to:\n• Scrape or reproduce our content in bulk without permission\n• Attempt to reverse-engineer, hack, or disrupt our platform\n• Upload malicious code, viruses, or harmful software\n• Use our platform for spam, phishing, or fraudulent activities\n• Post offensive, abusive, or discriminatory content\n• Impersonate other users or our staff\n• Use the platform in any way that violates applicable laws`
        },
        {
            icon: FileText,
            color: 'from-sky-500 to-blue-600',
            title: '6. Job Listings & Third-Party Links',
            content: `We curate and display off-campus job listings and internship opportunities for informational purposes only. We do not guarantee the accuracy, completeness, or timeliness of any job listing. We are not a recruitment agency and are not responsible for the hiring decisions of any company. Our platform may contain links to external websites — we are not responsible for their content or practices.`
        },
        {
            icon: AlertTriangle,
            color: 'from-blue-500 to-sky-600',
            title: '7. Disclaimer of Warranties',
            content: `Our platform is provided on an "as is" and "as available" basis without any warranties of any kind, either express or implied. We do not warrant that the platform will be error-free, uninterrupted, or free from viruses. We do not guarantee that any content will result in job placement or any specific outcome.`
        },
        {
            icon: ShieldAlert,
            color: 'from-teal-500 to-cyan-600',
            title: '8. Limitation of Liability',
            content: `To the fullest extent permitted by law, we and our team shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising out of your use or inability to use the platform, including loss of data, loss of profits, or reliance on any content provided.`
        },
        {
            icon: Scale,
            color: 'from-cyan-500 to-teal-600',
            title: '9. Governing Law',
            content: `These Terms shall be governed by and construed in accordance with the laws of India. Any disputes arising from these terms or your use of our platform shall be subject to the exclusive jurisdiction of the courts located in India.`
        },
        {
            icon: RefreshCw,
            color: 'from-gray-500 to-gray-600',
            title: '10. Changes to These Terms',
            content: `We reserve the right to modify these Terms at any time. When we make changes, we will update the "Last updated" date. Your continued use of the platform after any changes constitutes your acceptance of the revised terms.`
        },
        {
            icon: Ban,
            color: 'from-blue-600 to-teal-600',
            title: '11. Termination',
            content: `We reserve the right to suspend or terminate your access at our sole discretion, without notice, for conduct that violates these Terms, is harmful to other users, or is otherwise objectionable. Upon termination, your right to use the platform ceases immediately.`
        },
    ];

    const highlights = [
        { text: 'Free to use — no hidden fees' },
        { text: 'Job listings for informational purposes only' },
        { text: 'We never sell your personal data' },
        { text: 'Content is protected by copyright' },
    ];

    return (
        <>
            <Navbar />
            <main className="public-page policy-page">
                <header className="public-page__hero policy-page__hero page-hero-enter">
                    <div className="public-page__hero-inner policy-page__hero-inner">
                        <span className="public-page__eyebrow"><FileText size={14} /> Platform guidelines</span>
                        <h1>Terms of <em>use</em></h1>
                        <p>Last updated: {lastUpdated}</p>
                    </div>
                </header>

                <div className="public-page__container public-page__body policy-page__body">
                    <aside className="public-page__card policy-toc">
                        <p className="policy-toc__label">On this page</p>
                        <nav aria-label="Terms sections">
                            <a href="#terms-glance">At a glance</a>
                            {sections.map((section, i) => (
                                <a key={section.title} href={`#terms-section-${i}`}>{section.title.replace(/^\d+\.\s*/, '')}</a>
                            ))}
                            <a href="#terms-advertising">Advertising</a>
                        </nav>
                    </aside>

                    <div className="policy-page__sections">
                        <section id="terms-glance" className="public-page__card policy-card policy-card--glance">
                            <span className="policy-card__number">✓</span>
                            <div className="policy-card__content">
                                <h2>At a glance</h2>
                                <div className="policy-card__highlights">
                                {highlights.map((highlight) => (
                                    <div key={highlight.text} className="policy-card__highlight">
                                        <CheckCircle size={14} />{highlight.text}
                                    </div>
                                ))}
                                </div>
                            </div>
                        </section>

                        {sections.map((section, i) => {
                            return (
                                <section key={section.title} id={`terms-section-${i}`} className="public-page__card policy-card">
                                    <span className="policy-card__number">{String(i + 1).padStart(2, '0')}</span>
                                    <div className="policy-card__content">
                                        <h2>{section.title.replace(/^\d+\.\s*/, '')}</h2>
                                        <p className="policy-card__summary">{section.content}</p>
                                        <details className="policy-card__details">
                                            <summary>Read full section</summary>
                                            <p>{section.content}</p>
                                        </details>
                                    </div>
                                </section>
                            );
                        })}

                        <section id="terms-advertising" className="public-page__card policy-card">
                            <span className="policy-card__number"><AlertTriangle size={15} /></span>
                            <div className="policy-card__content">
                                <h2>Advertising & Monetization</h2>
                                <p>Our platform may display advertisements served by Google AdSense and other trusted ad networks. By using our platform, you acknowledge that such ads may appear. All job listings, sponsored content, or promotional materials are clearly distinguished from editorial content. We may earn revenue from ad impressions and clicks, which helps us keep the platform free for all users.</p>
                            </div>
                        </section>

                        <section className="policy-cta">
                            <h2>Questions about these terms?</h2>
                            <p>Reach out if you have questions or concerns about these Terms and Conditions.</p>
                            <div className="policy-cta__actions">
                                <a className="public-page__button" href={`mailto:${siteConfig.email}`}><Mail size={15} />{siteConfig.email}</a>
                                {siteConfig.telegram && <a className="public-page__button" href={siteConfig.telegram} target="_blank" rel="noopener noreferrer"><Send size={15} />Telegram Community</a>}
                            </div>
                        </section>
                    </div>
                </div>
            </main>
            <Footer />
        </>
    );
};

export default TermsAndConditions;
