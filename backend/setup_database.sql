-- WOW Music App Database Schema
-- Run this in Supabase SQL Editor

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    password_hash TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- User profiles table
CREATE TABLE IF NOT EXISTS user_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    avatar_url TEXT,
    bio TEXT,
    preferences JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id)
);

-- Cached artists table for language-based artist storage
-- Stores both individual languages and language combinations
CREATE TABLE IF NOT EXISTS cached_artists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    language_code VARCHAR(100) NOT NULL, -- Can be single language or comma-separated combination (e.g., "en,hi,ko")
    artist_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    UNIQUE(language_code)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_cached_artists_language ON cached_artists(language_code);
CREATE INDEX IF NOT EXISTS idx_cached_artists_expires ON cached_artists(expires_at);

-- Enable Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Create policies for public access (adjust based on your needs)
-- For now, allowing public access since we're using JWT authentication
-- Using exception handling to avoid errors if policies already exist
DO $$
BEGIN
    BEGIN
        CREATE POLICY "Public users access" ON users
            FOR ALL USING (true);
    EXCEPTION WHEN duplicate_object THEN
        NULL; -- Policy already exists, ignore
    END;
    
    BEGIN
        CREATE POLICY "Public profiles access" ON user_profiles
            FOR ALL USING (true);
    EXCEPTION WHEN duplicate_object THEN
        NULL; -- Policy already exists, ignore
    END;
END $$;
