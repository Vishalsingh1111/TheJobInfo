import { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { ArrowUp, ChevronRight, Facebook, Globe, Instagram, Mail, Send, Youtube } from 'lucide-react';
import toast from 'react-hot-toast';
import { baseUrl } from '../Baseurl';
import { siteConfig } from '../siteConfig';

function Footer() {
    const [email, setEmail] = useState('');
    const [showScrollTop, setShowScrollTop] = useState(false);

    useEffect(() => {
        const onScroll = () => setShowScrollTop(window.scrollY > 450);
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const handleSubmit = async (event) => {
        event.preventDefault();
        try {
            const { data } = await axios.post(`${baseUrl}/newslatter/subscribe`, { email });
            toast.success(data.message || 'Thanks for subscribing!');
            setEmail('');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Subscription failed. Please try again.');
        }
    };

    const servicesLinks = [
        ['Trending Jobs', '/Job-Portal'],
        ['Job for fresher', '/Fresher-Jobs'],
        ['Job for Experienced', '/Experienced-Jobs'],
        ['Internship', '/Internships'],
        ['Interview Guide', '/interview-guides'],
    ];
    const informationLinks = [
        ['About Us', '/About'],
        ['Contact', '/Contact'],
        ['Terms of Use', '/terms'],
        ['Editorial Policy', '/Editorial-Policy'],
        ['Privacy Policy', '/privacy-policy'],
    ];

    return (
        <>
            {showScrollTop && (
                <button
                    type="button"
                    onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                    aria-label="Scroll to top"
                    className="fixed bottom-6 right-6 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-teal-600 text-white shadow-lg transition hover:-translate-y-1 hover:bg-teal-500"
                >
                    <ArrowUp className="h-5 w-5" />
                </button>
            )}
            <footer className="site-footer">
                <div className="site-footer__inner">
                    <div className="site-footer__main">
                        <div className="site-footer__brand">
                            <Link to="/" className="site-footer__wordmark">THEJOBINFO</Link>
                            <p className="site-footer__description">Your ultimate destination for interview preparation, coding practice, and career growth in tech.</p>
                            <a className="site-footer__email" href={`mailto:${siteConfig.email}`}>
                                <span className="site-footer__contact-icon"><Mail aria-hidden="true" /></span>
                                {siteConfig.email}
                            </a>
                            <a className="site-footer__website" href={siteConfig.url} target="_blank" rel="noopener noreferrer">
                                <span className="site-footer__contact-icon"><Globe aria-hidden="true" /></span>
                                {siteConfig.url.replace(/\/$/, '')}
                            </a>
                        </div>

                        <nav className="site-footer__nav" aria-label="Services">
                            <h2 className="site-footer__heading">Services</h2>
                            <ul>
                                {servicesLinks.map(([label, href]) => (
                                    <li key={href}>
                                        <Link to={href}><ChevronRight aria-hidden="true" />{label}</Link>
                                    </li>
                                ))}
                            </ul>
                        </nav>

                        <nav className="site-footer__nav" aria-label="Company">
                            <h2 className="site-footer__heading">Company</h2>
                            <ul>
                                {informationLinks.map(([label, href]) => (
                                    <li key={href}>
                                        <Link to={href}><ChevronRight aria-hidden="true" />{label}</Link>
                                    </li>
                                ))}
                            </ul>
                        </nav>

                        <section className="site-footer__newsletter" aria-labelledby="footer-newsletter-title">
                            <h2 id="footer-newsletter-title" className="site-footer__heading">Newsletter</h2>
                            <p>Subscribe to get the latest updates, coding tips, and interview preparation resources.</p>
                            <form onSubmit={handleSubmit}>
                                <label className="sr-only" htmlFor="footer-email">Your email address</label>
                                <div className="site-footer__email-field">
                                    <Mail aria-hidden="true" />
                                    <input
                                        id="footer-email"
                                        type="email"
                                        value={email}
                                        onChange={event => setEmail(event.target.value)}
                                        placeholder="Enter your email"
                                        autoComplete="email"
                                        required
                                    />
                                </div>
                                <div className="site-footer__newsletter-actions">
                                    <button type="submit">Subscribe <Send aria-hidden="true" /></button>
                                    <span className="site-footer__subscriber-count"><strong>10K+</strong><small>SUBSCRIBERS</small></span>
                                </div>
                            </form>
                        </section>
                    </div>

                    <div className="site-footer__bottom">
                        <div className="site-footer__bottom-main">
                            <div className="site-footer__legal">
                                <p>© 2026 THEJOBINFO All rights reserved.</p>
                                <p>Made with <span aria-label="love">♥</span> for aspiring developers</p>
                            </div>
                            <div className="site-footer__follow">
                                <span>Follow us:</span>
                                <div className="site-footer__socials" aria-label="Follow TheJobInfo">
                                    <a href="https://t.me/dcoder75" target="_blank" rel="noopener noreferrer" aria-label="Telegram">
                                        <Send aria-hidden="true" />
                                    </a>
                                    <a href="https://www.instagram.com/the.jobinfo/" target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                                        <Instagram aria-hidden="true" />
                                    </a>
                                    <a href="https://www.facebook.com/profile.php?id=61585880087988" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                                        <Facebook aria-hidden="true" />
                                    </a>
                                    <a href="https://www.youtube.com/@d-coder1898" target="_blank" rel="noopener noreferrer" aria-label="YouTube">
                                        <Youtube aria-hidden="true" />
                                    </a>
                                </div>
                            </div>
                        </div>
                        <div className="site-footer__trust" aria-label="Our commitments">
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
