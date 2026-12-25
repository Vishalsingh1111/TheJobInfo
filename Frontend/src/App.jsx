
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Routes, Route, Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { Toaster } from 'react-hot-toast';
import { useSeo } from './hooks/useSeo';
import { baseUrl } from './Baseurl';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ConsentNotice from './components/ConsentNotice';
import GoogleAuthGate from './components/GoogleAuthGate';
import refreshCurrentPage from './components/Common/refreshCurrentPage';
import './components/Common/PublicInfoPages.css';

const Home = lazy(() => import('../src/Home/Home'));
const About = lazy(() => import('./components/Common/Whatweoffer'));
const Contact = lazy(() => import('./Contacts/Contact'));
const Pagenotfound = lazy(() => import('./components/Common/Pagenotfound'));
const Techblog = lazy(() => import('./components/Jobs/Jobblog'));
const BlogDetail = lazy(() => import('./components/Jobs/Jobsdetail'));
const Contactform = lazy(() => import('./Contacts/Contactform'));
const PrivacyPolicy = lazy(() => import('./components/Common/Privacy&Policy'));
const TermsAndConditions = lazy(() => import('./components/Common/TermsCondition'));
const BlogPage = lazy(() => import('./components/Blogs/BlogPage'));
const BlogDetails = lazy(() => import('./components/Blogs/BlogDetail'));
const Technicalblog = lazy(() => import('./Content/Technicalblog'));
const CityJobsPage = lazy(() => import('./components/Jobs/CityJobsPage'));
const FresherJobs = lazy(() => import('./components/Jobs/Fresherjob'));
const ExperiencedJobs = lazy(() => import('./components/Jobs/Experiencedjob'));
const InternshipJobs = lazy(() => import('./components/Jobs/Internship'));
const LearnPage = lazy(() => import('./Learn/LearnPage'));
const SavedJobs = lazy(() => import('./components/Jobs/SavedJobs'));
const ProfilePage = lazy(() => import('./components/User/ProfilePage'));
function SeoRoute({ children, ...metadata }) {
  useSeo(metadata);
  return children;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}

