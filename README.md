# WOW - Music Streaming App

A modern music streaming application similar to Spotify, built with React, Next.js, FastAPI, AWS Lambda, and Supabase.

## Project Structure

```
WOW/
├── frontend/          # Next.js/React frontend application
├── backend/           # FastAPI backend with AWS SAM/Lambda
├── Images/            # Project images
└── README.md          # This file
```

## Tech Stack

### Frontend
- **React** - UI library
- **Next.js** - React framework for production

### Backend
- **FastAPI** - Modern Python web framework
- **AWS SAM** - Serverless Application Model
- **AWS Lambda** - Serverless compute
- **Supabase** - PostgreSQL database and backend services

## Getting Started

### Prerequisites
- Node.js (v18 or higher)
- Python (v3.9 or higher)
- AWS CLI configured
- AWS SAM CLI installed
- Supabase account

### Installation

1. Install root dependencies:
```bash
npm install
```

2. Install frontend dependencies:
```bash
cd frontend && npm install
```

3. Install backend dependencies:
```bash
cd backend && pip install -r requirements.txt
```

Or use the convenience script:
```bash
npm run install:all
```

## Development

### Frontend
```bash
npm run dev:frontend
```

### Backend
```bash
npm run dev:backend
```

## Building

### Frontend
```bash
npm run build:frontend
```

### Backend
```bash
npm run build:backend
```

## Project Status

This is a monorepo setup. Development will continue as features are requested.
