import { useEffect, useRef } from "react";

const AD_UNITS = [
    { key: "edf26167cc5a0e0498ef526cb3942ad1", width: 320, height: 50, maxWidth: 480 },
    { key: "8df787debd18cfd46af8d75a160de586", width: 300, height: 250, maxWidth: 1023 },
    { key: "149abe86b7fdc06e1e8c80703232794e", width: 728, height: 90, maxWidth: Infinity },
];

function getAdUnit() {
    const viewportWidth = window.innerWidth;
    return AD_UNITS.find(({ maxWidth }) => viewportWidth <= maxWidth);
}

export default function AdsterraJobDetailAd() {
    const adRef = useRef(null);

    useEffect(() => {
        const adContainer = adRef.current;
        if (!adContainer) return undefined;

        const renderAd = () => {
            let cookieChoice;
            try {
                cookieChoice = localStorage.getItem("thejobinfo-cookie-choice");
            } catch (error) {
                console.error("Could not read advertising consent:", error);
                return;
            }

            if (cookieChoice !== "accepted") {
                adContainer.replaceChildren();
                delete adContainer.dataset.unit;
                return;
            }

            const unit = getAdUnit();
            if (adContainer.dataset.unit === unit.key) return;

            adContainer.replaceChildren();
            adContainer.dataset.unit = unit.key;
            window.atOptions = {
                key: unit.key,
                format: "iframe",
                height: unit.height,
                width: unit.width,
                params: {},
            };

            const script = document.createElement("script");
            script.type = "text/javascript";
            script.setAttribute("data-cfasync", "false");
            script.src = `https://bauval.org/22/${unit.key}`;
            script.addEventListener("error", (error) => {
                console.error("Could not load the Adsterra advertisement:", error);
            }, { once: true });
            adContainer.appendChild(script);
        };

        renderAd();
        window.addEventListener("thejobinfo-cookie-choice", renderAd);
        window.addEventListener("resize", renderAd);

        return () => {
            window.removeEventListener("thejobinfo-cookie-choice", renderAd);
            window.removeEventListener("resize", renderAd);
            adContainer.replaceChildren();
        };
    }, []);

    return (
        <aside className="my-8" aria-label="Advertisement">
            <span className="mb-2 block text-center text-[10px] font-bold uppercase tracking-[.16em] text-slate-400 dark:text-gray-500">Advertisement</span>
            <div className="flex min-h-[50px] w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-200 bg-white/70 p-3 dark:border-gray-700 dark:bg-gray-900/50 sm:min-h-[250px] lg:min-h-[90px]">
                <div ref={adRef} className="max-w-full overflow-hidden" />
            </div>
        </aside>
    );
}
