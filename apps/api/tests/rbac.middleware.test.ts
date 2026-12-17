import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextFunction, Request, Response, Router } from "express";
import { BranchRole, OrganizationRole } from "@crunchygreen/database";
import { prisma } from "../src/lib/prisma.js";
import { redis } from "../src/lib/redis.js";
import { emailQueue } from "../src/queues/email.queue.js";
import {
  AuthenticatedRequest,
  authenticate,
  requireBranchRole,
  requireOrgRole,
} from "../src/middlewares/authMiddleware.js";
import { AppError } from "../src/middlewares/errorHandlerMiddleware.js";
import authRouter from "../src/routes/auth.route.js";
import branchRouter from "../src/routes/branch.route.js";
import categoryRouter from "../src/routes/category.routes.js";
import productRouter from "../src/routes/product.routes.js";
import transactionRouter from "../src/routes/transaction.routes.js";
import notificationRouter from "../src/routes/notification.routes.js";
import aiRouter from "../src/routes/ai.route.js";

type RoleName = "OWNER" | "ADMIN" | "BRANCH_MANAGER" | "CASHIER";

interface RouteLayerHandle {
  handle: (req: Request, res: Response, next: NextFunction) => unknown;
}

interface RouterLayer {
  handle?: unknown;
  route?: {
    path: string;
    methods: Record<string, boolean>;
    stack: RouteLayerHandle[];
  };
}

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const BRANCH_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_BRANCH_ID = "33333333-3333-4333-8333-333333333333";

function buildUser(role: RoleName): NonNullable<AuthenticatedRequest["user"]> {
  if (role === "OWNER" || role === "ADMIN") {
    return {
      id: `user-${role.toLowerCase()}`,
      email: `${role.toLowerCase()}@example.com`,
      activeOrganizationId: ORG_ID,
      organizationRole: role,
    };
  }
  return {
    id: `user-${role.toLowerCase()}`,
    email: `${role.toLowerCase()}@example.com`,
    activeOrganizationId: ORG_ID,
    activeBranchId: BRANCH_ID,
    branchRole: role,
  };
}

async function runMiddleware(
  middleware: (req: Request, res: Response, next: NextFunction) => unknown,
  reqOverrides: Partial<AuthenticatedRequest> = {},
): Promise<unknown> {
  const req = {
    params: {},
    body: {},
    query: {},
    headers: {},
    ...reqOverrides,
  } as AuthenticatedRequest;

  let nextCalled = false;
  let capturedError: unknown = undefined;

  await middleware(req, {} as Response, (err?: unknown) => {
    nextCalled = true;
    capturedError = err;
  });

  if (!nextCalled) {
    throw new Error("Middleware did not invoke next()");
  }

  return capturedError;
}

function getRouteMiddlewares(
  router: Router,
  method: "get" | "post" | "put" | "patch" | "delete",
  path: string,
): RouteLayerHandle["handle"][] {
  const stack = (router as unknown as { stack: RouterLayer[] }).stack;
  const layer = stack.find(
    (entry) =>
      entry.route?.path === path && Boolean(entry.route.methods[method]),
  );

  assert.ok(
    layer?.route,
    `Route ${method.toUpperCase()} ${path} tidak ditemukan`,
  );
  return layer.route.stack.map((s) => s.handle);
}

function hasRouterLevelAuthenticate(router: Router): boolean {
  const stack = (router as unknown as { stack: RouterLayer[] }).stack;
  return stack.some((entry) => !entry.route && entry.handle === authenticate);
}

async function evaluateRouteAccess(
  router: Router,
  method: "get" | "post" | "put" | "patch" | "delete",
  path: string,
  role: RoleName,
): Promise<boolean> {
  const handles = getRouteMiddlewares(router, method, path);
  const hasAuth =
    handles.includes(authenticate) || hasRouterLevelAuthenticate(router);
  assert.equal(
    hasAuth,
    true,
    `Route ${method.toUpperCase()} ${path} wajib memiliki middleware authenticate`,
  );

  const nonControllerHandles = handles.slice(0, -1);
  const roleMiddlewares = nonControllerHandles.filter((fn) => {
    const src = fn.toString();
    return src.includes("Pengguna tidak terautentikasi");
  });

  assert.ok(
    roleMiddlewares.length > 0,
    `Route ${method.toUpperCase()} ${path} wajib memiliki middleware role (requireOrgRole / requireBranchRole)`,
  );

  for (const mw of roleMiddlewares) {
    const err = await runMiddleware(mw, { user: buildUser(role) });
    if (err) {
      assert.ok(err instanceof AppError);
      assert.equal(err.statusCode, 403);
      return false;
    }
  }
  return true;
}

