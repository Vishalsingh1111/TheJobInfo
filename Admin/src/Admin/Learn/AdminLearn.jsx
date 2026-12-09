import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { CalendarClock, CheckCircle2, FileText, GripVertical, Image, Map, Pencil, Plus, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { baseUrl } from "../../Baseurl";

const slugify = (value) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const toLocalDateTime = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "";
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
};
const emptySheet = (languageSlug = "") => ({ title: "", slug: languageSlug, topic: languageSlug, languageSlug, summary: "", description: "", level: "Beginner", order: 0, assets: [], assetFiles: [], removedAssetIds: [], pdfUrl: "", status: "draft", reviewStatus: "pending", aiGenerated: false, generatedForTopic: "", contentPages: [], contentPagesText: "[]", pageCount: 5, prompt: "", promptEdited: false, scheduledAt: "", sections: [] });
const emptyRoadmap = () => ({ title: "", slug: "", topic: "", type: "Languages", level: "Beginner", summary: "", notes: "", weeks: 8, phaseCount: 5, prompt: "", promptEdited: false, status: "draft", reviewStatus: "pending", aiGenerated: false, generatedForTopic: "", scheduledAt: "", steps: [], stepsText: "[]" });
const createReviewChecklist = (isSheet) => isSheet
    ? { content: false, claims: false, format: false }
    : { content: false, claims: false, links: false };
const promptFor = (isSheet, value, languageName = "") => isSheet
    ? `Create an accurate, original, human-sounding ${value.level || "Beginner"} cheat sheet about "${value.title || "[TOPIC]"}" for ${languageName || "[LANGUAGE]"}. Description and scope: ${value.summary || "[ADD WHAT THE GUIDE SHOULD COVER]"}. Return JSON only in this supported structure: {"title":"...","summary":"...","pages":[{"heading":"...","subheading":"...","sections":[{"heading":"...","paragraphs":["..."],"bullets":["..."],"definition":{"term":"...","explanation":"..."},"example":{"title":"...","code":"...","explanation":"..."}}]}]}. Create exactly ${value.pageCount || 5} content pages; each page needs 2-5 useful sections. Progress from fundamentals to practical usage and common mistakes. Use concise explanations, correct definitions, numbered steps when sequence matters, and specific examples. The website adds an attractive front and back cover automatically. Do not invent claims or repeat content.`
    : `Create an original learning roadmap about "${value.topic || "[TOPIC]"}" titled "${value.title || "[ROADMAP TITLE]"}". Roadmap type: ${value.type || "Languages"}. Learner level: ${value.level || "Beginner"}. Scope and summary: ${value.summary || "[ADD THE ROADMAP GOAL AND SCOPE]"}. Return JSON only in this supported structure: {"title":"...","summary":"...","weeks":${value.weeks || 8},"steps":[{"title":"...","weekLabel":"...","description":"...","items":["topic 1","topic 2","topic 3"],"project":"..."}]}. Create exactly ${value.phaseCount || 5} sequential phases across exactly ${value.weeks || 8} weeks. Give every phase 3-4 specific topics and a small practical project. Order prerequisites before advanced topics, use realistic week labels, and avoid unsupported promises or filler. Audience notes: ${value.notes || "self-study learners"}.`;

function ContentPagePreview({ title, languageName, pages = [] }) {
    return <div className="learn-admin-content-preview" aria-label="Cheat sheet page preview">
        <article className="learn-admin-content-page learn-admin-content-page--cover">
            <span>LEARNING SERIES</span><h3>{title || "Your cheat sheet title"}</h3><p>{languageName || "Select a language"} · Practical reference guide</p>
        </article>
        {pages.map((page, index) => <article className="learn-admin-content-page" key={`${page.heading}-${index}`}>
            <span>PAGE {String(index + 1).padStart(2, "0")}</span><h3>{page.heading}</h3>{page.subheading && <p className="learn-admin-content-page__subtitle">{page.subheading}</p>}
            {(page.sections || []).map((section, sectionIndex) => <section key={`${section.heading}-${sectionIndex}`}><h4>{section.heading}</h4>
                {(section.paragraphs || []).map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}
                {!!section.bullets?.length && <ul>{section.bullets.map((bullet, bulletIndex) => <li key={bulletIndex}>{bullet}</li>)}</ul>}
                {section.definition?.term && <p className="learn-admin-definition"><strong>{section.definition.term}:</strong> {section.definition.explanation}</p>}
                {section.example?.code && <pre>{section.example.code}</pre>}
                {section.example?.explanation && <p>{section.example.explanation}</p>}
            </section>)}
        </article>)}
        <article className="learn-admin-content-page learn-admin-content-page--back"><span>KEEP LEARNING</span><h3>{title || "Thank you for learning with us"}</h3><p>Review the key ideas, practise with the examples, and keep building one concept at a time.</p></article>
    </div>;
}
const roadmapPhasesFromSteps = (steps, currentPhases = []) => steps.map((step, index) => ({
    ...(currentPhases[index] || {}),
    title: step.title,
    weekLabel: step.weekLabel,
    topics: step.items || step.topics || currentPhases[index]?.topics || [],
    cheatSheetSlugs: currentPhases[index]?.cheatSheetSlugs?.length
        ? currentPhases[index].cheatSheetSlugs
        : step.cheatSheetSlug ? [step.cheatSheetSlug] : [],
    project: step.project || currentPhases[index]?.project || "",
}));
const roadmapStepsFromPhases = (phases = []) => phases.map((phase) => ({
    title: phase.title,
    weekLabel: phase.weekLabel,
    description: phase.description || "",
    items: phase.items || phase.topics || [],
    cheatSheetSlug: phase.cheatSheetSlug || phase.cheatSheetSlugs?.[0] || "",
    project: phase.project || "",
}));
const fieldLabelClass = "block text-sm font-semibold text-slate-700 dark:text-gray-200";
const fieldControlClass = "mt-1.5 block w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:placeholder:text-gray-500 dark:focus:border-blue-400 dark:focus:bg-gray-800";
const fieldTextareaClass = `${fieldControlClass} min-h-24 resize-y`;

