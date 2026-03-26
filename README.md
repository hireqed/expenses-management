# Expense Management System

Internal expense management for petty cash and employee reimbursements.

## Tech Stack

- **Backend:** Node.js, Express, MongoDB
- **Frontend:** React (Vite)
- **Storage:** AWS S3 for receipts/attachments

## Setup

### Backend

```bash
cd backend
npm install
```

Create `.env` (copy from `.env.example`) and set:

- `MONGODB_URI` - MongoDB connection string
- `JWT_SECRET` - Secret for JWT tokens
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET` - S3 config

```bash
npm run seed   # Creates admin user: admin / admin123
npm run dev    # Starts server on port 5000
```

### Frontend

```bash
cd frontend
npm install
npm run dev    # Starts on port 5173, proxies /api to backend
```

### MongoDB

Ensure MongoDB is running locally or use a cloud URI (e.g. MongoDB Atlas).

## Default Login

- **Admin:** username `admin`, password `admin123`

## Features

- **Employee:** Add petty cash / reimbursement expenses, view balance, transaction history
- **Admin:** Manage employees, approve/reject reimbursements, mark as paid, reports, export Excel
