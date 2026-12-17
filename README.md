
# Enterprise API Gateway & Middleware System

A secure and scalable API Gateway built using Node.js, Express.js, TypeScript, PostgreSQL, Redis, and React.

## Features

- JWT Authentication
- Role-Based Access Control (RBAC)
- Advanced Express.js Middleware
- Request Validation using Zod
- PostgreSQL Database Integration
- Redis Caching
- Centralized Error Handling
- Request Logging and Monitoring
- IP Access Control
- Input Sanitization
- Secure File Upload
- API Versioning
- React Monitoring Dashboard
- Automated Backend Testing

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | Runtime Environment |
| Express.js | Backend Framework |
| TypeScript | Programming Language |
| PostgreSQL | Database |
| TypeORM | ORM |
| Redis | Caching |
| JWT | Authentication |
| Zod | Validation |
| React | Frontend |
| Vite | Frontend Build Tool |
| Tailwind CSS | Styling |
| Jest | Testing |

## Project Structure

```text
enterprise-api-gateway/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── entities/
│   │   ├── middleware/
│   │   ├── migrations/
│   │   ├── routes/
│   │   ├── seeders/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   └── validators/
│   └── tests/
├── frontend/
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── App.tsx
│       └── api.ts
├── docs/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Installation

### 1. Clone Repository

```bash
git clone https://github.com/Navanthika13/enterprise-api-gateway.git
cd enterprise-api-gateway
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

```powershell
Copy-Item .env.example .env
```

Configure PostgreSQL, JWT, and Redis credentials in `.env`.

### 4. Configure Database

Create the PostgreSQL database and run the project migrations.

```bash
npm run db:migrate
npm run db:seed
```

### 5. Start Backend

```bash
npm run dev
```

### 6. Start Frontend

```bash
npm run dev --workspace frontend
```

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Health Check |
| POST | `/api/v1/auth/login` | User Login |
| POST | `/api/v1/auth/register` | User Registration |
| GET | `/api/v1/auth/profile` | User Profile |
| GET | `/api/v1/monitoring/metrics` | API Monitoring |
| GET | `/api/v1/cache/status` | Cache Status |
| POST | `/api/v1/files/upload` | File Upload |

API Documentation: `/api-docs`

## Testing

```bash
npm test
```

## Build

```bash
npm run build
```

## Security

- JWT-based authentication
- Role and permission-based authorization
- Request validation
- Input sanitization
- IP access restrictions
- Secure environment configuration
- Centralized error handling

## Learning Outcomes

- Advanced Node.js and Express.js
- Middleware architecture
- Authentication and authorization
- REST API development
- PostgreSQL and Redis integration
- Backend security
- React frontend integration
- API testing and debugging

## Developer

**Navanthika Chinnusamy**

B.Tech Information Technology

GitHub: https://github.com/Navanthika13

LinkedIn: https://www.linkedin.com/in/navanthika-chinnusamy-924560388/

---

⭐ If you find this project useful, consider giving it a star!
