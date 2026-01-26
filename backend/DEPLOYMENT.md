# Deployment Guide

## Prerequisites

1. AWS CLI configured (`aws configure`)
2. AWS SAM CLI installed
3. All credentials ready (Supabase, Upstash Redis, JWT secret)

## Deployment Steps

### Step 1: Build the Application

```bash
cd backend
sam build
```

### Step 2: Guided Deployment

Run the guided deployment command:

```bash
sam deploy --guided
```

### Step 3: Provide Parameters

When prompted, provide the following parameters:

1. **Stack Name**: `wow-music-app` (or your preferred name)
2. **AWS Region**: `us-east-1` (or your preferred region)
3. **Confirm changes before deploy**: `Y`
4. **Allow SAM CLI IAM role creation**: `Y`
5. **Disable rollback**: `N`
6. **SupabaseUrl**: Your Supabase project URL
   - Example: `https://xxxxx.supabase.co`
7. **SupabaseKey**: Your Supabase anon key
   - Get from: Supabase Dashboard → Settings → API
8. **AllowedOrigin**: CORS allowed origin
   - For development: `*`
   - For production: `https://yourdomain.com`
9. **UpstashRedisUrl**: Your Upstash Redis REST URL
   - Example: `https://xxxxx.upstash.io`
10. **UpstashRedisToken**: Your Upstash Redis REST token
    - Get from: Upstash Dashboard → Your Database → REST API
11. **CacheTtl**: Default cache TTL in seconds
    - Default: `3600` (1 hour)
12. **JwtSecret**: JWT secret key for token signing
    - Must be at least 32 characters
    - Generate: `openssl rand -base64 32`
13. **JwtExpiration**: JWT token expiration in seconds
    - Default: `3600` (1 hour)

### Step 4: Save Configuration

After first deployment, SAM will save your answers to `samconfig.toml`. For subsequent deployments, you can use:

```bash
sam deploy
```

This will use the saved configuration. To change parameters, edit `samconfig.toml` or run `sam deploy --guided` again.

## Parameter Reference

| Parameter | Description | Example | Required |
|-----------|-------------|---------|----------|
| SupabaseUrl | Supabase project URL | `https://xxxxx.supabase.co` | Yes |
| SupabaseKey | Supabase anon key | `eyJhbGc...` | Yes |
| AllowedOrigin | CORS origin | `*` or `https://domain.com` | Yes |
| UpstashRedisUrl | Upstash Redis REST URL | `https://xxxxx.upstash.io` | Yes |
| UpstashRedisToken | Upstash Redis token | `AXxxxxx...` | Yes |
| CacheTtl | Cache TTL in seconds | `3600` | No (default: 3600) |
| JwtSecret | JWT signing secret | `your-secret-key-32-chars-min` | Yes |
| JwtExpiration | Token expiration | `3600` | No (default: 3600) |

## Generating JWT Secret

Generate a secure JWT secret:

```bash
# Using OpenSSL
openssl rand -base64 32

# Or using Python
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

## Verification

After deployment, check the outputs:

```bash
aws cloudformation describe-stacks --stack-name wow-music-app --query 'Stacks[0].Outputs'
```

The API endpoint will be displayed in the outputs.

## Updating Deployment

To update with new parameters:

```bash
sam build
sam deploy --guided
```

Or edit `samconfig.toml` and run:

```bash
sam build
sam deploy
```
