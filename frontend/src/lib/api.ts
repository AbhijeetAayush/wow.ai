const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://w7qznro3oi.execute-api.us-east-1.amazonaws.com/Prod').replace(/\/$/, '').trim();

export interface SignUpRequest {
  email: string;
  password: string;
  name: string;
  confirm_password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user_id: string;
  email: string;
  name?: string;
  refresh_token?: string;
  expires_in?: number;
}

export interface ApiError {
  error: string;
  status_code: number;
}

export interface Track {
  track_name: string;
  artist_name: string;
  album_art_url: string;
  deezer_id: string;
  duration_ms: number;
  bpm?: number;
  album_name?: string;
  album_id?: string;
  artist_id?: string;
}

export interface Playlist {
  id: string;
  name: string;
  user_id?: string;
  created_at?: string;
  updated_at?: string;
}

export interface MashupJob {
  id: string;
  user_id: string;
  track_ids: string[];
  config?: Record<string, any>;
  status: string;
  stage?: string;
  progress?: number;
  output_url?: string;
  error?: string;
  created_at?: string;
  updated_at?: string;
}

export interface SearchResponse {
  tracks: Track[];
  query: string;
  count: number;
}

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  includeAuth: boolean = false
): Promise<T> {
  const url = `${API_URL}${endpoint}`;
  
  const headers: HeadersInit = {
    ...options.headers,
  };

  // Only set Content-Type for requests with body
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (includeAuth) {
    const token = getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  
  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.error || `HTTP error! status: ${response.status}`);
    (error as any).status = response.status;
    throw error;
  }

  return data.data || data;
}

