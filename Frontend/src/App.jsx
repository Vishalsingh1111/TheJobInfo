
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Routes, Route, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { Toaster } from 'react-hot-toast';
import { useSeo } from './hooks/useSeo';
import { baseUrl } from './Baseurl';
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
const EditorialPolicy = lazy(() => import('./components/Common/EditorialPolicy'));
const PrivacyPolicy = lazy(() => import('./components/Common/Privacy&Policy'));
const Disclaimer = lazy(() => import('./components/Common/Disclaimer'));
const AffiliateDisclosure = lazy(() => import('./components/Common/AffiliateDisclosure'));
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
              <Route path='/Editorial-Policy' element={<SeoRoute title="Editorial Policy" description="How TheJobInfo shares job information and handles corrections."><EditorialPolicy /></SeoRoute>} />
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
              <Route path='/disclaimer' element={<SeoRoute title="Disclaimer" description="Important information about job listings, external links, and career content on TheJobInfo."><Disclaimer /></SeoRoute>} />
              <Route path='/affiliate-disclosure' element={<SeoRoute title="Affiliate Disclosure" description="How affiliate links and advertising may support TheJobInfo."><AffiliateDisclosure /></SeoRoute>} />
              <Route path='/terms' element={<SeoRoute title="Terms of Use" description="Terms for accessing TheJobInfo and using its job and career resources."><TermsAndConditions /></SeoRoute>} />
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
