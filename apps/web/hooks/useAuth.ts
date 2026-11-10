import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { authService } from "../services/authService";
import {
  ChangePasswordPayload,
  ForgotPasswordPayload,
  LoginApiResponse,
  LoginPayload,
  RegisterMemberPayload,
  ResetPasswordPayload,
} from "../types/authTypes";
import toast from "react-hot-toast";
import { clearAuthData } from "../lib/axios";
import { deleteCookie } from "@/lib/authStorage";

export function useLogin() {
  const router = useRouter();

  return useMutation({
    mutationFn: (payload: LoginPayload) => authService.login(payload),
    onSuccess: (res: LoginApiResponse, variables) => {
      const responseData = res?.data || res;
      const accessToken = responseData?.accessToken;
      const user = responseData?.user;

      if (!accessToken) {
        toast.error("Gagal mendapatkan Access Token dari server");
        return;
      }

      const primaryOrg = user?.organizations?.[0];
      const primaryBranch = user?.branches?.[0];

      const orgRole = primaryOrg?.role;
      const branchRole = primaryBranch?.role;

      const remember = variables.rememberMe ?? false;
      const storage = remember ? localStorage : sessionStorage;

      localStorage.removeItem("accessToken");
      sessionStorage.removeItem("accessToken");
      localStorage.removeItem("user");
      sessionStorage.removeItem("user");

      storage.setItem("accessToken", accessToken);
      storage.setItem("user", JSON.stringify(user));

      const cookieOptions = remember
        ? `; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`
        : `; path=/; SameSite=Lax`;

      const slimUser = {
        id: user?.id,
        name: user?.name,
        email: user?.email,
        organizations: user?.organizations?.map((o) => ({
          id: o.id,
          role: o.role,
          organization: o.organization,
        })),
        branches: user?.branches?.map((b) => ({
          id: b.id,
          role: b.role,
          branch: b.branch,
        })),
      };

      document.cookie = `isLoggedIn=true${cookieOptions}`;
      document.cookie = `accessToken=${accessToken}${cookieOptions}`;
      document.cookie = `userInfo=${encodeURIComponent(
        JSON.stringify(slimUser),
      )}${cookieOptions}`;

      if (orgRole) {
        document.cookie = `orgRole=${orgRole}${cookieOptions}`;
      } else {
        deleteCookie("orgRole");
      }

      if (branchRole) {
        document.cookie = `branchRole=${branchRole}${cookieOptions}`;
      } else {
        deleteCookie("branchRole");
      }

      window.dispatchEvent(new Event("user-state-change"));

      toast.success(res?.message || "Login berhasil!");

      if (orgRole === "OWNER" || orgRole === "ADMIN") {
        router.push("/admin/dashboard");
      } else if (branchRole === "BRANCH_MANAGER") {
        router.push("/manager/dashboard");
      } else if (branchRole === "CASHIER") {
        router.push("/cashier/pos");
      } else {
        router.push("/dashboard");
      }
    },
    onError: (error: unknown) => {
      const responseMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;
      const message =
        responseMessage || "Login gagal, periksa email dan password.";
      toast.error(message);
    },
  });
}

export function useRegisterMember() {
  return useMutation({
    mutationFn: (payload: RegisterMemberPayload) =>
      authService.registerMember(payload),
    onSuccess: (res) => {
      toast.success(res.message || "Berhasil menambahkan member baru!");
    },
    onError: (error: unknown) => {
      const responseMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;
      const message = responseMessage || "Gagal menambahkan member baru.";
      toast.error(message);
    },
  });
}

export function useLogout() {
  const router = useRouter();

  return useMutation({
    mutationFn: async () => {
      await authService.logout();
    },
    onSettled: () => {
      clearAuthData();

      toast.success("Berhasil keluar.");
      router.push("/auth/sign-in");
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (payload: ChangePasswordPayload) =>
      authService.changePassword(payload),
    onSuccess: (res) => {
      toast.success(res.message || "Password berhasil diubah.");
    },
    onError: (error: unknown) => {
      const responseMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;
      const message = responseMessage || "Gagal mengubah password.";
      toast.error(message);
    },
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (payload: ForgotPasswordPayload) =>
      authService.forgotPassword(payload),
    onSuccess: (res) => {
      toast.success(res.message || "Instruksi reset password telah diproses.");
      if (res.devResetToken) {
        console.log("Dev Reset Token:", res.devResetToken);
      }
    },
    onError: (error: unknown) => {
      const responseMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;
      const message =
        responseMessage || "Gagal memproses request reset password.";
      toast.error(message);
    },
  });
}

export function useResetPassword() {
  const router = useRouter();

  return useMutation({
    mutationFn: (payload: ResetPasswordPayload) =>
      authService.resetPassword(payload),
    onSuccess: (res) => {
      toast.success(
        res.message || "Password berhasil direset, silakan login kembali.",
      );
      router.push("/auth/sign-in");
    },
    onError: (error: unknown) => {
      const responseMessage = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;
      const message =
        responseMessage ||
        "Token reset password tidak valid atau sudah kedaluwarsa.";
      toast.error(message);
    },
  });
}
