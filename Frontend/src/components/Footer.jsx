import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
    ArrowUp,
    ChevronRight,
    Globe2,
    Heart,
    Mail,
    Send,
} from 'lucide-react';
import { FaFacebookF, FaInstagram, FaTelegramPlane, FaYoutube } from 'react-icons/fa';
import { baseUrl } from '../Baseurl';
import { siteConfig } from '../siteConfig';

const jobLinks = [
    ['Trending Jobs', '/Job-Portal'],
    ['Job for fresher', '/Fresher-Jobs'],
    ['Job for Experienced', '/Experienced-Jobs'],
    ['Internship', '/Internships'],
];

const resourceLinks = [
    ['Roadmaps', '/learn/roadmaps'],
    ['Cheat Sheets', '/cheatsheet'],
];

const companyLinks = [
    ['About Us', '/About'],
    ['Contact', '/Contact'],
    ['Terms of Use', '/terms'],
    ['Editorial Policy', '/Editorial-Policy'],
    ['Privacy Policy', '/privacy-policy'],
    ['Disclaimer', '/disclaimer'],
    ['Affiliate Disclosure', '/affiliate-disclosure'],
];

function Footer() {
    const [showScrollTop, setShowScrollTop] = useState(false);
    const [newsletterEmail, setNewsletterEmail] = useState('');
    const [newsletterStatus, setNewsletterStatus] = useState(null);
    const [subscriberCount, setSubscriberCount] = useState(null);
    const [subscriberCountError, setSubscriberCountError] = useState(false);

    useEffect(() => {
        const onScroll = () => setShowScrollTop(window.scrollY > 450);
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    useEffect(() => {
        let isMounted = true;

        axios.get(`${baseUrl}/newslatter/count`)
            .then(({ data }) => {
                const count = Number(data?.count);
                if (!Number.isSafeInteger(count) || count < 0) {
                    throw new Error('The newsletter subscriber count response was invalid.');
                }
                if (isMounted) setSubscriberCount(count);
            })
            .catch((error) => {
                if (!isMounted) return;
                console.error('Could not load newsletter subscriber count:', error);
                setSubscriberCountError(true);
            });

        return () => {
            isMounted = false;
        };
    }, []);

    const handleNewsletterSubmit = async (event) => {
        event.preventDefault();
        setNewsletterStatus(null);

        try {
            const { data } = await axios.post(`${baseUrl}/newslatter/subscribe`, {
                email: newsletterEmail.trim(),
            });
            setNewsletterStatus({
                type: 'success',
                message: data?.message || 'Thanks for subscribing!',
            });
            setNewsletterEmail('');
            setSubscriberCount((count) => (count === null ? count : count + 1));
        } catch (error) {
            setNewsletterStatus({
                type: 'error',
                message: error.response?.data?.message || 'Unable to subscribe right now. Please try again.',
            });
        }
    };

    const socialLinks = [
        { label: 'Telegram', href: siteConfig.telegram, Icon: FaTelegramPlane },
        { label: 'Instagram', href: siteConfig.instagram, Icon: FaInstagram },
        { label: 'Facebook', href: siteConfig.facebook, Icon: FaFacebookF },
        { label: 'YouTube', href: siteConfig.youtube, Icon: FaYoutube },
    ].filter(({ href, label }) => href || label === 'YouTube');

    const formattedSubscriberCount = subscriberCount === null
        ? (subscriberCountError ? 'Unavailable' : '—')
        : subscriberCount >= 10000
            ? `${Math.floor(subscriberCount / 1000)}K+`
            : subscriberCount.toLocaleString();

    return (
        <>
            {showScrollTop && (
                <button
                    type="button"
                    onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                    aria-label="Scroll to top"
                    className="site-footer__scroll-top"
                >
                    <ArrowUp aria-hidden="true" />
                </button>
            )}
            <footer className="site-footer">
                <div className="site-footer__inner">
                    <div className="site-footer__main">
                        <div className="site-footer__brand">
                            <Link to="/" className="site-footer__wordmark">THEJOBINFO</Link>
                            <p className="site-footer__description">
                                Find job listings, keep track of roles, and build skills with practical career resources.
                            </p>
                            <a className="site-footer__email" href={`mailto:${siteConfig.email}`}>
                                <span className="site-footer__contact-icon"><Mail aria-hidden="true" /></span>
                                <strong>{siteConfig.email}</strong>
                            </a>
                            <a className="site-footer__website" href={siteConfig.url} target="_blank" rel="noopener noreferrer">
                                <span className="site-footer__contact-icon"><Globe2 aria-hidden="true" /></span>
                                <span>{siteConfig.url.replace(/^https?:\/\//, '')}</span>
                            </a>
                        </div>

                        <nav className="site-footer__nav" aria-label="Services">
                            <h2 className="site-footer__heading">Services</h2>
                            <ul>
                                {jobLinks.map(([label, href]) => (
                                    <li key={href}>
                                        <Link to={href}><ChevronRight aria-hidden="true" />{label}</Link>
                                    </li>
                                ))}
                            </ul>
                        </nav>

                        <nav className="site-footer__nav" aria-label="Company">
                            <h2 className="site-footer__heading">Company</h2>
                            <ul>
                                {companyLinks.map(([label, href]) => (
                                    <li key={href}>
                                        <Link to={href}><ChevronRight aria-hidden="true" />{label}</Link>
                                    </li>
                                ))}
                            </ul>
                        </nav>

                        <nav className="site-footer__nav" aria-label="Resources">
                            <h2 className="site-footer__heading">Resources</h2>
                            <ul>
                                {resourceLinks.map(([label, href]) => (
                                    <li key={href}>
                                        <Link to={href}><ChevronRight aria-hidden="true" />{label}</Link>
                                    </li>
                                ))}
                            </ul>
                        </nav>

                        <section className="site-footer__newsletter" aria-labelledby="site-footer-newsletter-title">
                            <h2 className="site-footer__heading" id="site-footer-newsletter-title">Newsletter</h2>
                            <p>Subscribe to get the latest updates, coding tips, and interview preparation resources.</p>
                            <form onSubmit={handleNewsletterSubmit}>
                                <label className="site-footer__email-field">
                                    <Mail aria-hidden="true" />
                                    <input
                                        type="email"
                                        name="email"
                                        autoComplete="email"
                                        maxLength={254}
                                        placeholder="Enter your email"
                                        aria-label="Email address"
                                        required
                                        value={newsletterEmail}
                                        onChange={(event) => setNewsletterEmail(event.target.value)}
                                    />
                                </label>
                                <div className="site-footer__newsletter-actions">
                                    <button type="submit">
                                        Subscribe <Send aria-hidden="true" />
                                    </button>
                                    <div
                                        className="site-footer__subscriber-count"
                                        title={subscriberCountError ? 'Subscriber count is currently unavailable.' : undefined}
                                    >
                                        <strong>{formattedSubscriberCount}</strong>
                                        <small>SUBSCRIBERS</small>
                                    </div>
                                </div>
                            </form>
                            {newsletterStatus && (
                                <p
                                    className={`site-footer__newsletter-feedback site-footer__newsletter-feedback--${newsletterStatus.type}`}
                                    role={newsletterStatus.type === 'error' ? 'alert' : 'status'}
                                >
                                    {newsletterStatus.message}
                                </p>
                            )}
                        </section>


                    </div>

                    <div className="site-footer__bottom">
                        <div className="site-footer__bottom-main">
                            <div className="site-footer__legal">
                                <p>© {new Date().getFullYear()} THEJOBINFO All rights reserved.</p>
                                <p>Made with <Heart aria-label="love" /> for aspiring developers</p>
                            </div>
                            <div className="site-footer__follow">
                                <span>Follow us:</span>
                                <div className="site-footer__socials">
                                    {socialLinks.map(({ label, href, Icon }) => (
                                        href
                                            ? (
                                                <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
                                                    <Icon aria-hidden="true" />
                                                </a>
                                            )
                                            : (
                                                <span
                                                    key={label}
                                                    className="site-footer__social-unlinked"
                                                    title="YouTube channel link is not configured"
                                                    aria-label="YouTube logo; channel link not configured"
                                                >
                                                    <Icon aria-hidden="true" />
                                                </span>
                                            )
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="site-footer__trust">
                            <span>Job information and career guidance</span>
                            <span>No candidate application fees charged by this site</span>
                            <span>Listings can change; confirm with employers</span>
                            <span>Applications submitted on employer websites</span>
                        </div>
                    </div>
                </div>
            </footer>
        </>
    );
}

export default Footer;
