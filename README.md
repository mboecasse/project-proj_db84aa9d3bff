# 📋 Task Management API

A production-ready RESTful API for task management with real-time collaboration features, built with Node.js, Express, PostgreSQL, Redis, and WebSockets.

## ✨ Key Features

- 🔐 **JWT Authentication** - Secure user authentication with access and refresh tokens
- 📊 **Project Management** - Create and manage projects with team collaboration
- ✅ **Task CRUD Operations** - Full task lifecycle management with status tracking
- 👥 **Team Collaboration** - Role-based access control (Owner, Admin, Member, Viewer)
- 🔔 **Real-time Notifications** - WebSocket-powered instant updates
- 🚀 **High Performance** - Redis caching and rate limiting
- 📧 **Email Notifications** - SendGrid integration for transactional emails
- 🔍 **Advanced Filtering** - Search, sort, and filter tasks and projects
- 📝 **Activity Logging** - Comprehensive audit trail
- 🐳 **Docker Ready** - Full containerization support

---

## 📋 Prerequisites

- **Node.js**: >= 18.0.0
- **npm**: >= 9.0.0
- **PostgreSQL**: >= 15.0
- **Redis**: >= 7.0
- **SendGrid Account**: For email notifications (optional)

---

## 🚀 Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd task-management-api
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Database Setup

**Using Docker Compose (Recommended):**

```bash
docker-compose up -d postgres redis
```

**Manual Setup:**

- Install and start PostgreSQL
- Install and start Redis
- Create database:

```sql
CREATE DATABASE taskmanager_dev;
```

### 4. Environment Configuration

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your configuration (see Environment Variables section below).

### 5. Database Migrations

Generate Prisma client and run migrations:

```bash
npm run prisma:generate
npm run db:migrate
```

Optional - Seed database with sample data:

```bash
npm run db:seed
```

---

## ⚙️ Environment Variables

### 🗄️ Database Configuration (PostgreSQL)

| Variable | Description | Required | Default | Example |
|----------|-------------|----------|---------|---------|
| `DB_HOST` | PostgreSQL host | Yes | `localhost` | `localhost` |
| `DB_PORT` | PostgreSQL port | Yes | `5432` | `5432` |
| `DB_NAME` | Database name | Yes | `taskmanager_dev` | `taskmanager_prod` |
| `DB_USER` | Database username | Yes | - | `postgres` |
| `DB_PASSWORD` | Database password | Yes | - | `your_secure_password` |
| `DB_POOL_MIN` | Min connection pool size | No | `2` | `2` |
| `DB_POOL_MAX` | Max connection pool size | No | `10` | `20` |
| `DB_CONNECTION_TIMEOUT_MS` | Connection timeout | No | `30000` | `30000` |
| `DB_IDLE_TIMEOUT_MS` | Idle timeout | No | `10000` | `10000` |
| `DB_SSL` | Enable SSL connection | No | `false` | `true` |

### 🔴 Redis Configuration

| Variable | Description | Required | Default | Example |
|----------|-------------|----------|---------|---------|
| `REDIS_HOST` | Redis host | Yes | `localhost` | `localhost` |
| `REDIS_PORT` | Redis port | Yes | `6379` | `6379` |
| `REDIS_PASSWORD` | Redis password | No | - | `your_redis_password` |
| `REDIS_DB` | Redis database number | No | `0` | `0` |
| `REDIS_TTL_SECONDS` | Default cache TTL | No | `3600` | `3600` |
| `REDIS_KEY_PREFIX` | Key prefix | No | `taskmanager:` | `taskapp:` |
| `REDIS_MAX_RETRIES` | Max retry attempts | No | `3` | `3` |
| `REDIS_RETRY_DELAY_MS` | Retry delay | No | `1000` | `1000` |

### 🔑 JWT & Authentication

| Variable | Description | Required | Default | Example |
|----------|-------------|----------|---------|---------|
| `JWT_ACCESS_SECRET` | JWT access token secret | Yes | - | `your_access_secret_key_min_32_chars` |
| `JWT_REFRESH_SECRET` | JWT refresh token secret | Yes | - | `your_refresh_secret_key_min_32_chars` |
| `JWT_ACCESS_EXPIRATION` | Access token expiry | No | `15m` | `15m` |
| `JWT_REFRESH_EXPIRATION` | Refresh token expiry | No | `7d` | `7d` |
| `BCRYPT_ROUNDS` | Password hash rounds | No | `12` | `12` |
| `SESSION_SECRET` | Session secret | No | - | `your_session_secret` |
| `SESSION_MAX_AGE_MS` | Session max age | No | `86400000` | `86400000` |