function stubPrismaFindFirst(
  delegate: object,
  impl: () => Promise<unknown>,
): () => void {
  const prevDescriptor = Object.getOwnPropertyDescriptor(delegate, "findFirst");
  Object.defineProperty(delegate, "findFirst", {
    value: impl,
    configurable: true,
    writable: true,
  });
  return () => {
    if (prevDescriptor) {
      Object.defineProperty(delegate, "findFirst", prevDescriptor);
    } else {
      delete (delegate as Record<string, unknown>).findFirst;
    }
  };
}

describe("RBAC Middleware Unit Tests", () => {
  it("requireOrgRole allows OWNER and ADMIN, blocks BRANCH_MANAGER and CASHIER", async () => {
    const restoreOrg = stubPrismaFindFirst(
      prisma.organizationMember,
      async () => null,
    );

    try {
      const mw = requireOrgRole(OrganizationRole.OWNER, OrganizationRole.ADMIN);

      assert.equal(
        await runMiddleware(mw, { user: buildUser("OWNER") }),
        undefined,
      );
      assert.equal(
        await runMiddleware(mw, { user: buildUser("ADMIN") }),
        undefined,
      );

      const managerErr = await runMiddleware(mw, {
        user: buildUser("BRANCH_MANAGER"),
      });
      assert.ok(managerErr instanceof AppError);
      assert.equal(managerErr.statusCode, 403);

      const cashierErr = await runMiddleware(mw, {
        user: buildUser("CASHIER"),
      });
      assert.ok(cashierErr instanceof AppError);
      assert.equal(cashierErr.statusCode, 403);

      const unauthErr = await runMiddleware(mw, { user: undefined });
      assert.ok(unauthErr instanceof AppError);
      assert.equal(unauthErr.statusCode, 401);
    } finally {
      restoreOrg();
    }
  });

  it("requireBranchRole(BRANCH_MANAGER) allows OWNER, ADMIN, BRANCH_MANAGER and blocks CASHIER", async () => {
    const restoreOrg = stubPrismaFindFirst(
      prisma.organizationMember,
      async () => null,
    );

    try {
      const mw = requireBranchRole(BranchRole.BRANCH_MANAGER);

      assert.equal(
        await runMiddleware(mw, { user: buildUser("OWNER") }),
        undefined,
      );
      assert.equal(
        await runMiddleware(mw, { user: buildUser("ADMIN") }),
        undefined,
      );
      assert.equal(
        await runMiddleware(mw, { user: buildUser("BRANCH_MANAGER") }),
        undefined,
      );

      const cashierErr = await runMiddleware(mw, {
        user: buildUser("CASHIER"),
      });
      assert.ok(cashierErr instanceof AppError);
      assert.equal(cashierErr.statusCode, 403);

      const wrongBranchErr = await runMiddleware(mw, {
        user: buildUser("BRANCH_MANAGER"),
        params: { branchId: OTHER_BRANCH_ID },
      });
      assert.ok(wrongBranchErr instanceof AppError);
      assert.equal(wrongBranchErr.statusCode, 403);
    } finally {
      restoreOrg();
    }
  });

  it("requireBranchRole(BRANCH_MANAGER, CASHIER) allows all 4 valid roles and blocks users without membership", async () => {
    const restoreOrg = stubPrismaFindFirst(
      prisma.organizationMember,
      async () => null,
    );
    const restoreBranch = stubPrismaFindFirst(
      prisma.branchMember,
      async () => null,
    );

    try {
      const mw = requireBranchRole(
        BranchRole.BRANCH_MANAGER,
        BranchRole.CASHIER,
      );

      for (const role of [
        "OWNER",
        "ADMIN",
        "BRANCH_MANAGER",
        "CASHIER",
      ] as RoleName[]) {
        assert.equal(
          await runMiddleware(mw, { user: buildUser(role) }),
          undefined,
        );
      }

      const outsiderErr = await runMiddleware(mw, {
        user: { id: "no-membership", email: "outsider@example.com" },
      });
      assert.ok(outsiderErr instanceof AppError);
      assert.equal(outsiderErr.statusCode, 403);
    } finally {
      restoreOrg();
      restoreBranch();
    }
  });
});

