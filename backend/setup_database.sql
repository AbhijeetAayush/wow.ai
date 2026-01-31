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
-- Stores both individual languages and language combinations permanently
-- Redis cache handles expiration, database stores data permanently
CREATE TABLE IF NOT EXISTS cached_artists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    language_code VARCHAR(100) NOT NULL, -- Can be single language or comma-separated combination (e.g., "en,hi,ko")
    artist_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(language_code)
);

-- Recent plays table for per-user listening history
-- Stores track payloads with most recent plays first
CREATE TABLE IF NOT EXISTS recent_plays (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    deezer_id VARCHAR(100) NOT NULL,
    track_data JSONB NOT NULL,
    played_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Liked tracks table for per-user likes
CREATE TABLE IF NOT EXISTS liked_tracks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    deezer_id VARCHAR(100) NOT NULL,
    track_data JSONB NOT NULL,
    liked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, deezer_id)
);

-- Playlists table for per-user playlists
CREATE TABLE IF NOT EXISTS playlists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, name)
);

-- Playlist tracks table for tracks in a playlist
CREATE TABLE IF NOT EXISTS playlist_tracks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    playlist_id UUID REFERENCES playlists(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    deezer_id VARCHAR(100) NOT NULL,
    track_data JSONB NOT NULL,
    added_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(playlist_id, deezer_id)
);

-- Mashup jobs table for async mashup generation
CREATE TABLE IF NOT EXISTS mashup_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    track_ids JSONB NOT NULL DEFAULT '[]',
    config JSONB DEFAULT '{}',
    status VARCHAR(50) DEFAULT 'queued',
    stage VARCHAR(50),
    progress INTEGER DEFAULT 0,
    output_url TEXT,
    error TEXT,
    request_hash VARCHAR(128),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Track metadata cache for mashup preprocessing
CREATE TABLE IF NOT EXISTS track_metadata (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deezer_id VARCHAR(100) UNIQUE NOT NULL,
    track_name VARCHAR(255),
    artist_name VARCHAR(255),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Mashup arrangement templates
CREATE TABLE IF NOT EXISTS mashup_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    config JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(name)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_cached_artists_language ON cached_artists(language_code);
CREATE INDEX IF NOT EXISTS idx_recent_plays_user_id ON recent_plays(user_id);
CREATE INDEX IF NOT EXISTS idx_recent_plays_played_at ON recent_plays(played_at DESC);
CREATE INDEX IF NOT EXISTS idx_liked_tracks_user_id ON liked_tracks(user_id);
CREATE INDEX IF NOT EXISTS idx_liked_tracks_liked_at ON liked_tracks(liked_at DESC);
CREATE INDEX IF NOT EXISTS idx_playlists_user_id ON playlists(user_id);
CREATE INDEX IF NOT EXISTS idx_playlists_created_at ON playlists(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_playlist_tracks_playlist_id ON playlist_tracks(playlist_id);
CREATE INDEX IF NOT EXISTS idx_playlist_tracks_user_id ON playlist_tracks(user_id);
CREATE INDEX IF NOT EXISTS idx_playlist_tracks_added_at ON playlist_tracks(added_at DESC);
CREATE INDEX IF NOT EXISTS idx_mashup_jobs_user_id ON mashup_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_mashup_jobs_created_at ON mashup_jobs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mashup_jobs_request_hash ON mashup_jobs(request_hash);
CREATE INDEX IF NOT EXISTS idx_track_metadata_deezer_id ON track_metadata(deezer_id);
CREATE INDEX IF NOT EXISTS idx_mashup_templates_name ON mashup_templates(name);

-- Composite indexes for hot query patterns (user_id + ordering)
CREATE INDEX IF NOT EXISTS idx_recent_plays_user_played_at ON recent_plays(user_id, played_at DESC);
CREATE INDEX IF NOT EXISTS idx_liked_tracks_user_liked_at ON liked_tracks(user_id, liked_at DESC);
CREATE INDEX IF NOT EXISTS idx_playlists_user_created_at ON playlists(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_playlist_tracks_playlist_added_at ON playlist_tracks(playlist_id, added_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE recent_plays ENABLE ROW LEVEL SECURITY;
ALTER TABLE liked_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE playlist_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE mashup_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE track_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE mashup_templates ENABLE ROW LEVEL SECURITY;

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

    BEGIN
        CREATE POLICY "Public recent plays access" ON recent_plays
            FOR ALL USING (true);
    EXCEPTION WHEN duplicate_object THEN
        NULL; -- Policy already exists, ignore
    END;

    BEGIN
        CREATE POLICY "Public liked tracks access" ON liked_tracks
            FOR ALL USING (true);
    EXCEPTION WHEN duplicate_object THEN
        NULL; -- Policy already exists, ignore
    END;

    BEGIN
        CREATE POLICY "Public playlists access" ON playlists
            FOR ALL USING (true);
    EXCEPTION WHEN duplicate_object THEN
        NULL; -- Policy already exists, ignore
    END;

    BEGIN
        CREATE POLICY "Public playlist tracks access" ON playlist_tracks
            FOR ALL USING (true);
    EXCEPTION WHEN duplicate_object THEN
        NULL; -- Policy already exists, ignore
    END;

    BEGIN
        CREATE POLICY "Public mashup jobs access" ON mashup_jobs
            FOR ALL USING (true);
    EXCEPTION WHEN duplicate_object THEN
        NULL; -- Policy already exists, ignore
    END;

    BEGIN
        CREATE POLICY "Public track metadata access" ON track_metadata
            FOR ALL USING (true);
    EXCEPTION WHEN duplicate_object THEN
        NULL; -- Policy already exists, ignore
    END;

    BEGIN
        CREATE POLICY "Public mashup templates access" ON mashup_templates
            FOR ALL USING (true);
    EXCEPTION WHEN duplicate_object THEN
        NULL; -- Policy already exists, ignore
    END;
END $$;
