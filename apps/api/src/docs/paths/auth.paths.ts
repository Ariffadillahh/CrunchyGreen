export const authPaths = {
  "/api/auth/login": {
    post: {
      tags: ["Auth"],
      summary: "Login pengguna",
      description:
        "Autentikasi email dan password. Mengembalikan JWT accessToken dan mengatur HTTP-only cookie `refreshToken`.",
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["email", "password"],
              properties: {
                email: {
                  type: "string",
                  format: "email",
                  example: "owner@crunchygreen.id",
                },
                password: { type: "string", example: "Password123!" },
                rememberMe: { type: "boolean", default: false, example: false },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Login berhasil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: {
                    type: "object",
                    properties: {
                      accessToken: { type: "string" },
                      user: { $ref: "#/components/schemas/UserSummary" },
                    },
                  },
                },
              },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
      },
    },
  },
  "/api/auth/refresh-token": {
    post: {
      tags: ["Auth"],
      summary: "Perbarui access token",
      description:
        "Mengambil refreshToken dari cookie `refreshToken` atau request body untuk menerbitkan accessToken dan refreshToken baru.",
      requestBody: {
        required: false,
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                refreshToken: { type: "string" },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Access token berhasil diperbarui",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: {
                    type: "object",
                    properties: {
                      accessToken: { type: "string" },
                    },
                  },
                },
              },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
      },
    },
  },
  "/api/auth/forgot-password": {
    post: {
      tags: ["Auth"],
      summary: "Minta reset password",
      description: "Mengirimkan email tautan reset password ke pengguna terdaftar.",
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["email"],
              properties: {
                email: {
                  type: "string",
                  format: "email",
                  example: "kasir@crunchygreen.id",
                },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Permintaan reset password diproses",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/SuccessMessageResponse" },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
      },
    },
  },
  "/api/auth/reset-password": {
    post: {
      tags: ["Auth"],
      summary: "Reset password dengan token",
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["token", "newPassword"],
              properties: {
                token: { type: "string", example: "reset-token-string" },
                newPassword: {
                  type: "string",
                  minLength: 8,
                  maxLength: 100,
                  example: "NewPassword123!",
                },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Password berhasil direset",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/SuccessMessageResponse" },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
      },
    },
  },
  "/api/auth/register-member": {
    post: {
      tags: ["Auth"],
      summary: "Daftarkan anggota organisasi atau cabang",
      description:
        "Membutuhkan role `BRANCH_MANAGER` atau `OWNER`/`ADMIN`. Satu user hanya boleh memiliki satu role (`organizationRole` atau pasangan `branchId` + `branchRole`).",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["name", "email"],
              properties: {
                name: { type: "string", minLength: 2, maxLength: 100, example: "Siti Aminah" },
                email: { type: "string", format: "email", example: "siti@crunchygreen.id" },
                password: { type: "string", minLength: 8, maxLength: 100 },
                organizationRole: { $ref: "#/components/schemas/OrganizationRole" },
                branchId: { type: "string", format: "uuid" },
                branchRole: { $ref: "#/components/schemas/BranchRole" },
              },
            },
          },
        },
      },
      responses: {
        201: {
          description: "Anggota berhasil didaftarkan",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { $ref: "#/components/schemas/UserSummary" },
                },
              },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/auth/profile": {
    patch: {
      tags: ["Auth"],
      summary: "Perbarui profil pengguna saat ini",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["name"],
              properties: {
                name: { type: "string", minLength: 2, maxLength: 100, example: "Budi Pratama" },
                email: { type: "string", format: "email", example: "budi.baru@crunchygreen.id" },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Profil berhasil diperbarui",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  message: { type: "string", example: "Profil berhasil diperbarui" },
                  data: { $ref: "#/components/schemas/UserSummary" },
                },
              },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
      },
    },
  },
  "/api/auth/change-password": {
    post: {
      tags: ["Auth"],
      summary: "Ubah password pengguna saat ini",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["oldPassword", "newPassword"],
              properties: {
                oldPassword: { type: "string", example: "OldPass123!" },
                newPassword: {
                  type: "string",
                  minLength: 8,
                  maxLength: 100,
                  example: "NewPass123!",
                },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Password berhasil diubah",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/SuccessMessageResponse" },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
      },
    },
  },
  "/api/auth/logout": {
    post: {
      tags: ["Auth"],
      summary: "Logout dan cabut sesi/token",
      description:
        "Mencabut accessToken (jika header Authorization dikirim) dan refreshToken (dari cookie atau body), serta menghapus cookie refreshToken.",
      security: [{ BearerAuth: [] }],
      requestBody: {
        required: false,
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                refreshToken: { type: "string" },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Logout berhasil",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/SuccessMessageResponse" },
            },
          },
        },
      },
    },
  },
  "/api/auth/branch-members": {
    get: {
      tags: ["Auth"],
      summary: "Daftar anggota cabang",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "query",
          name: "branchId",
          schema: { type: "string", format: "uuid" },
          description: "Opsional untuk OWNER/ADMIN; default cabang aktif user",
        },
      ],
      responses: {
        200: {
          description: "Daftar anggota berhasil diambil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: {
                    type: "array",
                    items: { $ref: "#/components/schemas/UserSummary" },
                  },
                },
              },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/auth/branch-logs": {
    get: {
      tags: ["Auth"],
      summary: "Riwayat log autentikasi cabang",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "query",
          name: "branchId",
          schema: { type: "string", format: "uuid" },
        },
        {
          in: "query",
          name: "page",
          schema: { type: "integer", minimum: 1, default: 1 },
        },
        {
          in: "query",
          name: "limit",
          schema: { type: "integer", minimum: 1, default: 10 },
        },
      ],
      responses: {
        200: {
          description: "Log autentikasi cabang berhasil diambil",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  data: { type: "object" },
                },
              },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
      },
    },
  },
  "/api/auth/members/{userId}/role": {
    patch: {
      tags: ["Auth"],
      summary: "Ubah role anggota",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "userId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                organizationRole: { $ref: "#/components/schemas/OrganizationRole" },
                branchId: { type: "string", format: "uuid" },
                branchRole: { $ref: "#/components/schemas/BranchRole" },
              },
            },
          },
        },
      },
      responses: {
        200: {
          description: "Role pengguna berhasil diperbarui",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean", example: true },
                  message: { type: "string" },
                  data: { $ref: "#/components/schemas/UserSummary" },
                },
              },
            },
          },
        },
        400: { $ref: "#/components/responses/ValidationError" },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
  },
  "/api/auth/members/{userId}": {
    delete: {
      tags: ["Auth"],
      summary: "Hapus anggota",
      security: [{ BearerAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "userId",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      ],
      responses: {
        200: {
          description: "Pengguna berhasil dihapus",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/SuccessMessageResponse" },
            },
          },
        },
        401: { $ref: "#/components/responses/UnauthorizedError" },
        403: { $ref: "#/components/responses/ForbiddenError" },
        404: { $ref: "#/components/responses/NotFoundError" },
      },
    },
  },
} as const;
