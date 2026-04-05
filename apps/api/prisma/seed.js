import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
async function main() {
    await prisma.user.upsert({
        where: { id: "dev-user-1" },
        create: { id: "dev-user-1" },
        update: {},
    });
}
main()
    .finally(() => prisma.$disconnect());
