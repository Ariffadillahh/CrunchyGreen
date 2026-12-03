import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import argon2 from "argon2";
import "dotenv/config";

if (!process.env.DATABASE_URL) {
  console.error("❌ DATABASE_URL belum diisi di file .env!");
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("⏳ Sedang memasukkan data awal ke Supabase...");

  const hashedPassword = await argon2.hash("password123");

  // 1. Buat Organisasi
  const org = await prisma.organization.create({
    data: {
      name: "Toko Utama",
      slug: "toko-utama",
    },
  });

  // 2. Buat User Owner
  const owner = await prisma.user.create({
    data: {
      name: "Super Owner",
      email: "owner@example.com",
      password: hashedPassword,
    },
  });

  // 3. Hubungkan Owner ke Organisasi
  await prisma.organizationMember.create({
    data: {
      userId: owner.id,
      organizationId: org.id,
      role: "OWNER",
    },
  });

  console.log("\n==========================================");
  console.log("✅ SEEDING BERHASIL!");
  console.log("==========================================");
  console.log("Email    : owner@example.com");
  console.log("Password : password123");
  console.log("Org ID   : " + org.id);
  console.log("==========================================\n");
}

main()
  .catch((e) => {
    console.error("❌ Seeding gagal:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