export const api = {
  async signup(request: SignUpRequest): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  },

  async login(request: LoginRequest): Promise<AuthResponse> {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  },

  async verifyToken(token?: string): Promise<{ user_id: string; email: string }> {
    const tokenToUse = token || getAuthToken();
    if (!tokenToUse) {
      throw new Error('No authentication token available');
    }
    return apiRequest<{ user_id: string; email: string }>('/auth/verify', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${tokenToUse}`,
      },
    });
  },

  async oauthStart(request: { provider: 'google' | 'apple'; redirect_url?: string }): Promise<{ auth_url: string }> {
    return apiRequest<{ auth_url: string }>('/auth/oauth', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  },

  async oauthCallback(token: string): Promise<AuthResponse> {
    const encoded = encodeURIComponent(token);
    return apiRequest<AuthResponse>(`/auth/oauth/callback?token=${encoded}`, {
      method: 'GET',
    });
  },

  async searchTracks(query: string, limit: number = 20): Promise<SearchResponse> {
    const encoded = encodeURIComponent(query);
    return apiRequest<SearchResponse>(`/api/search?q=${encoded}&limit=${limit}`, {
      method: 'GET',
    });
  },

  async searchArtists(query: string, limit: number = 20): Promise<{ artists: Artist[]; query: string; count: number }> {
    const encoded = encodeURIComponent(query);
    return apiRequest<{ artists: Artist[]; query: string; count: number }>(`/api/search/artists?q=${encoded}&limit=${limit}`, {
      method: 'GET',
    });
  },

  async getArtistsByLanguage(languageCodes: string[], artistNamesByLang: Record<string, string[]>): Promise<{ artists: Artist[]; language_codes: string[]; count: number }> {
    const languageCodesParam = languageCodes.join(',');
    // Format: "en:Ed Sheeran,Taylor Swift|hi:Arijit Singh,Jubin Nautiyal"
    const artistNamesParam = Object.entries(artistNamesByLang)
      .map(([lang, names]) => `${lang}:${names.join(',')}`)
      .join('|');
    return apiRequest<{ artists: Artist[]; language_codes: string[]; count: number }>(`/api/search/artists/by-language?language_codes=${encodeURIComponent(languageCodesParam)}&artist_names=${encodeURIComponent(artistNamesParam)}`, {
      method: 'GET',
    });
  },

  async getPersonalizedTracks(languages: string[], artists: string[] = [], limit: number = 20): Promise<SearchResponse> {
    const languagesParam = languages.join(',');
    const artistsParam = artists.join(',');
    return apiRequest<SearchResponse>(`/api/search/personalized?languages=${encodeURIComponent(languagesParam)}&artists=${encodeURIComponent(artistsParam)}&limit=${limit}`, {
      method: 'GET',
    });
  },

  async savePreferences(preferences: { languages?: string[]; artists?: string[]; onboarding_complete?: boolean }): Promise<any> {
    const token = getAuthToken();
    if (!token) {
      throw new Error('No authentication token available');
    }
    
    console.log("Saving preferences with token:", token.substring(0, 20) + "...");
    
    try {
      const url = `${API_URL}/users/me/preferences`;
      console.log("Making request to:", url);
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(preferences),
      });

      console.log("Response status:", response.status);
      const data = await response.json();
      console.log("Response data:", data);

      if (!response.ok) {
        const error = new Error(data.error || `HTTP error! status: ${response.status}`);
        (error as any).status = response.status;
        console.error("Error saving preferences:", error);
        throw error;
      }

      return data.data || data;
    } catch (error: any) {
      console.error("Failed to save preferences:", error);
      throw error;
    }
  },

  async getUserProfile(): Promise<{ id: string; email: string; name?: string; profile?: any }> {
    const token = getAuthToken();
    if (!token) {
      throw new Error('No authentication token available');
    }
    try {
      const url = `${API_URL}/users/me`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        const error = new Error(data.error || `HTTP error! status: ${response.status}`);
        (error as any).status = response.status;
        throw error;
      }

      return data.data || data;
    } catch (error: any) {
      // If profile doesn't exist or there's a server error, return a default structure
      // This allows the dashboard to redirect to onboarding instead of login
      if (error?.status === 404 || error?.status === 500 || error?.status === 401) {
        console.log("Profile fetch failed, returning empty profile:", error);
        return { id: '', email: '', profile: {} };
      }
      throw error;
    }
  },

  async getPlaybackUrl(trackName: string, artistName: string): Promise<{ video_id: string; youtube_url: string }> {
    return apiRequest<{ video_id: string; youtube_url: string }>(
      `/api/search/playback?track_name=${encodeURIComponent(trackName)}&artist_name=${encodeURIComponent(artistName)}`,
      {
        method: 'GET',
      }
    );
  },

  async getRecentPlays(limit: number = 6, offset: number = 0): Promise<{ tracks: Track[]; count: number }> {
    return apiRequest<{ tracks: Track[]; count: number }>(
      `/users/me/recent?limit=${limit}&offset=${offset}`,
      { method: 'GET' },
      true
    );
  },

  async addRecentPlay(track: Track): Promise<{ track: Track }> {
    return apiRequest<{ track: Track }>(
      `/users/me/recent`,
      {
        method: 'POST',
        body: JSON.stringify(track),
      },
      true
    );
  },

  async getLikedTracks(limit: number = 50, offset: number = 0): Promise<{ tracks: Track[]; count: number }> {
    return apiRequest<{ tracks: Track[]; count: number }>(
      `/users/me/liked?limit=${limit}&offset=${offset}`,
      { method: 'GET' },
      true
    );
  },

  async addLikedTrack(track: Track): Promise<{ track: Track }> {
    return apiRequest<{ track: Track }>(
      `/users/me/liked`,
      {
        method: 'POST',
        body: JSON.stringify(track),
      },
      true
    );
  },

  async removeLikedTrack(deezerId: string): Promise<{ removed: boolean }> {
    return apiRequest<{ removed: boolean }>(
      `/users/me/liked/${encodeURIComponent(deezerId)}`,
      { method: 'DELETE' },
      true
    );
  },

  async getPlaylists(limit: number = 50, offset: number = 0): Promise<{ playlists: Playlist[]; count: number }> {
    return apiRequest<{ playlists: Playlist[]; count: number }>(
      `/users/me/playlists?limit=${limit}&offset=${offset}`,
      { method: 'GET' },
      true
    );
  },

  async createPlaylist(name: string): Promise<{ playlist: Playlist }> {
    return apiRequest<{ playlist: Playlist }>(
      `/users/me/playlists`,
      {
        method: 'POST',
        body: JSON.stringify({ name }),
      },
      true
    );
  },

  async getPlaylistTracks(playlistId: string, limit: number = 200, offset: number = 0): Promise<{ tracks: Track[]; count: number }> {
    return apiRequest<{ tracks: Track[]; count: number }>(
      `/users/me/playlists/${encodeURIComponent(playlistId)}?limit=${limit}&offset=${offset}`,
      { method: 'GET' },
      true
    );
  },

  async addTrackToPlaylist(playlistId: string, track: Track): Promise<{ track: Track }> {
    return apiRequest<{ track: Track }>(
      `/users/me/playlists/${encodeURIComponent(playlistId)}/tracks`,
      {
        method: 'POST',
        body: JSON.stringify(track),
      },
      true
    );
  },

  async deletePlaylist(playlistId: string): Promise<{ removed: boolean }> {
    return apiRequest<{ removed: boolean }>(
      `/users/me/playlists/${encodeURIComponent(playlistId)}`,
      { method: 'DELETE' },
      true
    );
  },

  async getRecommendations(limit: number = 30): Promise<{ tracks: Track[]; count: number }> {
    return apiRequest<{ tracks: Track[]; count: number }>(
      `/users/me/recommendations?limit=${limit}`,
      { method: 'GET' },
      true
    );
  },

  async createMashup(trackIds: string[], config: Record<string, any> = {}): Promise<{ job: MashupJob }> {
    return apiRequest<{ job: MashupJob }>(
      `/mashups`,
      {
        method: 'POST',
        body: JSON.stringify({ track_ids: trackIds, config }),
      },
      true
    );
  },

  async listMashups(limit: number = 50, offset: number = 0): Promise<{ jobs: MashupJob[]; count: number }> {
    return apiRequest<{ jobs: MashupJob[]; count: number }>(
      `/mashups?limit=${limit}&offset=${offset}`,
      { method: 'GET' },
      true
    );
  },

  async getMashup(jobId: string): Promise<{ job: MashupJob }> {
    return apiRequest<{ job: MashupJob }>(
      `/mashups/${encodeURIComponent(jobId)}`,
      { method: 'GET' },
      true
    );
  },

  async listMashupTemplates(): Promise<{ templates: any[] }> {
    return apiRequest<{ templates: any[] }>(
      `/mashups/templates`,
      { method: 'GET' },
      true
    );
  },
};

export interface Artist {
  artist_id: string;
  artist_name: string;
  picture_url: string;
  nb_fan: number;
}

export function setAuthToken(token: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('auth_token', token);
  }
}

export function getAuthToken(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('auth_token');
  }
  return null;
}

export function removeAuthToken(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('auth_token');
  }
}
