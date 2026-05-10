# VectorlessRAG

A fully self-contained document Q&A chat application. Upload PDFs or images, select them in a chat session, and ask questions — powered by Google Gemini via OpenRouter and a custom vectorless retrieval system built on top of PageIndex structured document indexing.

No vector database. No Python backend. Everything runs on Next.js + Convex.

---

## Features

- **Vectorless retrieval** — documents are indexed into a hierarchical structure; the LLM navigates the tree and fetches only the relevant pages
- **Multi-document Q&A** — select one or more files per chat session and ask questions across all of them
- **Streaming responses** — sentence-by-sentence streaming with animated rendering
- **Agentic tool loop** — the model calls `get_document_info`, `get_document_structure`, and `get_page_content` iteratively until it has enough context to answer
- **Auto-rename chats** — after the first message a parallel LLM call renames the session to a short descriptive title
- **Knowledge Base** — upload PDFs and images; each is processed into structured Markdown and a page-index tree stored in Convex File Storage
- **Mobile responsive** — slide-in drawer sidebars with a top navigation bar on small screens

---

## Tech Stack

| Layer               | Technology                                                        |
| ------------------- | ----------------------------------------------------------------- |
| Frontend            | Next.js 16 (App Router), React 19, TypeScript                     |
| Backend / DB        | Convex (real-time database, scheduled actions, file storage)      |
| LLM                 | Google Gemini Flash via OpenRouter (`google/gemini-flash-1.5-8b`) |
| Document processing | Datalab PDF → Markdown, custom PageIndex tree builder             |
| Styling             | CSS custom properties, Tailwind                                   |

---

## Getting Started

### Prerequisites

- Node.js 18+
- A [Convex](https://dashboard.convex.dev) account
- An [OpenRouter](https://openrouter.ai) API key
- A [Datalab](https://datalab.to) API key (for PDF processing)

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
npm install
```

### 2. Configure environment variables

Copy the example file and fill in your keys:

```bash
cp .env.example .env.local
```

Open `.env.local` and set:

```env
CONVEX_DEPLOYMENT=          # from https://dashboard.convex.dev → project settings
NEXT_PUBLIC_CONVEX_URL=     # e.g. https://xxxxxxx.convex.cloud
OPENROUTER_API_KEY=         # from https://openrouter.ai/keys
DATALAB_API_KEY=            # from https://datalab.to
```

### 3. Start development

```bash
npm run dev
```

This runs `convex dev` (which deploys your Convex functions and watches for changes) alongside `next dev`.

Open [http://localhost:3000](http://localhost:3000).

---

## Project Structure

```
.
├── app/                    # Next.js App Router pages and layouts
│   ├── layout.tsx
│   ├── page.tsx            # Main 3-column UI (sidebar | chat | knowledge base)
│   └── globals.css
├── components/             # React components
│   ├── LeftSidebar.tsx     # Chat session list
│   ├── ChatArea.tsx        # Message display and streaming
│   ├── RightSidebar.tsx    # Knowledge base (upload + file selection)
│   ├── MessageInput.tsx    # Prompt input
│   └── ArtifactViewer.tsx  # Document viewer modal (Markdown + tree)
├── convex/                 # Convex backend
│   ├── schema.ts           # Database schema
│   ├── sessions.ts         # Chat session CRUD + auto-rename action
│   ├── chat.ts             # sendMessage mutation (triggers RAG)
│   ├── rag.ts              # Agentic RAG loop (tool-calling LLM)
│   ├── artifacts.ts        # File/artifact CRUD
│   ├── upload.ts           # Upload URL generation + processing trigger
│   ├── processing.ts       # Datalab + PageIndex processing workflow
│   └── lib/
│       ├── llm.ts          # OpenRouter LLM helper
│       └── mdToTree.ts     # Markdown → PageIndex tree parser
├── public/
│   └── pi-logo.png         # App logo
├── .env.example
├── next.config.ts
├── package.json
└── tsconfig.json
```

---

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the project in [Vercel](https://vercel.com/new).
3. Set the following environment variables in the Vercel project settings:
   - `CONVEX_DEPLOY_KEY` — a production deploy key from [Convex dashboard → Settings → Production deploy keys](https://dashboard.convex.dev/project/settings#production-deploy-keys)
   - `NEXT_PUBLIC_CONVEX_URL` — your Convex project cloud URL
   - `OPENROUTER_API_KEY`
   - `DATALAB_API_KEY`
4. Deploy. Convex functions are deployed automatically via the `CONVEX_DEPLOY_KEY`.

---

## How It Works

1. **Upload** — a PDF or image is uploaded directly to Convex File Storage. A processing workflow sends it to Datalab to convert it to structured Markdown, then builds a PageIndex tree (a hierarchical section index with page numbers and summaries).

2. **Select** — in a chat session, tick one or more files in the Knowledge Base panel. Their IDs are stored on the session.

3. **Ask** — when you send a message, `sendMessage` creates a user message and an empty streaming assistant message, then schedules `runRag`. In parallel, if it is the first message, `generateSessionTitle` is also scheduled to rename the session.

4. **RAG loop** — `runRag` runs an agentic loop: the LLM receives the document structure and uses tool calls (`get_document_info`, `get_document_structure`, `get_page_content`) to fetch only the pages it needs, then streams a final answer sentence-by-sentence back to the database.
