
import Navbar from '../components/Navbar';
import axios from 'axios';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import toast, { Toaster } from 'react-hot-toast';
import { baseUrl } from '../Baseurl';
import { siteConfig } from '../siteConfig';
import Footer from '../components/Footer';
import SocialFollowCard from '../components/Common/SocialFollowCard';
import '../components/Common/PublicInfoPages.css';
import {
    Mail, MapPin, Send, Briefcase, Flag,
    MessageSquare, Clock, Users
} from 'lucide-react';

const ContactForm = () => {
    const [searchParams] = useSearchParams();
    const jobUrl = searchParams.get('jobUrl');
    const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
        defaultValues: {
            reason: jobUrl ? 'Report a wrong or closed listing' : 'Report a wrong or closed listing',
            jobUrl: jobUrl || '',
            message: jobUrl ? `I would like to report this job listing: ${jobUrl}` : '',
        },
    });

    const onSubmit = async (data) => {
        try {
            const res = await axios.post(`${baseUrl}/contact/contactInfo`, {
                firstname: data.firstname,
                lastname: data.lastname,
                email: data.email,
                message: `Reason: ${data.reason}\nListing URL: ${data.jobUrl || 'Not provided'}\n\n${data.message}`,
            });
            if (res.data) {
                toast.success('Message sent successfully!');
                reset();
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Something went wrong. Please try again.');
        }
    };

    const contactDetails = [
        { icon: MapPin, label: 'Location', value: 'Kaimur, Bihar, India' },
        { icon: Mail, label: 'Email', value: siteConfig.email },
        { icon: Clock, label: 'Response time', value: '1 to 2 working days' },
    ];

    const reasons = [
        { icon: Flag, title: 'Report a listing', desc: 'Flag a wrong or closed job post' },
        { icon: Briefcase, title: 'Job listing request', desc: 'Share a role you would like us to feature' },
        { icon: MessageSquare, title: 'General inquiry', desc: 'Ask us a question or suggest a correction' },
        { icon: Users, title: 'Partnership', desc: 'Discuss a collaboration with our team' },
    ];

    return (
        <>
            <Navbar />
            <Toaster />
            <main className="public-page contact-page">
                <header className="public-page__hero contact-page__hero page-hero-enter">
                    <div className="public-page__hero-inner contact-page__hero-inner">
                        <span className="public-page__eyebrow">
                            <Mail className="h-3.5 w-3.5" /> Contact TheJobInfo
                        </span>
                        <h1>Get in <em>touch</em></h1>
                        <p>Have a question, a correction, a job listing request or a partnership idea? We reply within one to two working days.</p>
                    </div>
                </header>

                <div className="public-page__container public-page__body contact-page__content">
                    <div className="contact-page__grid">
                        <div className="contact-page__main">
                            <section className="contact-page__details" aria-labelledby="contact-details-title">
                                <h2 id="contact-details-title">Contact details</h2>
                                <div className="contact-page__details-list">
                                    {contactDetails.map(({ icon: Icon, label, value }) => (
                                        <div key={label} className="contact-page__detail-row">
                                            <span className="contact-page__detail-icon"><Icon className="h-4 w-4" /></span>
                                            <div>
                                                <p>{label}</p>
                                                <strong>{value}</strong>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>

                            <section className="contact-page__topics" aria-labelledby="contact-topics-title">
                                <h2 id="contact-topics-title">Topics</h2>
                                <div className="contact-page__topic-list">
                                    {reasons.map(({ icon: Icon, title, desc }) => (
                                        <div key={title} className="contact-page__topic">
                                            <Icon className="h-4 w-4" />
                                            <div>
                                                <strong>{title}</strong>
                                                <p>{desc}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>

                            <section className="contact-form-panel">
                                    <span className="public-page__eyebrow">Get in touch</span>
                                    <h2>Send a message</h2>
                                    <p>We&apos;d love to hear from you.</p>
                                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

                                        {/* Name row */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">First Name <span className="text-red-500">*</span></label>
                                                <input
                                                    type="text"
                                                    placeholder="John"
                                                    {...register('firstname', { required: 'First name is required' })}
                                                    className="w-full px-4 py-3 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-teal-400 dark:focus:border-teal-500 transition-colors"
                                                />
                                                {errors.firstname && <p className="text-red-500 text-xs mt-1">{errors.firstname.message}</p>}
                                            </div>
                                            <div>
                                                <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Last Name <span className="text-red-500">*</span></label>
                                                <input
                                                    type="text"
                                                    placeholder="Doe"
                                                    {...register('lastname', { required: 'Last name is required' })}
                                                    className="w-full px-4 py-3 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-teal-400 dark:focus:border-teal-500 transition-colors"
                                                />
                                                {errors.lastname && <p className="text-red-500 text-xs mt-1">{errors.lastname.message}</p>}
                                            </div>
                                        </div>

                                        {/* Email */}
                                        <div>
                                            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">Email Address <span className="text-red-500">*</span></label>
                                            <input
                                                type="email"
                                                placeholder="john@example.com"
                                                {...register('email', {
                                                    required: 'Email is required',
                                                    pattern: { value: /^\S+@\S+$/i, message: 'Invalid email address' }
                                                })}
                                                className="w-full px-4 py-3 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-teal-400 dark:focus:border-teal-500 transition-colors"
                                            />
                                            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
                                        </div>

                                        {/* Reason */}
                                        <div>
                                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">Subject <span className="text-red-500">*</span></label>
                                            <select {...register('reason', { required: 'Please select a subject' })} className="w-full px-4 py-3 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:border-teal-400 dark:focus:border-teal-500 transition-colors">
                                                {['Report a wrong or closed listing', 'Job listing request', 'General inquiry', 'Partnership', 'Correction or feedback'].map((reason) => <option key={reason}>{reason}</option>)}
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Listing URL <span className="text-gray-400">(optional)</span></label>
                                            <input type="url" placeholder="https://thejobinfo.com/jobdetail/..." {...register('jobUrl')} className="w-full px-4 py-3 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-teal-400 dark:focus:border-teal-500 transition-colors" />
                                        </div>

                                        {/* Message */}
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Message <span className="text-red-500">*</span></label>
                                            <textarea
                                                placeholder="Tell us how we can help you..."
                                                rows={5}
                                                {...register('message', { required: 'Message is required' })}
                                                className="w-full px-4 py-3 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-teal-400 dark:focus:border-teal-500 transition-colors resize-none"
                                            />
                                            {errors.message && <p className="text-red-500 text-xs mt-1">{errors.message.message}</p>}
                                        </div>

                                        {/* Submit */}
                                        <button
                                            type="submit"
                                            disabled={isSubmitting}
                                            className="contact-submit group flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-white shadow-md transition-all duration-300 hover:scale-[1.01] hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
                                        >
                                            {isSubmitting ? (
                                                <>
                                                    <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                                                    Sending...
                                                </>
                                            ) : (
                                                <>
                                                    Send message
                                                    <Send className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                                                </>
                                            )}
                                        </button>

                                        <p className="text-xs text-gray-400 dark:text-gray-500 text-center leading-relaxed">
                                            By submitting this form you agree to our{' '}
                                            <Link to="/privacy-policy" className="text-teal-600 dark:text-teal-400 hover:underline">Privacy Policy</Link>.
                                            We typically respond within one to two working days.
                                        </p>
                                    </form>
                            </section>
                        </div>

                        <aside className="contact-page__social-sidebar" aria-label="Follow TheJobInfo">
                            <SocialFollowCard />
                        </aside>

                    </div>
                </div>
            </main>
            <Footer />
        </>
    );
};

export default ContactForm;
