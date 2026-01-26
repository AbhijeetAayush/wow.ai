const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://w7qznro3oi.execute-api.us-east-1.amazonaws.com/Prod';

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

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_URL}${endpoint}`;
  
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || `HTTP error! status: ${response.status}`);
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

  async verifyToken(token: string): Promise<{ user_id: string; email: string }> {
    return apiRequest<{ user_id: string; email: string }>('/auth/verify', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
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
};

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
