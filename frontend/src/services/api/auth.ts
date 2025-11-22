import { api } from './client';
import { 
  LoginRequest, 
  RegisterRequest, 
  AuthResponse, 
  RefreshTokenResponse 
} from '../../types/auth';

export const authAPI = {
  login: (data: LoginRequest) => 
    api.post<AuthResponse>('/auth/login', data),

  register: (data: RegisterRequest) => 
    api.post<AuthResponse>('/auth/register', data),

  logout: () => 
    api.post('/auth/logout'),

  getCurrentUser: () => 
    api.get<{ user: any }>('/auth/me'),

  updateProfile: (data: any) => 
    api.put('/auth/me', data),

  changePassword: (data: { currentPassword: string; newPassword: string }) => 
    api.put('/auth/change-password', data),

  refreshToken: () => 
    api.post<RefreshTokenResponse>('/auth/refresh'),

  setAuthToken: (token: string | null) => {
    api.setAuthToken(token);
  },
};