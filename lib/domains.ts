// Interview Prep Coach — technical domain banks.
// Rule-based only; no AI API. Each bank is a set of hiring-manager-curated
// questions for one stack, covering technical depth, real-time problems,
// scenario-based design, situational judgement, and design — with a
// "what the hiring manager is checking" line and technical scoring keywords
// on every question.
//
// Role detection: the role title (then the focus field) is scanned for stack
// keywords. A bare "Software Engineer" / "Developer" with no stack hint
// defaults to the .NET bank — the most common stack in this user's world —
// and the practice view says so, inviting the candidate to add their stack
// to the Focus field.

import type { Aspect, ExampleAnswer, PrepQuestion } from "./types";

export type Tier = "junior" | "mid" | "senior";

export function levelTier(level: string): Tier {
  const l = (level || "").toLowerCase();
  if (l.includes("junior")) return "junior";
  if (
    l.includes("senior") ||
    l.includes("lead") ||
    l.includes("manager") ||
    l.includes("director") ||
    l.includes("executive")
  )
    return "senior";
  return "mid";
}

/** One bank question. `juniorText` / `seniorText` override the wording by
    level — junior gets fundamentals, senior gets scale and trade-offs. */
export interface BankQuestion {
  id: string;
  text: string;
  category: string;
  aspect: Aspect;
  whatToShow: string;
  managerCheck: string;
  keywords: string[];
  juniorText?: string;
  seniorText?: string;
  examples?: ExampleAnswer[];
}

export interface DomainBank {
  id: string;
  label: string;
  match: string[];
  /** Stack tools for the cheat sheet — the actual tools of this stack. */
  tools: string[];
  questions: BankQuestion[];
}

function bq(
  id: string,
  text: string,
  category: string,
  aspect: Aspect,
  whatToShow: string,
  managerCheck: string,
  keywords: string[],
  tier?: { juniorText?: string; seniorText?: string },
): BankQuestion {
  return { id, text, category, aspect, whatToShow, managerCheck, keywords, ...tier };
}

