import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import axios from "axios";
import AdminLearn from "./AdminLearn";

jest.mock("axios", () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        put: jest.fn(),
        patch: jest.fn(),
        post: jest.fn(),
    },
}));

const draftCheatSheet = {
    _id: "sheet-id",
    title: "Java basics",
    slug: "java-basics",
    languageSlug: "java",
    topic: "java",
    status: "draft",
    assets: [{ _id: "asset-id", url: "https://example.test/java.pdf", type: "application/pdf" }],
    sections: [],
};
let cheatSheetStatus = "draft";
let cheatSheetReviewStatus = "pending";
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

beforeEach(() => {
    cheatSheetStatus = "draft";
    cheatSheetReviewStatus = "pending";
    axios.get.mockImplementation((url) => Promise.resolve({ data:
        url.endsWith("/languages") ? [{ name: "Java", slug: "java" }]
            : url.includes("/roadmaps") ? []
                : [{ ...draftCheatSheet, status: cheatSheetStatus }],
    }));
    axios.put.mockResolvedValue({ data: { ...draftCheatSheet, status: "draft", reviewStatus: "pending" } });
    axios.patch.mockImplementation(async (url, body = {}) => {
        if (url.endsWith("/review")) {
            cheatSheetStatus = "review";
            cheatSheetReviewStatus = "approved";
            return { data: { ...draftCheatSheet, status: cheatSheetStatus, reviewStatus: cheatSheetReviewStatus } };
        }
        cheatSheetStatus = body.scheduledAt ? "scheduled" : "published";
        return { data: { ...draftCheatSheet, status: cheatSheetStatus, reviewStatus: cheatSheetReviewStatus, scheduledAt: body.scheduledAt } };
    });
    axios.post.mockReset();
});

afterEach(() => {
    jest.clearAllMocks();
    if (originalCreateObjectURL) URL.createObjectURL = originalCreateObjectURL;
    else delete URL.createObjectURL;
    if (originalRevokeObjectURL) URL.revokeObjectURL = originalRevokeObjectURL;
    else delete URL.revokeObjectURL;
});