### 📧 Email Service (SMTP)

| Variable | Description | Required | Default | Example |
|----------|-------------|----------|---------|---------|
| `SMTP_HOST` | SMTP server host | No | `smtp.gmail.com` | `smtp.sendgrid.net` |
| `SMTP_PORT` | SMTP server port | No | `587` | `587` |
| `SMTP_SECURE` | Use TLS | No | `false` | `false` |
| `SMTP_USER` | SMTP username | No | - | `apikey` |
| `SMTP_PASSWORD` | SMTP password | No | - | `your_sendgrid_api_key` |
| `EMAIL_FROM` | Sender email | No | `noreply@taskmanager.com` | `noreply@yourapp.com` |
| `EMAIL_FROM_NAME` | Sender name | No | `Task Manager` | `Your App Name` |
| `SENDGRID_API_KEY` | SendGrid API key | No | - | `SG.xxxxxxxxxxxxx` |

### 🌐 Application Settings

| Variable | Description | Required | Default | Example |
|----------|-------------|----------|---------|---------|
| `NODE_ENV` | Environment | No | `development` | `production` |
| `APP_PORT` | Application port | No | `3000` | `3000` |
| `APP_HOST` | Application host | No | `localhost` | `0.0.0.0` |
| `APP_URL` | Base URL | No | `http://localhost:3000` | `https://api.yourapp.com` |
| `API_PREFIX` | API route prefix | No | `/api/v1` | `/api/v1` |
| `API_VERSION` | API version | No | `1.0.0` | `1.0.0` |
| `APP_NAME` | Application name | No | `Task Manager API` | `Your App API` |

### 🔌 WebSocket Configuration

| Variable | Description | Required | Default | Example |
|----------|-------------|----------|---------|---------|
| `WS_PORT` | WebSocket port | No | `3001` | `3001` |
| `WS_PATH` | WebSocket path | No | `/ws` | `/ws` |
| `WS_PING_INTERVAL_MS` | Ping interval | No | `30000` | `30000` |
| `WS_PING_TIMEOUT_MS` | Ping timeout | No | `5000` | `5000` |
| `WS_MAX_CONNECTIONS` | Max connections | No | `1000` | `1000` |
| `WS_MAX_PAYLOAD_BYTES` | Max payload size | No | `1048576` | `1048576` |

### 🔒 Security & Rate Limiting

| Variable | Description | Required | Default | Example |
|----------|-------------|----------|---------|---------|
| `CORS_ORIGIN` | Allowed CORS origins | No | `http://localhost:3000` | `https://yourapp.com` |
| `CORS_CREDENTIALS` | Allow credentials | No | `false` | `true` |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window | No | `900000` | `900000` |
| `RATE_LIMIT_MAX_REQUESTS` | Max requests per window | No | `100` | `100` |
| `AUTH_RATE_LIMIT_WINDOW_MS` | Auth rate limit window | No | `900000` | `900000` |
| `AUTH_RATE_LIMIT_MAX_REQUESTS` | Max auth requests | No | `5` | `5` |
| `COOKIE_SECURE` | Secure cookies | No | `false` | `true` |
| `COOKIE_HTTP_ONLY` | HTTP-only cookies | No | `true` | `true` |
| `COOKIE_SAME_SITE` | SameSite policy | No | `lax` | `strict` |

### 📁 File Upload Settings

| Variable | Description | Required | Default | Example |
|----------|-------------|----------|---------|---------|
| `MAX_FILE_SIZE_MB` | Max file size | No | `10` | `10` |
| `MAX_FILES_PER_UPLOAD` | Max files per upload | No | `5` | `5` |
| `ALLOWED_FILE_TYPES` | Allowed MIME types | No | `image/jpeg,image/png...` | `image/*,application/pdf` |
| `UPLOAD_PATH` | Upload directory | No | `./uploads` | `./uploads` |
| `TEMP_UPLOAD_PATH` | Temp upload directory | No | `./uploads/temp` | `./uploads/temp` |

### 📄 Pagination & Features

