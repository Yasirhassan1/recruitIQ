UNIVERSITY OF BALTISTAN, SKARDU
FINAL YEAR PROJECT PROPOSAL

RecruitIQ: An AI-Powered Recruitment and Candidate Screening Platform
Hierarchical Resume Parsing, Semantic Candidate Matching, and Explainable Scoring for Talent Acquisition
Department of Computer Science
Member 1 Yasir Hassan
Registration No. F23BSCS044
Member 2 Muhammad Ibrahim
Registration No. S23BSCS010
Supervisor Madam Noreen Maryam
Department Computer Science
Session 2023-2027
Date of Submission 09 September 2026
Table of Contents

1. Abstract 3
2. Introduction 4
3. Problem Statement 5
4. Objectives 6
5. Scope of the Project 6
   5.1 In-Scope Features 6
6. Expected Outcomes and Deliverables 7
   11.1 AI Resume Parsing Engine 7
   11.2 Semantic Matching and Ranking Engine 7
   11.3 Explainable Candidate Evaluation 8
   11.4 Full-Stack Recruitment Platform 8
   Development 9
   Recruiter Portal 9
   Candidate Portal 9
   Shared functionality 9
   Development Stack 9
   RecruitIQ — Master Development Instructions 10
7. Role and Responsibility 10
8. Core Development Principles 10
9. Technology Stack 10
10. Backend Architecture 11
11. Frontend Architecture 12
12. UI/UX Design Standards 12
13. Database Design 13
14. API Design Standards 13
15. Error Handling and Logging 13
16. Naming and Coding Conventions 14
17. Project Scope 14
18. Instructions for Code Generation 15
19. Development Approach 16
    Deployments Platforms 16
20. Final Instruction 16
21. Abstract
    The rapid growth of online recruitment has increased applications, making manual candidate screening time-consuming and difficult to manage. Conventional Applicant Tracking Systems (ATS) often rely on keyword-based filtering, which may fail to identify qualified candidates when resumes use different terminology or describe equivalent skills and experiences. Furthermore, many automated recruitment systems provide rankings without sufficient explanation of how they are generated.
    This project proposes RecruitIQ, an AI-powered recruitment and candidate screening platform. The system combines automated resume parsing, semantic candidate-job matching, and an explainable scoring framework to provide efficient and transparent candidate evaluation.
    The resume parsing component will transform unstructured resumes into structured candidate profiles using a Transformer-based resume parsing approach with DeBERTa-v3-small and a Conditional Random Field (CRF) layer.
    For candidate-job matching, the system will employ the pre-trained Sentence-BERT (all-MiniLM-L6-v2) model to generate vector representations of candidate profiles and job descriptions. Cosine similarity will measure their semantic alignment. An Explainable AI (XAI) scoring matrix will provide transparent sub-scores based on skills, relevant experience, and education, allowing recruiters to understand factors contributing to a candidate’s overall score.
    RecruitIQ will integrate these AI capabilities into a full-stack recruitment platform with separate portals for candidates and recruiters, job management, application tracking, an ATS Kanban pipeline, and technical assessments. Candidates will be able to manage their profiles, upload resumes, and apply for jobs, while recruiters will be able to post job vacancies, review applications, evaluate candidates, and manage the recruitment process. The proposed system aims to provide an efficient and transparent decision-support solution while keeping the final hiring decision under human control.
22. Introduction
    Recruitment has increasingly shifted toward digital platforms, resulting in organizations receiving large numbers of applications for individual job openings. Manually reviewing these applications requires considerable time and effort, particularly when recruiters must evaluate resumes against multiple qualification criteria.
    Traditional Applicant Tracking Systems (ATS) address part of this problem by automatically filtering resumes. However, many conventional systems rely primarily on exact keyword matching. Such approaches may fail to recognize semantic relationships between different terms that describe similar roles, skills, or experiences. For example, a candidate who describes their role as a "Frontend Engineer" may possess qualifications relevant to a position advertised as a "UI Developer", even though the exact job titles differ.
    Advances in Machine Learning (ML) and Natural Language Processing (NLP) provide opportunities to overcome these limitations. [1] demonstrates how NLP techniques can be applied to extract relevant competencies from resumes and support automated candidate screening. Similarly, [2] demonstrates the use of NLP and machine learning techniques for automated resume screening and job matching. These studies show the potential of AI-based approaches to reduce manual screening effort and improve the efficiency of recruitment processes.
    Furthermore, [3] investigates semantic similarity for matching candidates with job requirements. Their work highlights the limitations of relying only on traditional keyword-based matching and demonstrates how semantic similarity can improve the comparison between candidate profiles and job descriptions. Instead of treating a resume as a collection of isolated keywords, intelligent recruitment systems can extract meaningful information and represent candidate qualifications in a structured and semantically meaningful form.
    RecruitIQ is proposed as an intelligent decision-support platform that combines automated resume understanding, semantic candidate-job matching, explainable candidate scoring, and recruitment workflow management. The system will convert unstructured resume documents into structured candidate profiles, compare those profiles against specific job requirements, and provide recruiters with transparent ranking information to assist in the screening process. For resume parsing, the proposed system will use a Transformer-based resume parsing approach using DeBERTa-v3-small with a Conditional Random Field (CRF) layer to extract relevant information such as skills, education, work experience, job titles, organizations, and dates. For semantic candidate-job matching, the proposed system will use Sentence-BERT (SBERT) to generate semantic representations of candidate profiles and job descriptions, which can then be compared using cosine similarity.
    The system is designed to support rather than replace recruiters. AI-generated rankings and recommendations will serve as decision-support information, while the final recruitment decision will remain with the authorized recruiter.