function SelectedFilePreview({ file, index, onRemove, onReorder }) {
    const [previewUrl, setPreviewUrl] = useState("");
    useEffect(() => {
        if (!file.type.startsWith("image/")) {
            setPreviewUrl("");
            return undefined;
        }
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);
    return <li
        draggable
        onDragStart={(event) => event.dataTransfer.setData("text/plain", String(index))}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => { event.preventDefault(); onReorder(Number(event.dataTransfer.getData("text/plain")), index); }}
        className="learn-admin-file-tile"
    >
        <div className="learn-admin-file-tile__preview">{previewUrl ? <img src={previewUrl} alt="" width="58" height="68" /> : file.type === "application/pdf" ? <FileText size={23} aria-hidden="true" /> : <Image size={23} aria-hidden="true" />}</div>
        <div className="learn-admin-file-tile__info"><span>Page {String(index + 1).padStart(2, "0")}</span><strong title={file.name}>{file.name}</strong><small>{(file.size / (1024 * 1024)).toFixed(1)} MB</small></div>
        <GripVertical className="learn-admin-file-tile__grip" size={18} aria-hidden="true" />
        <button type="button" aria-label={`Remove ${file.name}`} onClick={onRemove}><X size={15} /></button>
    </li>;
}

function ResourceForm({ type, value, languages = [], onChange, onSave, onCancel, busy, error, onGenerate, generating, onReview, reviewing, onPublish, publishing }) {
    const isSheet = type === "cheat-sheets";
    const set = (key, next) => {
        onChange((current) => ({ ...current, [key]: next }));
        setReviewChecklist(createReviewChecklist(isSheet));
    };
    const [showPreview, setShowPreview] = useState(!isSheet);
    const [editingPhase, setEditingPhase] = useState(null);
    const [reviewChecklist, setReviewChecklist] = useState(() => createReviewChecklist(isSheet));
    const [fileError, setFileError] = useState("");
    const [copyMessage, setCopyMessage] = useState("");
    useEffect(() => setReviewChecklist(createReviewChecklist(isSheet)), [value.reviewStatus, value.stepsText, value.contentPages, isSheet]);
    const selectedLanguage = languages.find((language) => language.slug === value.languageSlug)?.name || "";
    const generationPrompt = value.promptEdited ? value.prompt || "" : promptFor(isSheet, value, selectedLanguage);
    const copyPrompt = async () => {
        try {
            await navigator.clipboard.writeText(generationPrompt);
            setCopyMessage("Prompt copied. Paste it into your AI tool.");
        } catch (copyError) {
            console.error("Could not copy the Learn prompt:", copyError);
            setCopyMessage("Copy is unavailable in this browser.");
        }
    };
    const parsedContent = isSheet
        ? value.sections.map((section) => `${section.title}|${section.items.join("|")}`).join("\n")
        : JSON.stringify(value.steps, null, 2);
    const invalidSteps = !isSheet && (() => {
        try {
            const steps = JSON.parse(value.stepsText || "");
            return !Array.isArray(steps) || steps.length < 4 || steps.length > 6 || steps.some((step) => !Array.isArray(step.items) || step.items.length < 3 || step.items.length > 4);
        } catch { return true; }
    })();
    let previewSteps = [];
    if (!isSheet) {
        try { previewSteps = JSON.parse(value.stepsText || "[]"); } catch { previewSteps = []; }
    }
    const updatePreviewStep = (index, key, nextValue) => {
        const steps = [...previewSteps];
        steps[index] = { ...steps[index], [key]: key === "items" ? nextValue.split("\n").map((item) => item.trim()).filter(Boolean) : nextValue };
        onChange((current) => ({ ...current, steps, phases: roadmapPhasesFromSteps(steps, current.phases), stepsText: JSON.stringify(steps, null, 2) }));
        setReviewChecklist(createReviewChecklist(isSheet));
    };
    const changeContent = (raw) => {
        if (isSheet) {
            const sections = raw.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
                const [title, ...items] = line.split("|").map((item) => item.trim());
                return { title, items: items.filter(Boolean) };
            });
            set("sections", sections);
            return;
        }
        try {
            const steps = JSON.parse(raw);
            if (Array.isArray(steps)) {
                set("steps", steps);
                set("phases", roadmapPhasesFromSteps(steps, value.phases));
                set("stepsText", raw);
            }
        } catch {
            set("stepsText", raw);
        }
    };
    const changeGeneratedPages = (raw) => {
        onChange((current) => ({ ...current, contentPagesText: raw }));
        try {
            const pages = JSON.parse(raw);
            if (Array.isArray(pages)) onChange((current) => ({ ...current, contentPages: pages, contentPagesText: raw }));
        } catch {
            setReviewChecklist(createReviewChecklist(isSheet));
        }
    };
    const handleFiles = (fileList) => {
        const files = Array.from(fileList || []);
        const validTypes = ["application/pdf", "image/jpeg", "image/png"];
        const totalSize = files.reduce((total, file) => total + file.size, 0);
        const pdfFiles = files.filter((file) => file.type === "application/pdf");
        if (files.length > 10 || totalSize > 20 * 1024 * 1024 || files.some((file) => !validTypes.includes(file.type)) || pdfFiles.length > 1 || (pdfFiles.length && files.length > 1)) {
            setFileError("Choose one PDF or up to 10 JPG/PNG images with a 20 MB total limit.");
            return;
        }
        setFileError("");
        onChange((current) => ({ ...current, assetFiles: files }));
    };
    const reorderFiles = (from, to) => onChange((current) => {
        const assetFiles = [...(current.assetFiles || [])];
        const [moved] = assetFiles.splice(from, 1);
        assetFiles.splice(to, 0, moved);
        return { ...current, assetFiles };
    });

    return <form onSubmit={onSave} className={`learn-admin-resource-form learn-admin-form--${isSheet ? "sheet" : "roadmap"} space-y-5 rounded-3xl border border-slate-200 bg-white p-5 text-slate-700 shadow-lg shadow-slate-900/5 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200 sm:p-6`}>
        <div className="learn-admin-form-heading"><h2 className="text-xl font-bold text-slate-900 dark:text-white">{isSheet ? `${value._id ? "Edit" : "Add"} Cheat Sheet` : `${value._id ? "Edit" : "Generate"} a roadmap with AI`}</h2><p className="mt-1 text-sm text-slate-500 dark:text-gray-400">{isSheet ? "Create page-by-page content with AI, or attach an existing PDF or image set." : "Describe the learning path, generate a draft, then edit every phase before review."}</p></div>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
        <div className={`learn-admin-fields grid gap-4 sm:grid-cols-2 learn-admin-fields--${isSheet ? "sheet" : "roadmap"}`}>
            <label className={`${fieldLabelClass} learn-admin-field-title`}>{isSheet ? "Topic title" : "Roadmap title"}<input required value={value.title} onChange={(event) => { set("title", event.target.value); if (!value._id) set("slug", slugify(`${isSheet ? value.languageSlug : ""}-${event.target.value}`)); }} placeholder={isSheet ? "e.g. JavaScript fundamentals" : "e.g. Java backend roadmap"} className={fieldControlClass} /></label>
            <label className={`${fieldLabelClass} learn-admin-slug-field`}>Slug<input required value={value.slug} onChange={(event) => set("slug", slugify(event.target.value))} placeholder="generated-from-title" className={fieldControlClass} /><span className="mt-1 block text-xs font-normal text-slate-500 dark:text-gray-400">Used in the resource URL.</span></label>
            {isSheet
                ? <label className={`${fieldLabelClass} learn-admin-field-language`}>Language<select required value={value.languageSlug || ""} onChange={(event) => { set("languageSlug", event.target.value); set("topic", event.target.value); if (!value._id) set("slug", slugify(`${event.target.value}-${value.title}`)); }} className={fieldControlClass}><option value="">Choose a language</option>{languages.map((language) => <option key={language.slug} value={language.slug}>{language.name}</option>)}</select></label>
                : <label className={fieldLabelClass}>Topic for the roadmap<input required maxLength={120} value={value.topic} onChange={(event) => { set("topic", event.target.value); if (event.target.value.trim() !== value.generatedForTopic) set("aiGenerated", false); }} placeholder="e.g. Java backend development" className={fieldControlClass} /></label>}
            {!isSheet && <label className={fieldLabelClass}>Duration in weeks<input required type="number" min="4" max="52" value={value.weeks} onChange={(event) => set("weeks", Number(event.target.value))} className={fieldControlClass} /></label>}
            {isSheet && <label className={`${fieldLabelClass} learn-admin-field-level`}>Level<select value={value.level || "Beginner"} onChange={(event) => set("level", event.target.value)} className={fieldControlClass}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>}
            {isSheet && <label className={`${fieldLabelClass} learn-admin-field-order`}>Order in language<input type="number" min="0" value={value.order ?? 0} onChange={(event) => set("order", Number(event.target.value))} className={fieldControlClass} /></label>}
            {!isSheet && <label className={fieldLabelClass}>Roadmap type<select value={value.type || "Languages"} onChange={(event) => set("type", event.target.value)} className={fieldControlClass}><option>Languages</option><option>Roles</option><option>Skills</option><option>Career</option></select></label>}
            {!isSheet && <label className={fieldLabelClass}>Level<select value={value.level || "Beginner"} onChange={(event) => set("level", event.target.value)} className={fieldControlClass}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>}
            {!isSheet && <label className={fieldLabelClass}>Number of phases<input required type="number" min="4" max="6" value={value.phaseCount || 5} onChange={(event) => set("phaseCount", Number(event.target.value))} className={fieldControlClass} /></label>}
            <label className={`${fieldLabelClass} learn-admin-description ${!isSheet ? "sm:col-span-2" : ""}`}>{isSheet ? "Description" : "Summary"}<textarea required rows={3} maxLength={500} value={value.summary} onChange={(event) => { set("summary", event.target.value); if (isSheet) set("description", event.target.value); }} placeholder="Write a short description of what this resource covers." className={fieldTextareaClass} /></label>
            {!isSheet && <label className={`${fieldLabelClass} sm:col-span-2`}>Audience and notes (optional)<textarea rows={3} maxLength={500} value={value.notes || ""} onChange={(event) => set("notes", event.target.value)} placeholder="Provide general audience or scope notes." className={fieldTextareaClass} /></label>}
            {!isSheet && <div className="learn-admin-prompt sm:col-span-2">
                <label className={fieldLabelClass}>Roadmap prompt template — edit or paste your prompt<textarea aria-label="Roadmap generation prompt" rows={8} maxLength={12000} value={generationPrompt} onChange={(event) => { onChange((current) => ({ ...current, prompt: event.target.value, promptEdited: true })); setCopyMessage(""); }} className={`${fieldTextareaClass} mt-2 font-mono text-xs`} /></label>
                <p className="my-2 text-xs text-slate-600 dark:text-gray-300">Changes to the topic and roadmap details update the template until you edit it. This prompt is sent when you generate.</p>
                <div className="learn-admin-prompt__actions"><button type="button" onClick={copyPrompt}>Copy prompt</button><button type="button" className="learn-admin-prompt__reset" disabled={!value.promptEdited} onClick={() => { onChange((current) => ({ ...current, prompt: "", promptEdited: false })); setCopyMessage(""); }}>Restore template</button>{copyMessage && <span role="status">{copyMessage}</span>}</div>
            </div>}
            {!isSheet && <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><button type="button" disabled={generating || !value.topic.trim() || !generationPrompt.trim()} onClick={onGenerate} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{generating ? "Generating draft…" : value.aiGenerated ? "Regenerate with AI" : "Generate with AI"}</button><span className="text-sm text-slate-500 dark:text-gray-400">{value.aiGenerated ? `AI draft generated for ${value.generatedForTopic}. Review the content before saving.` : "Generate the roadmap from its topic before you can save it."}</span></div>}
            {isSheet && <>
                <label className={fieldLabelClass}>Generated content pages<input type="number" min="3" max="10" value={value.pageCount || 5} onChange={(event) => set("pageCount", Number(event.target.value))} className={fieldControlClass} /><span className="mt-1 block text-xs font-normal text-slate-500 dark:text-gray-400">AI will create this many interior pages. The cover and back cover are added automatically.</span></label>
                <div className="sm:col-span-2">
                    <div className="learn-admin-prompt">
                        <label className={fieldLabelClass}>Cheat sheet prompt template — edit or paste your prompt<textarea aria-label="Cheat sheet generation prompt" rows={8} maxLength={12000} value={generationPrompt} onChange={(event) => { onChange((current) => ({ ...current, prompt: event.target.value, promptEdited: true })); setCopyMessage(""); }} className={`${fieldTextareaClass} mt-2 font-mono text-xs`} /></label>
                        <p className="my-2 text-xs text-slate-600 dark:text-gray-300">Changes to the topic, language, and details update the template until you edit it. This prompt is sent when you generate.</p>
                        <div className="learn-admin-prompt__actions"><button type="button" onClick={copyPrompt}>Copy prompt</button><button type="button" className="learn-admin-prompt__reset" disabled={!value.promptEdited} onClick={() => { onChange((current) => ({ ...current, prompt: "", promptEdited: false })); setCopyMessage(""); }}>Restore template</button>{copyMessage && <span role="status">{copyMessage}</span>}</div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3"><button type="button" disabled={generating || !value.title.trim() || !value.languageSlug || !generationPrompt.trim()} onClick={onGenerate} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{generating ? "Generating pages…" : value.aiGenerated ? "Regenerate content with AI" : "Generate content with AI"}</button><span className="text-sm text-slate-500 dark:text-gray-400">{value.aiGenerated ? `Generated for ${value.generatedForTopic}. Preview and edit each page before saving.` : "Generated content is optional; file uploads still work as before."}</span></div>
                </div>
                <div className="learn-admin-upload sm:col-span-2">
                    <label className={fieldLabelClass}>Learning files (optional)<span className="mt-1 block text-xs font-normal text-slate-500 dark:text-gray-400">Upload one PDF or up to 10 JPG/PNG images. Maximum combined size 20 MB.</span></label>
                    <div className="learn-admin-dropzone mt-2 rounded-2xl border-2 border-dashed border-sky-300 bg-sky-50/50 p-5 text-center dark:border-gray-700 dark:bg-gray-800/50" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (event.dataTransfer.files.length) handleFiles(event.dataTransfer.files); }}>
                        <Upload size={23} className="mx-auto text-sky-700 dark:text-sky-300" aria-hidden="true" />
                        <p className="mt-2 font-semibold text-slate-800 dark:text-gray-100">Drag and drop your files here</p>
                        <p className="text-sm text-slate-500 dark:text-gray-400">or select files from your device</p>
                        <input type="file" multiple accept="application/pdf,image/jpeg,image/png" aria-label="Choose cheat sheet files" onChange={(event) => handleFiles(event.target.files)} className={`${fieldControlClass} cursor-pointer file:mr-3 file:rounded-lg file:border-0 file:bg-blue-100 file:px-3 file:py-2 file:text-xs file:font-bold file:text-blue-800 dark:file:bg-blue-900/50 dark:file:text-blue-200`} />
                    </div>
                    {fileError && <p className="mt-2 text-sm text-red-600" role="alert">{fileError}</p>}
                </div>
                {!!value.assetFiles?.length && <ol className="learn-admin-upload-list grid gap-2 sm:grid-cols-2 sm:col-span-2" aria-label="Selected upload order">{value.assetFiles.map((file, index) => <SelectedFilePreview key={`${file.name}-${file.size}`} file={file} index={index} onReorder={reorderFiles} onRemove={() => onChange((current) => ({ ...current, assetFiles: current.assetFiles.filter((_, fileIndex) => fileIndex !== index) }))} />)}</ol>}
                {!!value.assets?.length && <div className="learn-admin-existing space-y-2 sm:col-span-2"><p className="text-sm font-semibold">Attached files</p>{value.assets.map((asset) => <div key={asset._id || asset.url} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-2 text-sm dark:bg-gray-800"><a className="min-w-0 truncate text-blue-700 underline dark:text-blue-300" href={asset.url} target="_blank" rel="noreferrer">{asset.originalName || asset.url.split("/").pop()}</a>{asset._id && <button type="button" className="text-xs font-semibold text-red-600" onClick={() => { set("assets", value.assets.filter((item) => item._id !== asset._id)); set("removedAssetIds", [...(value.removedAssetIds || []), String(asset._id)]); }}>Remove</button>}</div>)}</div>}
            </>}
            {isSheet && value.contentPages?.length > 0 && <div className="learn-admin-generated-pages sm:col-span-2">
                <div><h3>Page-by-page preview</h3><p>Review the print-style cover, content pages, and back cover before saving.</p></div>
                <label className={fieldLabelClass}>Generated page content (supported JSON)<textarea rows={12} value={value.contentPagesText ?? JSON.stringify(value.contentPages, null, 2)} onChange={(event) => changeGeneratedPages(event.target.value)} className={`${fieldTextareaClass} font-mono text-xs`} /></label>
                <ContentPagePreview title={value.title} languageName={selectedLanguage} pages={value.contentPages} />
            </div>}
            {(!isSheet && !showPreview) && <label className={`${fieldLabelClass} sm:col-span-2`}>Roadmap steps <span className="font-normal text-slate-500 dark:text-gray-400">(AI-generated JSON; review and edit before saving)</span><textarea required rows={14} value={value.stepsText ?? parsedContent} onChange={(event) => changeContent(event.target.value)} className={`${fieldTextareaClass} font-mono text-xs`} /></label>}
            {isSheet && <details className="learn-admin-optional-sections sm:col-span-2"><summary className="cursor-pointer text-sm font-semibold">Optional text sections</summary><label className={`${fieldLabelClass} mt-3`}>One section per line (Heading|item 1|item 2)<textarea rows={6} value={value.stepsText ?? parsedContent} onChange={(event) => changeContent(event.target.value)} className={`${fieldTextareaClass} font-mono text-xs`} /></label></details>}
            {isSheet && <fieldset className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-gray-700 dark:bg-gray-800/50 sm:col-span-2">
                <legend className="px-1 text-sm font-bold text-slate-800 dark:text-gray-100">Publishing</legend>
                <p className="text-sm text-slate-600 dark:text-gray-300">Save as a private draft, inspect the page preview, approve it, then publish immediately or schedule it.</p>
            </fieldset>}
        </div>
        {!isSheet && <div className="learn-admin-roadmap-preview space-y-3 rounded-xl border border-slate-200 p-4 dark:border-gray-700">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold text-slate-900 dark:text-white">Editable phase preview</h3><p className="mt-1 text-xs text-slate-500 dark:text-gray-400">AI drafts remain private until reviewed and published.</p></div><div className="flex gap-2"><button type="button" disabled={generating || !value.topic.trim()} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold disabled:opacity-50 dark:border-gray-700" onClick={onGenerate}><RefreshCw size={14} /> Regenerate</button><button type="button" className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold dark:border-gray-700" onClick={() => setShowPreview((current) => !current)}>{showPreview ? "Edit JSON" : "Preview phases"}</button></div></div>
            {showPreview && <div className="space-y-3">
                <p className="text-sm font-semibold text-slate-700 dark:text-gray-200">{value.title || value.topic || "Roadmap preview"} · {value.weeks} weeks · {previewSteps.length} phases</p>
                <p className="text-sm text-slate-500 dark:text-gray-400">{value.summary || "A concise, step-by-step plan."}</p>
                {previewSteps.length ? previewSteps.map((step, index) => <article key={`${step.title}-${index}`} className="learn-admin-phase-preview rounded-lg bg-slate-50 p-3 dark:bg-gray-800">
                    <div className="flex items-start justify-between gap-3"><div><span className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">Phase {index + 1} · {step.weekLabel}</span><h4 className="mt-1 font-bold text-slate-900 dark:text-white">{step.title}</h4></div><button type="button" className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold dark:border-gray-700" onClick={() => setEditingPhase(editingPhase === index ? null : index)}>{editingPhase === index ? "Done" : "Edit"}</button></div>
                    {editingPhase === index
                        ? <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            <label className={fieldLabelClass}>Phase title<input value={step.title || ""} onChange={(event) => updatePreviewStep(index, "title", event.target.value)} className={fieldControlClass} /></label>
                            <label className={fieldLabelClass}>Week label<input value={step.weekLabel || ""} onChange={(event) => updatePreviewStep(index, "weekLabel", event.target.value)} className={fieldControlClass} /></label>
                            <label className={`${fieldLabelClass} sm:col-span-2`}>Description<textarea rows={2} value={step.description || ""} onChange={(event) => updatePreviewStep(index, "description", event.target.value)} className={fieldTextareaClass} /></label>
                            <label className={`${fieldLabelClass} sm:col-span-2`}>Topics (one per line)<textarea rows={4} value={(step.items || []).join("\n")} onChange={(event) => updatePreviewStep(index, "items", event.target.value)} className={fieldTextareaClass} /></label>
                            <label className={`${fieldLabelClass} sm:col-span-2`}>Mini project<textarea rows={2} value={step.project || ""} onChange={(event) => updatePreviewStep(index, "project", event.target.value)} className={fieldTextareaClass} /></label>
                        </div>
                        : <><p className="mt-1 text-sm text-slate-600 dark:text-gray-300">{step.description}</p><div className="learn-admin-topic-chips">{(step.items || []).map((item) => <span key={item}>{item}</span>)}</div><p className="mt-2 text-xs text-slate-500 dark:text-gray-400"><strong>Mini project:</strong> {step.project || "Add a small project for this phase."}</p></>}
                </article>) : <p className="rounded-lg border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500 dark:border-gray-700 dark:text-gray-400">Generate a roadmap to preview and edit its phases.</p>}
            </div>}
            {invalidSteps && <p className="text-sm text-amber-700 dark:text-amber-300">A roadmap needs 4 to 6 phases with 3 to 4 topics per phase.</p>}
            {value._id && value.reviewStatus !== "approved" && <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-gray-700"><p className="text-sm font-bold text-slate-900 dark:text-white">Review before publishing</p><div className="grid gap-2 sm:grid-cols-3">{[["content", "Sequence and topics are accurate."], ["claims", "No unsupported promises or claims."], ["links", "Any cheat-sheet links work."]].map(([key, text]) => <label key={key} className="flex items-start gap-2 text-xs"><input type="checkbox" checked={reviewChecklist[key]} onChange={(event) => setReviewChecklist((current) => ({ ...current, [key]: event.target.checked }))} />{text}</label>)}</div><div className="flex flex-wrap items-center gap-3"><button type="button" disabled={!Object.values(reviewChecklist).every(Boolean) || reviewing || generating || !value.aiGenerated || value.generatedForTopic !== value.topic} onClick={() => onReview(reviewChecklist)} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{reviewing ? "Approving…" : "Approve roadmap"}</button><span className="text-xs text-slate-500 dark:text-gray-400">Current edits are saved before approval.</span></div></div>}
            {value.reviewStatus === "approved" && <div className="grid gap-3 border-t border-slate-200 pt-3 dark:border-gray-700 sm:grid-cols-[1fr_auto] sm:items-end"><label className={fieldLabelClass}>Schedule (optional)<input type="datetime-local" value={value.scheduledAt || ""} onChange={(event) => set("scheduledAt", event.target.value)} className={fieldControlClass} /><span className="mt-1 block text-xs font-normal text-slate-500 dark:text-gray-400">Leave empty to publish now. Scheduled roadmaps stay hidden until the selected time.</span></label><button type="button" disabled={publishing || value.status === "published"} onClick={() => onPublish(value)} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{publishing ? "Publishing…" : value.scheduledAt ? "Schedule roadmap" : "Publish roadmap"}</button></div>}
        </div>}
        {isSheet && value._id && <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-gray-700">
            {value.reviewStatus !== "approved" ? <><p className="text-sm font-bold text-slate-900 dark:text-white">Review before publishing</p><div className="grid gap-2 sm:grid-cols-3">{[["content", "Content is accurate and complete."], ["claims", "Examples and claims are appropriate."], ["format", "Pages are readable and well structured."]].map(([key, text]) => <label key={key} className="flex items-start gap-2 text-xs"><input type="checkbox" checked={reviewChecklist[key]} onChange={(event) => setReviewChecklist((current) => ({ ...current, [key]: event.target.checked }))} />{text}</label>)}</div><button type="button" disabled={!Object.values(reviewChecklist).every(Boolean) || reviewing || busy} onClick={() => onReview(reviewChecklist)} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{reviewing ? "Approving…" : "Approve cheat sheet"}</button></>
                : <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"><label className={fieldLabelClass}>Schedule (optional)<input type="datetime-local" value={value.scheduledAt || ""} onChange={(event) => set("scheduledAt", event.target.value)} className={fieldControlClass} /><span className="mt-1 block text-xs font-normal text-slate-500 dark:text-gray-400">Leave empty to publish now. Scheduled sheets stay hidden until the selected time.</span></label><button type="button" disabled={publishing || value.status === "published"} onClick={() => onPublish(value)} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{publishing ? "Publishing…" : value.scheduledAt ? "Schedule cheat sheet" : "Publish cheat sheet"}</button></div>}
        </div>}
        <div className="learn-admin-form-footer flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-gray-800"><p className="text-xs text-slate-500 dark:text-gray-400">{isSheet ? "Drafts remain private until reviewed and published." : ""}</p><div className="flex gap-2"><button disabled={busy || generating || reviewing} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold transition hover:bg-slate-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700" type="button" onClick={onCancel}>Cancel</button><button disabled={busy || (!isSheet && (!value.aiGenerated || value.generatedForTopic !== value.topic || invalidSteps || previewSteps.length < 3))} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-blue-900/15 disabled:opacity-50" type="submit">{busy ? "Saving…" : "Save draft"}</button></div></div>
    </form>;
}

export default function AdminLearn({ view = "cheat-sheets" }) {
    const isSheet = view !== "roadmaps";
    const resourceKey = isSheet ? "cheat-sheets" : "roadmaps";
    const endpoint = `${baseUrl}/api/admin/learn/${resourceKey}`;
    const languageEndpoint = `${baseUrl}/api/admin/learn/languages`;
    const [resources, setResources] = useState([]);
    const [languages, setLanguages] = useState([]);
    const [form, setForm] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [publishingId, setPublishingId] = useState("");
    const [generating, setGenerating] = useState(false);
    const [reviewing, setReviewing] = useState(false);
    const [languageName, setLanguageName] = useState("");
    const [showLanguageForm, setShowLanguageForm] = useState(false);
    const [languageBusy, setLanguageBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const loadResources = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const [resourcesResponse, languagesResponse] = await Promise.all([
                axios.get(endpoint),
                isSheet ? axios.get(languageEndpoint) : Promise.resolve({ data: [] }),
            ]);
            setResources(Array.isArray(resourcesResponse.data) ? resourcesResponse.data : []);
            setLanguages(Array.isArray(languagesResponse.data) ? languagesResponse.data : []);
        } catch (requestError) {
            setError(requestError.response?.data?.error || "Learn resources could not be loaded.");
        } finally {
            setLoading(false);
        }
    }, [endpoint, isSheet, languageEndpoint]);
    useEffect(() => { loadResources(); }, [loadResources]);

    const startEdit = (resource) => {
        if (isSheet) {
            setForm({
                ...resource,
                languageSlug: resource.languageSlug || resource.topic || "",
                topic: resource.languageSlug || resource.topic || "",
                assets: resource.assets?.length ? resource.assets : resource.assetUrl || resource.pdfUrl ? [{
                    url: resource.assetUrl || resource.pdfUrl,
                    type: resource.assetType || (resource.pdfUrl ? "application/pdf" : "image"),
                    publicId: resource.assetPublicId || "",
                    originalName: "",
                }] : [],
                assetFiles: [],
                removedAssetIds: [],
                sections: Array.isArray(resource.sections) ? resource.sections : [],
                contentPages: Array.isArray(resource.contentPages) ? resource.contentPages : [],
                contentPagesText: JSON.stringify(resource.contentPages || [], null, 2),
                prompt: "",
                promptEdited: false,
                scheduledAt: toLocalDateTime(resource.scheduledAt),
            });
            return;
        }
        const steps = resource.steps?.length ? resource.steps : roadmapStepsFromPhases(resource.phases);
        setForm({ ...resource, steps, stepsText: JSON.stringify(steps, null, 2), prompt: "", promptEdited: false, scheduledAt: toLocalDateTime(resource.scheduledAt) });
    };
    const createLanguage = async (event) => {
        event.preventDefault();
        setLanguageBusy(true);
        setError("");
        setNotice("");
        try {
            const { data: language } = await axios.post(languageEndpoint, { name: languageName });
            setLanguages((current) => [...current.filter((item) => item.slug !== language.slug), language].sort((a, b) => a.name.localeCompare(b.name)));
            setForm((current) => current && isSheet ? {
                ...current,
                languageSlug: language.slug,
                topic: language.slug,
                slug: current.title ? slugify(`${language.slug}-${current.title}`) : language.slug,
            } : current);
            setLanguageName("");
            setShowLanguageForm(false);
            setNotice(`${language.name} added. You can now assign topics to it.`);
        } catch (requestError) {
            setError(requestError.response?.data?.error || "Language could not be added.");
        } finally {
            setLanguageBusy(false);
        }
    };
    const persistForm = async (currentForm) => {
        const payload = { ...currentForm };
        if (isSheet) {
            if (!payload.languageSlug) throw new Error("Choose a language for this topic.");
            const hasGeneratedPages = payload.contentPages?.length > 0;
            if (!payload.assetFiles?.length && !payload.assets?.length && !payload.pdfUrl && !payload.sections?.length && !hasGeneratedPages) {
                throw new Error("Generate content, upload a file, or add at least one text section.");
            }
            if (payload.sections?.some((section) => !section.title.trim())) throw new Error("Give every text section a heading.");
            if (payload.assetFiles?.length > 10) throw new Error("Upload no more than 10 files at a time.");
            if (hasGeneratedPages) {
                let pages;
                try { pages = JSON.parse(payload.contentPagesText || "[]"); } catch { throw new Error("Cheat sheet pages must be valid JSON."); }
                if (!Array.isArray(pages) || pages.length < 3 || pages.length > 10 || !payload.aiGenerated || payload.generatedForTopic !== payload.aiTopic) {
                    throw new Error("Generate 3 to 10 pages for the current cheat sheet topic before saving.");
                }
                payload.contentPages = pages;
            }
            payload.status = "draft";
            payload.reviewStatus = "pending";
            payload.reviewedAt = null;
            payload.scheduledAt = null;
        } else {
            if (!payload.aiGenerated || payload.generatedForTopic !== payload.topic) throw new Error("Generate an AI roadmap for the current topic before saving.");
            try { payload.steps = JSON.parse(payload.stepsText || "[]"); } catch { throw new Error("Roadmap steps must be valid JSON."); }
            if (!Array.isArray(payload.steps) || payload.steps.length < 4 || payload.steps.length > 6 || payload.steps.some((step) => !Array.isArray(step.items) || step.items.length < 3 || step.items.length > 4)) {
                throw new Error("A roadmap must contain 4 to 6 phases with 3 to 4 topics each.");
            }
            payload.phases = roadmapPhasesFromSteps(payload.steps, payload.phases);
            payload.status = "draft";
            payload.reviewStatus = currentForm.reviewStatus || "pending";
        }
        delete payload._id;
        delete payload.__v;
        delete payload.createdAt;
        delete payload.updatedAt;
        delete payload.stepsText;
        delete payload.contentPagesText;
        delete payload.prompt;
        delete payload.promptEdited;
        const url = currentForm._id ? `${endpoint}/${currentForm._id}` : endpoint;
        const assetFiles = payload.assetFiles || [];
        delete payload.assetFiles;
        delete payload.assets;
        let requestBody = payload;
        if (isSheet) {
            requestBody = new FormData();
            Object.entries(payload).forEach(([key, value]) => {
                requestBody.append(key, value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value));
            });
            assetFiles.forEach((file) => requestBody.append("assets", file));
        }
        const { data } = currentForm._id ? await axios.put(url, requestBody) : await axios.post(url, requestBody);
        return data;
    };
    const save = async (event) => {
        event.preventDefault();
        if (!form) return;
        setBusy(true);
        setError("");
        setNotice("");
        try {
            const data = await persistForm(form);
            setNotice(`${isSheet ? "Cheat sheet" : "Roadmap"} saved as ${data.status}.`);
            setForm(null);
            await loadResources();
        } catch (requestError) {
            setError(requestError.response?.data?.error || requestError.message || "Learn resource could not be saved.");
        } finally {
            setBusy(false);
        }
    };
    const generateDraft = async () => {
        const topic = isSheet ? form?.title : form?.topic;
        if (!topic?.trim()) {
            setError(`Enter a ${isSheet ? "cheat sheet title" : "roadmap topic"} before generating.`);
            return;
        }
        setGenerating(true);
        setError("");
        setNotice("");
        try {
            const route = isSheet ? "cheat-sheets" : "roadmaps";
            const language = languages.find((item) => item.slug === form.languageSlug)?.name || "";
            const prompt = form.promptEdited ? form.prompt || "" : promptFor(isSheet, form, language);
            const request = isSheet
                ? { topic, language, languageSlug: form.languageSlug, level: form.level, pageCount: form.pageCount, prompt }
                : { topic, weeks: form.weeks, phaseCount: form.phaseCount, notes: form.notes, prompt };
            if (!request.prompt.trim()) throw new Error("Enter or restore a prompt before generating.");
            const { data } = await axios.post(`${baseUrl}/api/admin/learn/${route}/generate`, request);
            if (isSheet) {
                setForm((current) => ({
                    ...current,
                    title: data.title,
                    slug: slugify(`${current.languageSlug}-${data.title}`),
                    summary: data.summary,
                    description: data.summary,
                    contentPages: data.contentPages,
                    contentPagesText: JSON.stringify(data.contentPages, null, 2),
                    aiGenerated: true,
                    generatedForTopic: data.generatedForTopic,
                    aiTopic: data.aiTopic,
                    status: "draft",
                    reviewStatus: "pending",
                    reviewedAt: null,
                }));
                setNotice("AI pages generated. Preview and edit every page before saving the draft.");
            } else {
                setForm((current) => ({ ...current, ...data, stepsText: JSON.stringify(data.steps, null, 2), status: "draft", reviewStatus: "pending", reviewedAt: null }));
                setNotice("AI draft generated. Review the content, edit if needed, then save it as a draft.");
            }
        } catch (requestError) {
            setError(requestError.response?.data?.error || `${isSheet ? "Cheat sheet" : "Roadmap"} draft could not be generated.`);
        } finally {
            setGenerating(false);
        }
    };
    const reviewCheatSheet = async (checklist) => {
        if (!form?._id) return;
        setReviewing(true);
        setError("");
        setNotice("");
        try {
            const saved = await persistForm(form);
            const { data } = await axios.patch(`${endpoint}/${form._id}/review`, { checklist });
            setForm((current) => ({
                ...current,
                ...saved,
                ...data,
                contentPagesText: JSON.stringify(data.contentPages || [], null, 2),
                assetFiles: [],
                removedAssetIds: [],
            }));
            setResources((current) => current.map((resource) => resource._id === data._id ? data : resource));
            setNotice("Cheat sheet reviewed and approved. Publish it now or set a schedule.");
        } catch (requestError) {
            setError(requestError.response?.data?.error || requestError.message || "Cheat sheet review could not be saved.");
        } finally {
            setReviewing(false);
        }
    };
    const reviewRoadmap = async (checklist) => {
        if (!form?._id) return;
        setReviewing(true);
        setError("");
        setNotice("");
        try {
            if (!form.title.trim() || !form.slug.trim() || !form.topic.trim() || !form.summary.trim()) {
                throw new Error("Complete the roadmap title, slug, topic, and summary before review.");
            }
            if (!form.aiGenerated || form.generatedForTopic !== form.topic) {
                throw new Error("Generate an AI draft for the current topic before review.");
            }
            const steps = JSON.parse(form.stepsText || "[]");
            if (!Array.isArray(steps) || steps.length < 4 || steps.length > 6 || steps.some((step) => !Array.isArray(step.items) || step.items.length < 3 || step.items.length > 4)) {
                throw new Error("The roadmap must contain 4 to 6 phases with 3 to 4 topics each before review.");
            }
            const payload = { ...form, steps, phases: roadmapPhasesFromSteps(steps, form.phases), status: "draft" };
            delete payload._id;
            delete payload.__v;
            delete payload.createdAt;
            delete payload.updatedAt;
            delete payload.stepsText;
            delete payload.prompt;
            delete payload.promptEdited;
            await axios.put(`${endpoint}/${form._id}`, payload);
            const { data } = await axios.patch(`${endpoint}/${form._id}/review`, { checklist });
            setForm((current) => ({ ...current, ...data, stepsText: JSON.stringify(data.steps, null, 2) }));
            setResources((current) => current.map((resource) => resource._id === data._id ? data : resource));
            setNotice("Roadmap review saved. Publish it from the roadmap list when ready.");
        } catch (requestError) {
            setError(requestError.response?.data?.error || requestError.message || "Roadmap review could not be saved.");
        } finally {
            setReviewing(false);
        }
    };
    const publishCheatSheet = async (resource) => {
        setPublishingId(resource._id);
        setError("");
        setNotice("");
        try {
            const scheduledAt = resource.scheduledAt ? new Date(resource.scheduledAt).toISOString() : "";
            const { data } = await axios.patch(`${endpoint}/${resource._id}/publish`, scheduledAt ? { scheduledAt } : {});
            setForm(null);
            setNotice(data.status === "scheduled" ? `"${data.title}" is scheduled for ${new Date(data.scheduledAt).toLocaleString()}.` : `"${data.title}" is published and now visible on the Learn pages.`);
            await loadResources();
        } catch (requestError) {
            setError(requestError.response?.data?.error || "Cheat sheet could not be published.");
        } finally {
            setPublishingId("");
        }
    };
    const publishRoadmap = async (resource) => {
        setError("");
        setNotice("");
        setPublishingId(resource._id);
        try {
            const scheduledAt = resource.scheduledAt ? new Date(resource.scheduledAt).toISOString() : "";
            const { data } = await axios.patch(`${endpoint}/${resource._id}/publish`, scheduledAt ? { scheduledAt } : {});
            setForm(null);
            setNotice(data.status === "scheduled" ? `"${resource.title}" is scheduled for ${new Date(data.scheduledAt).toLocaleString()}.` : `"${resource.title}" is published.`);
            await loadResources();
        } catch (requestError) {
            setError(requestError.response?.data?.error || "Roadmap could not be published.");
        } finally {
            setPublishingId("");
        }
    };
    const remove = async (resource) => {
        if (!window.confirm(`Delete "${resource.title}"? This cannot be undone.`)) return;
        setError("");
        setNotice("");
        try {
            await axios.delete(`${endpoint}/${resource._id}`);
            setNotice("Learn resource deleted.");
            await loadResources();
        } catch (requestError) {
            setError(requestError.response?.data?.error || "Learn resource could not be deleted.");
        }
    };
    const title = isSheet ? "Cheat sheets" : "Roadmaps";
    const Icon = isSheet ? FileText : Map;
    const startCreate = () => {
        setForm(isSheet ? emptySheet(languages[0]?.slug || "") : emptyRoadmap());
        setError("");
        setNotice("");
    };
    return <div className="mx-auto max-w-7xl space-y-5 text-slate-700 dark:text-gray-200">
        <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
                <p className="text-xs font-bold uppercase tracking-[.15em] text-cyan-700 dark:text-cyan-300">Learn resources</p>
                <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">Manage {title.toLowerCase()}</h1>
                <p className="mt-1 text-sm text-slate-500 dark:text-gray-400">{isSheet ? "Create languages, then generate page-based guides or attach uploaded files." : "Generate AI drafts, review every step, then publish approved roadmaps."}</p>
            </div>
            <div className="flex flex-wrap gap-2">
                {isSheet && <button type="button" onClick={() => setShowLanguageForm((open) => !open)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold dark:border-gray-700 dark:bg-gray-900"><Plus size={16} /> Add language</button>}
                <button type="button" onClick={startCreate} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-teal-600 px-4 py-2.5 text-sm font-bold text-white"><Plus size={16} /> Add {isSheet ? "topic" : "roadmap"}</button>
            </div>
        </header>
        {showLanguageForm && isSheet && <form onSubmit={createLanguage} className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <label className={`${fieldLabelClass} min-w-[220px] flex-1`}>New language<input required maxLength={80} value={languageName} onChange={(event) => setLanguageName(event.target.value)} placeholder="e.g. JavaScript" className={fieldControlClass} /></label>
            <button disabled={languageBusy} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 dark:bg-teal-700" type="submit">{languageBusy ? "Adding…" : "Create language"}</button>
        </form>}
        {isSheet && !!languages.length && <div className="flex flex-wrap gap-2" aria-label="Available cheat-sheet languages">{languages.map((language) => <span key={language.slug} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">{language.name}</span>)}</div>}
        {error && !form && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300" role="alert">{error}</p>}
        {notice && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300" role="status">{notice}</p>}
        {form && <ResourceForm
            type={resourceKey}
            value={form}
            languages={languages}
            onChange={setForm}
            onSave={save}
            onCancel={() => setForm(null)}
            busy={busy}
            error={error}
            onGenerate={generateDraft}
            generating={generating}
            onReview={isSheet ? reviewCheatSheet : reviewRoadmap}
            reviewing={reviewing}
            onPublish={isSheet ? publishCheatSheet : publishRoadmap}
            publishing={publishingId === form._id}
        />}
        {loading
            ? <p className="rounded-xl bg-white p-8 text-center text-slate-500 dark:bg-gray-900 dark:text-gray-400">Loading {title.toLowerCase()}…</p>
            : resources.length
                ? <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-gray-800 dark:bg-gray-900">
                    <table className="w-full min-w-[760px] text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-gray-800 dark:text-gray-400">
                            <tr><th className="px-4 py-3">{isSheet ? "Topic" : "Roadmap"}</th><th className="px-4 py-3">{isSheet ? "Language" : "Topic"}</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Review</th><th className="px-4 py-3">Actions</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-gray-800">
                            {resources.map((resource) => {
                                const reviewStatus = resource.reviewStatus || "pending";
                                const languageName = languages.find((language) => language.slug === (resource.languageSlug || resource.topic))?.name || (resource.languageSlug || resource.topic);
                                const StatusIcon = resource.status === "published" ? CheckCircle2 : resource.status === "scheduled" ? CalendarClock : FileText;
                                return <tr key={resource._id}>
                                    <td className="px-4 py-3"><div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><Icon size={15} />{resource.title}</div><small className="text-slate-500 dark:text-gray-400">{isSheet && resource.contentPages?.length ? `${resource.contentPages.length} generated pages · ` : ""}{resource.assets?.length || (resource.assetUrl || resource.pdfUrl ? 1 : 0)} attached file(s) · {resource.slug}{resource.scheduledAt ? ` · ${new Date(resource.scheduledAt).toLocaleString()}` : ""}</small></td>
                                    <td className="px-4 py-3">{isSheet ? languageName : resource.topic}</td>
                                    <td className="px-4 py-3"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${resource.status === "published" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300" : "bg-slate-100 text-slate-600 dark:bg-gray-800 dark:text-gray-300"}`}><StatusIcon size={14} aria-hidden="true" />{resource.status}</span></td>
                                    <td className="px-4 py-3"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${reviewStatus === "approved" ? "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300" : "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"}`}>{reviewStatus === "approved" ? <CheckCircle2 size={14} aria-hidden="true" /> : <CalendarClock size={14} aria-hidden="true" />}{reviewStatus === "approved" ? "Reviewed" : "Needs review"}</span></td>
                                    <td className="px-4 py-3"><div className="flex flex-wrap gap-2">
                                        <button className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold dark:border-gray-700" onClick={() => startEdit(resource)}><Pencil size={13} /> {isSheet ? "Edit / review" : "Review"}</button>
                                        <button className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 dark:border-red-900" onClick={() => remove(resource)}><Trash2 size={13} /> Delete</button>
                                    </div></td>
                                </tr>;
                            })}
                        </tbody>
                    </table>
                </div>
                : <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500 dark:border-gray-700 dark:text-gray-400">No {title.toLowerCase()} yet. {isSheet ? "Create a language and add its first topic." : "Generate a roadmap draft to get started."}</div>}
    </div>;
}
