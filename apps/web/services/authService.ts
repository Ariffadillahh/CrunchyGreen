import {
  ChangePasswordPayload,
  ForgotPasswordPayload,
  GenericApiResponse,
  LoginApiResponse,
  LoginPayload,
  RegisterMemberApiResponse,
  RegisterMemberPayload,
  ResetPasswordPayload,
  UpdateProfileApiResponse,
  UpdateProfilePayload,
  User,
} from "../types/authTypes";
import { axiosInstance } from "../lib/axios";

export const authService = {
  login: async (payload: LoginPayload): Promise<LoginApiResponse> => {
    const response = await axiosInstance.post<LoginApiResponse>(
      "/auth/login",
      payload,
    );
    return response.data;
  },

  registerMember: async (
    payload: RegisterMemberPayload,
  ): Promise<RegisterMemberApiResponse> => {
    const response = await axiosInstance.post<RegisterMemberApiResponse>(
      "/auth/register-member",
      payload,
    );
    return response.data;
  },

  logout: async () => {
    const response =
      await axiosInstance.post<GenericApiResponse>("/auth/logout");
    return response.data;
  },

  updateProfile: async (
    payload: UpdateProfilePayload,
  ): Promise<UpdateProfileApiResponse> => {
    const response = await axiosInstance.patch<UpdateProfileApiResponse>(
      "/auth/profile",
      payload,
    );
    return response.data;
  },

  changePassword: async (
    payload: ChangePasswordPayload,
  ): Promise<GenericApiResponse> => {
    const response = await axiosInstance.post<GenericApiResponse>(
      "/auth/change-password",
      payload,
    );
    return response.data;
  },

  getCurrentUser: (): User | null => {
    if (typeof window === "undefined") return null;
    const user = localStorage.getItem("user") || sessionStorage.getItem("user");
    return user ? JSON.parse(user) : null;
  },

  isAuthenticated: (): boolean => {
    if (typeof window === "undefined") return false;
    return Boolean(
      localStorage.getItem("user") ||
      sessionStorage.getItem("user") ||
      document.cookie.includes("isLoggedIn=true"),
    );
  },

  forgotPassword: async (
    payload: ForgotPasswordPayload,
  ): Promise<GenericApiResponse> => {
    const response = await axiosInstance.post<GenericApiResponse>(
      "/auth/forgot-password",
      payload,
    );
    return response.data;
  },

  resetPassword: async (
    payload: ResetPasswordPayload,
  ): Promise<GenericApiResponse> => {
    const response = await axiosInstance.post<GenericApiResponse>(
      "/auth/reset-password",
      payload,
    );
    return response.data;
  },
};