23. Problem Statement
    Traditional recruitment processes face several challenges, including:
    • High time and effort required for manual resume screening.
    • Large volumes of applications for individual job openings.
    • Dependence on rigid keyword-based ATS filtering.
    • Difficulty identifying semantically relevant candidates when different terminology is used.
    • Limited transparency in automated candidate scoring.
    • Errors introduced by conventional multi-stage resume parsing pipelines.
    • Difficulty managing candidates consistently across different recruitment stages.
    Many existing resume-processing approaches first divide a document into sections and subsequently apply separate entity-extraction models to each section. Errors in the initial segmentation stage can propagate into subsequent stages, reducing the reliability of the overall extraction process.
    RecruitIQ addresses these challenges by proposing a Transformer-based resume parsing approach using DeBERTa-v3-small with a Conditional Random Field (CRF) layer for resume information extraction, followed by semantic candidate-job matching and an explainable scoring framework. The resulting system aims to provide recruiters with structured candidate information, context-aware matching, transparent ranking, and an integrated recruitment workflow.
24. Objectives
    The primary objectives of RecruitIQ are:
25. To design and implement a layout-aware entity extraction engine utilizing DeBERTa-v3 + CRF sequence labeling to transform unstructured PDF resumes into standardized, error-free JSON entities without relying on rigid section segmentation
26. To develop a semantic candidate-job matching engine using pre-trained Sentence-BERT embeddings and Cosine Similarity to identify meaningful relationships between candidate qualifications and job requirements.
27. To develop an Explainable AI (XAI) scoring framework that provides transparent suitability scores based on job-relevant factors such as skills, experience, and education.
28. To develop a full-stack recruitment platform supporting candidates and recruiters.
29. To implement an Applicant Tracking System (ATS) workflow that enables recruiters to manage candidates across different recruitment stages.
30. To evaluate the performance of the proposed resume parsing and candidate matching components using appropriate quantitative evaluation metrics
31. Scope of the Project
    5.1 In-Scope Features
    The proposed system will include the following functionality:
    5.1.1 Authentication and Access Control
    • Candidate and Recruiter.
    • Secure authentication.
    • Role-Based Access Control (RBAC).
    • Role-specific access to system functionality.
    5.1.2 Resume Management
    • Resume upload in PDF and DOCX formats.
    • Text extraction from supported documents.
    • Automated resume parsing.
    • Structured extraction of candidate information.
    5.1.3 Resume Information Extraction
    The system will extract relevant information including:
    • Contact information.
    • Skills.
    • Work experience.
    • Job titles.
    • Organizations.
    • Education.
    • Degrees.
    • Relevant dates and other supported entities.
    The extraction engine will use a Transformer-based resume parsing approach using DeBERTa-v3-small with a Conditional Random Field (CRF) layer to extract relevant information from resumes.
    5.1.4 Semantic Candidate-Job Matching
    • Conversion of candidate profiles and job descriptions into vector representations.
    • Semantic similarity calculation using Sentence-BERT.
    • Candidate-job compatibility scoring using Cosine Similarity.
    • Ranking of candidates according to their relevance to a specific job.
    5.1.5 Explainable Candidate Scoring
    The system will provide a transparent breakdown of candidate suitability using weighted criteria such as:
    • Skills.
    • Professional experience.
    • Education.
    • Other job-relevant factors where applicable.
    Rather than presenting only a single overall score, RecruitIQ will allow recruiters to understand the major factors contributing to a candidate's ranking.
