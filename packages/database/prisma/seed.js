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

  const hashedPassword = await argon2.hash("dub4icookie");

  const org = await prisma.organization.create({
    data: {
      name: "Crunchy Green",
      slug: "crunchy-green",
    },
  });

  const owner = await prisma.user.create({
    data: {
      name: "Tim A26-CS008",
      email: "crunchygreen2@gmail.com",
      password: hashedPassword,
    },
  });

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
  console.log("Org Name : Crunchy Green");
  console.log("Owner    : Tim A26-CS008");
  console.log("Email    : crunchygreen2@gmail.com");
  console.log("Password : dub4icookie");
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
