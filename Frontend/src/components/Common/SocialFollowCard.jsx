import { Facebook, Instagram, Send, Youtube } from "lucide-react";
import { siteConfig } from "../../siteConfig";

const socialLinks = [
    {
        label: "Telegram",
        action: "Join",
        href: siteConfig.telegram,
        icon: Send,
        className: "bg-[#0EA5E9] text-white hover:bg-sky-500 focus-visible:ring-sky-500",
    },
    {
        label: "Instagram",
        action: "Follow",
        href: siteConfig.instagram,
        icon: Instagram,
        className: "bg-[#1E293B] text-white hover:bg-slate-900 focus-visible:ring-slate-500",
    },
    {
        label: "YouTube",
        href: siteConfig.youtube,
        icon: Youtube,
        className: "bg-red-800 text-white hover:bg-red-900 focus-visible:ring-red-700",
    },
    {
        label: "Facebook",
        href: siteConfig.facebook,
        icon: Facebook,
        className: "bg-[#1877F2] text-white hover:bg-[#166FE5] focus-visible:ring-blue-500",
    },
].filter(({ href }) => href);

export default function SocialFollowCard() {
    return (
        <section className="rounded-[16px] border border-[#E1EEE6] bg-white p-5 shadow-[0_1px_3px_rgba(11,61,46,.05)] dark:border-gray-800 dark:bg-gray-900">
            <h2 className="text-[17px] font-extrabold text-[#0E1F17] dark:text-white">Follow us</h2>
            <p className="mt-2 text-[12px] leading-[1.55] text-[#5A6B62] dark:text-gray-400">
                Get job updates and career tips on our social channels.
            </p>
            <div className="mt-4 grid grid-cols-4 gap-2.5">
                {socialLinks.map(({ label, href, icon: Icon, className }) => (
                    <a
                        key={label}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${label} TheJobInfo`}
                        title={label}
                        className={`flex h-12 w-12 items-center justify-center justify-self-center rounded-xl !text-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900 ${className}`}
                    >
                        <Icon aria-hidden="true" className="h-5 w-5" />
                    </a>
                ))}
            </div>
        </section>
    );
}
