# 🎓 Institute Management System (IMS Pro)

A full-stack Institute Management System designed to simplify academic, administrative, student, teacher, library, hostel, and inventory management through a centralized digital platform.

The application uses React, TypeScript, Express.js, Prisma, MongoDB Atlas, and Cloudinary, with separate frontend and backend deployments on Vercel.

---

## 🌐 Live Deployment

| Service | URL |
|---|---|
| Frontend | [IMS Pro Application](https://institute-management-system-beta.vercel.app) |
| Backend | [IMS Pro Backend](https://institute-management-system-d69u.vercel.app) |
| API Health Check | [Backend Health](https://institute-management-system-d69u.vercel.app/api/health) |

---

## 🚀 Features

### Admin Management

- Dashboard and activity monitoring
- Role and staff management
- Student management
- Class and subject management
- Semester management
- Examination management
- Announcements
- Inquiry management
- System activity logs
- Inventory and order management
- Complaint management

### Teacher Management

- Assigned classes and subjects
- Student information
- Attendance management
- Examination marks entry
- Online test creation
- Online test question management
- Subject-wise student management

### Student Management

- Student dashboard
- Profile management
- Digital ID card
- Admit card
- My subjects
- Attendance history
- Examination results
- Invoice management
- Order history
- Stationery store
- Hostel portal
- Gate pass applications
- Hostel complaints

### Library Management

- Book management
- Book inventory
- Book issuing
- Book returns
- Loan management

### Hostel Management

- Hostel and room management
- Room allocation
- Student accommodation
- Room transfers
- Gate pass management
- Gate pass approval and rejection
- Gate pass history
- Hostel complaint management

### Inventory Management

- Uniform and stationery management
- Stock management
- Shopping cart
- Bulk order placement
- Order status management

---

## 🛠️ Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| React.js | User interface |
| TypeScript | Type-safe development |
| Vite | Development and build tooling |
| React Router DOM | Client-side routing |
| Material UI | UI components and skeleton loaders |
| React Icons | Application icons |
| SCSS | Styling and responsive layouts |
| Fetch API | Backend communication |

### Backend

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js | REST API framework |
| TypeScript | Type-safe backend development |
| Prisma ORM | Database operations |
| MongoDB Atlas | Cloud database |
| JWT | Authentication |
| Cloudinary | Cloud image storage |
| CORS | Cross-origin request configuration |
| Dotenv | Environment variable management |

### Deployment

- Vercel frontend hosting
- Vercel serverless backend
- MongoDB Atlas cloud database
- Cloudinary media storage
- GitHub version control

---

## 📁 Project Structure

```text
Institute-Management-System/
│
├── ims-fullstack-project/
│   │
│   ├── client/
│   │   ├── public/
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── pages/
│   │   │   │   ├── admin/
│   │   │   │   ├── teacher/
│   │   │   │   ├── student/
│   │   │   │   └── librarian/
│   │   │   ├── styles/
│   │   │   ├── utils/
│   │   │   ├── App.tsx
│   │   │   ├── App.css
│   │   │   ├── index.css
│   │   │   ├── main.tsx
│   │   │   ├── router.tsx
│   │   │   └── vite-env.d.ts
│   │   ├── .env
│   │   ├── .gitignore
│   │   ├── index.html
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── vite.config.ts
│   │   ├── vercel.json
│   │   └── yarn.lock
│   │
│   ├── server/
│   │   ├── prisma/
│   │   ├── src/
│   │   │   ├── controllers/
│   │   │   ├── middlewares/
│   │   │   ├── routes/
│   │   │   ├── utils/
│   │   │   ├── app.ts
│   │   │   └── server.ts
│   │   ├── uploads/
│   │   ├── .env
│   │   ├── .gitignore
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── vercel.json
│   │   └── yarn.lock
│   │
│   ├── README.md
│   └── SECURITY.md
│
└── README.md
```

---

## ⚙️ Prerequisites

Before running the project, install or configure:

- Node.js
- Yarn or npm
- Git
- MongoDB Atlas account
- Cloudinary account
- Vercel account for deployment
- Visual Studio Code (recommended)

---

## 📦 Local Installation

### 1. Clone the repository

```bash
git clone <your-github-repository-url>
cd Institute-Management-System/ims-fullstack-project
```

### 2. Install frontend dependencies

```bash
cd client
yarn install
```

### 3. Install backend dependencies

```bash
cd ../server
yarn install
```

Alternatively, use `npm install` if the project is managed with npm.

---

## 🔐 Environment Variables

### Backend Environment Configuration

Create a `.env` file inside the `server` directory.

**File:** `server/.env`

```env
PORT=5000
NODE_ENV=development

# Allowed frontend origins
CLIENT_URL=http://localhost:5173,https://institute-management-system-beta.vercel.app

# MongoDB Atlas / Prisma
DATABASE_URL="your_mongodb_connection_string"

# JWT Authentication
JWT_SECRET="your_strong_random_jwt_secret"
JWT_EXPIRES_IN="7d"

# Cloudinary Configuration
CLOUDINARY_CLOUD_NAME="your_cloud_name"
CLOUDINARY_API_KEY="your_api_key"
CLOUDINARY_API_SECRET="your_api_secret"
```

The `CLIENT_URL` variable supports multiple comma-separated frontend origins.

Do not declare the same environment variable multiple times.

### Frontend Environment Configuration

Create a `.env` file inside the `client` directory.

**File:** `client/.env`

To connect the frontend to the local backend:

```env
VITE_API_URL=http://localhost:5000
```

To connect the frontend to the deployed Vercel backend:

```env
VITE_API_URL=https://institute-management-system-d69u.vercel.app
```

Restart the Vite development server after changing environment variables.

---

## 🗄️ Database Configuration

The application uses MongoDB Atlas with Prisma ORM.

### Generate Prisma Client

From the backend directory:

```bash
npx prisma generate
```

### Synchronize Database Schema

For initial development database setup:

```bash
npx prisma db push
```

Review schema changes before applying them to a production database.

### Open Prisma Studio

```bash
npx prisma studio
```

Ensure that the MongoDB Atlas database user, connection string, and network access configuration are correct.

---

## ▶️ Running the Application

Open two separate terminal windows.

### Terminal 1 — Backend

```bash
cd ims-fullstack-project/server
yarn dev
```

Backend URL:

```text
http://localhost:5000
```

### Terminal 2 — Frontend

```bash
cd ims-fullstack-project/client
yarn dev
```

Frontend URL:

```text
http://localhost:5173
```

These commands assume both package.json files define a `dev` script.

---

## 🔗 Dynamic API Configuration

Frontend components use a dynamic API base URL instead of hardcoded backend URLs.

```ts
const API_BASE_URL = (
    import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');
```

Example API request:

```ts
const token = localStorage.getItem('token');

const response = await fetch(
    `${API_BASE_URL}/api/profile/me`,
    {
        headers: {
            Authorization: `Bearer ${token}`
        }
    }
);
```

This configuration supports:

- Local frontend with local backend
- Local frontend with deployed backend
- Deployed frontend with deployed backend
- API base URLs with or without trailing slashes
- API base URLs ending with `/api`

---

## 🛡️ CORS Configuration

The backend supports both localhost and the production frontend.

**File:** `server/src/app.ts`

```ts
const allowedOrigins = [
    'http://localhost:5173',
    'https://institute-management-system-beta.vercel.app',
    ...(process.env.CLIENT_URL
        ? process.env.CLIENT_URL
            .split(',')
            .map(url => url.trim().replace(/\/+$/, ''))
            .filter(Boolean)
        : [])
];

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin) {
                return callback(null, true);
            }

            const normalizedOrigin = origin.replace(/\/+$/, '');

            if (allowedOrigins.includes(normalizedOrigin)) {
                return callback(null, true);
            }

            return callback(
                new Error(`Not allowed by CORS: ${origin}`)
            );
        },
        credentials: true,
        methods: [
            'GET',
            'POST',
            'PUT',
            'DELETE',
            'PATCH',
            'OPTIONS'
        ],
        allowedHeaders: [
            'Content-Type',
            'Authorization'
        ],
        preflightContinue: false,
        optionsSuccessStatus: 204
    })
);

app.use(express.json());
```

The CORS middleware must be registered before the API routes and authentication middleware.

CORS is not a replacement for server-side authentication and authorization.

---

## 📡 REST API Modules

| Module | Base Endpoint |
|---|---|
| Authentication | `/api/auth` |
| Roles | `/api/roles` |
| Staff | `/api/staff` |
| Profile | `/api/profile` |
| Students | `/api/students` |
| Classes | `/api/classes` |
| Subjects | `/api/subjects` |
| Semesters | `/api/semesters` |
| Exams | `/api/exams` |
| Inventory | `/api/inventory` |
| Orders | `/api/orders` |
| Announcements | `/api/announcements` |
| Teachers | `/api/teacher` |
| Attendance | `/api/attendance` |
| Marks | `/api/marks` |
| Online Exams | `/api/online-exams` |
| Dashboard | `/api/dashboard` |
| Inquiries | `/api/inquiries` |
| Library | `/api/library` |
| Activity | `/api/activity` |
| Hostel | `/api/hostel` |
| Communication | `/api/communication` |
| Logs | `/api/logs` |
| Health Check | `/api/health` |

### Example API Endpoints

| Method | Endpoint |
|---|---|
| POST | `/api/auth/login` |
| GET | `/api/profile/me` |
| GET | `/api/teacher/my-class` |
| GET | `/api/teacher/my-subjects` |
| GET | `/api/students/my-subjects` |
| GET | `/api/students/my-attendance` |
| GET | `/api/students/my-results` |
| GET | `/api/students/my-invoices` |
| GET | `/api/students/admit-card` |
| GET | `/api/attendance/meta` |
| GET | `/api/attendance/sheet` |
| POST | `/api/attendance` |
| GET | `/api/marks/exams` |
| GET | `/api/marks/sheet/:examId` |
| POST | `/api/marks` |
| GET | `/api/online-exams` |
| POST | `/api/online-exams` |
| DELETE | `/api/online-exams/:id` |
| GET | `/api/inventory` |
| POST | `/api/orders` |
| GET | `/api/orders/my-orders` |
| GET | `/api/health` |

Protected endpoints require a valid JWT and the appropriate permissions.

---

## ☁️ Cloudinary Configuration

Cloudinary is used for storing profile images and student avatars.

Required environment variables:

```env
CLOUDINARY_CLOUD_NAME="your_cloud_name"
CLOUDINARY_API_KEY="your_api_key"
CLOUDINARY_API_SECRET="your_api_secret"
```

Cloudinary images should be rendered using their complete HTTPS URLs.

Do not append the backend base URL to an already absolute Cloudinary URL.

Vercel serverless functions do not provide persistent local file storage. Persistent uploaded images should be stored in Cloudinary or another supported cloud storage service.

---

## 🚀 Vercel Deployment

The frontend and backend are deployed as separate Vercel projects.

### Frontend Deployment

**Project configuration:**

| Setting | Value |
|---|---|
| Framework Preset | Vite |
| Root Directory | `ims-fullstack-project/client` |
| Build Command | `yarn build` |
| Output Directory | `dist` |
| Install Command | `yarn install` |

The Root Directory is relative to the GitHub repository root.

### Frontend Environment Variables

```env
VITE_API_URL=https://institute-management-system-d69u.vercel.app
```

### Frontend Vercel Configuration

**File:** `client/vercel.json`

```json
{
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

This configuration prevents Vercel from returning a `404 NOT_FOUND` error when refreshing or directly opening React Router pages.

For example:

```text
/id-card
/login
```

The corresponding routes must also exist in the React Router configuration.

---

### Backend Deployment

**Project configuration:**

| Setting | Value |
|---|---|
| Framework Preset | Other |
| Root Directory | `ims-fullstack-project/server` |
| Runtime | Node.js |
| Entry Point | `src/server.ts` |

### Backend Vercel Configuration

**File:** `server/vercel.json`

```json
{
  "version": 2,
  "builds": [
    {
      "src": "src/server.ts",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "src/server.ts",
      "methods": [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS",
        "HEAD"
      ]
    }
  ]
}
```

### Serverless Compatibility

The backend exports the Express application for Vercel and starts a listening server only in a non-Vercel environment.

**File:** `server/src/server.ts`

```ts
if (!process.env.VERCEL) {
    startServer();
}

export default app;
```

This supports both local Express development and Vercel serverless deployment.

The local startup function also connects to Prisma and seeds initial activity records when the activity log is empty.

That startup function does not execute on Vercel.

### Backend Production Environment Variables

Configure the following variables in the Vercel backend project settings:

```env
NODE_ENV=production

CLIENT_URL=http://localhost:5173,https://institute-management-system-beta.vercel.app

DATABASE_URL="your_mongodb_connection_string"

JWT_SECRET="your_strong_random_jwt_secret"
JWT_EXPIRES_IN="7d"

CLOUDINARY_CLOUD_NAME="your_cloud_name"
CLOUDINARY_API_KEY="your_api_key"
CLOUDINARY_API_SECRET="your_api_secret"
```

Redeploy the backend after updating environment variables.

---

## 🔄 Application Architecture

```mermaid
flowchart TD
    A[Local React Frontend] --> C[Express REST API]
    B[Vercel React Frontend] --> C
    C --> D[CORS Middleware]
    D --> E[API Routes]
    E --> F[JWT Authentication for Protected Routes]
    F --> G[Controllers]
    G --> H[Prisma ORM]
    H --> I[MongoDB Atlas]
    G --> J[Cloudinary Storage]
```

---

## 🩺 Backend Health Check

### Local Backend

```text
http://localhost:5000/api/health
```

### Production Backend

```text
https://institute-management-system-d69u.vercel.app/api/health
```

Expected response:

```json
{
  "status": "success",
  "message": "Backend is active"
}
```

This endpoint confirms that the Express application is responding. It does not independently verify database connectivity.

---

## 🐛 Troubleshooting

### Vercel 404 Error on Page Reload

**Error:**

```text
404 NOT_FOUND
This page doesn't exist
```

**Solution:**

Ensure that `client/vercel.json` contains the SPA rewrite configuration and is located in the configured Vercel Root Directory.

Commit the configuration and redeploy the frontend.

### CORS Policy Error

**Error:**

```text
No 'Access-Control-Allow-Origin' header is present
on the requested resource.
```

**Solution:**

1. Verify the backend `CLIENT_URL` environment variable.
2. Confirm that localhost and the production frontend are allowed.
3. Register CORS before API routes.
4. Ensure Vercel forwards `OPTIONS` requests to Express.
5. Redeploy the backend.
6. Check the backend deployment logs for initialization errors.

### Test CORS Preflight

Run the following command in Windows PowerShell:

```powershell
curl.exe -i -X OPTIONS "https://institute-management-system-d69u.vercel.app/api/auth/login" -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type,authorization"
```

Expected status:

```text
204 No Content
```

Expected response headers:

```http
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: GET,POST,PUT,DELETE,PATCH,OPTIONS
Access-Control-Allow-Headers: Content-Type,Authorization
```

### Failed to Fetch

Verify:

- Backend deployment status
- `VITE_API_URL`
- CORS configuration
- API endpoint
- Internet connectivity
- Vercel deployment protection
- Backend runtime logs

### MongoDB Connection Error

Verify:

- MongoDB Atlas connection string
- Database username and password
- Database user permissions
- MongoDB Atlas network access
- Vercel environment variables
- Prisma Client generation

### Cloudinary Images Not Loading

Verify:

- Cloudinary environment variables
- Image URL validity
- HTTPS image URLs
- Absolute versus relative image paths
- Cloudinary upload configuration

### Permissions Policy Violation

```text
Permissions policy violation:
unload is not allowed in this document.
```

This warning may originate from browser extensions or developer inspector scripts.

Test the application in an incognito window with extensions disabled. This warning is generally separate from backend CORS and routing errors.

---

## 🔒 Security

Never commit sensitive credentials to GitHub.

### Recommended `.gitignore`

```gitignore
# Dependencies
node_modules/

# Environment variables
.env
.env.*
!.env.example

# Build output
dist/
build/

# Vercel
.vercel/

# Logs
*.log

# Local uploads
uploads/

# Operating system files
.DS_Store
Thumbs.db
```

### Security Practices

- Use strong, randomly generated JWT secrets.
- Protect MongoDB Atlas credentials.
- Protect Cloudinary API secrets.
- Store production credentials in Vercel environment variables.
- Restrict CORS to trusted frontend origins.
- Validate API requests on the backend.
- Enforce role-based permissions on protected endpoints.
- Use HTTPS in production.
- Rotate credentials immediately if exposed.
- Never store backend secrets in frontend `VITE_` variables.

If an `.env` file is already tracked by Git, adding it to `.gitignore` alone will not remove it from tracking.

From the repository root:

```bash
git rm --cached ims-fullstack-project/server/.env
git rm --cached ims-fullstack-project/client/.env
```

Run these commands only for files that are currently tracked.

Previously committed credentials may remain in Git history and must be rotated.

For additional security information, refer to `SECURITY.md`.

---

## 📤 GitHub Deployment Workflow

Check the current repository status:

```bash
git status
```

Stage the intended source and configuration files:

```bash
git add ims-fullstack-project/client/vercel.json
git add ims-fullstack-project/server/vercel.json
git add ims-fullstack-project/server/src/app.ts
git add README.md
```

Commit changes:

```bash
git commit -m "Update IMS configuration and documentation"
```

Push to GitHub:

```bash
git push origin main
```

Vercel can automatically deploy new commits when GitHub integration is configured.

---

## 📈 Future Enhancements

- Advanced analytics and reporting
- Email and SMS notifications
- Online payment integration
- Parent portal
- Mobile application
- Automated examination scheduling
- Advanced online examination monitoring
- Automated backup and recovery
- Additional security and audit controls

---

## 🤝 Contributing

1. Fork the repository.
2. Create a feature branch.
3. Implement and test your changes.
4. Commit your changes.
5. Push your feature branch.
6. Submit a pull request.

```bash
git checkout -b feature/new-feature
git commit -m "Add new feature"
git push origin feature/new-feature
```

---

## 📄 License

Refer to the repository's license information, if provided.

---

## 💻 Institute Management System — IMS Pro

Built with React, TypeScript, Express.js, Prisma, MongoDB Atlas, Cloudinary, and Vercel.

**Simplifying education through technology.**
