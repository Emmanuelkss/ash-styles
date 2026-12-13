/** Creates or promotes an administrator: npm run admin:create -- owner@email.com "StrongPassword1" */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const [email, password] = process.argv.slice(2);
if (!email || !password || password.length < 10) {
  console.error('Usage: npm run admin:create -- owner@email.com "StrongPassword1" (10+ characters)');
  process.exit(1);
}
const prisma = new PrismaClient();
const passwordHash = await bcrypt.hash(password, 12);
await prisma.user.upsert({
  where: { email: email.toLowerCase() },
  update: { role: "ADMIN", passwordHash },
  create: { email: email.toLowerCase(), passwordHash, role: "ADMIN", emailVerifiedAt: new Date() },
});
console.log(`Administrator ready: ${email.toLowerCase()}`);
await prisma.$disconnect();
