/** Строка к строке с frontend.ts и backend.ts: название и заметка. Значки и ссылки берутся оттуда. */
export const FRONTEND_EN = `How the web works | What happens between typing an address and seeing the page
The path of a request | The browser finds the server, opens a connection and gets HTML. Be able to explain it step by step
HTTP | Methods, status codes, headers. Open the Network tab and take one request apart
Domains and DNS | How a name turns into an IP address, what A and CNAME records are
How the browser draws a page | DOM, styles, layout, paint. All performance advice grows from here
HTML | The skeleton of a page and the meaning of each part
Semantics | header, nav, main, article, button instead of div for everything. Search engines and screen readers rely on it
Forms | Fields, labels, validation without JavaScript, submitting
Images and media | alt, srcset, lazy loading, modern formats
Meta tags and SEO | title, description, Open Graph: how the page looks in search and in chats
Practice: a page about you | No CSS. Run it through the validator and walk through it with the keyboard
CSS | Looks right on any screen
Basics | Without this the rest feels like magic
Selectors and specificity | Why one rule beats another
Box model | content, padding, border, margin and box-sizing
Positioning and layers | relative, absolute, sticky, z-index
Layout | Almost any design is built from these two
Flexbox | Rows and columns. Play the game to the end
Grid | Page and card grids
Responsive design | Phone first, then media queries, clamp and container queries
Variables and themes | Colors and spacing in one place, a dark theme
Animation | transition, keyframes. Move only transform and opacity
Practice: build a layout | Take a landing page design and build it without libraries for phone and desktop
JavaScript | The most important stage, take your time
The language | Type every example by hand
Types, conditions, loops | The first chapters of the guide
Functions and closures | Why a function remembers the variables around it
Objects and arrays | map, filter, reduce, destructuring
Classes and this | What this is and when it gets lost
The browser | How code controls the page
DOM | Find, create and change an element
Events | Bubbling, delegation, preventing the default action
Storage | localStorage, cookies and what must never go there
Asynchronous code | You can’t load a single list without it
Promises and async/await | And always handle errors
fetch | Loaded, loading, error, empty: four states of a screen
Event loop | The order in which code runs
Practice: a weather app | City search, a request to an open API, history in localStorage
Tools | What you use every day
Git | commit, branch, merge, how to undo a mistake
GitHub | Repository, pull request, README
npm | package.json, versions, scripts
DevTools | Inspector, network, breakpoints instead of console.log
Vite | A quick project start and build
ESLint and Prettier | Errors show up at once, nobody argues about style
TypeScript | See errors before you run the code
Everyday types | Objects, unions, optional fields
Narrowing | How TypeScript understands checks in code
Generics | Functions that work with any type
Utility types | Partial, Pick, Omit, Record
Practice: convert a project | Rewrite the weather app in TypeScript in strict mode
React | One framework, but learned well
Basics | Think in state, not in commands
Components and props | Split a screen into parts
State | useState and why you can’t change state directly
Lists and keys | Why an index as a key breaks a list
Forms | Controlled fields and validation
Effects | When useEffect is needed and when it’s a mistake
Custom hooks | Move shared logic out of components
Server data | Cache, retries, refreshing: TanStack Query
Shared state | Context first, a separate library only when it hurts
Vue | Take a look if local job ads ask for it
Practice: a task board | Columns, drag and drop, filters, saving
Styling a project | How not to drown in CSS
Tailwind | Utilities instead of inventing class names
CSS Modules | Plain CSS without name clashes
Design system | Shared buttons, fields and spacing. See how shadcn/ui is built
Next.js | React for real websites
Pages and layouts | Routes as folders, a shared frame
Server components | What runs on the server and what in the browser
Data and caching | When a page updates
Static pages | When a site doesn’t need a server for every request
Practice: a blog | A list, a post page, search, a preview card for social networks
Quality | What sets a real project apart from a tutorial
Accessibility | Keyboard, contrast, labels. Walk through your site without a mouse
Speed | LCP, INP, CLS: what they are and how to fix them
Security | XSS, CORS, CSP and why secrets don’t belong in the browser
Tests | Check what a person sees
Vitest | Fast tests for functions
Playwright | A real browser walks the main path
User sign-in | Sessions, tokens, signing in with Google
AI at work | Speeds you up if you understand the result
Assistant in the editor | Ask for small pieces, read every line, ask for explanations
A model in your app | Requests through your own server, streamed answers
Going live | A project you can show
Publishing | The site updates by itself after a push
Errors and analytics | Hear about a problem before your users do
PWA | Installing on a phone, working offline, notifications
Practice: your own product | One real problem, a real address and three real users
Portfolio | Two or three projects: why, what you did yourself, what was hard`;

