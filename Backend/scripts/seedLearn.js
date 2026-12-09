import mongoose from "mongoose";
import dotenv from "dotenv";
import { CheatSheet, LearnLanguage, Roadmap } from "../Modal/Learn.modal.js";

const languageData = [
    { name: "Java", slug: "java", symbol: "J" },
    { name: "Python", slug: "python", symbol: "Py" },
    { name: "SQL", slug: "sql", symbol: "SQL" },
    { name: "JavaScript", slug: "javascript", symbol: "JS" },
    { name: "React", slug: "react", symbol: "Re" },
    { name: "C++", slug: "cpp", symbol: "C++" },
    { name: "DSA", slug: "dsa", symbol: "DS" },
    { name: "HTML and CSS", slug: "html-css", symbol: "</>" },
    { name: "Git", slug: "git", symbol: "Git" },
    { name: "Node.js", slug: "node-js", symbol: "No" },
    { name: "Spring Boot", slug: "spring-boot", symbol: "Sb" },
    { name: "Aptitude", slug: "aptitude", symbol: "Apt" },
];

dotenv.config();

const cheatSheetData = [
    {
        title: "Java fundamentals cheat sheet",
        slug: "java-fundamentals-cheat-sheet",
        topic: "java",
        summary: "A compact review of Java syntax, object-oriented concepts, collections, exceptions, and everyday development habits.",
        sections: [
            { title: "Language basics", items: ["Use static types for variables and method parameters.", "Keep methods focused and use descriptive names.", "Use == for primitive values and equals() for object value comparison."] },
            { title: "Object-oriented programming", items: ["Encapsulation keeps state behind a clear API.", "Prefer composition when a type does not need to be a subtype.", "Use interfaces to describe behavior shared across implementations."] },
            { title: "Collections and errors", items: ["Choose List for ordered values, Set for uniqueness, and Map for key-value lookup.", "Use generics to preserve element types.", "Catch only exceptions you can handle meaningfully."] },
            { title: "Practice checklist", items: ["Write small tests for normal and boundary cases.", "Use a build tool consistently.", "Read compiler errors from the first reported line."] },
        ],
    },
    {
        title: "Python fundamentals cheat sheet",
        slug: "python-fundamentals-cheat-sheet",
        topic: "python",
        summary: "Quick notes for Python collections, functions, exceptions, files, modules, and readable code.",
        sections: [
            { title: "Core syntax", items: ["Use indentation consistently to define blocks.", "Use descriptive snake_case names for variables and functions.", "Use f-strings for readable string interpolation."] },
            { title: "Collections", items: ["Use a list for ordered mutable values.", "Use a tuple for a fixed sequence.", "Use a set for unique values and a dictionary for key-value mappings."] },
            { title: "Functions and errors", items: ["Keep functions small and return values explicitly.", "Catch specific exceptions and preserve useful context.", "Use context managers such as with open(...) for files."] },
            { title: "Practice checklist", items: ["Add type hints when they make interfaces clearer.", "Test empty, typical, and invalid inputs.", "Run scripts in a virtual environment with declared dependencies."] },
        ],
    },
    {
        title: "SQL query cheat sheet",
        slug: "sql-query-cheat-sheet",
        topic: "sql",
        summary: "A practical reminder of query structure, joins, grouping, filtering, and safe parameterized queries.",
        sections: [
            { title: "Query structure", items: ["SELECT columns FROM table WHERE condition;", "Use ORDER BY to make result ordering explicit.", "Use LIMIT when only a sample is needed."] },
            { title: "Joins", items: ["Use INNER JOIN for matching rows from both sides.", "Use LEFT JOIN to keep all rows from the left side.", "Join on keys that represent the intended relationship."] },
            { title: "Aggregation", items: ["Use COUNT, SUM, AVG, MIN, and MAX for common summaries.", "Use GROUP BY for grouped results.", "Use HAVING to filter groups after aggregation."] },
            { title: "Safe query habits", items: ["Use placeholders and parameters instead of string-concatenated user input.", "Select only the columns required.", "Check indexes and query plans for slow queries."] },
        ],
    },
    {
        title: "DSA problem-solving cheat sheet",
        slug: "dsa-problem-solving-cheat-sheet",
        topic: "dsa",
        summary: "A short guide to choosing data structures, reasoning about complexity, and testing algorithm edge cases.",
        sections: [
            { title: "Start with the problem", items: ["Restate the input, output, and constraints.", "Work through a small example by hand.", "List edge cases before choosing an approach."] },
            { title: "Common structures", items: ["Use arrays for indexed sequences.", "Use a hash map for frequent key lookup.", "Use a queue for breadth-first processing and a stack for last-in-first-out work."] },
            { title: "Complexity", items: ["Count how work grows as input size increases.", "Distinguish time complexity from auxiliary space.", "Compare approaches using the stated constraints."] },
            { title: "Before finishing", items: ["Test empty and one-element inputs.", "Check duplicate values and boundary indices.", "Explain why the approach is correct."] },
        ],
    },
    {
        title: "React fundamentals cheat sheet",
        slug: "react-fundamentals-cheat-sheet",
        topic: "react",
        summary: "A compact reference for React components, props, state, effects, lists, and accessible interactions.",
        sections: [
            { title: "Components and props", items: ["Build UI from small reusable components.", "Pass data through props and keep ownership clear.", "Use stable keys when rendering lists."] },
            { title: "State and events", items: ["Use state for values that change the rendered output.", "Keep state as close as practical to its consumers.", "Use functional state updates when next state depends on previous state."] },
            { title: "Effects", items: ["Use effects to synchronize with external systems.", "Declare every reactive dependency used by an effect.", "Clean up subscriptions, timers, and listeners."] },
            { title: "Accessible UI", items: ["Use semantic buttons and links.", "Associate labels with form controls.", "Keep keyboard focus visible and interactions keyboard accessible."] },
        ],
    },
    {
        title: "Aptitude problem-solving cheat sheet",
        slug: "aptitude-problem-solving-cheat-sheet",
        topic: "aptitude",
        summary: "A short reference for checking assumptions, organizing calculations, and working through practice problems.",
        sections: [
            { title: "Number practice", items: ["Estimate an answer before calculating.", "Track units while converting values.", "Check whether the result fits the question."] },
            { title: "Ratios and percentages", items: ["Write down the whole and the part before finding a percentage.", "Reduce ratios to their simplest form.", "Use equivalent fractions to compare values."] },
            { title: "Reasoning", items: ["List the given facts and constraints.", "Test a small example before generalizing.", "Eliminate choices that contradict the conditions."] },
            { title: "Practice checklist", items: ["Read each question carefully.", "Show intermediate steps to catch mistakes.", "Review errors and practise a similar problem."] },
        ],
    },
];