describe("Route RBAC Enforcement Matrix", () => {
  it("enforces expected roles across all protected routes", async () => {
    const restoreOrg = stubPrismaFindFirst(
      prisma.organizationMember,
      async () => null,
    );
    const restoreBranch = stubPrismaFindFirst(
      prisma.branchMember,
      async () => null,
    );

    const cases: Array<{
      name: string;
      router: Router;
      method: "get" | "post" | "put" | "patch" | "delete";
      path: string;
      allowed: RoleName[];
    }> = [
      {
        name: "POST /api/auth/register-member",
        router: authRouter,
        method: "post",
        path: "/register-member",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "GET /api/auth/branch-members",
        router: authRouter,
        method: "get",
        path: "/branch-members",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "GET /api/auth/branch-logs",
        router: authRouter,
        method: "get",
        path: "/branch-logs",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "PATCH /api/auth/members/:userId/role",
        router: authRouter,
        method: "patch",
        path: "/members/:userId/role",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "DELETE /api/auth/members/:userId",
        router: authRouter,
        method: "delete",
        path: "/members/:userId",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },

      {
        name: "GET /api/branches/",
        router: branchRouter,
        method: "get",
        path: "/",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "GET /api/branches/:id",
        router: branchRouter,
        method: "get",
        path: "/:id",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "POST /api/branches/",
        router: branchRouter,
        method: "post",
        path: "/",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "PATCH /api/branches/:id",
        router: branchRouter,
        method: "patch",
        path: "/:id",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "DELETE /api/branches/:id",
        router: branchRouter,
        method: "delete",
        path: "/:id",
        allowed: ["OWNER", "ADMIN"],
      },

      {
        name: "GET /api/categories/",
        router: categoryRouter,
        method: "get",
        path: "/",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "GET /api/categories/:id",
        router: categoryRouter,
        method: "get",
        path: "/:id",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "POST /api/categories/",
        router: categoryRouter,
        method: "post",
        path: "/",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "PATCH /api/categories/:id",
        router: categoryRouter,
        method: "patch",
        path: "/:id",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "DELETE /api/categories/:id",
        router: categoryRouter,
        method: "delete",
        path: "/:id",
        allowed: ["OWNER", "ADMIN"],
      },

      {
        name: "GET /api/products/",
        router: productRouter,
        method: "get",
        path: "/",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "GET /api/products/stock-transfers",
        router: productRouter,
        method: "get",
        path: "/stock-transfers",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "POST /api/products/stock-transfers",
        router: productRouter,
        method: "post",
        path: "/stock-transfers",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "GET /api/products/:identifier",
        router: productRouter,
        method: "get",
        path: "/:identifier",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "POST /api/products/",
        router: productRouter,
        method: "post",
        path: "/",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "PATCH /api/products/:id",
        router: productRouter,
        method: "patch",
        path: "/:id",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "PATCH /api/products/:id/image",
        router: productRouter,
        method: "patch",
        path: "/:id/image",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "DELETE /api/products/:id/image",
        router: productRouter,
        method: "delete",
        path: "/:id/image",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "PATCH /api/products/:id/status",
        router: productRouter,
        method: "patch",
        path: "/:id/status",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "PUT /api/products/branches/me/products/:productId",
        router: productRouter,
        method: "put",
        path: "/branches/me/products/:productId",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "PUT /api/products/branches/:branchId/products/:productId",
        router: productRouter,
        method: "put",
        path: "/branches/:branchId/products/:productId",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "PATCH /api/products/branches/me/products/:productId/stock",
        router: productRouter,
        method: "patch",
        path: "/branches/me/products/:productId/stock",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "PATCH /api/products/branches/:branchId/products/:productId/stock",
        router: productRouter,
        method: "patch",
        path: "/branches/:branchId/products/:productId/stock",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "PUT /api/products/:productId/branch-pricing",
        router: productRouter,
        method: "put",
        path: "/:productId/branch-pricing",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "DELETE /api/products/:id",
        router: productRouter,
        method: "delete",
        path: "/:id",
        allowed: ["OWNER", "ADMIN"],
      },

      {
        name: "GET /api/transactions/pos-options",
        router: transactionRouter,
        method: "get",
        path: "/pos-options",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "POST /api/transactions/vouchers/validate",
        router: transactionRouter,
        method: "post",
        path: "/vouchers/validate",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "GET /api/transactions/promotions",
        router: transactionRouter,
        method: "get",
        path: "/promotions",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "POST /api/transactions/discounts",
        router: transactionRouter,
        method: "post",
        path: "/discounts",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "PATCH /api/transactions/discounts/:discountId",
        router: transactionRouter,
        method: "patch",
        path: "/discounts/:discountId",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "DELETE /api/transactions/discounts/:discountId",
        router: transactionRouter,
        method: "delete",
        path: "/discounts/:discountId",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "POST /api/transactions/taxes",
        router: transactionRouter,
        method: "post",
        path: "/taxes",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "PATCH /api/transactions/taxes/:taxId",
        router: transactionRouter,
        method: "patch",
        path: "/taxes/:taxId",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "DELETE /api/transactions/taxes/:taxId",
        router: transactionRouter,
        method: "delete",
        path: "/taxes/:taxId",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "POST /api/transactions/vouchers",
        router: transactionRouter,
        method: "post",
        path: "/vouchers",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "PATCH /api/transactions/vouchers/:voucherId",
        router: transactionRouter,
        method: "patch",
        path: "/vouchers/:voucherId",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "DELETE /api/transactions/vouchers/:voucherId",
        router: transactionRouter,
        method: "delete",
        path: "/vouchers/:voucherId",
        allowed: ["OWNER", "ADMIN"],
      },
      {
        name: "GET /api/transactions/report",
        router: transactionRouter,
        method: "get",
        path: "/report",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "PATCH /api/transactions/refunds/:refundId",
        router: transactionRouter,
        method: "patch",
        path: "/refunds/:refundId",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "GET /api/transactions/",
        router: transactionRouter,
        method: "get",
        path: "/",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "POST /api/transactions/",
        router: transactionRouter,
        method: "post",
        path: "/",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "GET /api/transactions/:id",
        router: transactionRouter,
        method: "get",
        path: "/:id",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "GET /api/transactions/:id/receipt",
        router: transactionRouter,
        method: "get",
        path: "/:id/receipt",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "POST /api/transactions/:id/payments",
        router: transactionRouter,
        method: "post",
        path: "/:id/payments",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "PATCH /api/transactions/:id/payments/:paymentId",
        router: transactionRouter,
        method: "patch",
        path: "/:id/payments/:paymentId",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "POST /api/transactions/:id/cancel",
        router: transactionRouter,
        method: "post",
        path: "/:id/cancel",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "POST /api/transactions/:id/refunds",
        router: transactionRouter,
        method: "post",
        path: "/:id/refunds",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "POST /api/transactions/bulk",
        router: transactionRouter,
        method: "post",
        path: "/bulk",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },

      {
        name: "GET /api/notifications/",
        router: notificationRouter,
        method: "get",
        path: "/",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "PATCH /api/notifications/:productId/read",
        router: notificationRouter,
        method: "patch",
        path: "/:productId/read",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "GET /api/notifications/stream",
        router: notificationRouter,
        method: "get",
        path: "/stream",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },
      {
        name: "PATCH /api/notifications/read-all",
        router: notificationRouter,
        method: "patch",
        path: "/read-all",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER"],
      },

      {
        name: "POST /api/ai/categorize",
        router: aiRouter,
        method: "post",
        path: "/categorize",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "POST /api/ai/import-csv",
        router: aiRouter,
        method: "post",
        path: "/import-csv",
        allowed: ["OWNER", "ADMIN", "BRANCH_MANAGER", "CASHIER"],
      },
      {
        name: "POST /api/ai/financial-summary",
        router: aiRouter,
        method: "post",
        path: "/financial-summary",
        allowed: ["OWNER", "ADMIN"],
      },
    ];

    try {
      for (const testCase of cases) {
        for (const role of [
          "OWNER",
          "ADMIN",
          "BRANCH_MANAGER",
          "CASHIER",
        ] as RoleName[]) {
          const actualAllowed = await evaluateRouteAccess(
            testCase.router,
            testCase.method,
            testCase.path,
            role,
          );
          const expectedAllowed = testCase.allowed.includes(role);
          assert.equal(
            actualAllowed,
            expectedAllowed,
            `${testCase.name} role ${role}: expected ${expectedAllowed}, got ${actualAllowed}`,
          );
        }
      }
    } finally {
      restoreOrg();
      restoreBranch();
    }
  });
});

after(async () => {
  redis.disconnect();
  const conn = emailQueue.opts?.connection as
    | { disconnect?: () => void }
    | undefined;
  conn?.disconnect?.();
  await prisma.$disconnect().catch(() => {});
});
