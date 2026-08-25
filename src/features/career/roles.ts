/* Curated target-role catalogue. Skills use the canonical names from the ATS dictionary. */

export interface RoleConfig {
  id: string;
  title: string;
  family: "engineering" | "data" | "product" | "design";
  required: string[];
  preferred: string[];
  projectIdeas: string[];
}

export const ROLES: RoleConfig[] = [
  { id: "backend", title: "Backend Developer", family: "engineering", required: ["Java", "Spring Boot", "REST", "SQL", "PostgreSQL", "Git", "Data Structures"], preferred: ["Docker", "Kubernetes", "Redis", "Kafka", "AWS", "Microservices", "Unit Testing", "CI/CD"], projectIdeas: ["Build a REST API for a real domain (bookings, inventory) with authentication, pagination and tests", "Add Docker + a GitHub Actions pipeline to an existing project", "Introduce caching with Redis and measure the latency change"] },
  { id: "frontend", title: "Frontend Developer", family: "engineering", required: ["JavaScript", "TypeScript", "React", "HTML", "CSS", "REST", "Git"], preferred: ["Next.js", "Tailwind CSS", "Jest", "Accessibility", "Responsive Design", "Redux", "Playwright", "CI/CD"], projectIdeas: ["Rebuild a well-known UI (e.g. a dashboard) with accessibility and keyboard navigation", "Ship a small app with Next.js, tests and a Lighthouse score above 90", "Create a component library with documentation"] },
  { id: "fullstack", title: "Full-Stack Developer", family: "engineering", required: ["JavaScript", "TypeScript", "React", "Node.js", "REST", "SQL", "Git"], preferred: ["Next.js", "PostgreSQL", "Docker", "AWS", "Unit Testing", "CI/CD", "GraphQL"], projectIdeas: ["End-to-end SaaS feature: auth, CRUD, billing-style flows, deployed with a real database", "Migrate a REST API to GraphQL and document the trade-offs"] },
  { id: "python-backend", title: "Python Developer", family: "engineering", required: ["Python", "Django", "REST", "SQL", "Git", "Data Structures"], preferred: ["FastAPI", "PostgreSQL", "Docker", "Redis", "AWS", "Unit Testing", "CI/CD"], projectIdeas: ["FastAPI service with async endpoints, background jobs and tests", "Django app with role-based permissions and an admin dashboard"] },
  { id: "data-analyst", title: "Data Analyst", family: "data", required: ["SQL", "Excel", "Python", "Data Analysis", "Data Visualization", "Statistics"], preferred: ["Pandas", "Power BI", "Tableau", "A/B Testing", "ETL"], projectIdeas: ["Analyze a public dataset end to end and publish a dashboard with three actionable findings", "Build a SQL-only analysis of a business question with clear assumptions"] },
  { id: "data-scientist", title: "Data Scientist", family: "data", required: ["Python", "Pandas", "NumPy", "Machine Learning", "Statistics", "SQL"], preferred: ["scikit-learn", "TensorFlow", "PyTorch", "Deep Learning", "NLP", "Data Visualization", "MLOps"], projectIdeas: ["Reproduce a paper's baseline and document what changed your results", "Deploy a model behind an API with monitoring for drift"] },
  { id: "data-engineer", title: "Data Engineer", family: "data", required: ["Python", "SQL", "ETL", "Data Engineering", "Spark", "Git"], preferred: ["Kafka", "AWS", "Snowflake", "BigQuery", "Docker", "Airflow" as string, "Data Structures"], projectIdeas: ["Batch pipeline: ingest → clean → warehouse with tests and data-quality checks", "Streaming pipeline with Kafka and a small consumer service"] },
  { id: "ml-engineer", title: "Machine Learning Engineer", family: "data", required: ["Python", "Machine Learning", "PyTorch", "SQL", "Git", "Docker"], preferred: ["TensorFlow", "MLOps", "AWS", "Kubernetes", "Deep Learning", "CI/CD"], projectIdeas: ["Train, package and serve a model with a reproducible pipeline", "Add experiment tracking and automated evaluation to an existing model"] },
  { id: "devops", title: "DevOps Engineer", family: "engineering", required: ["Linux", "Docker", "Kubernetes", "CI/CD", "Bash", "Git", "AWS"], preferred: ["Terraform", "Ansible", "Prometheus", "Grafana", "Python", "Networking", "Security"], projectIdeas: ["Provision infrastructure with Terraform and deploy a service with a full pipeline", "Set up monitoring and alerting for a sample app with SLO dashboards"] },
  { id: "cloud", title: "Cloud Engineer", family: "engineering", required: ["AWS", "Linux", "Networking", "Docker", "Terraform", "Security"], preferred: ["Kubernetes", "Azure", "GCP", "Python", "CI/CD", "Serverless"], projectIdeas: ["Design and deploy a three-tier architecture with IaC and cost notes", "Build a serverless API with monitoring and least-privilege IAM"] },
  { id: "mobile", title: "Mobile Developer", family: "engineering", required: ["Kotlin", "Swift", "REST", "Git", "Data Structures"], preferred: ["Flutter", "React Native", "Firebase", "Unit Testing", "CI/CD"], projectIdeas: ["Publish a small app to a store with offline support and crash reporting", "Add automated UI tests to an existing app"] },
  { id: "qa", title: "QA / Test Engineer", family: "engineering", required: ["Selenium", "Unit Testing", "Java", "Git", "REST"], preferred: ["Playwright", "Cypress", "Postman", "CI/CD", "Python", "Agile"], projectIdeas: ["Automate a public site's core flows with a maintainable page-object suite in CI", "Write an API test suite with contract and negative tests"] },
  { id: "product", title: "Product Manager", family: "product", required: ["Product Management", "Agile", "Communication", "Stakeholder Management", "Data Analysis"], preferred: ["SQL", "A/B Testing", "UI/UX", "Presentation", "Leadership"], projectIdeas: ["Write a PRD and a launch plan for a feature in a product you use", "Run a small user-research study and present findings with a metric plan"] },
  { id: "uiux", title: "UI/UX Designer", family: "design", required: ["UI/UX", "Figma", "Accessibility", "Responsive Design", "Communication"], preferred: ["HTML", "CSS", "A/B Testing", "Presentation"], projectIdeas: ["Redesign a common flow with before/after and usability notes", "Build a design system in Figma with accessible colour contrast"] },
];

export function findRole(idOrTitle: string): RoleConfig | undefined {
  const k = idOrTitle.trim().toLowerCase();
  return ROLES.find((r) => r.id === k || r.title.toLowerCase() === k) ?? ROLES.find((r) => k.includes(r.title.toLowerCase().split(" ")[0]) && r.family !== "product");
}