function SamePageRefreshHandler() {
  const { pathname } = useLocation();

  useEffect(() => {
    const handleClick = (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      const anchor = target instanceof Element ? target.closest('a[href]') : null;
      if (!anchor || anchor.target && anchor.target !== '_self' || anchor.hasAttribute('download')) return;

      const destination = new URL(anchor.href, window.location.href);
      const currentPath = pathname.replace(/\/+$/, '').toLowerCase() || '/';
      const destinationPath = destination.pathname.replace(/\/+$/, '').toLowerCase() || '/';
      if (destination.origin !== window.location.origin || destinationPath !== currentPath) return;
      if (destination.hash && destination.hash !== window.location.hash) return;

      event.preventDefault();
      refreshCurrentPage();
    };

    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, [pathname]);

  return null;
}

function ResetJobPageFilters() {
  const { pathname } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const previousPathname = useRef(null);

  useEffect(() => {
    const pathChanged = previousPathname.current !== pathname;
    previousPathname.current = pathname;
    if (!pathChanged) return;

    const jobListingPaths = ['/job-portal', '/fresher-jobs', '/experienced-jobs', '/internships'];
    if (!jobListingPaths.includes(pathname.replace(/\/+$/, '').toLowerCase())) return;

    const next = new URLSearchParams(searchParams);
    ['q', 'category', 'type', 'location', 'salary', 'experience', 'sort'].forEach((key) => next.delete(key));
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
  }, [pathname, searchParams, setSearchParams]);

  return null;
}

function EditorialPolicy() {
  const editorialStandards = [
    { title: "What we publish", text: "TheJobInfo publishes job listings and career guidance to help readers evaluate opportunities. We are not a recruiter and do not make hiring decisions." },
    { title: "Job listings", text: "Listings may be submitted by an administrator or imported from a third-party feed. We aim to provide useful details and an employer application link, but vacancies and requirements can change. Readers should review the employer's current posting before applying." },
    { title: "Corrections and reports", text: <>Please use the <Link className="font-semibold text-blue-700 underline decoration-blue-300 underline-offset-4 dark:text-blue-300" to="/Contact">contact page</Link> to report inaccurate, expired, or suspicious information. We review reports and update or remove listings where appropriate.</> },
    { title: "Career content", text: "Guides should distinguish general preparation advice from employer-specific requirements. We do not invent statistics, quotes, salary details, or hiring outcomes. Draft material is not treated as published advice until reviewed." },
  ];

  return (
    <div>
      <SeoRoute title="Editorial Policy" description="How TheJobInfo reviews job listings and career guidance." />
      <Navbar />
      <main className="public-page policy-page editorial-page">
        <header className="public-page__hero policy-page__hero page-hero-enter">
          <div className="public-page__hero-inner policy-page__hero-inner">
            <span className="public-page__eyebrow">Our standards</span>
            <h1>Editorial <em>policy</em></h1>
            <p>Last reviewed: 31 October 2026</p>
          </div>
        </header>
        <div className="public-page__container public-page__body policy-page__body">
          <aside className="public-page__card policy-toc">
            <p className="policy-toc__label">On this page</p>
            <nav aria-label="Editorial policy sections">
              {editorialStandards.map(({ title }, index) => <a key={title} href={`#editorial-standard-${index}`}>{title}</a>)}
            </nav>
          </aside>
          <article className="editorial-page__sections">
            {editorialStandards.map(({ title, text }, index) => (
              <section key={title} id={`editorial-standard-${index}`} className="public-page__card policy-card">
                <span className="policy-card__number">{String(index + 1).padStart(2, "0")}</span>
                <div className="policy-card__content">
                  <h2>{title}</h2>
                  <p>{text}</p>
                </div>
              </section>
            ))}
            <section className="policy-cta">
              <h2>Questions about this policy?</h2>
              <p>Tell us if a listing needs an update or a guide needs correction.</p>
              <div className="policy-cta__actions">
                <Link className="public-page__button" to="/Contact">Contact us <span aria-hidden="true">→</span></Link>
              </div>
            </section>
          </article>
        </div>
      </main>
      <Footer />
    </div>
  );
}

const App = () => {
  const [pageRefreshKey, setPageRefreshKey] = useState(0);
  const { pathname } = useLocation();

  useEffect(() => {
    const trackingKey = 'visitor-counted-date';
    const today = new Date().toISOString().slice(0, 10);
    let markerSaved = false;
    try {
      if (localStorage.getItem(trackingKey) === today) return;
      localStorage.setItem(trackingKey, today);
      markerSaved = true;
    } catch (error) {
      console.error('Could not access daily visitor tracking storage:', error);
    }

    axios.post(`${baseUrl}/visitor`).catch((error) => {
      if (markerSaved) {
        try {
          localStorage.removeItem(trackingKey);
        } catch (storageError) {
          console.error('Could not clear daily visitor tracking storage:', storageError);
        }
      }
      console.error('Could not record this visit:', error);
    });
  }, []);

  useEffect(() => {
    const refreshCurrentPage = () => setPageRefreshKey((key) => key + 1);
    window.addEventListener('app:refresh-current-page', refreshCurrentPage);
    return () => window.removeEventListener('app:refresh-current-page', refreshCurrentPage);
  }, []);

  useEffect(() => {
    const page = document.querySelector('.site-theme');
    if (!page) return undefined;

    const assignMainLandmark = () => {
      const main = page.querySelector('main');
      if (!main) return false;
      main.id = 'main-content';
      main.tabIndex = -1;
      return true;
    };

    if (assignMainLandmark()) return undefined;
    const observer = new MutationObserver(() => {
      if (assignMainLandmark()) observer.disconnect();
    });
    observer.observe(page, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [pathname]);

  return (
    <GoogleAuthGate>
      <div className='dark:bg-slate-900 dark:text-white'>
        <ScrollToTop />
        <SamePageRefreshHandler />
        <ResetJobPageFilters />
        <a className="skip-to-content" href="#main-content">Skip to content</a>
        <div key={pathname} className="page-enter site-theme">
          <Suspense fallback={<div className="p-8 text-center" role="status">Loading page...</div>}>
            <Routes key={pageRefreshKey}>
              <Route path="/" element={<Home />} />
              <Route path="/Contact" element={<SeoRoute title="Contact"><Contact /></SeoRoute>} />
              <Route path="/About" element={<About />} />
              <Route path='/Editorial-Policy' element={<EditorialPolicy />} />
              <Route path='/Contactform' element={<SeoRoute title="Contact"><Contactform /></SeoRoute>} />
              <Route path='/Pagenotfound' element={<SeoRoute title="Page not found" description="The requested page could not be found." robots="noindex, follow"><Pagenotfound /></SeoRoute>} />
              <Route path='/Job-Portal' element={<Technicalblog />} />
              <Route path='/jobs' element={<Navigate to="/Job-Portal" replace />} />
              <Route path='/techblog' element={<SeoRoute title="Technical Interview Guides"><Techblog /></SeoRoute>} />
              <Route path='/Fresher-Jobs' element={<SeoRoute title="Fresher Jobs"><FresherJobs /></SeoRoute>} />
              <Route path='/Experienced-Jobs' element={<SeoRoute title="Experienced Jobs"><ExperiencedJobs /></SeoRoute>} />
              <Route path='/Internships' element={<SeoRoute title="Internships"><InternshipJobs /></SeoRoute>} />
              <Route path='/saved-jobs' element={<SeoRoute title="Saved Jobs"><SavedJobs /></SeoRoute>} />
              <Route path='/profile' element={<SeoRoute title="My profile"><ProfilePage /></SeoRoute>} />
              <Route path='/saved' element={<Navigate to="/saved-jobs" replace />} />
              <Route path='/jobdetail/:slug' element={<BlogDetail />} />
              <Route path='/privacy-policy' element={<SeoRoute title="Privacy Policy"><PrivacyPolicy /></SeoRoute>} />
              <Route path='/terms' element={<SeoRoute title="Terms"><TermsAndConditions /></SeoRoute>} />
              <Route path='/blogs' element={<SeoRoute title="Interview Articles"><BlogPage /></SeoRoute>} />
              <Route path='/blogs/:slug' element={<BlogDetails />} />
              <Route path='/learn' element={<LearnPage />} />
              <Route path='/cheatsheet' element={<LearnPage />} />
              <Route path='/cheatsheet/:language' element={<LearnPage />} />
              <Route path='/cheatsheet/:language/:slug' element={<LearnPage />} />
              <Route path='/roadmap' element={<LearnPage />} />
              <Route path='/roadmap/:slug' element={<LearnPage />} />
              <Route path='/learn/cheat-sheets' element={<LearnPage />} />
              <Route path='/learn/cheat-sheets/:topic' element={<LearnPage />} />
              <Route path='/learn/roadmaps' element={<LearnPage />} />
              <Route path='/learn/roadmaps/:slug' element={<LearnPage />} />
              <Route path='/learn/topic/:topic' element={<LearnPage />} />
              <Route path='/learn/roadmap/:slug' element={<LearnPage />} />
              <Route path='/learn/cheat-sheet/:slug' element={<LearnPage />} />
              <Route path='/learn/:slug' element={<Navigate to="/learn" replace />} />
              <Route path='/interview-guides' element={<Navigate to="/techblog" replace />} />
              <Route path='/interview-guides/*' element={<Navigate to="/techblog" replace />} />
              <Route path='/jobs-in-:city' element={<CityJobsPage />} />
              <Route path='/fresher-jobs-in-:city' element={<CityJobsPage fresherOnly />} />
              <Route path='*' element={<SeoRoute title="Page not found" description="The requested page could not be found." robots="noindex, follow"><Pagenotfound /></SeoRoute>} />
            </Routes>
          </Suspense>
        </div>
        <Toaster />
        <ConsentNotice />
      </div>
    </GoogleAuthGate>
  );
}

export default App;