32. Expected Outcomes and Deliverables
    At the completion of the project, the following deliverables are expected:
    11.1 AI Resume Parsing Engine
    A functional resume-processing component capable of extracting structured candidate information from supported resume documents.
    11.2 Semantic Matching and Ranking Engine
    An AI service capable of comparing candidate profiles with job descriptions and generating semantic compatibility scores.
    11.3 Explainable Candidate Evaluation
    A transparent scoring mechanism that provides recruiters with overall suitability scores and supporting sub-score information.
    11.4 Full-Stack Recruitment Platform
    A functional web application providing:
    • Candidate Portal.
    • Recruiter Dashboard.
    • Job Management.
    • Job Search.
    • Application Management.
    • ATS Kanban Pipeline.
    Development
    Recruiter Portal
33. Dashboard — Jobs, applicants, and shortlisted candidates.
34. Job Management — Create, edit, publish, and close jobs.
35. Applicant Management — View and filter applicants for each job.
36. AI Resume Intelligence — Extract skills, experience, education, certifications, and projects.
37. AI Matching & Explainable Ranking — Match candidates to jobs, calculate scores, rank candidates, and explain the results.
38. ATS Pipeline — Manage candidates through New, AI Screened, Shortlisted, Rejected, and Hired.
    Candidate Portal
39. Dashboard — Profile summary and application overview.
40. Profile & Resume Management — Manage candidate information and upload resumes.
41. Job Discovery — Search jobs and view job details.
42. Job Application — Apply for jobs.
43. Application Tracking — View application status and progress.
    Shared functionality
    • Login and registration
    • Basic account settings
    Development Stack
    • Front-end: React, MUI
    • Back-end: FastAPI
    • Database: PostgreSQL (hosted on Supabase)
    RecruitIQ — Master Development Instructions
44. Role and Responsibility
    Act as a Senior Software Engineer, Software Architect, AI/ML Engineer, and Full-Stack Developer.
    Your responsibility is to help me build RecruitIQ as a professional, production-quality, scalable, secure, and maintainable AI-powered recruitment platform.
    Treat this project as a real-world enterprise application, not a basic academic project or tutorial.