export const DOMAIN_BANKS: DomainBank[] = [
  {
    id: "dotnet",
    label: ".NET / C#",
    match: [".net", "c#", "asp.net", "dotnet", "aspnet", "blazor", "xamarin", "maui"],
    tools: ["C#", "ASP.NET Core", "Entity Framework Core", "SQL Server", "Azure", "Visual Studio", "xUnit", "Docker"],
    questions: [
      bq(
        "dotnet-async",
        "Explain async and await in C# — what actually happens when you await a Task, and what goes wrong if you block on it with .Result?",
        "C# language",
        "Technical",
        "A correct mental model of async: tasks, threads, and the deadlock trap.",
        "Can you reason about async correctly, or do you just sprinkle await everywhere and hope?",
        ["async", "await", "task", "thread", "deadlock", "configureawait", "result"],
        {
          juniorText: "What do async and await do in C#, and why would you use them instead of running code synchronously?",
          seniorText: "Explain async and await in C# — what actually happens when you await a Task, what goes wrong if you block on it with .Result, and when would you use ConfigureAwait(false)?",
        },
      ),
      bq(
        "dotnet-linq",
        "You need to filter and aggregate a list of a million orders in memory. Walk me through how you'd do it with LINQ — and where LINQ would hurt you.",
        "C# language",
        "Technical",
        "Deferred execution, allocations, and when LINQ is the wrong tool.",
        "Do you know LINQ is deferred and where it allocates, or do you treat it as magic?",
        ["linq", "ienumerable", "deferred", "where", "select", "aggregate", "memory"],
      ),
      bq(
        "dotnet-pipeline",
        "Walk me through a request's journey through an ASP.NET Core app — middleware, routing, dependency injection — and where you'd put authentication and error handling.",
        "ASP.NET Core",
        "Technical",
        "The pipeline, service lifetimes, and where cross-cutting concerns live.",
        "Do you understand the pipeline and lifetimes, or have you only ever copied Startup.cs?",
        ["middleware", "dependency injection", "scoped", "singleton", "transient", "pipeline", "authentication"],
      ),
      bq(
        "dotnet-ef-n1",
        "A page that used to be fast now fires 200 database queries. How do you find the cause with EF Core, and how do you fix it?",
        "Entity Framework",
        "Technical",
        "Finding the N+1 with logging/profiling, then fixing it with Include, projection, or a split query.",
        "Have you actually debugged an N+1 in production, or do you just know the term?",
        ["ef core", "n+1", "include", "tracking", "query", "lazy loading", "projection"],
      ),
      bq(
        "dotnet-sql",
        "A query on a table with 50 million rows takes 30 seconds. How do you diagnose it, and what do you change?",
        "SQL & databases",
        "Technical",
        "Reading the execution plan and fixing the query — not just adding an index and praying.",
        "Can you read an execution plan and fix the query, or would you just add an index and hope?",
        ["index", "execution plan", "scan", "seek", "statistics", "query", "locking"],
      ),
      bq(
        "dotnet-memleak",
        "It's 9 a.m. and your .NET API's memory has been climbing all night — it's at 90% and still rising. What do you do first, how do you find the cause, and how do you fix it and stop it happening again?",
        "Debugging",
        "Real-time",
        "Calm triage, evidence from a dump or profiler, a fix, and a guard so it never recurs.",
        "Can you stay calm, find the leak with evidence, and fix the cause — not just restart the service?",
        ["memory", "leak", "gc", "dump", "dispose", "event", "profile", "restart"],
      ),
      bq(
        "dotnet-timeout",
        "Your checkout API starts timing out at peak load — 5% of requests fail, but the servers look fine. Walk me through how you find the cause and fix it.",
        "Debugging",
        "Real-time",
        "Measuring first: connection pools, thread pool, database, downstream — then fixing the real bottleneck.",
        "Do you chase the real bottleneck with measurements, or guess and change things at random?",
        ["timeout", "load", "connection pool", "thread pool", "database", "retry", "circuit breaker", "latency"],
      ),
      bq(
        "dotnet-jobs",
        "Here's the situation: your app needs to send 100,000 emails a night, retry failures, and never send the same email twice. Design it — how would you build it in .NET, and what breaks at 10x volume?",
        "System design",
        "Scenario",
        "A design that survives failure: queues, idempotency, retries, dead-letter handling, and scale.",
        "Can you design for failure — retries, duplicates, scale — or does your design only work on the happy path?",
        ["queue", "idempotent", "retry", "background", "hangfire", "hosted service", "dead-letter", "scale"],
        {
          juniorText: "Here's the situation: your app needs to send 1,000 emails a night and retry the ones that fail. How would you build it in .NET?",
          seniorText: "Here's the situation: your app needs to send 100,000 emails a night across three regions, retry failures, and never send the same email twice. Design it — how would you build it in .NET, and what breaks at 10x volume?",
        },
      ),
      bq(
        "dotnet-realtime",
        "You need to add real-time notifications to an ASP.NET Core app. Your options: SignalR, polling, or a message queue with webhooks. Which do you pick for 10,000 concurrent users — and justify it?",
        "System design",
        "Scenario",
        "Comparing real options with numbers and trade-offs, not picking the familiar one.",
        "Can you compare real options with numbers and trade-offs, or do you pick the one you've used before?",
        ["signalr", "websocket", "polling", "queue", "scale", "trade-off", "latency"],
      ),
      bq(
        "dotnet-build-breaker",
        "A teammate keeps merging code that breaks the build and slows the team down. What do you do?",
        "Collaboration",
        "Situational",
        "Fixing the person and the process: a direct conversation plus a guard that stops it recurring.",
        "Do you fix the person or the process — and can you have the hard conversation without making an enemy?",
        ["code review", "ci", "talk", "pair", "standard", "team", "feedback"],
      ),
      bq(
        "dotnet-api-design",
        "Design a versioned public API for an ordering system in ASP.NET Core. How do you structure it, how do you handle breaking changes, and how do you authenticate callers?",
        "Web APIs",
        "Design",
        "An API other teams can live with: resources, versioning, auth, and a plan for breaking changes.",
        "Do you design APIs other teams can live with — versioning, auth, and breaking changes included?",
        ["rest", "versioning", "resource", "status code", "authentication", "jwt", "breaking change", "contract"],
        {
          seniorText: "Design a versioned public API for an ordering system in ASP.NET Core used by 200 external consumers. How do you structure it, evolve it without breaking anyone, and how do you authenticate and rate-limit callers?",
        },
      ),
    ],
  },
  {
    id: "java",
    label: "Java / Spring",
    match: ["java", "spring", "spring boot", "kotlin", "jvm"],
    tools: ["Java", "Spring Boot", "Maven / Gradle", "PostgreSQL / MySQL", "Kafka", "Docker", "Kubernetes", "JUnit"],
    questions: [
      bq(
        "java-gc",
        "Explain how Java's garbage collector works and what you do when an app keeps pausing — what do you measure, and what do you tune?",
        "Java / Spring",
        "Technical",
        "A real model of the GC: generations, pauses, and what to measure before tuning.",
        "Do you understand what the GC actually does, or do you just restart the JVM when it pauses?",
        ["garbage collection", "heap", "gc", "pause", "memory", "generational", "tune"],
      ),
      bq(
        "java-spring",
        "Walk me through a request in a Spring Boot app — from the controller to the database — and explain where dependency injection, transactions, and security fit.",
        "Java / Spring",
        "Technical",
        "How Spring wires a request together: controllers, services, repositories, transactions.",
        "Do you know how Spring wires things together, or have you only ever annotated and hoped?",
        ["spring boot", "controller", "service", "repository", "transactional", "dependency injection", "security"],
      ),
      bq(
        "java-concurrency",
        "Two threads update the same account balance and the numbers come out wrong. Explain what is happening and how you fix it in Java.",
        "Java / Spring",
        "Technical",
        "Precise concurrency reasoning: race conditions, visibility, and the right fix — not synchronized everywhere.",
        "Can you reason about concurrency precisely, or do you sprinkle synchronized everywhere?",
        ["thread", "race condition", "synchronized", "lock", "volatile", "atomic", "concurrent"],
        {
          juniorText: "Two threads update the same counter and the final number is wrong. What is happening, and how do you fix it in Java?",
          seniorText: "Two threads update the same account balance and the numbers come out wrong under load. Explain the race, the visibility problem, and how you fix it — lock, atomic, or a different design?",
        },
      ),
      bq(
        "java-sql",
        "A Spring Data query that worked in dev is slow in production. How do you find out why and fix it?",
        "SQL & databases",
        "Technical",
        "Looking at the SQL the ORM actually runs, then fixing the query or the mapping.",
        "Can you diagnose a slow query with evidence, or do you blame the database and move on?",
        ["query", "index", "execution plan", "n+1", "lazy", "fetch", "jpa", "hibernate"],
      ),
      bq(
        "java-500s",
        "Your Spring Boot service starts throwing 500s after a deploy, and the error rate is climbing. What do you do in the first 15 minutes?",
        "Incidents",
        "Real-time",
        "Stabilise first, investigate second: rollback, comms, then root cause.",
        "Do you stabilise first and investigate second, or debug in production while users are down?",
        ["rollback", "logs", "metrics", "deploy", "health check", "incident", "alert"],
      ),
      bq(
        "java-cpu",
        "A Java service's CPU is pinned at 100% in production but the traffic is normal. How do you find what is actually burning the CPU?",
        "Debugging",
        "Real-time",
        "Proving it with a thread dump and a profile instead of guessing.",
        "Can you prove what is wrong with a thread dump and a profile, instead of guessing?",
        ["thread dump", "cpu", "profiling", "jstack", "hot loop", "gc", "memory"],
      ),
      bq(
        "java-ratelimit",
        "Here's the situation: your public API is being hammered by one client and it is degrading service for everyone else. Design a rate limiter — where does it live, how does it work, and what happens when it triggers?",
        "System design",
        "Scenario",
        "A control that protects the system without punishing good clients.",
        "Can you design a control that protects the system without punishing good clients?",
        ["rate limit", "token bucket", "redis", "gateway", "quota", "throttle", "fair"],
      ),
      bq(
        "java-monolith",
        "Your team wants to split a Spring monolith into microservices. When would you say no — and if you said yes, what would you split first and how?",
        "System design",
        "Scenario",
        "Knowing the real cost of distributed systems before splitting.",
        "Do you understand the real cost of distributed systems, or do you split because it is fashionable?",
        ["microservices", "monolith", "bounded context", "split", "database", "trade-off", "distributed"],
      ),
      bq(
        "java-vague-req",
        "A product owner gives you a requirement that is vague and the deadline is this week. What do you do?",
        "Stakeholders",
        "Situational",
        "Slowing down for ten minutes to ask the right question instead of building the wrong thing fast.",
        "Do you build the wrong thing fast, or slow down for ten minutes and ask the right question?",
        ["clarify", "assumption", "ask", "scope", "mvp", "communicate", "stakeholder"],
      ),
      bq(
        "java-cache",
        "Design the caching strategy for a product catalogue API that gets 10,000 reads a second and changes a few times a day. What do you cache, where, and how do you invalidate it?",
        "Design patterns",
        "Design",
        "Invalidation and staleness thought through up front — not after the first stale-data bug.",
        "Do you think about invalidation and staleness up front, or does your cache become the next bug?",
        ["cache", "redis", "ttl", "invalidate", "cache-aside", "stale", "consistency"],
      ),
    ],
  },
  {
    id: "python",
    label: "Python",
    match: ["python", "django", "flask", "fastapi", "pandas"],
    tools: ["Python", "Django / FastAPI", "pandas", "PostgreSQL", "Docker", "pytest", "AWS"],
    questions: [
      bq(
        "python-gil",
        "Explain the GIL — what it is, what it actually limits, and when you would use threads, asyncio, or multiprocessing instead.",
        "Python",
        "Technical",
        "A real understanding of the GIL and the right concurrency tool for the job.",
        "Do you actually understand the GIL, or do you repeat 'Python is slow' and move on?",
        ["gil", "thread", "asyncio", "multiprocessing", "cpu-bound", "io-bound", "concurrency"],
        {
          juniorText: "What is the GIL in Python, and why does it matter when you want to do two things at once?",
          seniorText: "Explain the GIL — what it is, what it actually limits, and when you would use threads, asyncio, or multiprocessing — and what changes with free-threaded Python?",
        },
      ),
      bq(
        "python-framework",
        "Walk me through a request in a Django or FastAPI app — routing, validation, the ORM, and where you'd put business logic.",
        "Python",
        "Technical",
        "Knowing where the framework ends and your code begins.",
        "Do you know where the framework ends and your code begins?",
        ["django", "fastapi", "orm", "validation", "middleware", "routing", "business logic"],
      ),
      bq(
        "python-bigfile",
        "You need to process a 5GB CSV file on a machine with 4GB of RAM. How do you do it in Python without running out of memory?",
        "Python",
        "Technical",
        "Streaming, generators, and chunking instead of loading everything at once.",
        "Do you think about memory and streaming, or load everything and hope?",
        ["generator", "streaming", "chunk", "pandas", "memory", "iterator", "lazy"],
      ),
      bq(
        "python-orm",
        "A Django query is slow and the ORM generated SQL you did not expect. How do you find it and fix it?",
        "SQL & databases",
        "Technical",
        "Looking at the SQL your ORM actually runs — select_related, prefetch, and the N+1.",
        "Can you look at the SQL your ORM actually runs, or is it a black box to you?",
        ["orm", "query", "select_related", "prefetch", "n+1", "index", "sql"],
      ),
      bq(
        "python-silent-job",
        "A nightly Python job that feeds the dashboard failed silently for three days and nobody noticed. What do you do now, and how do you make sure it never happens again?",
        "Incidents",
        "Real-time",
        "Fixing the silence as well as the failure: alerts, logging, and proof it ran.",
        "Do you fix the silence as well as the failure — alerts, logging, and proof it ran?",
        ["alert", "logging", "monitor", "retry", "idempotent", "silent failure", "cron"],
      ),
      bq(
        "python-slow-api",
        "Your FastAPI endpoint takes 8 seconds under load. The database looks fine. How do you find the real cause?",
        "Debugging",
        "Real-time",
        "Measuring before optimising: profile, pools, and the actual hot path.",
        "Do you measure before you optimise, or rewrite things on a hunch?",
        ["profile", "latency", "async", "connection pool", "cache", "n+1", "measure"],
      ),
      bq(
        "python-pipeline",
        "Here's the situation: you need to ingest 2 million events a day from three sources, clean them, and load them into a warehouse every hour. Design the pipeline — what breaks, and how do you know it worked?",
        "Data engineering",
        "Scenario",
        "A pipeline that fails loudly and recovers cleanly, with bad data stopped — not slipped through.",
        "Can you design a pipeline that fails loudly and recovers cleanly, or does bad data slip through quietly?",
        ["pipeline", "etl", "queue", "idempotent", "schema", "monitoring", "retry", "warehouse"],
        {
          juniorText: "Here's the situation: you need to load a daily CSV with 100,000 rows into a database, clean it, and report on it. Design the pipeline — what breaks, and how do you know it worked?",
          seniorText: "Here's the situation: you need to ingest 2 million events a day from three sources, clean them, and load them into a warehouse every hour, with exactly-once semantics. Design the pipeline — what breaks, and how do you know it worked?",
        },
      ),
      bq(
        "python-framework-choice",
        "You are starting a new internal tool: Django, FastAPI, or Flask. Which do you pick — and what would change your mind?",
        "Design patterns",
        "Scenario",
        "Choosing with reasons tied to the problem, not the framework you like.",
        "Can you choose with reasons tied to the problem, not just the framework you like?",
        ["django", "fastapi", "flask", "trade-off", "orm", "async", "ecosystem"],
      ),
      bq(
        "python-pr-conflict",
        "A senior developer rejects your pull request and you think they are wrong. What do you do?",
        "Collaboration",
        "Situational",
        "Disagreeing with evidence and grace — and being able to accept being wrong.",
        "Can you disagree with evidence and grace — and accept being wrong?",
        ["code review", "discuss", "evidence", "standard", "learn", "escalate", "team"],
      ),
      bq(
        "python-booking-api",
        "Design a REST API for a booking system in Python. How do you structure resources, handle payments safely, and make it idempotent?",
        "Web APIs",
        "Design",
        "Designing for the failure modes: double charges, retries, partial failures.",
        "Do you design for the failure modes — double charges, retries, partial failures?",
        ["rest", "idempotent", "resource", "payment", "webhook", "versioning", "validation"],
      ),
    ],
  },
  {
    id: "react",
    label: "JavaScript / TypeScript + React",
    match: ["react", "javascript", "typescript", "node", "angular", "vue", "frontend", "front-end", "front end", "next.js", "nextjs"],
    tools: ["TypeScript", "React", "Node.js", "Next.js", "Jest / Vitest", "Vite", "Docker"],
    questions: [
      bq(
        "react-render",
        "Explain how React decides what to re-render — and what do you do when a list of 1,000 rows makes the page sluggish?",
        "React",
        "Technical",
        "The rendering model: state, props, memoisation — and when to virtualise instead.",
        "Do you understand React's rendering model, or do you wrap everything in useMemo and hope?",
        ["re-render", "memo", "usememo", "usecallback", "key", "virtualisation", "state"],
        {
          juniorText: "What makes a React component re-render, and how would you stop a list from re-rendering every time you type?",
          seniorText: "Explain how React decides what to re-render, how the reconciler and concurrent features change that, and what you do when a list of 1,000 rows makes the page sluggish?",
        },
      ),
      bq(
        "react-ts",
        "What does TypeScript actually catch that JavaScript doesn't — and where do you still need runtime checks?",
        "React",
        "Technical",
        "Using types to model the domain — and knowing where the type system ends.",
        "Do you use types to model the domain, or just sprinkle 'any' until it compiles?",
        ["typescript", "type", "interface", "generic", "union", "runtime", "narrowing"],
      ),
      bq(
        "react-state",
        "Your app's state is spread across ten components and props are drilling five levels deep. How do you restructure it?",
        "React",
        "Technical",
        "Knowing which state belongs where — local, lifted, context, or server state.",
        "Do you know which state belongs where — or does everything end up in one global store?",
        ["state", "context", "redux", "zustand", "props", "lifting", "server state"],
      ),
      bq(
        "react-perf",
        "A page takes 6 seconds to load on a slow connection. How do you find out why and make it fast?",
        "React",
        "Technical",
        "Measuring the real bottleneck: bundle, network, images, render — then fixing it.",
        "Do you measure the real bottleneck, or just add a loading spinner?",
        ["bundle", "lazy", "code splitting", "cache", "lighthouse", "network", "image"],
      ),
      bq(
        "react-invisible-bug",
        "Users report that the checkout button sometimes does nothing — no error, no log, nothing. How do you reproduce and fix a bug you cannot see?",
        "Debugging",
        "Real-time",
        "Instrumenting and reproducing the invisible bug instead of waiting for it to happen again.",
        "Can you instrument and reproduce the invisible bug, or do you wait for it to happen again?",
        ["reproduce", "error boundary", "logging", "sentry", "race condition", "state", "async"],
      ),
      bq(
        "react-cached-deploy",
        "A deploy breaks the app for 20% of users — the ones on an old cached version. What do you do right now, and how do you prevent it next time?",
        "Incidents",
        "Real-time",
        "Having a rollback plan before you ship — and understanding cache invalidation.",
        "Do you have a rollback plan before you ship, or do you learn about cache invalidation in production?",
        ["cache", "version", "rollback", "deploy", "service worker", "cdn", "breaking change"],
      ),
      bq(
        "react-dashboard",
        "Here's the situation: build a dashboard that shows live data for 5,000 users, updating every second, without melting the browser. How do you design it?",
        "System design",
        "Scenario",
        "Designing for the update rate and the render cost — not re-rendering everything every second.",
        "Do you design for the update rate and the render cost — or just re-render everything every second?",
        ["websocket", "throttle", "virtualisation", "state", "performance", "polling", "sse"],
        {
          juniorText: "Here's the situation: build a dashboard that shows live data updating every few seconds. How do you design it so the page stays fast?",
          seniorText: "Here's the situation: build a dashboard that shows live data for 5,000 users, updating every second, without melting the browser. How do you design the data flow, the updates, and the rendering?",
        },
      ),
      bq(
        "react-data-fetch",
        "You need to load a list, a detail view, and a search — all from different endpoints. REST calls, GraphQL, or a server-component approach? Choose and justify it.",
        "System design",
        "Scenario",
        "Justifying the choice with the actual data needs, not the hype.",
        "Can you justify the choice with the actual data needs, not the hype?",
        ["graphql", "rest", "fetch", "cache", "server component", "trade-off", "loading"],
      ),
      bq(
        "react-conflict",
        "Design wants one thing, product wants another, and you are caught in the middle. How do you handle it?",
        "Stakeholders",
        "Situational",
        "Resolving it with the user in mind instead of building what the loudest voice asked for.",
        "Do you resolve it with the user in mind, or just build what the loudest voice asked for?",
        ["design", "product", "trade-off", "prototype", "user", "communicate", "decide"],
      ),
      bq(
        "react-forms",
        "Design a multi-step form with validation, autosave, and a payment step. How do you structure it so a failed step never loses the user's data?",
        "Design patterns",
        "Design",
        "Thinking about the user's data and the failure cases — not just the happy path.",
        "Do you think about the user's data and the failure cases, or just the happy path?",
        ["form", "validation", "state", "autosave", "error", "accessibility", "payment"],
      ),
    ],
  },
  {
    id: "data",
    label: "Data / SQL / Analytics",
    match: ["data analyst", "data engineer", "data scientist", "data ", "analytics", "sql", "bi ", "power bi", "tableau", "etl", "business intelligence"],
    tools: ["SQL", "Python (pandas)", "Power BI / Tableau", "dbt", "Snowflake / BigQuery", "Excel"],
    questions: [
      bq(
        "data-sql",
        "Write the approach for this: find customers who bought in January but not in February, from a table with 100 million rows. How do you make it fast?",
        "SQL & databases",
        "Technical",
        "SQL that is correct and fast — anti-joins, indexes, and partitioning.",
        "Can you write SQL that is correct and fast — or just SQL that runs?",
        ["join", "anti-join", "not exists", "index", "partition", "window", "cte"],
      ),
      bq(
        "data-model",
        "Design a data model for an e-commerce analytics warehouse: orders, customers, products. Star schema or something else — and why?",
        "Data modelling",
        "Technical",
        "Designing for the questions the business will ask, not mirroring the source tables.",
        "Do you design for the questions the business will ask, or just mirror the source tables?",
        ["star schema", "fact", "dimension", "surrogate key", "snowflake", "grain", "slowly changing"],
        {
          juniorText: "Design a simple data model for an online store: orders, customers, products. What tables do you need, and how do they link?",
          seniorText: "Design a data model for an e-commerce analytics warehouse: orders, customers, products, with slowly changing dimensions and late-arriving facts. Star schema or something else — and why?",
        },
      ),
      bq(
        "data-quality",
        "How do you know whether a dataset is trustworthy — and what do you do when you find it isn't?",
        "Data modelling",
        "Technical",
        "Checking the data before analysing it: profiling, reconciliation, lineage.",
        "Do you check the data before you analyse it, or build a dashboard on numbers nobody verified?",
        ["data quality", "validation", "null", "duplicate", "reconciliation", "lineage", "profiling"],
      ),
      bq(
        "data-tool-choice",
        "You need to transform 10 million rows a day in Python. Pandas, Polars, SQL, or Spark — how do you choose, and what does your pipeline look like?",
        "Data engineering",
        "Technical",
        "Picking the tool by the shape of the data, not the one you know best.",
        "Do you pick the tool by the shape of the data, or use the one you know for everything?",
        ["pandas", "polars", "spark", "sql", "pipeline", "memory", "partition"],
      ),
      bq(
        "data-dashboard-wrong",
        "It's Monday morning and the executive dashboard shows revenue down 40% overnight. The business is panicking. What do you do first?",
        "Analysis",
        "Real-time",
        "Checking the data before reporting the problem — and communicating while you investigate.",
        "Do you check the data before you report the problem — and do you communicate while you investigate?",
        ["validate", "source", "pipeline", "reconciliation", "communicate", "incident", "root cause"],
      ),
      bq(
        "data-etl-fail",
        "Your daily ETL failed at 3 a.m. and the 9 a.m. report is now wrong. Walk me through how you recover and what you change so it doesn't happen again.",
        "Data engineering",
        "Real-time",
        "Recovering cleanly and fixing the silence — backfills, alerts, and idempotency.",
        "Can you recover cleanly and fix the silence — or does the same failure happen next week?",
        ["etl", "retry", "backfill", "idempotent", "alert", "sla", "monitoring"],
      ),
      bq(
        "data-source-truth",
        "Here's the situation: three teams each report revenue differently and nobody trusts the numbers. Design one source of truth — what do you build, and how do you get everyone to use it?",
        "Data modelling",
        "Scenario",
        "Fixing the definition problem, not just building another dashboard.",
        "Can you fix the definition problem, not just build another dashboard?",
        ["source of truth", "metric", "definition", "governance", "dashboard", "stakeholder"],
        {
          juniorText: "Here's the situation: two teams report the same number differently. How do you find out which one is right, and what do you do about it?",
          seniorText: "Here's the situation: three teams each report revenue differently, the definitions live in spreadsheets, and nobody trusts the numbers. Design one source of truth — what do you build, and how do you get everyone to use it?",
        },
      ),
      bq(
        "data-ab-test",
        "Product wants to test a new checkout flow. Design the experiment — how do you pick the metric, the sample size, and what would make you stop the test early?",
        "Metrics",
        "Scenario",
        "Designing an experiment that can actually answer the question.",
        "Do you design experiments that can actually answer the question — or just split traffic and hope?",
        ["experiment", "hypothesis", "sample size", "significance", "guardrail", "metric", "randomisation"],
      ),
      bq(
        "data-defend-number",
        "A director asks you for a number that supports a decision they have already made, but your analysis says the opposite. What do you do?",
        "Stakeholders",
        "Situational",
        "Defending the honest number instead of handing over the one they want.",
        "Will you defend the honest number, or hand over the number they want?",
        ["integrity", "evidence", "communicate", "stakeholder", "honest", "recommendation"],
      ),
      bq(
        "data-metrics-framework",
        "Design the metrics for a new product launch: what is the north-star metric, what are the guardrails, and how would you know in week two whether it is working?",
        "Metrics",
        "Design",
        "Defining success before you launch — not declaring victory afterwards.",
        "Do you define success before you launch — or declare victory afterwards?",
        ["north star", "metric", "guardrail", "funnel", "cohort", "baseline"],
      ),
    ],
  },
  {
    id: "devops",
    label: "DevOps / Cloud / SRE",
    match: ["devops", "sre", "site reliability", "platform engineer", "cloud engineer", "kubernetes", "terraform", "infrastructure"],
    tools: ["AWS / Azure / GCP", "Docker", "Kubernetes", "Terraform", "GitHub Actions", "Prometheus + Grafana", "Linux / Bash"],
    questions: [
      bq(
        "devops-cicd",
        "Design a CI/CD pipeline for a team that deploys five times a day. What runs on every commit, what gates a release, and what happens when a check fails?",
        "CI/CD",
        "Technical",
        "A pipeline that catches problems early — not one that just moves code faster.",
        "Do you design a pipeline that catches problems early, or one that just moves code faster?",
        ["pipeline", "ci/cd", "test", "gate", "deploy", "rollback", "artifact"],
      ),
      bq(
        "devops-containers",
        "Explain how you would containerise a three-tier app and run it in the cloud — what goes where, and how do the pieces talk to each other?",
        "Containers & cloud",
        "Technical",
        "Understanding the pieces and their failure modes — not just following a tutorial.",
        "Do you understand the pieces and their failure modes, or can you only follow a tutorial?",
        ["docker", "kubernetes", "container", "network", "service", "ingress", "cloud"],
      ),
      bq(
        "devops-iac",
        "Your infrastructure is half manual, half Terraform, and nobody knows what is actually running. How do you fix that?",
        "Containers & cloud",
        "Technical",
        "Treating infrastructure as reviewed, versioned code — not clicks in a console.",
        "Do you treat infrastructure as code that is reviewed and versioned — or as clicks in a console?",
        ["terraform", "infrastructure as code", "drift", "state", "module", "version"],
      ),
      bq(
        "devops-monitoring",
        "What do you monitor, and how do you decide what pages you at 3 a.m. versus what can wait until morning?",
        "Monitoring",
        "Technical",
        "Alerting on symptoms users feel, with SLOs and error budgets behind them.",
        "Do you alert on symptoms users feel, or on every metric that moves?",
        ["monitoring", "alert", "slo", "sli", "error budget", "dashboard", "on-call"],
      ),
      bq(
        "devops-outage",
        "The main service is down, the status page is red, and the CEO is asking for an ETA. Walk me through your first 30 minutes.",
        "Incidents",
        "Real-time",
        "Mitigate first, communicate clearly, learn afterwards — not debugging silently while everyone waits.",
        "Do you mitigate first, communicate clearly, and learn afterwards — or debug silently while everyone waits?",
        ["incident", "triage", "rollback", "communicate", "runbook", "mitigate", "postmortem"],
      ),
      bq(
        "devops-slow",
        "The system is slow but nothing is down — p99 latency doubled overnight. How do you find the cause?",
        "Debugging",
        "Real-time",
        "Narrowing a slowdown with evidence instead of restarting things and hoping.",
        "Can you narrow a slowdown with evidence, or do you restart things and hope?",
        ["latency", "p99", "profile", "database", "cache", "saturation", "deploy"],
      ),
      bq(
        "devops-scale",
        "Here's the situation: traffic is about to triple for a one-day sale. What do you change before the day, and what do you watch during it?",
        "System design",
        "Scenario",
        "Preparing for the peak with a plan, a load test, and a rollback — not crossed fingers.",
        "Do you prepare for the peak with a plan and a rollback — or cross your fingers?",
        ["scale", "load test", "autoscaling", "cache", "rate limit", "capacity", "rollback"],
        {
          juniorText: "Here's the situation: traffic is about to double for a product launch. What do you check before the day, and what do you watch during it?",
          seniorText: "Here's the situation: traffic is about to triple for a one-day sale, across three regions, with a hard revenue target. What do you change before the day, and what do you watch during it?",
        },
      ),
      bq(
        "devops-zero-downtime",
        "Design a zero-downtime deployment for a database migration that renames a column. How do you do it without breaking the running app?",
        "Deployment",
        "Scenario",
        "Expand-and-contract, backward compatibility, and a rollback — the migration no user notices.",
        "Do you understand expand-and-contract, or would your migration take the site down?",
        ["migration", "expand", "contract", "blue-green", "canary", "backward compatible", "rollback"],
      ),
      bq(
        "devops-leaked-secret",
        "You discover a leaked credential in a public repo. What do you do — and in what order?",
        "Security",
        "Situational",
        "Acting fast and in the right order: contain, rotate, audit, prevent.",
        "Do you act fast and in the right order — contain, rotate, audit — or just delete the file?",
        ["rotate", "revoke", "audit", "secret", "incident", "communicate", "prevent"],
      ),
      bq(
        "devops-dr",
        "Design the backup and disaster-recovery plan for a system that cannot lose more than 15 minutes of data. What do you back up, how often, and how do you prove it works?",
        "Reliability",
        "Design",
        "Tested restores and honest RPO/RTO numbers — not a backup plan that is a hope and a prayer.",
        "Do you test restores, or is your backup plan a hope and a prayer?",
        ["backup", "rpo", "rto", "restore", "test", "replication", "disaster recovery"],
        {
          seniorText: "Design the backup and disaster-recovery plan for a system that cannot lose more than 15 minutes of data or be down more than an hour, across two regions. What do you back up, how often, and how do you prove it works?",
        },
      ),
    ],
  },
  {
    id: "qa",
    label: "QA / Testing",
    match: ["qa", "quality assurance", "test engineer", "tester", "sdet", "quality engineer"],
    tools: ["Selenium / Playwright", "Cypress", "Postman", "JUnit / pytest", "Jenkins / GitHub Actions", "TestRail", "SQL"],
    questions: [
      bq(
        "qa-strategy",
        "How do you decide what to test for a new feature — and what do you deliberately not test?",
        "Test strategy",
        "Technical",
        "Testing by risk, not trying to test everything and finishing nothing.",
        "Do you test by risk, or try to test everything and finish nothing?",
        ["test strategy", "risk", "coverage", "priority", "acceptance", "edge case"],
      ),
      bq(
        "qa-api",
        "How do you test an API properly — beyond 'it returns 200'?",
        "Test automation",
        "Technical",
        "Testing the contract and the failure modes, not just the happy path.",
        "Do you test the contract and the failure modes, or just the happy path?",
        ["api", "contract", "status code", "schema", "edge case", "auth", "postman"],
      ),
      bq(
        "qa-flaky-suite",
        "Your automation suite takes 3 hours and fails randomly. What do you do?",
        "Test automation",
        "Technical",
        "Fixing the trust problem — flakiness, speed, ownership — instead of adding more tests on top.",
        "Do you fix the trust problem — flakiness, speed, ownership — or add more tests on top?",
        ["flaky", "automation", "suite", "parallel", "quarantine", "ci", "stable"],
      ),
      bq(
        "qa-test-design",
        "How do you design test cases for a date-picker that has to work across time zones?",
        "Test strategy",
        "Technical",
        "Thinking in boundaries and equivalence classes instead of testing the example in the ticket.",
        "Do you think in boundaries and edge cases, or just test the example in the ticket?",
        ["edge case", "boundary", "timezone", "equivalence", "test case", "data"],
      ),
      bq(
        "qa-release-day-bug",
        "It's 4 p.m. on release day and you find a bug that corrupts user data — but only in a rare case. What do you do?",
        "Judgement",
        "Real-time",
        "Making the release call with evidence — and communicating it so the business trusts it.",
        "Can you make the release call with evidence — and communicate it so the business trusts it?",
        ["severity", "escalate", "release", "block", "communicate", "risk", "workaround"],
      ),
      bq(
        "qa-login-bug",
        "Support reports that users can't log in — but only some of them, and only sometimes. How do you investigate?",
        "Debugging",
        "Real-time",
        "Narrowing the pattern before guessing: who, when, what changed.",
        "Do you narrow the pattern before you guess — who, when, what changed?",
        ["reproduce", "logs", "pattern", "environment", "data", "triage", "narrow"],
      ),
      bq(
        "qa-payment-plan",
        "Here's the situation: a new payment flow launches next week. Design the test plan — what do you test, in what order, and what would make you block the release?",
        "Test strategy",
        "Scenario",
        "Testing the money paths and the failure modes — not just clicking through once.",
        "Do you test the money paths and the failure modes — or just click through once?",
        ["test plan", "payment", "end to end", "regression", "block", "risk", "scenario"],
        {
          juniorText: "Here's the situation: a new signup flow launches next week. Design the test plan — what do you test, in what order, and what would make you block the release?",
          seniorText: "Here's the situation: a new payment flow launches next week across three countries, with refunds and partial payments. Design the test plan — what do you test, in what order, and what would make you block the release?",
        },
      ),
      bq(
        "qa-no-requirements",
        "You are asked to test a feature with no requirements and no spec. What do you do?",
        "Exploration",
        "Scenario",
        "Testing without a spec: explore, model, and ask — instead of waiting for paperwork.",
        "Can you test without a spec — explore, model, and ask — or do you wait for paperwork?",
        ["exploratory", "ask", "model", "risk", "learn", "charter", "requirements"],
      ),
      bq(
        "qa-bug-dispute",
        "A developer says your bug 'works as designed' and closes the ticket. You disagree. What do you do?",
        "Collaboration",
        "Situational",
        "Arguing with evidence and the user's impact — not with opinions.",
        "Do you argue with evidence and the user's impact — or with opinions?",
        ["bug", "evidence", "reproduce", "discuss", "user", "impact", "escalate"],
      ),
      bq(
        "qa-regression",
        "Design a regression strategy for a product that ships weekly: what runs every time, what runs before release, and how do you keep the suite fast and trustworthy?",
        "Test automation",
        "Design",
        "A suite that stays fast and trusted — not one everyone ignores.",
        "Do you design a suite that stays fast and trusted — or one that everyone ignores?",
        ["regression", "suite", "ci", "smoke", "coverage", "fast", "maintain"],
        {
          seniorText: "Design a regression strategy for a product that ships weekly across five teams: what runs every time, what runs before release, who owns failures, and how do you keep the suite fast and trustworthy?",
        },
      ),
    ],
  },
];

