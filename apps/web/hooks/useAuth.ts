import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { authService } from "../services/authService";
import {
  ChangePasswordPayload,
  ForgotPasswordPayload,
  LoginApiResponse,
  LoginPayload,
  ResetPasswordPayload,
  UpdateProfileApiResponse,
  UpdateProfilePayload,
} from "../types/authTypes";
import toast from "react-hot-toast";
import { clearAuthData } from "../lib/axios";

function clearAuthCookies() {
  const cookies = ["isLoggedIn", "orgRole", "branchRole"];

  cookies.forEach((name) => {
    document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
  });
}

function logoutLocally() {
  clearAuthData();
  clearAuthCookies();
  window.dispatchEvent(new Event("user-state-change"));
}

export function useLogin() {
  const router = useRouter();

  return useMutation({
    mutationFn: (payload: LoginPayload) => authService.login(payload),

    onSuccess: (res: LoginApiResponse, variables) => {
      const responseData = res?.data || res;
      const accessToken = responseData?.accessToken;
      const rawUser = responseData?.user;

      if (!accessToken || !rawUser) {
        toast.error("Gagal mendapatkan kredensial dari server.");
        return;
      }

      const normalizedUser = {
        ...rawUser,
        organizations: rawUser.organizationMemberships ?? [],
        branches: rawUser.branchMemberships ?? [],
      };

      const orgRole = normalizedUser.organizations?.[0]?.role;
      const branchRole = normalizedUser.branches?.[0]?.role;

      const remember = variables.rememberMe ?? false;
      const storage = remember ? localStorage : sessionStorage;

      logoutLocally();

      storage.setItem("accessToken", accessToken);
      storage.setItem("user", JSON.stringify(normalizedUser));

      const cookieOptions = remember
        ? "; path=/; max-age=2592000; SameSite=Lax"
        : "; path=/; SameSite=Lax";

      document.cookie = `isLoggedIn=true${cookieOptions}`;

      if (orgRole) {
        document.cookie = `orgRole=${encodeURIComponent(orgRole)}${cookieOptions}`;
      }

      if (branchRole) {
        document.cookie = `branchRole=${encodeURIComponent(branchRole)}${cookieOptions}`;
      }

      window.dispatchEvent(new Event("user-state-change"));

      toast.success(res?.message || "Login berhasil!");

      if (orgRole === "OWNER" || orgRole === "ADMIN") {
        router.replace("/admin/dashboard");
      } else if (branchRole === "BRANCH_MANAGER") {
        router.replace("/manager/dashboard");
      } else if (branchRole === "CASHIER") {
        router.replace("/cashier/pos");
      } else {
        logoutLocally();
        toast.error("Akun Anda belum memiliki role yang terdaftar.");
      }
    },

    onError: (error: unknown) => {
      const responseMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;

      toast.error(
        responseMessage || "Login gagal, periksa email dan password.",
      );
    },
  });
}

export function useLogout() {
  const router = useRouter();

  return useMutation({
    mutationFn: async () => {
      await authService.logout();
    },

    onSuccess: () => {
      toast.success("Berhasil keluar.");
    },

    onError: () => {
      toast.error(
        "Sesi lokal berhasil diakhiri, tetapi server gagal memproses logout.",
      );
    },

    onSettled: () => {
      logoutLocally();
      router.replace("/auth/sign-in");
    },
  });
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) =>
      authService.updateProfile(payload),

    onSuccess: (res: UpdateProfileApiResponse) => {
      const updatedUser = res?.data;

      if (updatedUser && typeof window !== "undefined") {
        const storage = localStorage.getItem("user")
          ? localStorage
          : sessionStorage;
        const rawExisting = storage.getItem("user");
        const existingUser = rawExisting ? JSON.parse(rawExisting) : {};

        const mergedUser = {
          ...existingUser,
          ...updatedUser,
          organizations:
            updatedUser.organizationMemberships ??
            existingUser.organizations ??
            [],
          branches:
            updatedUser.branchMemberships ?? existingUser.branches ?? [],
        };

        storage.setItem("user", JSON.stringify(mergedUser));
        window.dispatchEvent(new Event("user-state-change"));
      }

      toast.success(res?.message || "Profil berhasil diperbarui.");
    },

    onError: (error: unknown) => {
      const responseMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;

      toast.error(responseMessage || "Gagal memperbarui profil.");
    },
  });
}

export function useChangePassword() {
  const router = useRouter();

  return useMutation({
    mutationFn: (payload: ChangePasswordPayload) =>
      authService.changePassword(payload),

    onSuccess: (res) => {
      logoutLocally();
      toast.success(res.message || "Password berhasil diubah.");
      router.replace("/auth/sign-in");
    },

    onError: (error: unknown) => {
      const responseMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;

      toast.error(responseMessage || "Gagal mengubah password.");
    },
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (payload: ForgotPasswordPayload) =>
      authService.forgotPassword(payload),

    onSuccess: (res) => {
      toast.success(res.message || "Instruksi reset password telah diproses.");
    },

    onError: (error: unknown) => {
      const responseMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;

      toast.error(responseMessage || "Gagal memproses request reset password.");
    },
  });
}

export function useResetPassword() {
  const router = useRouter();

  return useMutation({
    mutationFn: (payload: ResetPasswordPayload) =>
      authService.resetPassword(payload),

    onSuccess: (res) => {
      logoutLocally();

      toast.success(
        res.message || "Password berhasil direset, silakan login kembali.",
      );

      router.replace("/auth/sign-in");
    },

    onError: (error: unknown) => {
      const responseMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;

      toast.error(
        responseMessage ||
          "Token reset password tidak valid atau sudah kedaluwarsa.",
      );
    },
  });
}
