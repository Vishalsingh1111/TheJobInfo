export const siteConfig = {
    name: "TheJobInfo",
    url: import.meta.env.VITE_SITE_URL || "https://thejobinfo.in",
    tagline: "Job listings and practical career guidance",
    email: "contactthejobinfo.in@gmail.com",
    location: "Kaimur, Bihar, India",
    founder: "Vishal Singh",
    telegram: import.meta.env.VITE_TELEGRAM_URL || "https://t.me/dcoder75",
    instagram: "https://www.instagram.com/the.jobinfo/",
    facebook: import.meta.env.VITE_FACEBOOK_URL || "https://www.facebook.com/profile.php?id=61597071920908",
    youtube: import.meta.env.VITE_YOUTUBE_URL || "https://www.youtube.com/@d-coder1898",
    policyUpdated: "2026-12-27",
    ads: {
        enabled: import.meta.env.VITE_ADS_ENABLED === "true",
        applyAdLink: "https://uplcm.com/4/12575239",
        client: import.meta.env.VITE_ADSENSE_CLIENT || "ca-pub-5353195701572191",
        slots: {
            home: import.meta.env.VITE_ADSENSE_SLOT_HOME || "",
            jobList: import.meta.env.VITE_ADSENSE_SLOT_JOB_LIST || "",
            blogArticle: import.meta.env.VITE_ADSENSE_SLOT_BLOG_ARTICLE || "",
            blogSidebar: import.meta.env.VITE_ADSENSE_SLOT_BLOG_SIDEBAR || "",
        },
    },
};