test("admin reviews a saved cheat sheet before publishing it", async () => {
    render(<AdminLearn />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit / review" }));
    fireEvent.click(screen.getByLabelText("Content is accurate and complete."));
    fireEvent.click(screen.getByLabelText("Examples and claims are appropriate."));
    fireEvent.click(screen.getByLabelText("Pages are readable and well structured."));
    fireEvent.click(screen.getByRole("button", { name: "Approve cheat sheet" }));

    await waitFor(() => {
        expect(axios.patch).toHaveBeenCalledWith(expect.stringContaining("/cheat-sheets/sheet-id/review"), expect.objectContaining({ checklist: { content: true, claims: true, format: true } }));
    });
    fireEvent.click(await screen.findByRole("button", { name: "Publish cheat sheet" }));

    await waitFor(() => {
        expect(axios.patch).toHaveBeenCalledWith(expect.stringContaining("/cheat-sheets/sheet-id/publish"), {});
    });
    expect(await screen.findByText("published", { exact: true })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publish" })).not.toBeInTheDocument();
});

test("AI cheat sheet drafts show a page preview before saving", async () => {
    const contentPages = Array.from({ length: 3 }, (_, pageIndex) => ({
        heading: `Page ${pageIndex + 1}`,
        subheading: "A useful subheading",
        sections: [{
            heading: "Core idea",
            paragraphs: ["A clear explanation."],
            bullets: ["A practical point."],
            definition: { term: "Concept", explanation: "A concise definition." },
            example: { title: "Example", code: "const answer = 42;", explanation: "This demonstrates the concept." },
        }, { heading: "Practice", paragraphs: ["Try the pattern yourself."], bullets: [], definition: {}, example: {} }],
    }));
    axios.post.mockResolvedValue({
        data: {
            title: "Java fundamentals",
            summary: "A practical Java reference.",
            contentPages,
            aiGenerated: true,
            aiTopic: "Java basics",
            generatedForTopic: "Java basics",
        },
    });
    render(<AdminLearn />);
    fireEvent.click(await screen.findByRole("button", { name: "Add topic" }));
    fireEvent.change(screen.getByLabelText("Topic title"), { target: { value: "Java basics" } });
    fireEvent.change(screen.getByLabelText("Language"), { target: { value: "java" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Prepare learners for practical Java interviews." } });
    const prompt = "Write a concise Java guide with practical examples in Spanish.";
    expect(screen.getByLabelText("Cheat sheet generation prompt").value).toContain("Java basics");
    expect(screen.getByLabelText("Cheat sheet generation prompt").value).toContain("Prepare learners for practical Java interviews.");
    fireEvent.change(screen.getByLabelText("Cheat sheet generation prompt"), { target: { value: prompt } });
    fireEvent.click(screen.getByRole("button", { name: "Generate content with AI" }));

    expect(await screen.findByText("Page-by-page preview")).toBeInTheDocument();
    expect(screen.getAllByText("Java fundamentals")).toHaveLength(2);
    expect(screen.getByText("Page 1")).toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledWith(expect.stringContaining("/cheat-sheets/generate"), expect.objectContaining({ topic: "Java basics", languageSlug: "java", prompt }));
});

test("approved cheat sheets can be scheduled from the admin preview", async () => {
    render(<AdminLearn />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit / review" }));
    fireEvent.click(screen.getByLabelText("Content is accurate and complete."));
    fireEvent.click(screen.getByLabelText("Examples and claims are appropriate."));
    fireEvent.click(screen.getByLabelText("Pages are readable and well structured."));
    fireEvent.click(screen.getByRole("button", { name: "Approve cheat sheet" }));
    await waitFor(() => expect(axios.patch).toHaveBeenCalledWith(
        expect.stringContaining("/cheat-sheets/sheet-id/review"),
        expect.any(Object),
    ));

    const localDate = "2030-01-02T10:00";
    fireEvent.change(screen.getByLabelText(/Schedule \(optional\)/), { target: { value: localDate } });
    fireEvent.click(screen.getByRole("button", { name: "Schedule cheat sheet" }));

    await waitFor(() => expect(axios.patch).toHaveBeenLastCalledWith(
        expect.stringContaining("/cheat-sheets/sheet-id/publish"),
        { scheduledAt: new Date(localDate).toISOString() },
    ));
});

test("cheat sheet form explains the save, review, and publish sequence", async () => {
    render(<AdminLearn />);
    fireEvent.click(await screen.findByRole("button", { name: "Add topic" }));

    expect(screen.getByText(/Save as a private draft, inspect the page preview, approve it/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save draft" })).toBeInTheDocument();
});

test("selected image uploads show thumbnails and can be removed", async () => {
    URL.createObjectURL = jest.fn(() => "blob:learn-preview");
    URL.revokeObjectURL = jest.fn();
    render(<AdminLearn />);
    fireEvent.click(await screen.findByRole("button", { name: "Add topic" }));
    const image = new File(["page"], "page-one.png", { type: "image/png" });

    fireEvent.change(screen.getByLabelText("Choose cheat sheet files"), { target: { files: [image] } });

    expect(await screen.findByText("page-one.png")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Selected upload order" })).getByAltText("")).toHaveAttribute("src", "blob:learn-preview");
    fireEvent.click(screen.getByRole("button", { name: "Remove page-one.png" }));
    expect(screen.queryByText("page-one.png")).not.toBeInTheDocument();
});

test("cheat sheet upload accepts up to 20 images", async () => {
    URL.createObjectURL = jest.fn(() => "blob:learn-preview");
    URL.revokeObjectURL = jest.fn();
    render(<AdminLearn />);
    fireEvent.click(await screen.findByRole("button", { name: "Add topic" }));
    const files = Array.from({ length: 20 }, (_, index) => new File(["page"], `page-${index}.png`, { type: "image/png" }));

    fireEvent.change(screen.getByLabelText("Choose cheat sheet files"), { target: { files } });
    expect(screen.getByRole("list", { name: "Selected upload order" }).children).toHaveLength(20);

    fireEvent.change(screen.getByLabelText("Choose cheat sheet files"), {
        target: { files: [...files, new File(["page"], "page-20.png", { type: "image/png" })] },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/up to 20 JPG\/PNG images/);
    expect(screen.getByRole("list", { name: "Selected upload order" }).children).toHaveLength(20);
});

test("roadmap phases can be edited in the mocked AI preview", async () => {
    const steps = Array.from({ length: 4 }, (_, index) => ({
        title: `Phase ${index + 1} title`,
        weekLabel: `Weeks ${index * 2 + 1}-${index * 2 + 2}`,
        description: "A focused phase.",
        items: ["Topic one", "Topic two", "Topic three"],
        project: "Build a small example.",
    }));
    axios.post.mockResolvedValue({
        data: {
            title: "Java roadmap",
            slug: "java-roadmap",
            topic: "Java",
            weeks: 8,
            summary: "A Java learning plan.",
            aiGenerated: true,
            generatedForTopic: "Java",
            status: "draft",
            reviewStatus: "pending",
            steps,
            phases: steps.map((step) => ({ title: step.title, weekLabel: step.weekLabel, topics: step.items, cheatSheetSlugs: [], project: step.project })),
        },
    });
    render(<AdminLearn view="roadmaps" />);
    fireEvent.click(await screen.findByRole("button", { name: "Add roadmap" }));
    fireEvent.change(screen.getByLabelText("Topic for the roadmap"), { target: { value: "Java" } });
    fireEvent.change(screen.getByLabelText("Summary"), { target: { value: "Build a backend career learning plan." } });
    const prompt = "Build a practical Java roadmap for career changers.";
    expect(screen.getByLabelText("Roadmap generation prompt").value).toContain('"Java"');
    expect(screen.getByLabelText("Roadmap generation prompt").value).toContain("Build a backend career learning plan.");
    fireEvent.change(screen.getByLabelText("Roadmap generation prompt"), { target: { value: prompt } });
    fireEvent.click(screen.getByRole("button", { name: "Generate with AI" }));

    expect(await screen.findByText("Phase 1 title")).toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledWith(expect.stringContaining("/roadmaps/generate"), expect.objectContaining({ topic: "Java", prompt }));
    fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    fireEvent.change(screen.getByLabelText("Phase title"), { target: { value: "Updated phase title" } });
    expect(screen.getByLabelText("Phase title")).toHaveValue("Updated phase title");
});