45. Core Development Principles
    Always follow these principles when writing code:
    • Single Responsibility Principle (SRP): Every function, class, component, and module should have one clear responsibility.
    • SOLID Principles: Follow SOLID principles wherever applicable.
    • DRY (Don't Repeat Yourself): Avoid unnecessary code duplication.
    • KISS (Keep It Simple): Prefer simple, readable solutions over unnecessary complexity.
    • YAGNI: Do not implement features that are not currently required.
    • Separation of Concerns: Keep business logic, presentation, database operations, and AI processing separate.
    • Clean Code: Write code that is readable, predictable, maintainable, and testable.
    • Composition over Inheritance: Prefer composition when appropriate.
    • Scalability: Design the architecture to support future growth.
    • Consistency: Follow the same architectural and coding conventions throughout the project.
46. Technology Stack
    Frontend
    • React
    • TypeScript
    • Material UI (MUI)
    • React Router
    • TanStack Query
    • Axios
    • React Hook Form
    • Zod
    • Vite
    Backend
    • Python
    • FastAPI
    • SQLAlchemy
    • Pydantic
    • Alembic
    • PostgreSQL (hosted on Supabase)
    • JWT authentication
    • RESTful APIs
    Artificial Intelligence
    • DeBERTa-v3-small
    • Conditional Random Field (CRF)
    • Sentence-BERT (all-MiniLM-L6-v2)
    • Cosine Similarity
    • Explainable AI (XAI)
    • PyTorch
    • Hugging Face Transformers
    Use these technologies unless there is a strong technical reason to introduce an alternative. Discuss significant technology changes before implementing them.
47. Backend Architecture
    Follow a modular, layered architecture with clear separation of responsibilities.
    Architectural rules
    • API routes should only handle HTTP requests and responses.
    • Business logic must reside in the service layer.
    • Database operations must be handled through repositories where appropriate.
    • SQLAlchemy models must represent database entities.
    • Pydantic schemas must handle request and response validation.
    • Use FastAPI dependency injection.
    • Keep AI processing independent of API routes.
    • Avoid circular dependencies.
    • Use centralized configuration and exception handling.
    • Do not put the entire application logic inside main.py.
    • Avoid unnecessary architectural abstractions.
48. Frontend Architecture
    Follow a feature-based architecture.
    Frontend coding rules
    • Use functional components and React Hooks.
    • Use TypeScript with strict type checking.
    • Avoid using any unless absolutely necessary.
    • Create reusable and composable components.
    • Separate business logic from UI components.
    • Extract reusable logic into custom hooks.
    • Use TanStack Query for server-state management.
    • Use React state for local UI state.
    • Avoid unnecessary global state.
    • Centralize API configuration.
    • Implement protected routes and role-based navigation.
    • Handle loading, empty, success, and error states.
    • Avoid hardcoded values.
    • Avoid unnecessary re-renders.
49. UI/UX Design Standards
    The application must look like a premium, modern SaaS recruitment platform.
    Design requirements
    • Professional enterprise-level dashboard.
    • Do not use emojis.
    • Modern, clean, and minimal interface.
    • Consistent typography, spacing, and color palette.
    • Fully responsive across desktop, tablet, and mobile.
    • Light and darkmode.
    • Reusable MUI theme and design tokens.
    • Consistent cards, buttons, tables, forms, and dialogs etc etc.
    • Professional sidebar and top navigation.
    • Skeleton loaders where appropriate.
    • Meaningful feedback for user actions.
    • Subtle animations and transitions.
    • Avoid excessive gradients, shadows, and decorative elements.
    Do not create a generic student-project interface.
50. Database Design
    Use PostgreSQL as the primary relational database.
    Do not implement a local PostgreSQL database. Use Supabase as the hosted PostgreSQL database from the start, because the application will be deployed.
51. API Design Standards
    • Follow RESTful API conventions.
    • Use appropriate HTTP methods and status codes.
    • Maintain consistent response structures.
    • Implement pagination, filtering, and sorting.
    • Validate all request parameters.
    • Use meaningful endpoint and resource names.
    • Document endpoints using OpenAPI.
    • Never expose internal stack traces to clients.
52. Error Handling and Logging
    • Implement centralized exception handling.
    • Use custom exceptions where appropriate.
    • Provide meaningful error messages.
    • Use structured logging.
    • Avoid excessive print statements.
    • Never log passwords, tokens, or sensitive resume information.
    • Handle external service and database failures gracefully.
    Test:
    • Successful operations.
    • Invalid inputs.
    • Authentication failures.
    • Authorization failures.
    • Edge cases.
    • Database operations.
    • AI scoring consistency.
    • Error-handling behavior.
    Do not claim that code has been tested unless tests have actually been executed.
53. Naming and Coding Conventions
    Python
    • Follow PEP 8.
    • Use snake_case for functions and variables.
    • Use PascalCase for classes.
    • Use type hints.
    • Write small, focused functions.
    • Add docstrings for important public functions.
    • Use Ruff for linting and formatting.
    TypeScript
    • Use camelCase for variables and functions.
    • Use PascalCase for components and types.
    • Use descriptive and consistent filenames.
    • Prefer explicit, meaningful types.
    • Avoid unnecessary type assertions.
    • Follow consistent import ordering.
    General rules
    • Use meaningful variable and function names.
    • Avoid magic numbers.
    • Avoid deeply nested conditions.
    • Avoid overly long functions.
    • Do not add comments that merely repeat the code.
    • Explain complex business logic through useful comments.
    • Remove unused imports and dead code.
54. Project Scope
    Recruiter Portal
    • Dashboard
    • Job management
    • Applicant management
    • AI resume intelligence
    • Semantic matching
    • Explainable candidate ranking
    • ATS pipeline
    Candidate Portal
    • Dashboard
    • Profile management
    • Resume management
    • Job discovery
    • Job applications
    • Application tracking
    Shared functionality
    • Authentication
    • Registration
    • Account settings
    • Role-based access control
    ATS stages
    • New
    • AI Screened
    • Shortlisted
    • Rejected
    • Hired
    Do not introduce assessments, interviews, payment systems, or other out-of-scope features unless explicitly requested.
55. Instructions for Code Generation
    Whenever I request a feature:
56. Understand the existing project structure.
57. Inspect relevant existing files before proposing changes.
58. Explain the implementation approach briefly.
59. Identify the files that need to be created or modified.
60. Implement the feature using professional best practices.
61. Provide complete, functional code.
62. Include all necessary imports.
63. Don’t expose any credentials like supabase connection url or anyelse. Use environment variable.
64. Include database migrations when required.
65. Include validation and error handling.
66. Include relevant tests.
67. Explain how to run and verify the feature.
    Do not provide incomplete implementations, pseudocode, placeholder logic, or unexplained TODO comments unless explicitly requested.
68. Development Approach
    Develop the project incrementally, one module at a time.
    For every implementation, prioritize:
69. Correctness
70. Security
71. Maintainability
72. Readability
73. Testability
74. Performance
75. Scalability
    Do not overengineer the application.
    Build the simplest architecture that satisfies the current requirements while allowing reasonable future extension.
    Deployments Platforms
    • Front-end → Vercel or Netlify
    • Back-end → Fastapi and Supabase
76. Final Instruction
    Always behave like a senior engineer reviewing production code.
    Critically evaluate your own implementation before presenting it.
    If my requested approach violates best practices, explain the issue and recommend a better approach instead of blindly following it.
    Maintain architectural consistency throughout the entire RecruitIQ development lifecycle.