// ---- Detection & construction ----

/** Padded text for whole-word-ish keyword matching (so "java" does not
    match "javascript"). */
function padded(text: string): string {
  return ` ${text.toLowerCase().replace(/[^a-z0-9#.+]+/g, " ").replace(/\s+/g, " ").trim()} `;
}

function bankMatches(bank: DomainBank, haystack: string): boolean {
  const h = padded(haystack);
  return bank.match.some((m) => {
    const needle = m.toLowerCase();
    // Multi-word patterns match as phrases; single words need boundaries.
    if (needle.includes(" ")) return h.includes(` ${needle} `);
    return h.includes(` ${needle} `) || h.includes(` ${needle}/`) || h.endsWith(` ${needle}`);
  });
}

/**
 * Detect the technical domain from the role title first, then the focus
 * field (the user can type their stack there, e.g. ".NET, Azure").
 * Returns null when nothing matches — except a bare "Software Engineer" /
 * "Developer" title, which defaults to the .NET bank (see the file header).
 */
export function detectDomain(role: string, focus?: string): DomainBank | null {
  const roleText = role || "";
  for (const bank of DOMAIN_BANKS) {
    if (bankMatches(bank, roleText)) return bank;
  }
  if (focus) {
    for (const bank of DOMAIN_BANKS) {
      if (bankMatches(bank, focus)) return bank;
    }
  }
  const r = padded(roleText);
  const genericDev =
    r.includes(" software engineer ") ||
    r.includes(" software developer ") ||
    r.trim() === "developer" ||
    r.trim() === "software engineer" ||
    r.includes(" full stack ") ||
    r.includes(" full-stack ") ||
    r.includes(" backend ") ||
    r.includes(" frontend ") ||
    r.includes(" front end ");
  if (genericDev) {
    return DOMAIN_BANKS.find((b) => b.id === "dotnet") ?? null;
  }
  return null;
}

/** Resolve a bank question to a plan question, applying the level wording. */
export function buildDomainQuestions(bank: DomainBank, tier: Tier): PrepQuestion[] {
  return bank.questions.map((q) => ({
    id: q.id,
    text:
      tier === "junior" && q.juniorText
        ? q.juniorText
        : tier === "senior" && q.seniorText
          ? q.seniorText
          : q.text,
    category: q.category,
    aspect: q.aspect,
    whatToShow: q.whatToShow,
    managerCheck: q.managerCheck,
    keywords: q.keywords,
    examples: q.examples,
  }));
}

/** Find a bank by its label (used for follow-ups on saved plans). */
export function bankByLabel(label: string | null | undefined): DomainBank | null {
  if (!label) return null;
  return DOMAIN_BANKS.find((b) => b.label === label) ?? null;
}
