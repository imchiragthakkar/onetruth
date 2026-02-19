# Guru Sahayak 🌅

> *A wise, safe, and compassionate AI mentor for every stage of life.*

Guru Sahayak ("Teacher Helper" in Hindi) is an AI-powered guidance platform that provides personalised, culturally-informed support for users aged 14–60 — covering emotional well-being, career questions, relationships, and life decisions.

---

## Repository Structure

```
guru-sahayak/
├── apps/
│   ├── mobile/          # React Native mobile app (iOS + Android)
│   └── web-admin/       # Web admin dashboard
├── services/
│   ├── api/             # Node.js REST API backend
│   └── ai/              # AI/ML orchestration microservice
├── infra/               # Infrastructure as Code (Cloud Run, Firebase)
├── docs/                # Product, safety, data, and design documentation
├── src/                 # Current Vite/React prototype (Ansure → Guru Sahayak)
└── .github/workflows/   # CI/CD pipelines
```

---

## Branch Strategy

| Branch  | Purpose                              | Merges into |
|---------|--------------------------------------|-------------|
| `main`  | Production — always deployable       | —           |
| `stage` | Staging — QA and pre-release testing | `main`      |
| `dev`   | Active development integration       | `stage`     |

**Feature branches** should be created off `dev` and follow the convention `feature/GS-XXX-short-description`.

---

## Local Setup

### Prerequisites

- Node.js 20+
- npm 10+
- Git

### 1. Clone the repository

```bash
git clone https://github.com/<org>/guru-sahayak.git
cd guru-sahayak
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example env file and populate values for your local dev environment:

```bash
cp .env.example .env.dev
# Edit .env.dev with your dev Firebase/API credentials
```

> ⚠️ **Never commit real secrets.** All `.env.*` files (except `.env.example`) are gitignored.

### 4. Run the development server

```bash
npm run dev
```

The app will be available at [http://localhost:5173](http://localhost:5173).

---

## Available Scripts

| Command         | Description                         |
|-----------------|-------------------------------------|
| `npm run dev`   | Start Vite dev server               |
| `npm run build` | Production build                    |
| `npm run lint`  | Run ESLint                          |
| `npm run preview` | Preview production build locally  |

---

## Key Documentation

| Document | Description |
|----------|-------------|
| [PRD.md](docs/PRD.md) | Product Requirements Document |
| [SAFETY_POLICY.md](docs/SAFETY_POLICY.md) | AI safety rules & crisis escalation |
| [DATA_POLICY.md](docs/DATA_POLICY.md) | Data retention & user rights |
| [THREAT_MODEL.md](docs/THREAT_MODEL.md) | Security threat model |
| [RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) | Staging & production release process |
| [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Sunrise Orange design tokens & components |

---

## Contributing

1. Branch off `dev`: `git checkout -b feature/GS-XXX-my-feature dev`
2. Make changes and ensure `npm run lint` and `npm run build` pass locally.
3. Open a PR to `dev`. CI must be green before merging.

---

## License

Proprietary — © 2026 Guru Sahayak. All rights reserved.
