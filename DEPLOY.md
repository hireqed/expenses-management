# Deployment Guide – Art of Healing Cancer Expense Manager

## Prerequisites

- **MongoDB** – Atlas (cloud) or self-hosted
- **AWS S3** – For file attachments
- **Node.js 18+** – On your server/hosting

---

## 1. Environment Variables

### Backend (`.env` in `backend/`)

```env
PORT=5000
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/expense-mgt?retryWrites=true&w=majority
JWT_SECRET=your-strong-random-secret-at-least-32-chars
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=ap-south-1
S3_BUCKET=aohc-expense-management
NODE_ENV=production
```

- **MONGODB_URI**: MongoDB Atlas connection string or your MongoDB URL
- **JWT_SECRET**: Strong random string (e.g. `openssl rand -base64 32`)
- **AWS**: IAM user with S3 read/write for the bucket

---

## 2. Build & Run

### Option A: Single server (recommended)

Backend serves the built frontend and API from one process.

```bash
# 1. Build frontend
cd frontend
npm install
npm run build

# 2. Backend will serve the build (see server.js)
cd ../backend
npm install
npm run seed    # Create admin if needed
npm start
```

### Option B: Separate frontend & backend

If frontend and backend are on different hosts:

1. Set `VITE_API_URL` when building the frontend (e.g. `https://api.yourdomain.com`)
2. Configure CORS on the backend for your frontend origin
3. Update `frontend/src/api.js` to use the env variable

---

## 3. Deployment Platforms

### Railway

1. Connect your repo to [Railway](https://railway.app)
2. Add MongoDB (Railway plugin or Atlas)
3. Set env vars in Railway dashboard
4. Add a second service for frontend, or use a single service that builds both

### Render

1. Create a **Web Service** for the backend
2. Build: `cd backend && npm install`
3. Start: `npm start`
4. Add a **Static Site** for the frontend, or serve it from the backend (see Option A)

### DigitalOcean App Platform

1. Create an App from your repo
2. Add a MongoDB database (or use Atlas)
3. Configure build: `cd frontend && npm run build && cd ../backend`
4. Start: `cd backend && npm start`
5. Set all env vars

### VPS (Ubuntu / EC2)

```bash
# Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Clone and setup
git clone <your-repo> expense-mgt
cd expense-mgt

# Frontend build
cd frontend && npm ci && npm run build && cd ..

# Backend
cd backend && npm ci && cd ..

# Run with PM2 (keeps it running)
sudo npm install -g pm2
cd backend && pm2 start server.js --name expense-api
pm2 save && pm2 startup
```

Use **Nginx** as reverse proxy for HTTPS and to serve the app.

---

## 4. Serve Frontend from Backend

Update `backend/server.js` to serve the built frontend in production:

```javascript
// Add after other app.use() and before connectDB:
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../frontend/dist')));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
  });
}
```

Then API routes must be registered **before** the catch-all `app.get('*')`.

---

## 5. Post-Deploy

1. **Seed admin**: `cd backend && npm run seed`
2. **Create admins**: `npm run admin add admin2 password123 "Admin 2"`
3. **HTTPS**: Use Let's Encrypt (Certbot) or your host’s SSL

---

## 6. S3 Bucket Setup

1. Create bucket (e.g. `aohc-expense-management`)
2. Block public access (app uses presigned URLs)
3. IAM policy for the app user:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::aohc-expense-management/*"
    }
  ]
}
```
