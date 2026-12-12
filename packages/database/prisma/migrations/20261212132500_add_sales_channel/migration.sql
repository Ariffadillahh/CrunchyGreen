-- CreateTable
CREATE TABLE "SalesChannel" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalesChannel_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN "salesChannelId" TEXT,
ADD COLUMN "salesChannelName" TEXT;

-- CreateIndex
CREATE INDEX "SalesChannel_organizationId_isActive_idx" ON "SalesChannel"("organizationId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "SalesChannel_organizationId_code_key" ON "SalesChannel"("organizationId", "code");

-- CreateIndex
CREATE INDEX "Transaction_organizationId_salesChannelId_idx" ON "Transaction"("organizationId", "salesChannelId");

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_salesChannelId_fkey" FOREIGN KEY ("salesChannelId") REFERENCES "SalesChannel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesChannel" ADD CONSTRAINT "SalesChannel_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