const roadmapData = [
    {
        slug: "java-developer-roadmap",
        title: "Java developer roadmap for freshers",
        topic: "java",
        summary: "A twelve-week path from core Java to a documented project and focused practice.",
        weeks: 12,
        steps: [
            { title: "Core Java basics", weekLabel: "Week 1 to 2", description: "Learn syntax, variables, loops, OOP and collections.", items: ["Variables and data types", "Classes and objects", "Collections", "Exceptions"], cheatSheetSlug: "java-fundamentals-cheat-sheet" },
            { title: "Data structures", weekLabel: "Week 3 to 4", description: "Practise arrays, strings, linked lists, stacks and queues.", items: ["Arrays and strings", "Linked list basics", "Stack and queue", "Complexity basics"], cheatSheetSlug: "dsa-problem-solving-cheat-sheet" },
            { title: "SQL and JDBC", weekLabel: "Week 5", description: "Write joins and aggregate queries, then connect to a database.", items: ["SELECT and JOIN", "GROUP BY", "JDBC connection"], cheatSheetSlug: "sql-query-cheat-sheet" },
            { title: "Spring Boot basics", weekLabel: "Week 6 to 8", description: "Build a REST API with controllers, services and a database.", items: ["REST API", "Dependency injection", "CRUD project"], cheatSheetSlug: "" },
            { title: "Projects and Git", weekLabel: "Week 9 to 10", description: "Publish a project with clear setup and project notes.", items: ["Choose a focused problem", "Build and test features", "Write setup notes"], cheatSheetSlug: "" },
            { title: "Review and practice", weekLabel: "Week 11 to 12", description: "Review fundamentals and explain your project clearly.", items: ["Review Java basics", "Explain one project", "Practise problem solving"], cheatSheetSlug: "java-fundamentals-cheat-sheet" },
        ],
    },
    {
        slug: "python-for-freshers",
        title: "Python roadmap for freshers",
        topic: "python",
        summary: "A ten-week path through Python fundamentals, problem solving, projects and review.",
        weeks: 10,
        steps: [
            { title: "Python foundations", weekLabel: "Week 1 to 2", description: "Practise types, conditions, loops, functions and modules.", items: ["Variables and expressions", "Loops and conditions", "Functions", "Modules and imports"], cheatSheetSlug: "python-fundamentals-cheat-sheet" },
            { title: "Collections and problem solving", weekLabel: "Week 3 to 4", description: "Work with strings, lists, dictionaries, sets and basic algorithms.", items: ["Strings and lists", "Dictionaries and sets", "Sorting and searching", "Edge-case testing"], cheatSheetSlug: "dsa-problem-solving-cheat-sheet" },
            { title: "Files, errors and tests", weekLabel: "Week 5 to 6", description: "Handle files safely and test normal and invalid inputs.", items: ["File handling", "Exceptions", "Unit tests"], cheatSheetSlug: "python-fundamentals-cheat-sheet" },
            { title: "Build a useful project", weekLabel: "Week 7 to 8", description: "Create a small documented tool or application.", items: ["Choose a focused problem", "Build and test features", "Write setup notes"], cheatSheetSlug: "" },
            { title: "Review and practice", weekLabel: "Week 9 to 10", description: "Explain your project and review core skills.", items: ["Revise Python basics", "Explain one project", "Practise problem solving"], cheatSheetSlug: "python-fundamentals-cheat-sheet" },
        ],
    },
    {
        slug: "sql-and-databases-roadmap",
        title: "SQL and databases roadmap",
        topic: "sql",
        type: "Languages",
        level: "Beginner",
        summary: "An eight-week path through query basics, relational design, and practical database work.",
        weeks: 8,
        steps: [
            { title: "Query foundations", weekLabel: "Week 1 to 2", description: "Read and filter relational data with clear SQL queries.", items: ["SELECT and FROM", "WHERE conditions", "ORDER BY and LIMIT"], cheatSheetSlug: "sql-query-cheat-sheet" },
            { title: "Joins and relationships", weekLabel: "Week 3 to 4", description: "Combine related records and understand keys.", items: ["Primary and foreign keys", "INNER and LEFT JOIN", "Join result checks"], cheatSheetSlug: "sql-query-cheat-sheet" },
            { title: "Grouping and design", weekLabel: "Week 5 to 6", description: "Summarize data and model a small relational schema.", items: ["GROUP BY and HAVING", "Aggregate functions", "Basic normalization"], cheatSheetSlug: "sql-query-cheat-sheet" },
            { title: "Build and review", weekLabel: "Week 7 to 8", description: "Create a small database project and explain its queries.", items: ["Design a small schema", "Write parameterized queries", "Document and test"], cheatSheetSlug: "sql-query-cheat-sheet" },
        ],
    },
];

