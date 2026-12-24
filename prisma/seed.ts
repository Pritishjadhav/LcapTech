import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role, AccountStatus } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function seedAdmin() {
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = (process.env.ADMIN_SEED_PASSWORD || '').trim();

  if (!adminEmail || !adminPassword) {
    throw new Error(
      'Missing ADMIN_EMAIL or ADMIN_SEED_PASSWORD in environment variables. Refusing to seed default/hardcoded admin credentials.'
    );
  }

  if (adminPassword.length < 12) {
    throw new Error('ADMIN_SEED_PASSWORD must be at least 12 characters long.');
  }

  const existingByEmail = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (existingByEmail) {
    if (existingByEmail.role !== Role.ADMIN) {
      throw new Error(
        `Account ${adminEmail} exists with non-ADMIN role (${existingByEmail.role}).`
      );
    }

    // Never overwrite admin password on restarts; enforce active status, verified email & prevent duplicates
    if (
      existingByEmail.accountStatus !== AccountStatus.ACTIVE ||
      existingByEmail.deletedAt !== null ||
      !existingByEmail.emailVerifiedAt
    ) {
      await prisma.user.update({
        where: { id: existingByEmail.id },
        data: {
          accountStatus: AccountStatus.ACTIVE,
          deletedAt: null,
          emailVerifiedAt: existingByEmail.emailVerifiedAt ?? new Date(),
        },
      });
    }

    // Ensure primary Super Admin profile exists without touching additional authorized admins
    await prisma.adminProfile.upsert({
      where: { userId: existingByEmail.id },
      update: { isSuperAdmin: true },
      create: {
        userId: existingByEmail.id,
        adminCode: 'ADM-0001',
        fullName: 'System Administrator',
        designation: 'Super Administrator',
        isSuperAdmin: true,
      },
    });

    console.log(`[seed] Authorised Super Admin already configured: ${adminEmail}`);
  } else {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const legacyAdmin = await prisma.user.findFirst({
      where: { role: Role.ADMIN },
      orderBy: { createdAt: 'asc' },
    });

    if (legacyAdmin) {
      // Transition existing single admin record safely without breaking audit foreign keys
      const updated = await prisma.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id: legacyAdmin.id },
          data: {
            email: adminEmail,
            passwordHash,
            role: Role.ADMIN,
            accountStatus: AccountStatus.ACTIVE,
            emailVerifiedAt: new Date(),
            mustChangePassword: true,
            failedLoginAttempts: 0,
            lockedUntil: null,
          },
        });

        await tx.session.updateMany({
          where: { userId: legacyAdmin.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });

        await tx.auditLog.create({
          data: {
            performedBy: user.id,
            action: 'SUPER_ADMIN_TRANSITIONED',
            entityType: 'USER',
            entityId: user.id,
            redactedNewValue: {
              email: adminEmail,
              role: 'ADMIN',
              accountStatus: 'ACTIVE',
              mustChangePassword: true,
            },
          },
        });

        return user;
      });
      console.log(`[seed] Safely configured Super Admin account: ${updated.email}`);
    } else {
      const admin = await prisma.user.create({
        data: {
          email: adminEmail,
          passwordHash,
          role: Role.ADMIN,
          accountStatus: AccountStatus.ACTIVE,
          emailVerifiedAt: new Date(),
          mustChangePassword: true,
        },
      });

      await prisma.auditLog.create({
        data: {
          performedBy: admin.id,
          action: 'ADMIN_SEED_INITIALIZED',
          entityType: 'USER',
          entityId: admin.id,
          redactedNewValue: {
            email: adminEmail,
            role: 'ADMIN',
            accountStatus: 'ACTIVE',
            mustChangePassword: true,
          },
        },
      });
      console.log(`[seed] Created permanent authorised Super Admin account: ${adminEmail}`);
    }
  }

  const defaultSettings = [
    { key: 'COMPANY_NAME', value: 'LCAPTECH' },
    { key: 'COMPANY_TIMEZONE', value: 'Asia/Kolkata' },
    { key: 'CURRENCY', value: 'INR' },
    { key: 'REQUIRE_ADMIN_EMPLOYEE_ACTIVATION', value: 'true' },
    { key: 'SESSION_TTL_HOURS', value: '24' },
  ];

  for (const item of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: item.key },
      update: {},
      create: { key: item.key, value: item.value },
    });
  }
}

seedAdmin()
  .catch((err) => {
    console.error('[seed] Failed:', err.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