| Variable | Description | Required | Default | Example |
|----------|-------------|----------|---------|---------|
| `DEFAULT_PAGE_SIZE` | Default page size | No | `20` | `20` |
| `MAX_PAGE_SIZE` | Max page size | No | `100` | `100` |
| `ENABLE_EMAIL_NOTIFICATIONS` | Enable email notifications | No | `true` | `true` |
| `ENABLE_REAL_TIME_UPDATES` | Enable WebSocket updates | No | `true` | `true` |
| `ENABLE_TEAM_COLLABORATION` | Enable team features | No | `true` | `true` |

---

## 🏃 How to Run

### Development Mode

Start the server with hot-reload:

```bash
npm run dev
```

Server runs on `http://localhost:3000`

### Production Mode

Build and start the production server:

```bash
npm start
```

### Run Tests

Execute the test suite:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Run unit tests only:

```bash
npm run test:unit
```

Run integration tests only:

```bash
npm run test:integration
```

### Database Commands

```bash
# Run migrations
npm run db:migrate

# Run migrations in development (with prompts)
npm run db:migrate:dev

# Rollback migrations
npm run db:migrate:undo

# Seed database
npm run db:seed

# Reset database (drop, migrate, seed)
npm run db:reset

# Open Prisma Studio (database GUI)
npm run db:studio

# Generate Prisma client
npm run prisma:generate
```

### Code Quality

```bash
# Lint code
npm run lint

# Fix linting issues
npm run lint:fix
```

### Docker Commands

```bash
# Start all services (app, PostgreSQL, Redis)
docker-compose up

# Start in detached mode
docker-compose up -d

# Stop all services
docker-compose down

# View logs
docker-compose logs -f

# Rebuild containers
docker-compose up --build
```

---

## 📡 API Endpoints

### 🔐 Authentication

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/auth/register` | Register new user | ❌ |
| POST | `/api/auth/login` | Login user | ❌ |
| POST | `/api/auth/logout` | Logout user | ✅ |
| POST | `/api/auth/refresh` | Refresh access token | ❌ (uses refresh token) |
| POST | `/api/auth/password-reset` | Request password reset | ❌ |
| POST | `/api/auth/reset-password` | Reset password with token | ❌ |

### 👤 Users

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/users/me` | Get current user profile | ✅ |
| PATCH | `/api/users/me` | Update current user profile | ✅ |
| GET | `/api/users/:id` | Get user by ID | ✅ |
| POST | `/api/users/change-password` | Change password | ✅ |
| GET | `/api/users/activity` | Get user activity feed | ✅ |

### 📁 Projects

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/projects` | List all projects | ✅ |
| POST | `/api/projects` | Create new project | ✅ |
| GET | `/api/projects/:projectId` | Get project by ID | ✅ |
| PUT | `/api/projects/:projectId` | Update project | ✅ (Admin/Owner) |
| DELETE | `/api/projects/:projectId` | Delete project | ✅ (Owner) |
| POST | `/api/projects/:projectId/members` | Add team member | ✅ (Admin/Owner) |
| DELETE | `/api/projects/:projectId/members/:userId` | Remove team member | ✅ (Admin/Owner) |
| PUT | `/api/projects/:projectId/members/:userId` | Update member role | ✅ (Admin/Owner) |
| GET | `/api/projects/:projectId/members` | List project members | ✅ |

### ✅ Tasks

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/tasks` | List tasks (with filters) | ✅ |
| POST | `/api/tasks` | Create new task | ✅ |
| GET | `/api/tasks/:id` | Get task by ID | ✅ |
| PUT | `/api/tasks/:id` | Update task | ✅ |
| DELETE | `/api/tasks/:id` | Delete task | ✅ |
| PATCH | `/api/tasks/:id/status` | Update task status | ✅ |

### 🔔 Notifications

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/notifications` | Get all notifications | ✅ |
| GET | `/api/notifications/:id` | Get notification by ID | ✅ |
| PATCH | `/api/notifications/:id/read` | Mark as read | ✅ |
| PATCH | `/api/notifications/read-all` | Mark all as read | ✅ |
| DELETE | `/api/notifications/:id` | Delete notification | ✅ |
| GET | `/api/notifications/unread/count` | Get unread count | ✅ |
| GET | `/api/notifications/preferences` | Get preferences | ✅ |
| PUT | `/api/notifications/preferences` | Update preferences | ✅ |

### 🔌 WebSocket Events

**Client → Server:**
- `subscribe_project` - Join project room
- `unsubscribe_project` - Leave project room
- `subscribe_task`