async function seed() {
    const uri = process.env.MONGO_URI || process.env.MongoDBURI;
    if (!uri) throw new Error("Set MONGO_URI or MongoDBURI to seed Learn resources.");
    await mongoose.connect(uri);

    await CheatSheet.deleteOne({ slug: "hr-interview-preparation-cheat-sheet", isDemo: true });

    for (const [order, language] of languageData.entries()) {
        await LearnLanguage.updateOne(
            { slug: language.slug },
            { $set: { ...language, order } },
            { upsert: true, runValidators: true },
        );
    }

    for (const [order, cheatSheet] of cheatSheetData.entries()) {
        await CheatSheet.updateOne(
            { slug: cheatSheet.slug },
            { $set: {
                ...cheatSheet,
                language: cheatSheet.topic,
                languageSlug: cheatSheet.topic,
                level: "Beginner",
                order,
                description: `DEMO placeholder pages. ${cheatSheet.summary}`,
                summary: `DEMO placeholder pages. ${cheatSheet.summary}`,
                kind: "images",
                pages: [],
                pageCount: Math.max(3, cheatSheet.sections.length),
                thumbnailUrl: "",
                status: "published",
                isDemo: true,
                publishedAt: new Date("2026-11-01T00:00:00.000Z"),
            } },
            { upsert: true, runValidators: true },
        );
    }
    for (const roadmap of roadmapData) {
        await Roadmap.updateOne(
            { slug: roadmap.slug },
            { $set: {
                ...roadmap,
                phases: roadmap.steps.map((step) => ({
                    title: step.title,
                    weekLabel: step.weekLabel,
                    topics: step.items,
                    cheatSheetSlugs: step.cheatSheetSlug ? [step.cheatSheetSlug] : [],
                    project: step.description,
                })),
                type: roadmap.type || "Languages",
                level: "Beginner",
                status: "published",
                isDemo: true,
                publishedAt: new Date("2026-11-01T00:00:00.000Z"),
            } },
            { upsert: true, runValidators: true },
        );
    }

    console.log(`Seeded ${roadmapData.length} Learn roadmaps and ${cheatSheetData.length} demo cheat sheets.`);
}

seed().catch((error) => {
    console.error("Could not seed Learn resources:", error);
    process.exitCode = 1;
}).finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect();
});