export const BACKEND_EN = `Basics | What you need before your first server
The path of a request | Client, DNS, connection, server, response. Draw it on paper
HTTP | Methods, status codes, headers, body. Send requests with curl
Terminal and Linux | Files, permissions, processes, environment variables
Git | Branches, merging, undoing
GitHub | Pull requests and code review
Language: Python | Learn one language until you’re confident. Put another one here if you like
Syntax and types | Lists, dictionaries, functions, exceptions
Environment and packages | uv installs Python and dependencies with one command
Type hints | The editor finds errors before you run the code
Classes and dataclass | When an object is handier than a dictionary
Asynchronous code | async and await: when they help and when they get in the way
Practice: a terminal tool | Reads a file of expenses and shows totals by month
API | A contract between server and client
Your first server | Routes, parameters, responses
REST | Resources, methods, the right error codes
Input validation | Never trust what the client sent. Pydantic
Documentation | OpenAPI builds itself, keep it clear
Pages, filters, versions | How not to break old clients
GraphQL | The client picks the fields
gRPC | Fast calls between services
Practice: a notes API | Create, read, update, delete. Keep the data in memory for now
Database | Data outlives code
SQL | Write queries by hand
SELECT, WHERE, ORDER BY | Do all the lessons in a row
JOIN | How to connect tables without multiplying rows
GROUP BY | Totals and counts
PostgreSQL | The default choice for a new project
Schema | Keys, relations, constraints, normal forms
Transactions | All or nothing, isolation levels
Indexes | Read the plan with EXPLAIN before and after
Migrations | The schema changes through code, not by hand
ORM and extra queries | SQLAlchemy and the N+1 trap
Practice: notes in a database | Move the API to PostgreSQL, add tags and search
Sign-in and permissions | Who this is and what they may do
Passwords | Only a slow salted hash: argon2 or bcrypt
Sessions and cookies | HttpOnly, Secure, SameSite
JWT | Where it fits and why it’s hard to revoke
OAuth | Sign in with Google without handling passwords
Permissions | Check on the server, in every request, whose record it is
Practice: accounts | Sign-up, sign-in, and everyone sees only their own notes
Security | Think like an attacker
OWASP Top 10 | The ten most common holes
SQL injection | Only parameters, never glue strings together
HTTPS | What is encrypted and who issues the certificate
CORS | Who it protects and why it doesn’t replace permissions
Secrets | Environment variables, nothing in the repository
Rate limiting | Against password guessing and accidental floods
Tests | Change code without fear
Unit tests | Rules and calculations, pytest
Integration tests | The API together with a real database
Load | How many requests the server can take
Practice: checking permissions | A test that proves nobody can open someone else’s note
Launch | Works not only on your machine
Docker | Image, container, compose with a database
Nginx | Proxy, static files, certificates
CI/CD | Tests on every push, deployment after them
The twelve factors | Short rules of a good service
Practice: a live address | A service on the internet that updates itself, with database backups
Speed | Measure first
HTTP cache | Cache-Control and ETag, the cheapest cache
Redis | Cache, counters, key expiry
Background jobs | Emails and reports outside the request. A queue and retries
Message brokers | RabbitMQ and Kafka: how they differ
Live updates | WebSocket and Server-Sent Events
Observability | Be the first to know about a failure
Logs | Structure, levels, a request id. No passwords or personal data
Metrics | How many requests, how many errors, how long
Tracing | Where exactly a request spent its time
Errors | An alert with the place in the code
Architecture | Decisions that are expensive to change
Modular monolith | Almost always start with it
Microservices | The price you pay for them
Growing a database | Replicas, partitioning, the CAP theorem
Failures | Timeout, retry with a pause, circuit breaker
NoSQL databases | When MongoDB fits and when it doesn’t
Full-text search | First what PostgreSQL can do, then Elasticsearch
AI on the server | A model is one more external service
Calling a model | The key stays on the server, a timeout, a spending limit
Structured answers | The model returns data, not text
Semantic search | Embeddings and pgvector
Practice: your own service | Sign-in, a database, a background job, tests, a live address and a README`;
