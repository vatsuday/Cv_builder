/* Canonical skill names with aliases. Matching is case-insensitive, whole-word.
   Keep this curated: false positives in a skills list hurt trust more than misses. */

export interface SkillEntry { name: string; aliases?: string[]; category: "language" | "framework" | "database" | "cloud" | "tool" | "concept" | "soft" }

const L = (name: string, aliases?: string[]): SkillEntry => ({ name, aliases, category: "language" });
const F = (name: string, aliases?: string[]): SkillEntry => ({ name, aliases, category: "framework" });
const D = (name: string, aliases?: string[]): SkillEntry => ({ name, aliases, category: "database" });
const C = (name: string, aliases?: string[]): SkillEntry => ({ name, aliases, category: "cloud" });
const T = (name: string, aliases?: string[]): SkillEntry => ({ name, aliases, category: "tool" });
const K = (name: string, aliases?: string[]): SkillEntry => ({ name, aliases, category: "concept" });
const S = (name: string, aliases?: string[]): SkillEntry => ({ name, aliases, category: "soft" });

export const SKILLS: SkillEntry[] = [
  // languages
  L("Java"), L("Python"), L("JavaScript", ["JS"]), L("TypeScript", ["TS"]), L("C#", ["C-Sharp", "CSharp"]), L("C++", ["CPP"]), L("C", ["C language", "C programming", "C/C++", "ANSI C"]), L("Go", ["Golang"]), L("Rust"), L("Kotlin"), L("Swift"), L("PHP"), L("Ruby"), L("Scala"), L("R", ["R programming", "R language", "RStudio"]), L("Dart"), L("SQL"), L("HTML", ["HTML5"]), L("CSS", ["CSS3"]), L("Bash", ["Shell scripting", "Shell"]), L("MATLAB"), L("Objective-C"),
  // frameworks / libraries
  F("Spring Boot", ["SpringBoot"]), F("Spring", ["Spring Framework", "Spring MVC"]), F("Hibernate"), F("JPA"), F("React", ["React.js", "ReactJS"]), F("Next.js", ["NextJS"]), F("Angular", ["AngularJS"]), F("Vue", ["Vue.js", "VueJS"]), F("Node.js", ["Node", "NodeJS"]), F("Express", ["Express.js"]), F("NestJS", ["Nest.js"]), F("Django"), F("Flask"), F("FastAPI"), F(".NET", ["dotnet", "ASP.NET", ".NET Core"]), F("Laravel"), F("Ruby on Rails", ["Rails"]), F("Flutter"), F("React Native"), F("Tailwind CSS", ["Tailwind"]), F("Bootstrap"), F("jQuery"), F("Redux"), F("GraphQL"), F("gRPC"), F("REST", ["REST API", "RESTful", "REST APIs"]), F("Microservices", ["Microservice"]), F("Pandas"), F("NumPy"), F("scikit-learn", ["sklearn", "scikit learn"]), F("TensorFlow"), F("PyTorch"), F("Keras"), F("Spark", ["Apache Spark", "PySpark"]), F("Hadoop"), F("Kafka", ["Apache Kafka"]), F("RabbitMQ"), F("Selenium"), F("JUnit"), F("Jest"), F("Cypress"), F("Playwright"), F("Mockito"), F("Cucumber"), F("TestNG"),
  // databases
  D("PostgreSQL", ["Postgres"]), D("MySQL"), D("MongoDB", ["Mongo"]), D("Redis"), D("Oracle", ["Oracle DB"]), D("SQL Server", ["MSSQL", "Microsoft SQL Server"]), D("SQLite"), D("Cassandra"), D("DynamoDB"), D("Elasticsearch", ["Elastic Search"]), D("Firebase"), D("Snowflake"), D("BigQuery"),
  // cloud / devops
  C("AWS", ["Amazon Web Services"]), C("Azure", ["Microsoft Azure"]), C("GCP", ["Google Cloud", "Google Cloud Platform"]), C("Docker"), C("Kubernetes", ["K8s"]), C("Terraform"), C("Ansible"), C("Jenkins"), C("GitHub Actions"), C("GitLab CI", ["GitLab"]), C("CI/CD", ["CI CD", "Continuous Integration", "Continuous Delivery"]), C("Linux"), C("Nginx"), C("Serverless", ["AWS Lambda", "Lambda"]), C("Helm"), C("Prometheus"), C("Grafana"),
  // tools
  T("Git"), T("GitHub"), T("Jira"), T("Confluence"), T("Postman"), T("Figma"), T("Tableau"), T("Power BI", ["PowerBI"]), T("Excel", ["Microsoft Excel", "MS Excel"]), T("Maven"), T("Gradle"), T("Webpack"), T("Vite"), T("IntelliJ"), T("VS Code"), T("Swagger", ["OpenAPI"]), T("Splunk"), T("Datadog"),
  // concepts
  K("Data Structures", ["Data Structures and Algorithms", "DSA"]), K("Algorithms"), K("OOP", ["Object-Oriented Programming", "Object Oriented"]), K("Design Patterns"), K("System Design"), K("Distributed Systems"), K("Machine Learning", ["ML"]), K("Deep Learning"), K("NLP", ["Natural Language Processing"]), K("Computer Vision"), K("Data Analysis"), K("Data Engineering"), K("ETL"), K("Agile"), K("Scrum"), K("TDD", ["Test-Driven Development", "Test Driven Development"]), K("Unit Testing"), K("Security", ["Application Security", "Cybersecurity"]), K("OAuth", ["OAuth2"]), K("JWT"), K("Multithreading", ["Concurrency"]), K("Performance Tuning", ["Performance Optimization"]), K("Cloud Computing"), K("DevOps"), K("MLOps"), K("Networking"), K("Operating Systems"), K("Responsive Design"), K("Accessibility", ["a11y", "WCAG"]), K("SEO"), K("UI/UX", ["UX", "UI Design"]), K("Product Management"), K("Data Visualization"), K("Statistics"), K("A/B Testing"),
  // soft
  S("Communication", ["Communication skills"]), S("Leadership"), S("Teamwork", ["Team player", "Collaboration"]), S("Problem Solving", ["Problem-solving"]), S("Mentoring"), S("Stakeholder Management"), S("Time Management"), S("Presentation"), S("Ownership"),
];

export const ACTION_VERBS = ["achieved", "built", "created", "designed", "developed", "delivered", "implemented", "improved", "increased", "launched", "led", "managed", "migrated", "optimized", "owned", "reduced", "refactored", "resolved", "scaled", "shipped", "automated", "architected", "collaborated", "deployed", "engineered", "established", "integrated", "maintained", "mentored", "streamlined", "tested", "wrote", "analyzed", "coordinated", "drove", "enhanced"];
