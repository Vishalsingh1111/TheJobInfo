import { useEffect, useRef } from "react";

const SCRIPT_URL = "https://bauval.org/21/5eac3c0004a13a92ed8c75ca569d45ce";
const CONTAINER_ID = "container-5eac3c0004a13a92ed8c75ca569d45ce";

export default function AdsterraNativeAd() {
    const containerRef = useRef(null);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return undefined;

        const script = document.createElement("script");
        script.async = true;
        script.setAttribute("fetchpriority", "high");
        script.setAttribute("data-cfasync", "false");
        script.src = SCRIPT_URL;
        script.addEventListener("error", (error) => {
            console.error("Could not load the Adsterra native advertisement:", error);
        }, { once: true });

        container.before(script);
        return () => {
            script.remove();
            container.replaceChildren();
        };
    }, []);

    return (
        <aside className="my-8" aria-label="Advertisement">
            <span className="mb-2 block text-center text-[10px] font-bold uppercase tracking-[.16em] text-slate-400 dark:text-gray-500">Advertisement</span>
            <div className="flex min-h-[120px] w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-200 bg-white/70 p-3 dark:border-gray-700 dark:bg-gray-900/50">
                <div ref={containerRef} id={CONTAINER_ID} className="w-full max-w-full overflow-hidden" />
            </div>
        </aside>
    );
}
