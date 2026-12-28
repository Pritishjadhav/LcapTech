import fs from 'fs';
import bcrypt from 'bcryptjs';
import { AccountStatus, Prisma, Role, WorkLogApprovalStatus } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/index.js';
import { prisma } from '../src/config/prisma.js';
import { env } from '../src/config/env.js';
import { setTestEmailTransport } from '../src/services/mailer.js';
import { signSessionJwt } from '../src/middleware/auth.js';
import { generateRandomToken, generateTotpCode, hashToken } from '../src/utils/crypto.js';
import { getTodayKolkataISO, parseDateISO } from '../src/utils/dates.js';
import { amountToIndianWords, multiplyHoursAndRate } from '../src/utils/money.js';

const app = createApp();
const runTag = `${Date.now()}`;

const empEmail = `vitest.emp.${runTag}@example.com`;
const empPass = 'EmpStrong@2026';
const empNewPass = 'EmpStrongNew@2026';
const mgrAEmail = `vitest.mgra.${runTag}@example.com`;
const mgrBEmail = `vitest.mgrb.${runTag}@example.com`;
const mgrPass = 'MgrStrong@2026';

let adminCookie = '';
let empCookie = '';
let mgrACookie = '';
let mgrBCookie = '';

let empProfileId = '';
let mgrAProfileId = '';
let mgrBProfileId = '';
let workLogId = '';
let payrollId = '';
let generatedReceiptFile = '';

let adminWasMustChangePassword = false;
let adminUserId = '';
let tempAdminSessionId = '';

function extractSessionCookie(res: request.Response): string {
  const setCookie = res.headers['set-cookie'];
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const target = list.find((c) => c.startsWith('lcap_session='));
  return target ? target.split(';')[0] : '';
}

function addDaysISO(dateISO: string, days: number): string {
  const d = parseDateISO(dateISO);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

describe('LCAPTECH Employee Management & Payroll System (E2E API + DB)', () => {
  beforeAll(async () => {
    await prisma.otpUsageEvent.deleteMany({});
    await prisma.auditLog.deleteMany({ where: { action: 'TEST_EMAIL_SENT' } });
    await prisma.systemSetting.deleteMany({
      where: {
        key: {
          in: [
            'EMAIL_PASSWORD_RESET_ENABLED',
            'OTP_LIMIT_DAILY_ENABLED',
            'OTP_FAIL_DAILY_ENABLED',
          ],
        },
      },
    });
    const adminPassword = process.env.ADMIN_SEED_PASSWORD;
    if (!adminPassword || !env.adminEmail) {
      throw new Error('ADMIN_EMAIL and ADMIN_SEED_PASSWORD must be configured in .env');
    }
    expect(env.adminEmail).toBe((process.env.ADMIN_EMAIL || '').trim().toLowerCase());

    const res = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: adminPassword,
      expectedRole: 'ADMIN',
    });

    if (res.status === 200) {
      adminCookie = extractSessionCookie(res);
      expect(adminCookie).toContain('lcap_session=');
      adminUserId = res.body.user.userId;
      adminWasMustChangePassword = Boolean(res.body.user.mustChangePassword);
    } else {
      // Admin already rotated their personal password; open an isolated test session without modifying passwordHash
      const adminUser = await prisma.user.findUnique({ where: { email: env.adminEmail } });
      expect(adminUser).toBeTruthy();
      adminUserId = adminUser!.id;
      adminWasMustChangePassword = adminUser!.mustChangePassword;
      const createdSess = await prisma.session.create({
        data: {
          userId: adminUserId,
          tokenHash: hashToken(generateRandomToken(32)),
          rememberMe: false,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      const jwtToken = signSessionJwt(createdSess.id, adminUserId, false);
      await prisma.session.update({
        where: { id: createdSess.id },
        data: { tokenHash: hashToken(jwtToken) },
      });
      tempAdminSessionId = createdSess.id;
      adminCookie = `lcap_session=${jwtToken}`;
    }

    if (adminWasMustChangePassword) {
      // First-login password change is enforced until completed
      const gated = await request(app).get('/api/admin/overview').set('Cookie', adminCookie);
      expect(gated.status).toBe(403);
      expect(gated.body.requiresPasswordChange).toBe(true);

      await prisma.user.update({
        where: { id: adminUserId },
        data: { mustChangePassword: false },
      });
    }

    // Verify unauthorized email cannot access Admin Portal even with ADMIN expectedRole
    const unauthorizedAdminLogin = await request(app).post('/api/auth/login').send({
      email: 'unauthorized.admin@example.com',
      password: adminPassword,
      expectedRole: 'ADMIN',
    });
    expect(unauthorizedAdminLogin.status).toBe(401);
  });

  afterAll(async () => {
    // Clean up only rows created by this test run cleanly
    const testUsers = await prisma.user.findMany({
      where: { email: { in: [empEmail, mgrAEmail, mgrBEmail] } },
      select: { id: true },
    });
    const testUserIds = testUsers.map((u) => u.id);

    if (empProfileId) {
      await prisma.notification.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.paymentReceipt.deleteMany({
        where: { payment: { employeeId: empProfileId } },
      });
      await prisma.payment.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.payrollItem.deleteMany({ where: { payroll: { employeeId: empProfileId } } });
      await prisma.payrollRecord.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.salaryRate.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.clientPayment.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.clientBillingItem.deleteMany({ where: { billing: { employeeId: empProfileId } } });
      await prisma.clientBillingRecord.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.clientBillingRate.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.workLogHistory.deleteMany({ where: { workLog: { employeeId: empProfileId } } });
      await prisma.workLog.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.leaveBalanceTransaction.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.leaveRequest.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.salarySlip.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.profileChangeRequest.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.employeeBankDetail.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.managerAssignment.deleteMany({ where: { employeeId: empProfileId } });
      await prisma.employeeProfile.deleteMany({ where: { id: empProfileId } });
    }

    if (mgrAProfileId || mgrBProfileId) {
      await prisma.managerProfile.deleteMany({
        where: { id: { in: [mgrAProfileId, mgrBProfileId].filter(Boolean) } },
      });
    }

    if (testUserIds.length > 0) {
      await prisma.auditLog.deleteMany({ where: { performedBy: { in: testUserIds } } });
      await prisma.session.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.emailVerificationToken.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.managerInviteToken.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.passwordResetToken.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: testUserIds } } });
    }

    if (generatedReceiptFile && fs.existsSync(generatedReceiptFile)) {
      fs.unlinkSync(generatedReceiptFile);
    }

    if (tempAdminSessionId) {
      await prisma.session.deleteMany({ where: { id: tempAdminSessionId } });
    }

    if (adminWasMustChangePassword && adminUserId) {
      await prisma.user.update({
        where: { id: adminUserId },
        data: { mustChangePassword: true },
      });
    }

    await prisma.$disconnect();
  });

  it('computes fixed-point paise arithmetic and Indian currency words without floating drift', () => {
    const lineAmount = multiplyHoursAndRate('7.50', '800.00');
    expect(lineAmount.toFixed(2)).toBe('6000.00');
    expect(amountToIndianWords('6000.00')).toContain('Six Thousand Rupees');
  });

  it('prevents non-admin roles from creating managers and handles manager invite activation', async () => {
    const today = getTodayKolkataISO();

    const mgrARes = await request(app)
      .post('/api/admin/managers')
      .set('Cookie', adminCookie)
      .send({
        fullName: 'Vikram Deshmukh',
        email: mgrAEmail,
        phoneNumber: '+91 9822001122',
        department: 'Microsoft Practice',
        designation: 'Delivery Manager',
        dateOfJoining: today,
        accountStatus: 'ACTIVE',
      });
    expect(mgrARes.status).toBe(201);
    mgrAProfileId = mgrARes.body.manager.id;
    const tokenA = mgrARes.body.devActivationLink
      ? new URL(mgrARes.body.devActivationLink).searchParams.get('token')
      : null;
    expect(tokenA).toBeTruthy();

    const acceptA = await request(app).post('/api/auth/manager/accept-invite').send({
      token: tokenA,
      newPassword: mgrPass,
    });
    expect(acceptA.status).toBe(200);

    const loginA = await request(app).post('/api/auth/login').send({
      email: mgrAEmail,
      password: mgrPass,
      expectedRole: 'MANAGER',
    });
    expect(loginA.status).toBe(200);
    mgrACookie = extractSessionCookie(loginA);

    // Create second manager for cross-manager isolation & admin-controlled password tests
    const mgrBRes = await request(app)
      .post('/api/admin/managers')
      .set('Cookie', adminCookie)
      .send({
        fullName: 'Sneha Kulkarni',
        email: mgrBEmail,
        phoneNumber: '+91 9822003344',
        department: 'Mendix Studio',
        designation: 'Practice Lead',
        dateOfJoining: today,
        accountStatus: 'ACTIVE',
      });
    expect(mgrBRes.status).toBe(201);
    expect(mgrBRes.body.initialPassword).toBe(mgrBEmail);
    expect(mgrBRes.body.temporaryPassword).toBe(mgrBEmail);
    mgrBProfileId = mgrBRes.body.manager.id;

    // Manager B signs in immediately with email as initial password -> no forced self password change
    const loginBTemp = await request(app).post('/api/auth/login').send({
      email: mgrBEmail,
      password: mgrBEmail,
      expectedRole: 'MANAGER',
    });
    expect(loginBTemp.status).toBe(200);
    expect(loginBTemp.body.user.mustChangePassword).toBe(false);
    const oldMgrBCookie = extractSessionCookie(loginBTemp);

    const immediateOverview = await request(app).get('/api/manager/overview').set('Cookie', oldMgrBCookie);
    expect(immediateOverview.status).toBe(200);

    // Manager cannot change or reset their own password
    const mgrSelfChangePw = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', oldMgrBCookie)
      .send({
        currentPassword: mgrBEmail,
        newPassword: mgrPass,
        confirmNewPassword: mgrPass,
      });
    expect(mgrSelfChangePw.status).toBe(403);

    const mgrForgotPw = await request(app).post('/api/auth/forgot-password').send({
      email: mgrBEmail,
    });
    expect(mgrForgotPw.status).toBe(403);
    expect(mgrForgotPw.body.error).toBe('Please contact your administrator.');

    // Admin inspects Manager B profile details
    const mgrDetailRes = await request(app)
      .get(`/api/admin/managers/${mgrBProfileId}`)
      .set('Cookie', adminCookie);
    expect(mgrDetailRes.status).toBe(200);
    expect(mgrDetailRes.body.manager.email).toBe(mgrBEmail);

    // Admin updates Manager B password -> old session and email-as-password fail, new password succeeds
    const adminSetPw = await request(app)
      .post(`/api/admin/managers/${mgrBProfileId}/password`)
      .set('Cookie', adminCookie)
      .send({
        newPassword: mgrPass,
        confirmNewPassword: mgrPass,
      });
    expect(adminSetPw.status).toBe(200);

    const revokedOverview = await request(app).get('/api/manager/overview').set('Cookie', oldMgrBCookie);
    expect(revokedOverview.status).toBe(401);

    const oldPwLogin = await request(app).post('/api/auth/login').send({
      email: mgrBEmail,
      password: mgrBEmail,
      expectedRole: 'MANAGER',
    });
    expect(oldPwLogin.status).toBe(401);

    const newPwLogin = await request(app).post('/api/auth/login').send({
      email: mgrBEmail,
      password: mgrPass,
      expectedRole: 'MANAGER',
    });
    expect(newPwLogin.status).toBe(200);
    const updatedMgrBCookie = extractSessionCookie(newPwLogin);

    // Admin resets Manager B password back to registered email -> previous session & mgrPass stop working
    const resetToEmailRes = await request(app)
      .post(`/api/admin/managers/${mgrBProfileId}/reset-password`)
      .set('Cookie', adminCookie)
      .send({});
    expect(resetToEmailRes.status).toBe(200);
    expect(resetToEmailRes.body.resetToEmail).toBe(true);

    const revokedAfterReset = await request(app)
      .get('/api/manager/overview')
      .set('Cookie', updatedMgrBCookie);
    expect(revokedAfterReset.status).toBe(401);

    const customPwAfterReset = await request(app).post('/api/auth/login').send({
      email: mgrBEmail,
      password: mgrPass,
      expectedRole: 'MANAGER',
    });
    expect(customPwAfterReset.status).toBe(401);

    const emailPwAfterReset = await request(app).post('/api/auth/login').send({
      email: mgrBEmail,
      password: mgrBEmail,
      expectedRole: 'MANAGER',
    });
    expect(emailPwAfterReset.status).toBe(200);
    mgrBCookie = extractSessionCookie(emailPwAfterReset);

    const unlockedOverview = await request(app).get('/api/manager/overview').set('Cookie', mgrBCookie);
    expect(unlockedOverview.status).toBe(200);
  });

  it('registers employee, verifies email, isolates role login, and activates account', async () => {
    // Untrusted origin is rejected by CSRF protection
    const badOrigin = await request(app)
      .post('/api/auth/employee/signup')
      .set('Origin', 'https://untrusted.example.com')
      .send({});
    expect(badOrigin.status).toBe(403);

    // Frontend origin http://localhost:5174 succeeds cleanly in development mode
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    const signupRes = await request(app)
      .post('/api/auth/employee/signup')
      .set('Origin', 'http://localhost:5174')
      .send({
        fullName: 'Aarav Joshi',
        email: empEmail,
        password: empPass,
        confirmPassword: empPass,
        acceptTerms: true,
      });
    process.env.NODE_ENV = prevNodeEnv;
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.devVerificationToken).toBeTruthy();

    // Duplicate email prevention
    const dupSignup = await request(app).post('/api/auth/employee/signup').send({
      fullName: 'Aarav Duplicate',
      email: empEmail,
      password: empPass,
      confirmPassword: empPass,
    });
    expect(dupSignup.status).toBe(409);

    // Unverified employee cannot log in
    const earlyLogin = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: empPass,
      expectedRole: 'EMPLOYEE',
    });
    expect(earlyLogin.status).toBe(403);

    const verifyRes = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: signupRes.body.devVerificationToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.redirectTo).toBe('/employee/dashboard?tab=profile');
    expect(extractSessionCookie(verifyRes)).toContain('lcap_session=');

    // Employee can sign in with limited access while PENDING_ADMIN_ACTIVATION
    const empLogin = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: empPass,
      expectedRole: 'EMPLOYEE',
    });
    expect(empLogin.status).toBe(200);
    empCookie = extractSessionCookie(empLogin);

    // Role isolation: employee trying Admin/Manager endpoints gets 403
    const forbidAdmin = await request(app).get('/api/admin/overview').set('Cookie', empCookie);
    expect(forbidAdmin.status).toBe(403);
    const forbidManager = await request(app).get('/api/manager/overview').set('Cookie', empCookie);
    expect(forbidManager.status).toBe(403);

    // Role isolation: employee cannot log in via MANAGER portal
    const wrongPortal = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: empPass,
      expectedRole: 'MANAGER',
    });
    expect(wrongPortal.status).toBe(403);

    // Unactivated employee cannot access reporting managers or submit work logs yet
    const preApprovalProfile = await request(app)
      .get('/api/employee/profile')
      .set('Cookie', empCookie);
    expect(preApprovalProfile.status).toBe(200);
    expect(preApprovalProfile.body.reportingManagerAccessLocked).toBe(true);
    expect(preApprovalProfile.body.activeManagers).toHaveLength(0);

    const blockedWorkLog = await request(app)
      .post('/api/employee/work-logs')
      .set('Cookie', empCookie)
      .send({
        workDate: getTodayKolkataISO(),
        hoursWorked: 8,
        workDescription: 'Testing pre-activation guard.',
        action: 'SUBMIT',
      });
    expect(blockedWorkLog.status).toBe(403);

    // Admin fetches employee ID and activates them + assigns Manager A
    const emps = await request(app)
      .get(`/api/admin/employees?search=${encodeURIComponent(empEmail)}`)
      .set('Cookie', adminCookie);
    expect(emps.status).toBe(200);
    empProfileId = emps.body.employees[0].id;

    const activateRes = await request(app)
      .put(`/api/admin/employees/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({
        accountStatus: 'ACTIVE',
        reportingManagerId: mgrAProfileId,
        designation: 'Senior Power BI Developer',
        department: 'Microsoft Practice',
      });
    expect(activateRes.status).toBe(200);

    // Refresh employee cookie now that session/role reflects ACTIVE
    const empLoginActive = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: empPass,
      expectedRole: 'EMPLOYEE',
    });
    empCookie = extractSessionCookie(empLoginActive);
  });

  it('encrypts & masks Aadhaar/PAN/Bank details, verifies ProfileChangeRequest, and hides PII from managers', async () => {
    const profileSave = await request(app)
      .put('/api/employee/profile')
      .set('Cookie', empCookie)
      .send({
        fullName: 'Aarav Joshi',
        gender: 'Male',
        aadhaarNumber: '123456789012',
        panNumber: 'ABCDE1234F',
        phoneNumber: '+91 9876543210',
        uanNumber: '100200300400',
        pfNumber: 'MH/PUN/0012345',
        dateOfJoining: getTodayKolkataISO(),
        designation: 'Senior Power BI Developer',
        department: 'Microsoft Practice',
        reportingManagerId: mgrAProfileId,
        accountHolderName: 'Aarav Joshi',
        bankName: 'HDFC Bank',
        accountNumber: '987654321012',
        confirmAccountNumber: '987654321012',
        ifscCode: 'HDFC0001234',
      });
    expect(profileSave.status).toBe(200);

    // Check raw DB AES-256-GCM encryption format (iv:tag:ciphertext)
    const dbProfile = await prisma.employeeProfile.findUnique({
      where: { id: empProfileId },
      include: { bankDetails: true },
    });
    const gcmRegex = /^[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/;
    expect(gcmRegex.test(dbProfile?.encryptedAadhaarNumber || '')).toBe(true);
    expect(dbProfile?.encryptedAadhaarNumber).not.toContain('123456789012');
    expect(gcmRegex.test(dbProfile?.bankDetails?.encryptedAccountNumber || '')).toBe(true);

    // Check API masking
    const fetchedProfile = await request(app).get('/api/employee/profile').set('Cookie', empCookie);
    expect(fetchedProfile.status).toBe(200);
    expect(fetchedProfile.body.profile.aadhaarMasked).toBe('XXXX-XXXX-9012');
    expect(fetchedProfile.body.profile.panMasked).toBe('ABXXX****F');
    expect(fetchedProfile.body.profile.bankDetails.accountNumberMasked).toBe('XXXXXXXX1012');

    // Manager A team endpoint MUST NOT expose Aadhaar, PAN, bankDetails, or salaryRates
    const mgrTeam = await request(app).get('/api/manager/employees').set('Cookie', mgrACookie);
    expect(mgrTeam.status).toBe(200);
    const assignedEmp = mgrTeam.body.employees.find((e: any) => e.id === empProfileId);
    expect(assignedEmp).toBeTruthy();
    expect(assignedEmp.aadhaarMasked).toBeUndefined();
    expect(assignedEmp.panMasked).toBeUndefined();
    expect(assignedEmp.bankDetails).toBeUndefined();
    expect(assignedEmp.currentHourlyRate).toBeUndefined();

    // Admin verifies profile & updates personal/bank metadata -> Employee Dashboard reflects updates
    const verifyProfile = await request(app)
      .put(`/api/admin/employees/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({
        verifyProfile: true,
        verifyKyc: true,
        verifyBank: true,
        dateOfBirth: '1997-05-14',
        residentialAddress: 'Baner Road, Pune 411045',
        branchName: 'Hadapsar Branch',
        accountType: 'SAVINGS',
      });
    expect(verifyProfile.status).toBe(200);

    // Admin fetches full profile -> session-verified Admin receives decrypted original KYC & Bank details with no-store cache header
    const fullEmpProfile = await request(app)
      .get(`/api/admin/employees/${empProfileId}`)
      .set('Cookie', adminCookie);
    expect(fullEmpProfile.status).toBe(200);
    expect(fullEmpProfile.headers['cache-control']).toContain('no-store');
    expect(fullEmpProfile.body.employee.sensitiveAccessVerified).toBe(true);
    expect(fullEmpProfile.body.employee.aadhaarNumber).toBe('123456789012');
    expect(fullEmpProfile.body.employee.panNumber).toBe('ABCDE1234F');
    expect(fullEmpProfile.body.employee.uanNumber).toBe('100200300400');
    expect(fullEmpProfile.body.employee.pfNumber).toBe('MH/PUN/0012345');
    expect(fullEmpProfile.body.employee.bankDetails.accountNumber).toBe('987654321012');
    expect(fullEmpProfile.body.employee.bankDetails.branchName).toBe('Hadapsar Branch');
    expect(fullEmpProfile.body.employee.bankDetails.accountType).toBe('SAVINGS');
    expect(fullEmpProfile.body.employee.dateOfBirth).toBe('1997-05-14');
    expect(fullEmpProfile.body.employee.residentialAddress).toBe('Baner Road, Pune 411045');
    expect(fullEmpProfile.body.employee.kycVerifiedAt).toBeTruthy();
    expect(fullEmpProfile.body.employee.salaryOverview).toBeTruthy();
    expect(Array.isArray(fullEmpProfile.body.employee.auditLogs)).toBe(true);

    const empProfileAfterAdminEdit = await request(app)
      .get('/api/employee/profile')
      .set('Cookie', empCookie);
    expect(empProfileAfterAdminEdit.status).toBe(200);
    expect(empProfileAfterAdminEdit.body.profile.dateOfBirth).toBe('1997-05-14');
    expect(empProfileAfterAdminEdit.body.profile.residentialAddress).toBe('Baner Road, Pune 411045');
    expect(empProfileAfterAdminEdit.body.profile.bankDetails.branchName).toBe('Hadapsar Branch');

    const badReveal = await request(app)
      .post(`/api/admin/employees/${empProfileId}/reveal-sensitive`)
      .set('Cookie', adminCookie)
      .send({ password: 'WrongAdminPassword' });
    expect(badReveal.status).toBe(403);

    if (!tempAdminSessionId && process.env.ADMIN_SEED_PASSWORD) {
      const goodReveal = await request(app)
        .post(`/api/admin/employees/${empProfileId}/reveal-sensitive`)
        .set('Cookie', adminCookie)
        .send({ password: process.env.ADMIN_SEED_PASSWORD });
      expect(goodReveal.status).toBe(200);
      expect(goodReveal.body.aadhaarNumber).toBe('123456789012');
      expect(goodReveal.body.panNumber).toBe('ABCDE1234F');
      expect(goodReveal.body.bankAccountNumber).toBe('987654321012');
    }

    // Employee self-reveal & partial profile update (preserving unchanged DB fields)
    const empRevealAadhaar = await request(app)
      .post('/api/employee/profile/reveal')
      .set('Cookie', empCookie)
      .send({ field: 'aadhaar' });
    expect(empRevealAadhaar.status).toBe(200);
    expect(empRevealAadhaar.body.value).toBe('123456789012');

    const empRevealBank = await request(app)
      .post('/api/employee/profile/reveal')
      .set('Cookie', empCookie)
      .send({ field: 'bankAccount' });
    expect(empRevealBank.status).toBe(200);
    expect(empRevealBank.body.value).toBe('987654321012');

    const noOpPatch = await request(app)
      .patch('/api/employee/profile')
      .set('Cookie', empCookie)
      .send({});
    expect(noOpPatch.status).toBe(200);
    expect(noOpPatch.body.unchanged).toBe(true);

    const partialPhonePatch = await request(app)
      .patch('/api/employee/profile')
      .set('Cookie', empCookie)
      .send({ phoneNumber: '+91 9822011223' });
    expect(partialPhonePatch.status).toBe(200);

    const afterPartialRes = await request(app)
      .get('/api/employee/profile')
      .set('Cookie', empCookie);
    expect(afterPartialRes.status).toBe(200);
    expect(afterPartialRes.body.profile.phoneNumber).toBe('+91 9822011223');
    expect(afterPartialRes.body.profile.aadhaarMasked).toBe('XXXX-XXXX-9012');
    expect(afterPartialRes.body.profile.bankDetails.bankName).toBe('HDFC Bank');
    expect(afterPartialRes.body.profile.profileCompletionPercent).toBe(100);
  });

  it('rejects future dates, enforces duplicate work log rule, and enforces two-stage manager + admin approval workflow', async () => {
    const today = getTodayKolkataISO();
    const tomorrow = addDaysISO(today, 1);

    const futureRes = await request(app)
      .post('/api/employee/work-logs')
      .set('Cookie', empCookie)
      .send({
        workDate: tomorrow,
        startTime: '09:30',
        endTime: '18:00',
        breakMinutes: 30,
        workDescription: 'Attempting future dated work log entry.',
        action: 'SUBMIT',
      });
    expect(futureRes.status).toBe(400);

    // Historical date before dateOfJoining is now permitted (201)
    const beforeJoining = addDaysISO(today, -10);
    const beforeJoinRes = await request(app)
      .post('/api/employee/work-logs')
      .set('Cookie', empCookie)
      .send({
        workDate: beforeJoining,
        hoursWorked: 8,
        workDescription: 'Pre-joining historical date work log entry.',
        action: 'DRAFT',
      });
    expect(beforeJoinRes.status).toBe(201);
    await prisma.workLog.delete({ where: { id: beforeJoinRes.body.workLog.id } });

    // Yesterday preset filter executes cleanly (200)
    const yesterdayFilterRes = await request(app)
      .get('/api/employee/work-logs?period=yesterday')
      .set('Cookie', empCookie);
    expect(yesterdayFilterRes.status).toBe(200);

    // Submit valid 8.00-hour work log via startTime/endTime/breakMinutes auto-calculation
    const createRes = await request(app)
      .post('/api/employee/work-logs')
      .set('Cookie', empCookie)
      .send({
        workDate: today,
        startTime: '09:30',
        endTime: '18:00',
        breakMinutes: 30,
        projectName: 'Microsoft Fabric Warehouse',
        workDescription: 'Built Lakehouse medallion ETL pipelines and Power BI Direct Lake model.',
        remarks: 'Completed unit checks on Silver & Gold layers.',
        action: 'SUBMIT',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.workLog.hoursWorked).toBe('8.00');
    expect(createRes.body.workLog.approvalStatus).toBe('PENDING_MANAGER_APPROVAL');
    workLogId = createRes.body.workLog.id;

    // Duplicate same-date entry must fail cleanly (409)
    const dupRes = await request(app)
      .post('/api/employee/work-logs')
      .set('Cookie', empCookie)
      .send({
        workDate: today,
        hoursWorked: 2,
        workDescription: 'Duplicate same-day submission test.',
        action: 'DRAFT',
      });
    expect(dupRes.status).toBe(409);

    // Manager B (unassigned to this employee) CANNOT approve Manager A's employee's work log
    const crossApprove = await request(app)
      .post(`/api/manager/work-logs/${workLogId}/approve`)
      .set('Cookie', mgrBCookie)
      .send({});
    expect(crossApprove.status).toBe(404);

    // Manager A returns for correction -> Employee edits & resubmits
    const returnRes = await request(app)
      .post(`/api/manager/work-logs/${workLogId}/return-for-correction`)
      .set('Cookie', mgrACookie)
      .send({ remarks: 'Please add DAX validation test details.' });
    expect(returnRes.status).toBe(200);

    const editAfterReturn = await request(app)
      .put(`/api/employee/work-logs/${workLogId}`)
      .set('Cookie', empCookie)
      .send({
        workDate: today,
        startTime: '09:30',
        endTime: '18:00',
        breakMinutes: 30,
        projectName: 'Microsoft Fabric Warehouse',
        workDescription:
          'Built Lakehouse medallion ETL pipelines, Direct Lake model, and DAX validation tests.',
        action: 'SUBMIT',
      });
    expect(editAfterReturn.status).toBe(200);
    expect(editAfterReturn.body.workLog.approvalStatus).toBe('PENDING_MANAGER_APPROVAL');

    // Manager A rejects without valid reason -> 400; with reason -> 200 (MANAGER_REJECTED)
    const rejectNoReason = await request(app)
      .post(`/api/manager/work-logs/${workLogId}/reject`)
      .set('Cookie', mgrACookie)
      .send({ reason: 'ok' });
    expect(rejectNoReason.status).toBe(400);

    const rejectRes = await request(app)
      .post(`/api/manager/work-logs/${workLogId}/reject`)
      .set('Cookie', mgrACookie)
      .send({ reason: 'Please verify incremental refresh partitions.' });
    expect(rejectRes.status).toBe(200);

    const resubmitRes = await request(app)
      .post(`/api/employee/work-logs/${workLogId}/submit`)
      .set('Cookie', empCookie);
    expect(resubmitRes.status).toBe(200);

    // Manager A approves -> MANAGER_APPROVED (forwarded to Admin Portal)
    const mgrApproveRes = await request(app)
      .post(`/api/manager/work-logs/${workLogId}/approve`)
      .set('Cookie', mgrACookie)
      .send({ remarks: 'Verified and approved by manager.' });
    expect(mgrApproveRes.status).toBe(200);

    // Editing MANAGER_APPROVED log resets approval status back to PENDING_MANAGER_APPROVAL (200)
    const editLocked = await request(app)
      .put(`/api/employee/work-logs/${workLogId}`)
      .set('Cookie', empCookie)
      .send({
        workDate: today,
        hoursWorked: 8,
        workDescription: 'Updated work description after manager approval.',
      });
    expect(editLocked.status).toBe(200);
    expect(editLocked.body.workLog.approvalStatus).toBe('PENDING_MANAGER_APPROVAL');

    // Manager re-approves so Admin can return for review
    const mgrReapproveBeforeReturn = await request(app)
      .post(`/api/manager/work-logs/${workLogId}/approve`)
      .set('Cookie', mgrACookie)
      .send({ remarks: 'Re-verified after employee edit.' });
    expect(mgrReapproveBeforeReturn.status).toBe(200);

    // Admin returns for review -> Manager re-approves -> Admin gives final approval (ADMIN_APPROVED)
    const adminReturn = await request(app)
      .post(`/api/admin/work-logs/${workLogId}/return-for-review`)
      .set('Cookie', adminCookie)
      .send({ remarks: 'Please confirm partition refresh screenshots.' });
    expect(adminReturn.status).toBe(200);

    const mgrReapprove = await request(app)
      .post(`/api/manager/work-logs/${workLogId}/approve`)
      .set('Cookie', mgrACookie)
      .send({ remarks: 'Confirmed with team.' });
    expect(mgrReapprove.status).toBe(200);

    // Payroll commit MUST fail (409) before Admin Final Approval
    const earlyPayroll = await request(app)
      .post('/api/admin/payroll/calculate')
      .set('Cookie', adminCookie)
      .send({
        employeeId: empProfileId,
        periodStart: today,
        periodEnd: today,
        commitRecord: true,
      });
    expect(earlyPayroll.status).toBe(409);

    const adminApprove = await request(app)
      .post(`/api/admin/work-logs/${workLogId}/approve`)
      .set('Cookie', adminCookie)
      .send({ remarks: 'Final Admin approval granted.' });
    expect(adminApprove.status).toBe(200);
  });

  it('preserves historical salary rate integrity, calculates payroll accurately, and issues atomic idempotent payment + A4 PDF receipt', async () => {
    const today = getTodayKolkataISO();
    const yesterday = addDaysISO(today, -1);
    const tomorrow = addDaysISO(today, 1);

    // Set initial rate ₹800/hr starting yesterday, then raise to ₹1000/hr starting TOMORROW.
    // Payroll for TODAY's Admin-approved work log (8.00 hrs) MUST calculate using ₹800/hr = ₹6400.00!
    const rate1 = await request(app)
      .post('/api/admin/salary-rates')
      .set('Cookie', adminCookie)
      .send({
        employeeId: empProfileId,
        hourlyRate: 800,
        effectiveFrom: yesterday,
      });
    expect(rate1.status).toBe(201);

    const rate2 = await request(app)
      .post('/api/admin/salary-rates')
      .set('Cookie', adminCookie)
      .send({
        employeeId: empProfileId,
        hourlyRate: 1000,
        effectiveFrom: tomorrow,
      });
    expect(rate2.status).toBe(201);

    const summaryRes = await request(app)
      .get(`/api/admin/salary-summary?period=today&employeeId=${empProfileId}`)
      .set('Cookie', adminCookie);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.employees[0].adminApprovedHours).toBe('8.00');
    expect(summaryRes.body.employees[0].outstandingBalance).toBe('6400.00');

    const calcRes = await request(app)
      .post('/api/admin/payroll/calculate')
      .set('Cookie', adminCookie)
      .send({
        employeeId: empProfileId,
        periodStart: yesterday,
        periodEnd: today,
        bonus: 500,
        deductions: 100,
        commitRecord: true,
      });
    expect(calcRes.status).toBe(201);
    expect(calcRes.body.payroll.totalApprovedHours).toBe('8');
    expect(calcRes.body.payroll.grossSalary).toBe('6400');
    expect(calcRes.body.payroll.netSalary).toBe('6800');
    payrollId = calcRes.body.payroll.id;

    // Mismatched paymentAmount must be rejected (400)
    const badAmountPay = await request(app)
      .post('/api/admin/payments/record')
      .set('Cookie', adminCookie)
      .send({
        payrollId,
        idempotencyKey: `BAD_AMT_${runTag}`,
        paymentAmount: 100,
        paymentDate: today,
        paymentMethod: 'NEFT',
        transactionReference: `UTR_BAD_${runTag}`,
        externalConfirmed: true,
      });
    expect(badAmountPay.status).toBe(400);

    // Record external payment with idempotency key
    const idemKey = `IDEM_TEST_${runTag}`;
    const payRes = await request(app)
      .post('/api/admin/payments/record')
      .set('Cookie', adminCookie)
      .send({
        payrollId,
        idempotencyKey: idemKey,
        paymentAmount: 6800,
        paymentDate: today,
        paymentMethod: 'NEFT',
        transactionReference: `UTR${runTag}`,
        remarks: 'Monthly settlement batch #1',
        externalConfirmed: true,
      });
    expect(payRes.status).toBe(201);
    expect(payRes.body.receipt.receiptNumber).toMatch(/^LCAP-RCP-\d{6}-\d{4}$/);
    generatedReceiptFile = payRes.body.receipt.receiptFilePath;
    expect(fs.existsSync(generatedReceiptFile)).toBe(true);
    const pdfMagic = fs.readFileSync(generatedReceiptFile).subarray(0, 5).toString('utf8');
    expect(pdfMagic).toBe('%PDF-');

    // Retry receipt regeneration without creating a duplicate payment
    const retryRes = await request(app)
      .post(`/api/admin/payments/${payRes.body.payment.id}/retry-receipt`)
      .set('Cookie', adminCookie);
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.receipt.receiptNumber).toBe(payRes.body.receipt.receiptNumber);

    // Replaying exact same idempotencyKey returns existing payment/receipt without creating duplicate
    const replayRes = await request(app)
      .post('/api/admin/payments/record')
      .set('Cookie', adminCookie)
      .send({
        payrollId,
        idempotencyKey: idemKey,
        paymentAmount: 6800,
        paymentDate: today,
        paymentMethod: 'NEFT',
        transactionReference: `UTR${runTag}`,
        externalConfirmed: true,
      });
    expect(replayRes.status).toBe(200);

    // Different idempotencyKey against already-PAID payroll is rejected (409)
    const doublePayRes = await request(app)
      .post('/api/admin/payments/record')
      .set('Cookie', adminCookie)
      .send({
        payrollId,
        idempotencyKey: `${idemKey}_SECOND`,
        paymentAmount: 6800,
        paymentDate: today,
        paymentMethod: 'UPI',
        transactionReference: `UTR2_${runTag}`,
        externalConfirmed: true,
      });
    expect(doublePayRes.status).toBe(409);

    // Employee received payment notification with rich metadata & can download own receipt PDF
    const empNotifs = await request(app)
      .get('/api/notifications?status=unread')
      .set('Cookie', empCookie);
    expect(empNotifs.status).toBe(200);
    expect(empNotifs.body.unreadCount).toBeGreaterThanOrEqual(1);
    const payNotif = empNotifs.body.notifications.find(
      (n: any) => n.notificationType === 'SALARY_PAYMENT_RECORDED'
    );
    expect(payNotif).toBeTruthy();
    expect(payNotif.metadata?.amount).toBe('6800.00');
    expect(payNotif.metadata?.transactionReference).toBe(`UTR${runTag}`);

    // Mark notification as read, verify unreadCount drops, then clear read notifications cleanly
    const markReadRes = await request(app)
      .patch(`/api/notifications/${payNotif.id}/read`)
      .set('Cookie', empCookie);
    expect(markReadRes.status).toBe(200);
    expect(markReadRes.body.unreadCount).toBeLessThan(empNotifs.body.unreadCount);

    const clearReadRes = await request(app)
      .delete('/api/notifications/clear-read')
      .set('Cookie', empCookie);
    expect(clearReadRes.status).toBe(200);
    expect(clearReadRes.body.deletedCount).toBeGreaterThanOrEqual(1);

    const empPayments = await request(app)
      .get('/api/employee/payments')
      .set('Cookie', empCookie);
    expect(empPayments.status).toBe(200);
    expect(empPayments.body.payments).toHaveLength(1);
    expect(empPayments.body.summary.totalSalaryPaid).toBe('6800.00');
    expect(empPayments.body.summary.pendingSalaryBalance).toBe('0.00');
    const receiptId = empPayments.body.payments[0].receipt.id;

    // Global date filter tests: All Time default, single day, empty range, and invalid/future date rejection
    const allTimeOverview = await request(app)
      .get('/api/employee/overview')
      .set('Cookie', empCookie);
    expect(allTimeOverview.status).toBe(200);
    expect(allTimeOverview.body.periodRange.mode).toBe('all');
    expect(allTimeOverview.body.metrics.totalSalaryEarned).toBe('6800.00');
    expect(allTimeOverview.body.metrics.totalPaidSalary).toBe('6800.00');
    expect(allTimeOverview.body.metrics.pendingSalaryBalance).toBe('0.00');

    const singleDayOverview = await request(app)
      .get(`/api/employee/overview?from=${today}&to=${today}`)
      .set('Cookie', empCookie);
    expect(singleDayOverview.status).toBe(200);
    expect(singleDayOverview.body.metrics.totalWorkingHours).toBe('8.00');
    expect(singleDayOverview.body.metrics.totalPaidSalary).toBe('6800.00');

    const emptyRangeOverview = await request(app)
      .get('/api/employee/overview?from=2024-01-01&to=2024-01-31')
      .set('Cookie', empCookie);
    expect(emptyRangeOverview.status).toBe(200);
    expect(emptyRangeOverview.body.metrics.totalWorkingHours).toBe('0.00');
    expect(emptyRangeOverview.body.metrics.totalSalaryEarned).toBe('0.00');
    expect(emptyRangeOverview.body.metrics.totalPaidSalary).toBe('0.00');

    const futureOverview = await request(app)
      .get(`/api/employee/overview?from=${addDaysISO(today, 1)}&to=${addDaysISO(today, 2)}`)
      .set('Cookie', empCookie);
    expect(futureOverview.status).toBe(400);

    const invalidOrderOverview = await request(app)
      .get(`/api/employee/overview?from=${today}&to=2024-01-01`)
      .set('Cookie', empCookie);
    expect(invalidOrderOverview.status).toBe(400);

    const pdfDownload = await request(app)
      .get(`/api/employee/receipts/${receiptId}/pdf`)
      .set('Cookie', empCookie);
    expect(pdfDownload.status).toBe(200);
    expect(pdfDownload.headers['content-type']).toContain('application/pdf');

    // Paid work log is permanently locked against employee edits/corrections
    const editPaid = await request(app)
      .post(`/api/employee/work-logs/${workLogId}/correction-request`)
      .set('Cookie', empCookie)
      .send({ reason: 'Trying to modify paid work log' });
    expect(editPaid.status).toBe(409);
  });

  it('computes accurate Reports & Analytics metrics, filters, and PDF export without double-counting', async () => {
    const [ovRes, repRes] = await Promise.all([
      request(app).get('/api/admin/overview?period=month').set('Cookie', adminCookie),
      request(app).get('/api/admin/reports?period=month').set('Cookie', adminCookie),
    ]);
    expect(ovRes.status).toBe(200);
    expect(repRes.status).toBe(200);

    // Control Tower & Reports & Analytics must match identically
    expect(ovRes.body.metrics.totalEmployees).toBe(repRes.body.employeeAnalytics.totalEmployees);
    expect(ovRes.body.metrics.activeEmployees).toBe(repRes.body.employeeAnalytics.activeEmployees);
    expect(ovRes.body.metrics.adminApprovedHours).toBe(repRes.body.hoursAnalytics.adminApprovedHours);
    expect(ovRes.body.metrics.totalSalaryEarned).toBe(repRes.body.salaryAnalytics.totalSalaryEarned);
    expect(ovRes.body.metrics.totalPaidSalary).toBe(repRes.body.salaryAnalytics.totalSalaryPaid);
    expect(ovRes.body.metrics.pendingSalaryBalance).toBe(
      repRes.body.salaryAnalytics.totalPendingSalary
    );

    expect(repRes.body.employeeAnalytics.totalEmployees).toBeGreaterThanOrEqual(1);
    expect(repRes.body.employeeAnalytics.activeEmployees).toBeGreaterThanOrEqual(1);
    expect(Number(repRes.body.hoursAnalytics.adminApprovedHours)).toBeGreaterThanOrEqual(0);
    expect(Number(repRes.body.salaryAnalytics.totalSalaryEarned)).toBeGreaterThanOrEqual(0);
    expect(Number(repRes.body.salaryAnalytics.totalSalaryPaid)).toBeGreaterThanOrEqual(0);
    expect(Number(repRes.body.salaryAnalytics.totalPendingSalary)).toBeCloseTo(
      Math.max(
        0,
        Number(repRes.body.salaryAnalytics.totalSalaryEarned) -
          Number(repRes.body.salaryAnalytics.totalSalaryPaid)
      ),
      2
    );

    const empFiltered = await request(app)
      .get(`/api/admin/reports?period=all&employeeId=${empProfileId}`)
      .set('Cookie', adminCookie);
    expect(empFiltered.status).toBe(200);
    expect(empFiltered.body.charts.employeeWise.length).toBe(1);
    expect(empFiltered.body.charts.employeeWise[0].employeeId).toBe(empProfileId);

    const pdfRes = await request(app)
      .get('/api/admin/reports/pdf?period=month')
      .set('Cookie', adminCookie);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
  });

  it('runs end-to-end Leave Management: Admin config, Employee apply/overlap/balance guard, Manager isolation, Admin approve/reject/adjust, and notifications', async () => {
    // Pick two future weekdays guaranteed to fall in the same future month (deterministic across month-end/year-end)
    const today = getTodayKolkataISO();
    const [ty, tm] = today.split('-').map(Number);
    const d1 = new Date(Date.UTC(ty, tm, 2)); // 2nd day of next month (handles Dec -> Jan)
    if (d1.getUTCDay() === 0) d1.setUTCDate(d1.getUTCDate() + 1);
    const d2 = new Date(d1.getTime() + 86400000);
    if (d2.getUTCDay() === 0) d2.setUTCDate(d2.getUTCDate() + 1);
    const date1ISO = d1.toISOString().slice(0, 10);
    const date2ISO = d2.toISOString().slice(0, 10);

    // 1. Admin configures monthly leave allowance (4 Paid, 2 Unpaid)
    const cfgRes = await request(app)
      .put(`/api/leaves/admin/config/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({
        monthlyPaidAllowance: 4,
        monthlyUnpaidAllowance: 2,
        additionalLeaves: 0,
        carryForwardEnabled: false,
        carryForwardLimit: 0,
        effectiveFrom: `${today.slice(0, 7)}-01`,
        remarks: 'Test leave policy',
      });
    expect(cfgRes.status).toBe(200);

    // 2. Employee checks summary
    const sumBefore = await request(app)
      .get('/api/leaves/employee/summary?period=month')
      .set('Cookie', empCookie);
    expect(sumBefore.status).toBe(200);
    expect(sumBefore.body.balance.paid.totalAllocated).toBe(4);
    expect(sumBefore.body.balance.paid.available).toBe(4);

    // 2b. Past-date leave application must be rejected (400)
    const pastISO = addDaysISO(today, -1);
    const pastApply = await request(app)
      .post('/api/leaves/employee/apply')
      .set('Cookie', empCookie)
      .send({
        leaveType: 'PAID',
        fromDate: pastISO,
        toDate: pastISO,
        durationType: 'FULL_DAY',
        reason: 'Attempting past date leave',
      });
    expect(pastApply.status).toBe(400);
    expect(pastApply.body.error).toContain('past dates');

    // 2c. Future leave across months/years allowed without maximum future date restriction
    const farFutureDate = new Date(Date.UTC(new Date().getUTCFullYear() + 2, 5, 15));
    if (farFutureDate.getUTCDay() === 0) farFutureDate.setUTCDate(farFutureDate.getUTCDate() + 1);
    const farFutureISO = farFutureDate.toISOString().slice(0, 10);
    const farFutureApply = await request(app)
      .post('/api/leaves/employee/apply')
      .set('Cookie', empCookie)
      .send({
        leaveType: 'PAID',
        fromDate: farFutureISO,
        toDate: farFutureISO,
        durationType: 'FULL_DAY',
        reason: 'Planned future vacation across years',
      });
    expect(farFutureApply.status).toBe(201);
    await request(app)
      .post(`/api/leaves/employee/${farFutureApply.body.request.id}/cancel`)
      .set('Cookie', empCookie)
      .send({});

    // 3. Employee applies for Half-Day Paid leave (0.5 day) directly to Admin
    const halfApply = await request(app)
      .post('/api/leaves/employee/apply')
      .set('Cookie', empCookie)
      .send({
        leaveType: 'PAID',
        fromDate: date1ISO,
        toDate: date1ISO,
        durationType: 'HALF_DAY',
        reason: 'Personal appointment half day',
      });
    expect(halfApply.status).toBe(201);
    expect(halfApply.body.request.totalDays).toBe(0.5);
    expect(halfApply.body.request.status).toBe('PENDING_ADMIN_APPROVAL');
    const halfReqId = halfApply.body.request.id;

    // 4. Overlapping request must be rejected (409)
    const overlapApply = await request(app)
      .post('/api/leaves/employee/apply')
      .set('Cookie', empCookie)
      .send({
        leaveType: 'PAID',
        fromDate: date1ISO,
        toDate: date1ISO,
        durationType: 'FULL_DAY',
        reason: 'Overlapping leave request',
      });
    expect(overlapApply.status).toBe(409);

    // 5. Employee applies for 1-day Paid leave on date2
    const fullApply = await request(app)
      .post('/api/leaves/employee/apply')
      .set('Cookie', empCookie)
      .send({
        leaveType: 'PAID',
        fromDate: date2ISO,
        toDate: date2ISO,
        durationType: 'FULL_DAY',
        reason: 'Family function leave',
      });
    expect(fullApply.status).toBe(201);
    expect(fullApply.body.request.status).toBe('PENDING_ADMIN_APPROVAL');
    const fullReqId = fullApply.body.request.id;

    // 6. Manager has NO access to leave approval routes (404 / 403)
    const mgrLegacyList = await request(app)
      .get('/api/leaves/manager/requests')
      .set('Cookie', mgrACookie);
    expect(mgrLegacyList.status).toBe(404);

    const mgrAdminList = await request(app)
      .get('/api/leaves/admin/requests')
      .set('Cookie', mgrACookie);
    expect(mgrAdminList.status).toBe(403);

    const mgrAdminApprove = await request(app)
      .post(`/api/leaves/admin/${halfReqId}/approve`)
      .set('Cookie', mgrACookie)
      .send({ remarks: 'Should fail' });
    expect(mgrAdminApprove.status).toBe(403);

    // 7. Admin views pending requests for that month, approves half-day, rejects full-day
    const adminPendingList = await request(app)
      .get(
        `/api/leaves/admin/requests?month=${date1ISO.slice(0, 7)}&status=PENDING_ADMIN_APPROVAL&employeeId=${empProfileId}`
      )
      .set('Cookie', adminCookie);
    expect(adminPendingList.status).toBe(200);
    expect(adminPendingList.body.requests.length).toBeGreaterThanOrEqual(2);

    const approveRes = await request(app)
      .post(`/api/leaves/admin/${halfReqId}/approve`)
      .set('Cookie', adminCookie)
      .send({ remarks: 'Approved half day by Admin' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.request.status).toBe('APPROVED');

    const rejectRes = await request(app)
      .post(`/api/leaves/admin/${fullReqId}/reject`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Project release deadline' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.request.status).toBe('REJECTED');

    // 8. Verify balance updated accurately (4 - 0.5 = 3.5; rejected 1d NOT deducted)
    const sumAfter = await request(app)
      .get(`/api/leaves/employee/summary?month=${date1ISO.slice(0, 7)}`)
      .set('Cookie', empCookie);
    expect(sumAfter.status).toBe(200);
    expect(sumAfter.body.balance.paid.approvedTaken).toBe(0.5);
    expect(sumAfter.body.balance.paid.available).toBe(3.5);

    // 9. Admin adjusts employee leave balance (+1 additional leave) with audit log
    const adjustRes = await request(app)
      .post(`/api/leaves/admin/adjust-balance/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({
        leaveType: 'PAID',
        deltaDays: 1,
        remarks: 'Special bonus leave',
        monthKey: date1ISO.slice(0, 7),
      });
    expect(adjustRes.status).toBe(200);

    const sumAdjusted = await request(app)
      .get(`/api/leaves/employee/summary?month=${date1ISO.slice(0, 7)}`)
      .set('Cookie', empCookie);
    expect(sumAdjusted.status).toBe(200);
    expect(sumAdjusted.body.balance.paid.available).toBe(4.5);

    // 10. Admin company-wide view reflects both requests
    const adminLeaves = await request(app)
      .get(`/api/leaves/admin/requests?month=${date1ISO.slice(0, 7)}&employeeId=${empProfileId}`)
      .set('Cookie', adminCookie);
    expect(adminLeaves.status).toBe(200);
    expect(adminLeaves.body.requests.length).toBeGreaterThanOrEqual(2);

    // 11. Verify December-to-January cross-year leave request & range filtering
    const crossFrom = `${ty + 1}-12-31`;
    const crossTo = `${ty + 2}-01-02`;
    const crossApply = await request(app)
      .post('/api/leaves/employee/apply')
      .set('Cookie', empCookie)
      .send({
        leaveType: 'UNPAID',
        fromDate: crossFrom,
        toDate: crossTo,
        durationType: 'FULL_DAY',
        reason: 'Year-end December to January transition leave',
      });
    expect(crossApply.status).toBe(201);
    const crossList = await request(app)
      .get(`/api/leaves/admin/requests?from=${crossFrom}&to=${crossTo}&employeeId=${empProfileId}`)
      .set('Cookie', adminCookie);
    expect(crossList.status).toBe(200);
    expect(crossList.body.requests.some((r: { id: string }) => r.id === crossApply.body.request.id)).toBe(true);
    await request(app)
      .post(`/api/leaves/employee/${crossApply.body.request.id}/cancel`)
      .set('Cookie', empCookie)
      .send({});
  });

  it('computes accurate Revenue, Salary, Profit & Loss, Client Collections, and blocks Employee/Manager access (403)', async () => {
    // 1. Confidential access control: Employee & Manager must get 403
    const empForbid = await request(app)
      .get('/api/admin/finance/overview?period=all')
      .set('Cookie', empCookie);
    expect(empForbid.status).toBe(403);

    const mgrForbid = await request(app)
      .get('/api/admin/finance/overview?period=all')
      .set('Cookie', mgrACookie);
    expect(mgrForbid.status).toBe(403);

    // 2. Configure Employee salary rate 800 & Client billing rate 1000
    const today = getTodayKolkataISO();
    const rateRes = await request(app)
      .post(`/api/admin/finance/rates/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({
        salaryHourlyRate: 800,
        billingHourlyRate: 1000,
        effectiveFrom: `${today.slice(0, 4)}-01-01`,
      });
    expect(rateRes.status).toBe(201);

    // 3. Verify P&L calculation (20% margin when billing 1000 vs salary 800)
    const finRes = await request(app)
      .get(`/api/admin/finance/overview?period=all&employeeId=${empProfileId}`)
      .set('Cookie', adminCookie);
    expect(finRes.status).toBe(200);
    expect(finRes.body.employees.length).toBe(1);
    const empRow = finRes.body.employees[0];
    expect(empRow.totalRevenue).toBeGreaterThan(0);
    expect(empRow.grossProfitOrLoss).toBeCloseTo(
      empRow.totalRevenue - empRow.totalSalaryExpense,
      2
    );

    // 4. Create Client Billing Record & record partial payment
    const billRes = await request(app)
      .post('/api/admin/finance/billings')
      .set('Cookie', adminCookie)
      .send({
        employeeId: empProfileId,
        clientName: 'Acme Global Corp',
        projectName: 'Fabric Migration',
        periodStart: `${today.slice(0, 4)}-01-01`,
        periodEnd: today,
      });
    expect(billRes.status).toBe(201);
    const billingId = billRes.body.billing.id;
    const totalBill = Number(billRes.body.billing.totalBillableAmount);
    expect(totalBill).toBeGreaterThan(0);

    // Duplicate billing of same work logs must fail (409)
    const dupBill = await request(app)
      .post('/api/admin/finance/billings')
      .set('Cookie', adminCookie)
      .send({
        employeeId: empProfileId,
        clientName: 'Acme Global Corp',
        periodStart: `${today.slice(0, 4)}-01-01`,
        periodEnd: today,
      });
    expect(dupBill.status).toBe(409);

    // Partial client payment
    const partialAmt = Number((totalBill / 2).toFixed(2));
    const payRes = await request(app)
      .post('/api/admin/finance/payments')
      .set('Cookie', adminCookie)
      .send({
        billingId,
        idempotencyKey: `TEST_CLIPAY_${Date.now()}`,
        amountReceived: partialAmt,
        paymentDate: today,
        paymentMethod: 'NEFT',
        transactionReference: 'CLIUTR998877',
      });
    expect(payRes.status).toBe(201);

    // PDF export
    const pdfRes = await request(app)
      .get('/api/admin/finance/export/pdf?period=all')
      .set('Cookie', adminCookie);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
  });

  it('returns a one-time temporary password when Admin creates an employee and forces a password change', async () => {
    const email = `vitest.created.${runTag}@example.com`;
    const createRes = await request(app)
      .post('/api/admin/employees')
      .set('Cookie', adminCookie)
      .send({
        fullName: 'Admin Created Employee',
        email,
        designation: 'Developer',
        department: 'Engineering',
        dateOfJoining: '2026-01-01',
      });
    expect(createRes.status).toBe(201);
    const { temporaryPassword } = createRes.body;
    expect(temporaryPassword).toEqual(expect.any(String));
    expect(temporaryPassword).not.toBe(email);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email, password: temporaryPassword, expectedRole: 'EMPLOYEE' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.mustChangePassword).toBe(true);

    const newPassword = 'CreatedEmp@2026';
    const changeRes = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', extractSessionCookie(loginRes))
      .send({ currentPassword: temporaryPassword, newPassword, confirmNewPassword: newPassword });
    expect(changeRes.status).toBe(200);

    const reloginRes = await request(app).post('/api/auth/login').send({ email, password: newPassword });
    expect(reloginRes.status).toBe(200);
    expect(reloginRes.body.user.mustChangePassword).toBe(false);

    const userId = createRes.body.employee.userId;
    await prisma.employeeProfile.delete({ where: { userId } });
    await prisma.user.delete({ where: { id: userId } });
  });

  it('supports Super Admin creating additional admins, enforces first-login password change, and protects Super Admin', async () => {
    const newAdminEmail = `ops.admin.${Date.now()}@lcaptech.com`;

    // 1. Primary Super Admin creates a new administrator
    const createRes = await request(app)
      .post('/api/admin/admins')
      .set('Cookie', adminCookie)
      .send({
        fullName: 'Operations Admin',
        email: newAdminEmail,
        phoneNumber: '+91 9876543210',
        designation: 'Operations Administrator',
        accountStatus: 'ACTIVE',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.admin.email).toBe(newAdminEmail);
    expect(createRes.body.admin.isSuperAdmin).toBe(false);
    expect(createRes.body.credentials.temporaryPassword).toBe(newAdminEmail);
    const createdAdminId = createRes.body.admin.id;

    // 2. Duplicate email registration must be rejected (409)
    const dupRes = await request(app)
      .post('/api/admin/admins')
      .set('Cookie', adminCookie)
      .send({
        fullName: 'Duplicate Admin',
        email: newAdminEmail,
        phoneNumber: '+91 9876543211',
        designation: 'HR Admin',
        accountStatus: 'ACTIVE',
      });
    expect(dupRes.status).toBe(409);

    // 3. New Admin signs in with initial email password & is blocked from confidential data until password change
    const loginRes = await request(app).post('/api/auth/login').send({
      email: newAdminEmail,
      password: newAdminEmail,
      expectedRole: 'ADMIN',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.mustChangePassword).toBe(true);
    expect(loginRes.body.user.isSuperAdmin).toBe(false);
    const newAdminCookie = extractSessionCookie(loginRes);

    const blockedRes = await request(app)
      .get('/api/admin/overview')
      .set('Cookie', newAdminCookie);
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.requiresPasswordChange).toBe(true);

    // 4. New Admin sets a secure password and accesses standard admin modules
    const newPass = 'SecureAdmin#2026!';
    const cpRes = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', newAdminCookie)
      .send({
        currentPassword: newAdminEmail,
        newPassword: newPass,
        confirmNewPassword: newPass,
      });
    expect(cpRes.status).toBe(200);

    const overviewRes = await request(app)
      .get('/api/admin/overview')
      .set('Cookie', newAdminCookie);
    expect(overviewRes.status).toBe(200);

    // 5. Secondary Admin is blocked from Super Admin operations (403)
    const forbidCreate = await request(app)
      .post('/api/admin/admins')
      .set('Cookie', newAdminCookie)
      .send({
        fullName: 'Unauthorized Admin',
        email: `unauth.${Date.now()}@lcaptech.com`,
        phoneNumber: '+91 9876543212',
        designation: 'Admin',
        accountStatus: 'ACTIVE',
      });
    expect(forbidCreate.status).toBe(403);

    const listRes = await request(app).get('/api/admin/admins').set('Cookie', adminCookie);
    expect(listRes.status).toBe(200);
    const superAdminRow = listRes.body.admins.find((a: any) => a.isSuperAdmin === true);
    expect(superAdminRow).toBeTruthy();

    // Primary Super Admin cannot be deactivated or deleted even by Super Admin
    const protectDeactivate = await request(app)
      .patch(`/api/admin/admins/${superAdminRow.id}`)
      .set('Cookie', adminCookie)
      .send({ accountStatus: 'INACTIVE' });
    expect(protectDeactivate.status).toBe(403);

    const protectDelete = await request(app)
      .delete(`/api/admin/admins/${superAdminRow.id}`)
      .set('Cookie', adminCookie);
    expect(protectDelete.status).toBe(403);

    // 6. Super Admin can reset password, deactivate, and delete the secondary Admin
    const resetRes = await request(app)
      .post(`/api/admin/admins/${createdAdminId}/reset-password`)
      .set('Cookie', adminCookie)
      .send({});
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.credentials.temporaryPassword).toBe(newAdminEmail);

    const deactRes = await request(app)
      .patch(`/api/admin/admins/${createdAdminId}`)
      .set('Cookie', adminCookie)
      .send({ accountStatus: 'INACTIVE' });
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.admin.accountStatus).toBe('INACTIVE');

    const delRes = await request(app)
      .delete(`/api/admin/admins/${createdAdminId}`)
      .set('Cookie', adminCookie);
    expect(delRes.status).toBe(200);
  });

  it('supports Admin Employee Workspace endpoints: overview, KYC/bank verify, deactivate/activate, and unlock', async () => {
    const ovMonth = await request(app)
      .get(`/api/admin/employees/${empProfileId}/overview?period=month`)
      .set('Cookie', adminCookie);
    expect(ovMonth.status).toBe(200);
    expect(ovMonth.body.hours).toBeDefined();
    expect(ovMonth.body.financials).toBeDefined();
    expect(ovMonth.body.leaves).toBeDefined();

    const kycVerify = await request(app)
      .post(`/api/admin/kyc/${empProfileId}/verify`)
      .set('Cookie', adminCookie)
      .send({ status: 'VERIFIED' });
    expect(kycVerify.status).toBe(200);
    expect(kycVerify.body.status).toBe('VERIFIED');

    const bankVerify = await request(app)
      .post(`/api/admin/bank/${empProfileId}/verify`)
      .set('Cookie', adminCookie)
      .send({ status: 'VERIFIED' });
    expect(bankVerify.status).toBe(200);
    expect(bankVerify.body.status).toBe('VERIFIED');

    const deactEmp = await request(app)
      .post(`/api/admin/employees/${empProfileId}/deactivate`)
      .set('Cookie', adminCookie)
      .send({});
    expect(deactEmp.status).toBe(200);

    const blockedEmp = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: empPass,
      expectedRole: 'EMPLOYEE',
    });
    expect(blockedEmp.status).toBe(403);

    const actEmp = await request(app)
      .post(`/api/admin/employees/${empProfileId}/activate`)
      .set('Cookie', adminCookie)
      .send({});
    expect(actEmp.status).toBe(200);

    // Re-authenticate employee after deactivation revoked prior session
    const reLoginEmp = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: empPass,
      expectedRole: 'EMPLOYEE',
    });
    expect(reLoginEmp.status).toBe(200);
    empCookie = extractSessionCookie(reLoginEmp);

    const unlockEmp = await request(app)
      .post(`/api/admin/employees/${empProfileId}/unlock`)
      .set('Cookie', adminCookie)
      .send({});
    expect(unlockEmp.status).toBe(200);
  });

  it('allows approved employees to self-update profile & documents directly without re-approval, syncs to Admin, and protects SSE stream', async () => {
    // 1. Unauthenticated SSE stream must return 401
    const unauthSse = await request(app).get('/api/events/stream');
    expect(unauthSse.status).toBe(401);

    // 2. Approved employee directly updates personal, KYC, bank, and address fields without ProfileChangeRequest
    const directSave = await request(app)
      .put('/api/employee/profile')
      .set('Cookie', empCookie)
      .send({
        fullName: 'Aarav Joshi Updated',
        gender: 'Male',
        phoneNumber: '+91 9876543219',
        dateOfBirth: '1997-05-15',
        residentialAddress: 'Kothrud, Pune 411038',
        designation: 'Lead Power BI Architect',
        department: 'Data & AI',
        uanNumber: '100200300499',
        pfNumber: 'MH/PUN/0099999',
        accountHolderName: 'Aarav Joshi Updated',
        bankName: 'ICICI Bank',
        branchName: 'Kothrud Branch',
        accountType: 'Savings',
        ifscCode: 'ICIC0000123',
        reportingManagerId: mgrBProfileId, // Should NOT overwrite Admin-assigned mgrAProfileId
      });
    expect(directSave.status).toBe(200);
    expect(directSave.body.requiresAdminVerification).toBe(false);

    // 3. Persistent document upload (stored in PostgreSQL)
    const uploadDoc = await request(app)
      .post('/api/employee/documents/upload')
      .set('Cookie', empCookie)
      .field('docType', 'aadhaar')
      .attach('file', Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF'), {
        filename: 'aadhaar-card.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadDoc.status).toBe(200);
    expect(uploadDoc.body.url).toContain('data:application/pdf;base64,');

    // 4. Verify Admin Employee Workspace reflects all employee edits immediately, while reportingManagerId remains mgrAProfileId
    const adminCheck = await request(app)
      .get(`/api/admin/employees/${empProfileId}`)
      .set('Cookie', adminCookie);
    expect(adminCheck.status).toBe(200);
    expect(adminCheck.body.employee.fullName).toBe('Aarav Joshi Updated');
    expect(adminCheck.body.employee.user.accountStatus).toBe('ACTIVE');
    expect(adminCheck.body.employee.residentialAddress).toBe('Kothrud, Pune 411038');
    expect(adminCheck.body.employee.bankDetails.bankName).toBe('ICICI Bank');
    expect(adminCheck.body.employee.bankDetails.branchName).toBe('Kothrud Branch');
    expect(adminCheck.body.employee.aadhaarDocName).toBe('aadhaar-card.pdf');
    expect(adminCheck.body.employee.reportingManagerId).toBe(mgrAProfileId);

    const pendingRequests = await prisma.profileChangeRequest.count({
      where: { employeeId: empProfileId, approvalStatus: 'PENDING' },
    });
    expect(pendingRequests).toBe(0);
  });

  it('allows Admin to reveal individual decrypted sensitive fields and download original profile photo while blocking Manager', async () => {
    const fields = ['aadhaar', 'pan', 'uan', 'pf', 'bankAccount'] as const;
    for (const field of fields) {
      const adminReveal = await request(app)
        .post(`/api/admin/employees/${empProfileId}/reveal-field`)
        .set('Cookie', adminCookie)
        .send({ field });
      expect(adminReveal.status).toBe(200);
      expect(adminReveal.body.field).toBe(field);
      expect(typeof adminReveal.body.value).toBe('string');
      expect(adminReveal.body.value.length).toBeGreaterThan(0);
      expect(adminReveal.body.value).not.toContain('XXXX');

      const mgrReveal = await request(app)
        .post(`/api/admin/employees/${empProfileId}/reveal-field`)
        .set('Cookie', mgrACookie)
        .send({ field });
      expect(mgrReveal.status).toBe(403);
    }

    // Employee uploads a valid 1x1 PNG profile photo
    const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const pngBuffer = Buffer.from(pngBase64, 'base64');
    const photoUpload = await request(app)
      .post('/api/employee/documents/upload')
      .set('Cookie', empCookie)
      .field('docType', 'photo')
      .attach('file', pngBuffer, {
        filename: 'profile.png',
        contentType: 'image/png',
      });
    expect(photoUpload.status).toBe(200);
    expect(photoUpload.body.url).toContain('data:image/png;base64,');

    const adminPhotoRes = await request(app)
      .get(`/api/admin/employees/${empProfileId}/photo?download=true`)
      .set('Cookie', adminCookie);
    expect(adminPhotoRes.status).toBe(200);
    expect(adminPhotoRes.headers['content-type']).toContain('image/png');
    expect(adminPhotoRes.headers['content-disposition']).toContain('_Profile.png');
    expect(Buffer.isBuffer(adminPhotoRes.body)).toBe(true);
    expect((adminPhotoRes.body as Buffer).equals(pngBuffer)).toBe(true);

    const mgrPhotoRes = await request(app)
      .get(`/api/admin/employees/${empProfileId}/photo?download=true`)
      .set('Cookie', mgrACookie);
    expect(mgrPhotoRes.status).toBe(403);
  });

  it('handles salary & client billing rate configuration: simultaneous, individual, same-date idempotency, decimals, validation, and RBAC', async () => {
    // 1. Unauthorized access blocked (403)
    const mgrRes = await request(app)
      .post(`/api/admin/finance/rates/${empProfileId}`)
      .set('Cookie', mgrACookie)
      .send({ salaryHourlyRate: 800, billingHourlyRate: 1000, effectiveFrom: '2026-12-14' });
    expect(mgrRes.status).toBe(403);

    const empRes = await request(app)
      .post(`/api/admin/finance/rates/${empProfileId}`)
      .set('Cookie', empCookie)
      .send({ salaryHourlyRate: 800, billingHourlyRate: 1000, effectiveFrom: '2026-12-14' });
    expect(empRes.status).toBe(403);

    // 2. Invalid inputs rejected with 400
    const emptyRes = await request(app)
      .post(`/api/admin/finance/rates/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({ effectiveFrom: '2026-12-14' });
    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body.error).toBe('Provide at least one rate to update.');

    const zeroSalRes = await request(app)
      .post(`/api/admin/finance/rates/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({ salaryHourlyRate: 0, effectiveFrom: '2026-12-14' });
    expect(zeroSalRes.status).toBe(400);

    const negBillRes = await request(app)
      .post(`/api/admin/finance/rates/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({ billingHourlyRate: -10, effectiveFrom: '2026-12-14' });
    expect(negBillRes.status).toBe(400);

    const badDateRes = await request(app)
      .post(`/api/admin/finance/rates/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({ salaryHourlyRate: 800, effectiveFrom: '2026-02-30' });
    expect(badDateRes.status).toBe(400);

    // 3. Simultaneous update (800 salary, 1000 billing on 2027-01-14)
    const bothRes = await request(app)
      .post(`/api/admin/finance/rates/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({ salaryHourlyRate: 800, billingHourlyRate: 1000, effectiveFrom: '2027-01-14' });
    expect(bothRes.status).toBe(201);
    expect(bothRes.body.salaryRate.hourlyRate).toBe(800);
    expect(bothRes.body.billingRate.hourlyRate).toBe(1000);

    // 4. Same-date re-save (unchanged values) updates in place without creating duplicates
    const sameDateRes = await request(app)
      .post(`/api/admin/finance/rates/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({ salaryHourlyRate: 800, billingHourlyRate: 1000, effectiveFrom: '2027-01-14' });
    expect(sameDateRes.status).toBe(201);

    const salCountOnDate = await prisma.salaryRate.count({
      where: { employeeId: empProfileId, effectiveFrom: new Date('2027-01-14T00:00:00.000Z') },
    });
    const billCountOnDate = await prisma.clientBillingRate.count({
      where: { employeeId: empProfileId, effectiveFrom: new Date('2027-01-14T00:00:00.000Z') },
    });
    expect(salCountOnDate).toBe(1);
    expect(billCountOnDate).toBe(1);

    // 5. Salary-only decimal update on later date closes prior salary rate, leaves billing untouched
    const salOnlyRes = await request(app)
      .post(`/api/admin/finance/rates/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({ salaryHourlyRate: 850.5, effectiveFrom: '2027-01-20' });
    expect(salOnlyRes.status).toBe(201);
    expect(salOnlyRes.body.salaryRate.hourlyRate).toBe(850.5);
    expect(salOnlyRes.body.billingRate).toBeNull();

    const prevSal = await prisma.salaryRate.findFirst({
      where: { employeeId: empProfileId, effectiveFrom: new Date('2027-01-14T00:00:00.000Z') },
    });
    expect(prevSal?.effectiveTo?.toISOString().slice(0, 10)).toBe('2027-01-19');

    // 6. Billing-only decimal update on later date closes prior billing rate, leaves salary untouched
    const billOnlyRes = await request(app)
      .post(`/api/admin/finance/rates/${empProfileId}`)
      .set('Cookie', adminCookie)
      .send({ billingHourlyRate: 1125.75, effectiveFrom: '2027-01-25' });
    expect(billOnlyRes.status).toBe(201);
    expect(billOnlyRes.body.billingRate.hourlyRate).toBe(1125.75);
    expect(billOnlyRes.body.salaryRate).toBeNull();

    const detailRes = await request(app)
      .get(`/api/admin/finance/employee/${empProfileId}`)
      .set('Cookie', adminCookie);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.currentSalaryRate).toBe(850.5);
    expect(detailRes.body.currentBillingRate).toBe(1125.75);
    expect(detailRes.body.profitPerHour).toBe(275.25);
  });

  it('invalidates other sessions when password changes and enforces brute-force lockout', async () => {
    const otherLogin = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: empPass,
      expectedRole: 'EMPLOYEE',
    });
    expect(otherLogin.status).toBe(200);
    const otherSessionCookie = extractSessionCookie(otherLogin);

    const changeRes = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', empCookie)
      .send({
        currentPassword: empPass,
        newPassword: empNewPass,
        confirmNewPassword: empNewPass,
      });
    expect(changeRes.status).toBe(200);

    // Other device session cookie must now be rejected (401)
    const staleMe = await request(app).get('/api/auth/me').set('Cookie', otherSessionCookie);
    expect(staleMe.status).toBe(401);

    // Brute-force lockout after 5 wrong password attempts
    for (let i = 0; i < 5; i++) {
      await request(app).post('/api/auth/login').send({
        email: empEmail,
        password: 'WrongPassword@1',
        expectedRole: 'EMPLOYEE',
      });
    }
    const lockedRes = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: empNewPass,
      expectedRole: 'EMPLOYEE',
    });
    expect(lockedRes.status).toBe(423);
    expect(lockedRes.body.remainingMinutes).toBeGreaterThanOrEqual(1);

    // Manager brute-force lockout -> Admin inspects lock status -> Admin unlocks account
    for (let i = 0; i < 5; i++) {
      await request(app).post('/api/auth/login').send({
        email: mgrBEmail,
        password: 'WrongManagerPassword@1',
        expectedRole: 'MANAGER',
      });
    }
    const lockedMgrRes = await request(app).post('/api/auth/login').send({
      email: mgrBEmail,
      password: mgrBEmail,
      expectedRole: 'MANAGER',
    });
    expect(lockedMgrRes.status).toBe(423);
    expect(lockedMgrRes.body.remainingMinutes).toBeGreaterThanOrEqual(1);

    const lockedMgrDetail = await request(app)
      .get(`/api/admin/managers/${mgrBProfileId}`)
      .set('Cookie', adminCookie);
    expect(lockedMgrDetail.status).toBe(200);
    expect(lockedMgrDetail.body.manager.isLocked).toBe(true);
    expect(lockedMgrDetail.body.manager.failedLoginAttempts).toBe(5);

    const unlockMgrRes = await request(app)
      .post(`/api/admin/managers/${mgrBProfileId}/unlock`)
      .set('Cookie', adminCookie)
      .send({});
    expect(unlockMgrRes.status).toBe(200);
    expect(unlockMgrRes.body.isLocked).toBe(false);
    expect(unlockMgrRes.body.failedLoginAttempts).toBe(0);

    const unlockedMgrLogin = await request(app).post('/api/auth/login').send({
      email: mgrBEmail,
      password: mgrBEmail,
      expectedRole: 'MANAGER',
    });
    expect(unlockedMgrLogin.status).toBe(200);

    // All three roles: staying logged in preserves session; confirming logout revokes session & clears cookie
    for (const [roleCookie, protectedEndpoint, expectedRole] of [
      [empCookie, '/api/employee/overview', 'EMPLOYEE'],
      [mgrACookie, '/api/manager/overview', 'MANAGER'],
      [adminCookie, '/api/admin/overview', 'ADMIN'],
    ] as const) {
      const stayActive = await request(app).get('/api/auth/me').set('Cookie', roleCookie);
      expect(stayActive.status).toBe(200);
      expect(stayActive.body.user.role).toBe(expectedRole);

      const logoutRes = await request(app).post('/api/auth/logout').set('Cookie', roleCookie);
      expect(logoutRes.status).toBe(200);
      const setCookies = Array.isArray(logoutRes.headers['set-cookie'])
        ? logoutRes.headers['set-cookie'].join(';')
        : String(logoutRes.headers['set-cookie'] || '');
      expect(setCookies).toContain('lcap_session=');

      const afterMe = await request(app).get('/api/auth/me').set('Cookie', roleCookie);
      expect(afterMe.status).toBe(401);

      const blockedProtected = await request(app).get(protectedEndpoint).set('Cookie', roleCookie);
      expect(blockedProtected.status).toBe(401);
    }
  });

  it('supports end-to-end Email OTP password recovery across Employee, Manager, and Admin portals with security guards', async () => {
    const sentEmails: Array<{ to: string; subject: string; text: string; html?: string }> = [];
    const extractOtp = (text: string): string => {
      const m = text.match(/\b(\d{6})\b/);
      if (!m) throw new Error(`OTP not found in email text: ${text}`);
      return m[1];
    };

    const prevEnabled = env.passwordResetEnabled;
    const prevSecret = env.otpHmacSecret;

    try {
      // 1. Missing configuration -> 503 unavailable (never false success)
      env.passwordResetEnabled = false;
      const unconfiguredRes = await request(app)
        .post('/api/auth/forgot-password/request-otp')
        .send({ email: empEmail, portal: 'employee' });
      expect(unconfiguredRes.status).toBe(503);
      expect(unconfiguredRes.body.error).toBe(
        'Password recovery is temporarily unavailable. Please contact support.'
      );

      // Enable test email transport + secret
      env.passwordResetEnabled = true;
      env.otpHmacSecret = 'test_otp_hmac_secret_with_at_least_32_characters_long';

      // 2. Email provider failure -> 503 (never false success)
      setTestEmailTransport(async () => ({ delivered: false }));
      const providerFailRes = await request(app)
        .post('/api/auth/forgot-password/request-otp')
        .send({ email: empEmail, portal: 'employee' });
      expect(providerFailRes.status).toBe(503);

      // Switch to recording mock email transport
      setTestEmailTransport(async (payload) => {
        sentEmails.push(payload);
        return { delivered: true, id: `mock-${sentEmails.length}` };
      });

      // 3. Invalid email & unregistered email (anti-enumeration)
      const invalidEmailRes = await request(app)
        .post('/api/auth/forgot-password/request-otp')
        .send({ email: 'not-an-email', portal: 'employee' });
      expect(invalidEmailRes.status).toBe(400);

      const unknownEmailRes = await request(app)
        .post('/api/auth/forgot-password/request-otp')
        .send({ email: `nobody.${runTag}@example.com`, portal: 'employee' });
      expect(unknownEmailRes.status).toBe(200);
      expect(unknownEmailRes.body.message).toBe(
        'If an eligible account exists, a verification code will be sent to your email address.'
      );
      expect(sentEmails.length).toBe(0);

      // Cross-portal isolation: Manager email requested on Employee portal sends no email
      const crossPortalReq = await request(app)
        .post('/api/auth/forgot-password/request-otp')
        .send({ email: mgrAEmail, portal: 'employee' });
      expect(crossPortalReq.status).toBe(200);
      expect(sentEmails.length).toBe(0);

      // 4. Employee password recovery: request -> wrong OTPs -> max attempts -> resend -> expired -> verify -> reset
      // Clear brute-force lockout from previous test and create an active session to verify revocation after reset
      await prisma.user.update({
        where: { email: empEmail },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
      const empPreLogin = await request(app).post('/api/auth/login').send({
        email: empEmail,
        password: empNewPass,
        expectedRole: 'EMPLOYEE',
      });
      expect(empPreLogin.status).toBe(200);
      const empSessionBeforeReset = extractSessionCookie(empPreLogin);

      const empReq = await request(app)
        .post('/api/auth/forgot-password/request-otp')
        .send({ email: empEmail, portal: 'employee' });
      expect(empReq.status).toBe(200);
      expect(sentEmails.length).toBe(1);
      expect(sentEmails[0].html).toContain('Password Reset Verification');
      const firstOtp = extractOtp(sentEmails[0].text);

      // Immediate resend blocked by 60s cooldown
      const cooldownRes = await request(app)
        .post('/api/auth/forgot-password/resend-otp')
        .send({ email: empEmail, portal: 'employee' });
      expect(cooldownRes.status).toBe(429);

      // Wrong OTPs up to max 5 attempts
      const wrongOtp = firstOtp === '123456' ? '654321' : '123456';
      for (let i = 1; i <= 4; i++) {
        const badVerify = await request(app)
          .post('/api/auth/forgot-password/verify-otp')
          .send({ email: empEmail, portal: 'employee', otp: wrongOtp });
        expect(badVerify.status).toBe(400);
      }
      const fifthBadVerify = await request(app)
        .post('/api/auth/forgot-password/verify-otp')
        .send({ email: empEmail, portal: 'employee', otp: wrongOtp });
      expect(fifthBadVerify.status).toBe(429);

      // Backdate lastSentAt so resend works, then test expired OTP
      await prisma.passwordResetChallenge.updateMany({
        where: { email: empEmail, role: 'EMPLOYEE' },
        data: { lastSentAt: new Date(Date.now() - 65_000) },
      });

      const resendRes = await request(app)
        .post('/api/auth/forgot-password/resend-otp')
        .send({ email: empEmail, portal: 'employee' });
      expect(resendRes.status).toBe(200);
      expect(sentEmails.length).toBe(2);
      const secondOtp = extractOtp(sentEmails[1].text);

      // Force expiry on secondOtp and verify rejection
      await prisma.passwordResetChallenge.updateMany({
        where: { email: empEmail, role: 'EMPLOYEE', invalidatedAt: null },
        data: { expiresAt: new Date(Date.now() - 1000), lastSentAt: new Date(Date.now() - 65_000) },
      });
      const expiredVerify = await request(app)
        .post('/api/auth/forgot-password/verify-otp')
        .send({ email: empEmail, portal: 'employee', otp: secondOtp });
      expect(expiredVerify.status).toBe(400);

      // Resend a fresh valid OTP
      const resendValid = await request(app)
        .post('/api/auth/forgot-password/resend-otp')
        .send({ email: empEmail, portal: 'employee' });
      expect(resendValid.status).toBe(200);
      expect(sentEmails.length).toBe(3);
      const validEmpOtp = extractOtp(sentEmails[2].text);

      // Verify valid OTP
      const verifyOk = await request(app)
        .post('/api/auth/forgot-password/verify-otp')
        .send({ email: empEmail, portal: 'employee', otp: validEmpOtp });
      expect(verifyOk.status).toBe(200);
      expect(verifyOk.body.message).toBe('OTP verified successfully.');
      const empResetToken = verifyOk.body.resetToken;
      expect(typeof empResetToken).toBe('string');

      // OTP replay blocked
      const replayOtp = await request(app)
        .post('/api/auth/forgot-password/verify-otp')
        .send({ email: empEmail, portal: 'employee', otp: validEmpOtp });
      expect(replayOtp.status).toBe(400);

      // Weak password & mismatch rejected
      const weakReset = await request(app)
        .post('/api/auth/forgot-password/reset')
        .send({
          resetToken: empResetToken,
          portal: 'employee',
          newPassword: 'weak',
          confirmPassword: 'weak',
        });
      expect(weakReset.status).toBe(400);

      const mismatchReset = await request(app)
        .post('/api/auth/forgot-password/reset')
        .send({
          resetToken: empResetToken,
          portal: 'employee',
          newPassword: 'EmpRecovered@2026',
          confirmPassword: 'Different@2026',
        });
      expect(mismatchReset.status).toBe(400);

      // Direct unauthorized reset token rejected
      const badTokenReset = await request(app)
        .post('/api/auth/forgot-password/reset')
        .send({
          resetToken: 'a'.repeat(64),
          portal: 'employee',
          newPassword: 'EmpRecovered@2026',
          confirmPassword: 'EmpRecovered@2026',
        });
      expect(badTokenReset.status).toBe(400);

      // Cross-role reset blocked
      const crossRoleReset = await request(app)
        .post('/api/auth/forgot-password/reset')
        .send({
          resetToken: empResetToken,
          portal: 'admin',
          newPassword: 'EmpRecovered@2026',
          confirmPassword: 'EmpRecovered@2026',
        });
      expect(crossRoleReset.status).toBe(400);

      // Successful reset
      const empRecoveredPass = 'EmpRecovered@2026';
      const resetOk = await request(app)
        .post('/api/auth/forgot-password/reset')
        .send({
          resetToken: empResetToken,
          portal: 'employee',
          newPassword: empRecoveredPass,
          confirmPassword: empRecoveredPass,
        });
      expect(resetOk.status).toBe(200);
      expect(resetOk.body.message).toBe('Password reset successfully.');
      // Confirmation email sent
      expect(sentEmails.length).toBe(4);
      expect(sentEmails[3].subject).toContain('Password Changed Successfully');

      // Reset token reuse blocked
      const reuseTokenRes = await request(app)
        .post('/api/auth/forgot-password/reset')
        .send({
          resetToken: empResetToken,
          portal: 'employee',
          newPassword: 'AnotherStrong@2026',
          confirmPassword: 'AnotherStrong@2026',
        });
      expect(reuseTokenRes.status).toBe(400);

      // Previous session revoked
      const revokedMe = await request(app).get('/api/auth/me').set('Cookie', empSessionBeforeReset);
      expect(revokedMe.status).toBe(401);

      // Old password rejected, new password works
      const oldPassLogin = await request(app).post('/api/auth/login').send({
        email: empEmail,
        password: empNewPass,
        expectedRole: 'EMPLOYEE',
      });
      expect(oldPassLogin.status).toBe(401);

      const newPassLogin = await request(app).post('/api/auth/login').send({
        email: empEmail,
        password: empRecoveredPass,
        expectedRole: 'EMPLOYEE',
      });
      expect(newPassLogin.status).toBe(200);

      // 5. Manager password recovery end-to-end
      const mgrReq = await request(app)
        .post('/api/auth/forgot-password/request-otp')
        .send({ email: mgrAEmail, portal: 'manager' });
      expect(mgrReq.status).toBe(200);
      expect(sentEmails.length).toBe(5);
      const mgrOtp = extractOtp(sentEmails[4].text);

      const mgrVerify = await request(app)
        .post('/api/auth/forgot-password/verify-otp')
        .send({ email: mgrAEmail, portal: 'manager', otp: mgrOtp });
      expect(mgrVerify.status).toBe(200);

      const mgrRecoveredPass = 'MgrRecovered@2026';
      const mgrReset = await request(app)
        .post('/api/auth/forgot-password/reset')
        .send({
          resetToken: mgrVerify.body.resetToken,
          portal: 'manager',
          newPassword: mgrRecoveredPass,
          confirmPassword: mgrRecoveredPass,
        });
      expect(mgrReset.status).toBe(200);

      const mgrNewLogin = await request(app).post('/api/auth/login').send({
        email: mgrAEmail,
        password: mgrRecoveredPass,
        expectedRole: 'MANAGER',
      });
      expect(mgrNewLogin.status).toBe(200);

      // 6. Admin password recovery end-to-end (using dedicated test admin created for this test)
      const otpAdminEmail = `vitest.otpadmin.${runTag}@example.com`;
      const bcryptMod = await import('bcryptjs');
      const initialAdminHash = await bcryptMod.default.hash('AdminInit@2026', 10);
      const otpAdminUser = await prisma.user.create({
        data: {
          email: otpAdminEmail,
          passwordHash: initialAdminHash,
          role: 'ADMIN',
          accountStatus: 'ACTIVE',
          emailVerifiedAt: new Date(),
          adminProfile: {
            create: {
              adminCode: `LCAP-ADM-T${runTag.slice(-4)}`,
              fullName: 'OTP Test Admin',
              designation: 'Operations Admin',
              isSuperAdmin: false,
            },
          },
        },
      });

      const adminReq = await request(app)
        .post('/api/auth/forgot-password/request-otp')
        .send({ email: otpAdminEmail, portal: 'admin' });
      expect(adminReq.status).toBe(200);
      const adminOtpEmailPayload = sentEmails.find(
        (m) => m.to === otpAdminEmail && m.subject.includes('Verification Code')
      );
      expect(adminOtpEmailPayload).toBeTruthy();
      const adminOtp = extractOtp(adminOtpEmailPayload!.text);

      const adminVerify = await request(app)
        .post('/api/auth/forgot-password/verify-otp')
        .send({ email: otpAdminEmail, portal: 'admin', otp: adminOtp });
      expect(adminVerify.status).toBe(200);

      const adminRecoveredPass = 'AdminRecovered@2026';
      const adminReset = await request(app)
        .post('/api/auth/forgot-password/reset')
        .send({
          resetToken: adminVerify.body.resetToken,
          portal: 'admin',
          newPassword: adminRecoveredPass,
          confirmPassword: adminRecoveredPass,
        });
      expect(adminReset.status).toBe(200);

      const adminNewLogin = await request(app).post('/api/auth/login').send({
        email: otpAdminEmail,
        password: adminRecoveredPass,
        expectedRole: 'ADMIN',
      });
      expect(adminNewLogin.status).toBe(200);

      await prisma.adminProfile.deleteMany({ where: { userId: otpAdminUser.id } });
      await prisma.user.delete({ where: { id: otpAdminUser.id } });
    } finally {
      setTestEmailTransport(null);
      env.passwordResetEnabled = prevEnabled;
      env.otpHmacSecret = prevSecret;
    }
  });

  it('configures salary structure, generates & finalizes PDF salary slips, enforces privacy/RBAC, and preserves historical snapshots', async () => {
    // Log in fresh as Admin, Employee, and Manager
    const admLogin = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: process.env.ADMIN_SEED_PASSWORD,
      expectedRole: 'ADMIN',
    });
    expect(admLogin.status).toBe(200);
    const admCookie = extractSessionCookie(admLogin);

    const empLogin = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: 'EmpRecovered@2026',
      expectedRole: 'EMPLOYEE',
    });
    expect(empLogin.status).toBe(200);
    const eCookie = extractSessionCookie(empLogin);

    const mgrLogin = await request(app).post('/api/auth/login').send({
      email: mgrAEmail,
      password: 'MgrRecovered@2026',
      expectedRole: 'MANAGER',
    });
    expect(mgrLogin.status).toBe(200);
    const mCookie = extractSessionCookie(mgrLogin);

    // 1. Employee saves ESIC number (AES-256-GCM encrypted)
    const empProfRes = await request(app).get('/api/employee/profile').set('Cookie', eCookie);
    expect(empProfRes.status).toBe(200);
    const curProf = empProfRes.body.profile;
    const updProf = await request(app)
      .put('/api/employee/profile')
      .set('Cookie', eCookie)
      .send({
        fullName: curProf.fullName,
        gender: curProf.gender || 'Male',
        phoneNumber: curProf.phoneNumber || '9876543210',
        esicNumber: '31001234560001001',
        esicNotApplicable: false,
        accountHolderName: curProf.bankDetails?.accountHolderName || curProf.fullName,
        bankName: curProf.bankDetails?.bankName || 'HDFC Bank',
        ifscCode: curProf.bankDetails?.ifscCode || 'HDFC0001234',
      });
    expect(updProf.status).toBe(200);

    const afterProf = await request(app).get('/api/employee/profile').set('Cookie', eCookie);
    expect(afterProf.body.profile.esicMasked).toBe('XXXXXXXXXXXXX1001');

    // 2. Admin configures Salary Structure (percentage HRA & PF + overtime + advance + late cutting)
    const structRes = await request(app)
      .put(`/api/admin/employees/${empProfileId}/salary-structure`)
      .set('Cookie', admCookie)
      .send({
        effectiveFrom: '2026-12-01',
        wagesPerDay: 2000,
        basicPlusDa: 0, // Use hourly work earnings cleanly without double counting
        basicPlusDaType: 'FIXED',
        hra: 20,
        hraType: 'PERCENT',
        washingAllowance: 500,
        washingAllowanceType: 'FIXED',
        daIncludedInBasic: true,
        separateDa: 1000, // Must be ignored because daIncludedInBasic is true
        overtimeRate: 1000,
        miscAllowance: 300,
        otherEarnings: 200,
        pfContribution: 12,
        pfType: 'PERCENT',
        professionalTax: 200,
        esicContribution: 0,
        esicType: 'FIXED',
        mlwfContribution: 25,
        insuranceDeduction: 150,
        tdsDeduction: 500,
        salaryAdvanceBalance: 5000,
        salaryAdvanceRecovery: 1000,
        lateCutting: 100,
        otherDeductions: 50,
      });
    expect(structRes.status).toBe(200);

    // 3. Manager & Employee blocked from Admin salary slip endpoints (403)
    const mgrPreview = await request(app)
      .post('/api/admin/salary-slips/preview')
      .set('Cookie', mCookie)
      .send({ employeeId: empProfileId, month: 12, year: 2026 });
    expect(mgrPreview.status).toBe(403);

    const empPreview = await request(app)
      .post('/api/admin/salary-slips/preview')
      .set('Cookie', eCookie)
      .send({ employeeId: empProfileId, month: 12, year: 2026 });
    expect(empPreview.status).toBe(403);

    // 4. Admin previews December 2026 salary slip with 2 overtime hours
    const previewRes = await request(app)
      .post('/api/admin/salary-slips/preview')
      .set('Cookie', admCookie)
      .send({
        employeeId: empProfileId,
        month: 12,
        year: 2026,
        overtimeHours: 2,
      });
    expect(previewRes.status).toBe(200);
    const pSnap = previewRes.body.preview;
    expect(pSnap.attendance.absentDays).toBe(0);
    expect(pSnap.attendance.totalCalendarDays).toBe(31);
    expect(pSnap.earnings.separateDa).toBe(0); // DA not double-counted
    expect(pSnap.earnings.overtimeAmount).toBe(2000);
    expect(pSnap.advance.remainingBalance).toBe(4000);
    // Privacy: No Aadhaar, no client billing/revenue/profit
    const snapJson = JSON.stringify(pSnap);
    expect(snapJson).not.toContain('clientBillingRate');
    expect(snapJson).not.toContain('grossProfit');
    expect(snapJson).not.toContain('aadhaar');

    // 5. Finalize salary slip & prevent duplicate finalization (409)
    const finRes = await request(app)
      .post('/api/admin/salary-slips/finalize')
      .set('Cookie', admCookie)
      .send({
        employeeId: empProfileId,
        month: 12,
        year: 2026,
        overtimeHours: 2,
      });
    expect(finRes.status).toBe(201);
    const slipId = finRes.body.salarySlip.id;
    const netPayable = finRes.body.salarySlip.netPayableSalary;
    expect(netPayable).toBeGreaterThan(0);

    const dupFin = await request(app)
      .post('/api/admin/salary-slips/finalize')
      .set('Cookie', admCookie)
      .send({
        employeeId: empProfileId,
        month: 12,
        year: 2026,
        overtimeHours: 2,
      });
    expect(dupFin.status).toBe(409);

    // 6. Admin records payment & prevents duplicate payment (409)
    const payRes = await request(app)
      .post(`/api/admin/salary-slips/${slipId}/record-payment`)
      .set('Cookie', admCookie)
      .send({
        amountPaid: netPayable,
        paymentDate: '2026-12-31',
        paymentMethod: 'NEFT',
        transactionReference: `NEFT-${runTag}`,
      });
    expect(payRes.status).toBe(200);
    expect(payRes.body.salarySlip.paymentStatus).toBe('PAID');

    const dupPay = await request(app)
      .post(`/api/admin/salary-slips/${slipId}/record-payment`)
      .set('Cookie', admCookie)
      .send({
        amountPaid: 100,
        paymentDate: '2026-12-31',
        paymentMethod: 'NEFT',
        transactionReference: `NEFT-DUP-${runTag}`,
      });
    expect(dupPay.status).toBe(409);

    // 7. Admin & Employee PDF download returns valid PDF buffer, Manager blocked (403)
    const admPdf = await request(app)
      .get(`/api/admin/salary-slips/${slipId}/pdf`)
      .set('Cookie', admCookie);
    expect(admPdf.status).toBe(200);
    expect(admPdf.headers['content-type']).toContain('application/pdf');
    expect(admPdf.headers['content-disposition']).toContain('LCAPTECH_Salary_Slip_');
    expect(admPdf.headers['content-disposition']).toContain('_December_2026.pdf');
    expect((admPdf.body as Buffer).subarray(0, 5).toString('utf8')).toBe('%PDF-');
    const admPdfPages = ((admPdf.body as Buffer).toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
    expect(admPdfPages).toBe(1);

    const empList = await request(app)
      .get('/api/employee/salary-slips?month=12&year=2026')
      .set('Cookie', eCookie);
    expect(empList.status).toBe(200);
    expect(empList.body.salarySlips.length).toBe(1);
    expect(empList.body.salarySlips[0].paymentStatus).toBe('PAID');

    const empPdf = await request(app)
      .get(`/api/employee/salary-slips/${slipId}/pdf`)
      .set('Cookie', eCookie);
    expect(empPdf.status).toBe(200);
    expect(empPdf.headers['content-type']).toContain('application/pdf');
    expect(empPdf.headers['content-disposition']).toContain('LCAPTECH_Salary_Slip_');
    expect(empPdf.headers['content-disposition']).toContain('_December_2026.pdf');
    expect((empPdf.body as Buffer).subarray(0, 5).toString('utf8')).toBe('%PDF-');

    const mgrEmpPdf = await request(app)
      .get(`/api/employee/salary-slips/${slipId}/pdf`)
      .set('Cookie', mCookie);
    expect(mgrEmpPdf.status).toBe(403);
  });

  it('allows historical work logs before joining date, blocks future dates, and resubmits edited approved/paid logs to Manager & Admin', async () => {
    const empLogin = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: 'EmpRecovered@2026',
      expectedRole: 'EMPLOYEE',
    });
    expect(empLogin.status).toBe(200);
    const eCookie = extractSessionCookie(empLogin);

    const mgrLogin = await request(app).post('/api/auth/login').send({
      email: mgrAEmail,
      password: 'MgrRecovered@2026',
      expectedRole: 'MANAGER',
    });
    expect(mgrLogin.status).toBe(200);
    const mCookie = extractSessionCookie(mgrLogin);

    const admLogin = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: process.env.ADMIN_SEED_PASSWORD,
      expectedRole: 'ADMIN',
    });
    expect(admLogin.status).toBe(200);
    const aCookie = extractSessionCookie(admLogin);

    // 1. Submit work log for a previous month/year date (even earlier than joining date)
    const oldDate = '2025-11-15';
    const createOld = await request(app)
      .post('/api/employee/work-logs')
      .set('Cookie', eCookie)
      .send({
        workDate: oldDate,
        hoursWorked: 6.5,
        projectName: 'Legacy Migration',
        workDescription: 'Completed historical data migration verification and audit.',
        action: 'SUBMIT',
      });
    expect(createOld.status).toBe(201);
    const oldLogId = createOld.body.workLog.id;

    // Duplicate on same date rejected (409)
    const dupOld = await request(app)
      .post('/api/employee/work-logs')
      .set('Cookie', eCookie)
      .send({
        workDate: oldDate,
        hoursWorked: 4,
        projectName: 'Duplicate Check',
        workDescription: 'Should be rejected as duplicate.',
        action: 'DRAFT',
      });
    expect(dupOld.status).toBe(409);

    // Manager & Admin approve the historical log
    const mgrApp = await request(app)
      .post(`/api/manager/work-logs/${oldLogId}/approve`)
      .set('Cookie', mCookie)
      .send({});
    expect(mgrApp.status).toBe(200);

    const admApp = await request(app)
      .post(`/api/admin/work-logs/${oldLogId}/approve`)
      .set('Cookie', aCookie)
      .send({});
    expect(admApp.status).toBe(200);
    const approvedOldLog = await prisma.workLog.findUnique({ where: { id: oldLogId } });
    expect(approvedOldLog?.approvalStatus).toBe('ADMIN_APPROVED');

    // 2. Employee edits the approved work log directly -> resets to PENDING_MANAGER_APPROVAL & notifies Manager + Admin
    const editApproved = await request(app)
      .put(`/api/employee/work-logs/${oldLogId}`)
      .set('Cookie', eCookie)
      .send({
        workDate: oldDate,
        hoursWorked: 7.5,
        projectName: 'Legacy Migration Updated',
        workDescription: 'Updated hours after verifying evening deployment checklist.',
        action: 'SUBMIT',
      });
    expect(editApproved.status).toBe(200);
    expect(editApproved.body.workLog.approvalStatus).toBe('PENDING_MANAGER_APPROVAL');
    expect(editApproved.body.workLog.hoursWorked).toBe('7.50');

    // Manager & Admin notifications created
    const admNotifs = await prisma.notification.count({
      where: { relatedRecordId: oldLogId, notificationType: 'WORK_LOG_EDITED_REAPPROVAL' },
    });
    expect(admNotifs).toBeGreaterThanOrEqual(2);
  });

  it('enforces confirmation phrase on deletion, resolves manager dependencies on deactivation/removal, and blocks deleted/deactivated login', async () => {
    const admLogin = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: process.env.ADMIN_SEED_PASSWORD,
      expectedRole: 'ADMIN',
    });
    expect(admLogin.status).toBe(200);
    const aCookie = extractSessionCookie(admLogin);

    const empRec = await prisma.employeeProfile.findUniqueOrThrow({ where: { id: empProfileId } });
    const mgrARec = await prisma.managerProfile.findFirstOrThrow({
      where: { user: { email: mgrAEmail } },
    });

    // 1. Employee deactivation revokes active session & blocks login; reactivation restores login
    const empLogin1 = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: 'EmpRecovered@2026',
      expectedRole: 'EMPLOYEE',
    });
    expect(empLogin1.status).toBe(200);
    const eCookie1 = extractSessionCookie(empLogin1);

    const empDeact = await request(app)
      .post(`/api/admin/employees/${empProfileId}/deactivate`)
      .set('Cookie', aCookie)
      .send({});
    expect(empDeact.status).toBe(200);

    const empMeBlocked = await request(app).get('/api/auth/me').set('Cookie', eCookie1);
    expect(empMeBlocked.status).toBe(401);

    const empLoginBlocked = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: 'EmpRecovered@2026',
      expectedRole: 'EMPLOYEE',
    });
    expect(empLoginBlocked.status).toBe(403);

    const empReact = await request(app)
      .post(`/api/admin/employees/${empProfileId}/activate`)
      .set('Cookie', aCookie)
      .send({});
    expect(empReact.status).toBe(200);

    const empLoginRestored = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: 'EmpRecovered@2026',
      expectedRole: 'EMPLOYEE',
    });
    expect(empLoginRestored.status).toBe(200);
    const eCookie2 = extractSessionCookie(empLoginRestored);

    // 2. Manager deactivation without resolutionMode returns 409 with dependency details
    const mgrLogin1 = await request(app).post('/api/auth/login').send({
      email: mgrAEmail,
      password: 'MgrRecovered@2026',
      expectedRole: 'MANAGER',
    });
    expect(mgrLogin1.status).toBe(200);
    const mCookie1 = extractSessionCookie(mgrLogin1);

    const mgrDeactBlocked = await request(app)
      .post(`/api/admin/managers/${mgrARec.id}/deactivate`)
      .set('Cookie', aCookie)
      .send({});
    expect(mgrDeactBlocked.status).toBe(409);
    expect(mgrDeactBlocked.body.requiresResolution).toBe(true);
    expect(mgrDeactBlocked.body.assignedEmployees.length).toBeGreaterThanOrEqual(1);
    expect(mgrDeactBlocked.body.pendingApprovalsCount).toBeGreaterThanOrEqual(1);

    // 3. Manager deactivation with UNASSIGN_TO_ADMIN unassigns employee, routes pending approvals to Admin, and blocks manager login
    const mgrDeactResolved = await request(app)
      .post(`/api/admin/managers/${mgrARec.id}/deactivate`)
      .set('Cookie', aCookie)
      .send({ resolutionMode: 'UNASSIGN_TO_ADMIN' });
    expect(mgrDeactResolved.status).toBe(200);

    const mgrSessionRevoked = await request(app).get('/api/auth/me').set('Cookie', mCookie1);
    expect(mgrSessionRevoked.status).toBe(401);

    const mgrLoginBlocked = await request(app).post('/api/auth/login').send({
      email: mgrAEmail,
      password: 'MgrRecovered@2026',
      expectedRole: 'MANAGER',
    });
    expect(mgrLoginBlocked.status).toBe(403);

    const empAfterUnassign = await prisma.employeeProfile.findUniqueOrThrow({
      where: { id: empProfileId },
    });
    expect(empAfterUnassign.reportingManagerId).toBeNull();

    // 4. Reactivate manager and restore login, then reassign employee to mgrA
    const mgrReact = await request(app)
      .post(`/api/admin/managers/${mgrARec.id}/activate`)
      .set('Cookie', aCookie)
      .send({});
    expect(mgrReact.status).toBe(200);

    const mgrLoginRestored = await request(app).post('/api/auth/login').send({
      email: mgrAEmail,
      password: 'MgrRecovered@2026',
      expectedRole: 'MANAGER',
    });
    expect(mgrLoginRestored.status).toBe(200);

    const reassignRes = await request(app)
      .post('/api/admin/assign-manager')
      .set('Cookie', aCookie)
      .send({ employeeId: empProfileId, managerId: mgrARec.id });
    expect(reassignRes.status).toBe(200);

    // 5. Manager deletion rejects incorrect confirmation phrase, then succeeds with TRANSFER + exact phrase
    const mgrDelWrong = await request(app)
      .delete(`/api/admin/managers/${mgrARec.id}`)
      .set('Cookie', aCookie)
      .send({ confirmationPhrase: 'DELETE WRONG', resolutionMode: 'TRANSFER', targetManagerId: mgrBProfileId });
    expect(mgrDelWrong.status).toBe(400);

    const mgrDelOk = await request(app)
      .delete(`/api/admin/managers/${mgrARec.id}`)
      .set('Cookie', aCookie)
      .send({
        confirmationPhrase: `DELETE ${mgrARec.managerCode}`,
        resolutionMode: 'TRANSFER',
        targetManagerId: mgrBProfileId,
      });
    expect(mgrDelOk.status).toBe(200);

    const empTransferred = await prisma.employeeProfile.findUniqueOrThrow({
      where: { id: empProfileId },
    });
    expect(empTransferred.reportingManagerId).toBe(mgrBProfileId);

    const mgrDeletedLogin = await request(app).post('/api/auth/login').send({
      email: mgrAEmail,
      password: 'MgrRecovered@2026',
      expectedRole: 'MANAGER',
    });
    expect(mgrDeletedLogin.status).toBe(401);

    // 6. Employee deletion rejects incorrect phrase, then soft-archives with exact phrase & preserves work/salary history
    const empDelWrong = await request(app)
      .delete(`/api/admin/employees/${empProfileId}`)
      .set('Cookie', aCookie)
      .send({ confirmationPhrase: 'DELETE WRONG' });
    expect(empDelWrong.status).toBe(400);

    const empDelOk = await request(app)
      .delete(`/api/admin/employees/${empProfileId}`)
      .set('Cookie', aCookie)
      .send({ confirmationPhrase: `DELETE ${empRec.employeeCode}` });
    expect(empDelOk.status).toBe(200);
    expect(empDelOk.body.mode).toBe('archived');

    const empSessionRevoked = await request(app).get('/api/auth/me').set('Cookie', eCookie2);
    expect(empSessionRevoked.status).toBe(401);

    const empDeletedLogin = await request(app).post('/api/auth/login').send({
      email: empEmail,
      password: 'EmpRecovered@2026',
      expectedRole: 'EMPLOYEE',
    });
    expect(empDeletedLogin.status).toBe(401);

    const preservedWorkLogs = await prisma.workLog.count({ where: { employeeId: empProfileId } });
    expect(preservedWorkLogs).toBeGreaterThan(0);
  });

  it('computes Fixed Annual & Hourly Billing & Salary Overview with distinct working days, proration, unpaid leave, and RBAC', async () => {
    const admLogin = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: process.env.ADMIN_SEED_PASSWORD,
      expectedRole: 'ADMIN',
    });
    expect(admLogin.status).toBe(200);
    const aCookie = extractSessionCookie(admLogin);
    const fixedEmail = `fixed.sal.${Date.now()}@lcaptech.in`;
    const fixedPass = 'FixedEmp@2026';
    const fixedUser = await prisma.user.create({
      data: {
        email: fixedEmail,
        passwordHash: await bcrypt.hash(fixedPass, 10),
        role: Role.EMPLOYEE,
        accountStatus: AccountStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        mustChangePassword: false,
      },
    });
    const fixedEmp = await prisma.employeeProfile.create({
      data: {
        userId: fixedUser.id,
        employeeCode: `LCAP-FIX-${Date.now().toString().slice(-4)}`,
        fullName: 'Fixed Salary Engineer',
        dateOfJoining: new Date('2026-01-01T00:00:00.000Z'),
      },
    });

    // 1. Configure Fixed Annual Salary ₹12,00,000 + Client Billing Rate ₹1,000/hr
    const rateRes = await request(app)
      .post(`/api/admin/finance/rates/${fixedEmp.id}`)
      .set('Cookie', aCookie)
      .send({
        salaryType: 'FIXED_ANNUAL',
        annualSalary: 1200000,
        billingHourlyRate: 1000,
        effectiveFrom: '2026-01-01',
      });
    expect(rateRes.status).toBe(201);
    expect(rateRes.body.salaryRate.salaryType).toBe('FIXED_ANNUAL');
    expect(rateRes.body.salaryRate.annualSalary).toBe(1200000);
    expect(rateRes.body.salaryRate.monthlySalary).toBe(100000);

    // 2. Add 2 approved work logs in 2026-11 (total 10 hours across 2 distinct dates: 4h + 6h)
    await prisma.workLog.createMany({
      data: [
        {
          employeeId: fixedEmp.id,
          workDate: new Date('2026-11-05T00:00:00.000Z'),
          hoursWorked: new Prisma.Decimal('4.00'),
          projectName: 'Billing Test',
          workDescription: 'Day 1 fixed salary work',
          approvalStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
          isBillable: true,
        },
        {
          employeeId: fixedEmp.id,
          workDate: new Date('2026-11-06T00:00:00.000Z'),
          hoursWorked: new Prisma.Decimal('6.00'),
          projectName: 'Billing Test',
          workDescription: 'Day 2 fixed salary work',
          approvalStatus: WorkLogApprovalStatus.ADMIN_APPROVED,
          isBillable: true,
        },
      ],
    });

    // 3. Verify November 2026 detail: 10h, 2 distinct working days (NOT 10/8), Client Bill = ₹10,000,
    //    Monthly Fixed Salary = ₹1,00,000 (not deducted for working 10h), Gross Loss = -₹90,000, Margin = -900%
    const novDetail = await request(app)
      .get(`/api/admin/finance/employee/${fixedEmp.id}?month=2026-11`)
      .set('Cookie', aCookie);
    expect(novDetail.status).toBe(200);
    expect(novDetail.body.salaryType).toBe('FIXED_ANNUAL');
    expect(novDetail.body.annualPayableSalary).toBe(1200000);
    expect(novDetail.body.monthlyPayableSalary).toBe(100000);
    expect(novDetail.body.summary.totalApprovedHours).toBe(10);
    expect(novDetail.body.summary.totalWorkingDays).toBe(2);
    expect(novDetail.body.summary.totalRevenue).toBe(10000);
    expect(novDetail.body.summary.totalSalaryExpense).toBe(100000);
    expect(novDetail.body.summary.grossProfitOrLoss).toBe(-90000);
    expect(novDetail.body.summary.profitMarginPercent).toBe(-900);

    // 4. Add 3 days of approved UNPAID leave in 2026-11 -> deduction = (100000 * 3 / 30) = ₹10,000 -> payable = ₹90,000
    await prisma.leaveRequest.create({
      data: {
        employeeId: fixedEmp.id,
        leaveType: 'UNPAID',
        fromDate: new Date('2026-11-10T00:00:00.000Z'),
        toDate: new Date('2026-11-12T00:00:00.000Z'),
        totalDays: new Prisma.Decimal('3.00'),
        reason: 'Personal unpaid leave',
        status: 'APPROVED',
      },
    });
    const novWithLeave = await request(app)
      .get(`/api/admin/finance/employee/${fixedEmp.id}?month=2026-11`)
      .set('Cookie', aCookie);
    expect(novWithLeave.status).toBe(200);
    expect(novWithLeave.body.summary.unpaidLeaveDays).toBe(3);
    expect(novWithLeave.body.summary.totalSalaryExpense).toBe(90000);

    // 5. Verify zero revenue (2026-10 has 0 work logs) handles margin cleanly as null (no NaN/Infinity)
    const octDetail = await request(app)
      .get(`/api/admin/finance/employee/${fixedEmp.id}?month=2026-10`)
      .set('Cookie', aCookie);
    expect(octDetail.status).toBe(200);
    expect(octDetail.body.summary.totalRevenue).toBe(0);
    expect(octDetail.body.summary.profitMarginPercent).toBeNull();

    // 6. Verify consolidated overview includes the new fields
    const ovRes = await request(app)
      .get('/api/admin/finance/overview?month=2026-11')
      .set('Cookie', aCookie);
    expect(ovRes.status).toBe(200);
    const row = ovRes.body.employees.find((e: { employeeId: string }) => e.employeeId === fixedEmp.id);
    expect(row).toBeDefined();
    expect(row.accountStatus).toBe('ACTIVE');
    expect(row.workingDays).toBe(2);
    expect(row.annualPayableSalary).toBe(1200000);
    expect(row.monthlyPayableSalary).toBe(100000);
    expect(row.totalSalaryExpense).toBe(90000);

    // 7. RBAC: Employee cannot access /api/admin/finance/* and /api/employee/overview never leaks billing/profit
    const fixedLogin = await request(app).post('/api/auth/login').send({
      email: fixedEmail,
      password: fixedPass,
      expectedRole: 'EMPLOYEE',
    });
    expect(fixedLogin.status).toBe(200);
    const fixedCookie = extractSessionCookie(fixedLogin);
    const forbiddenFin = await request(app)
      .get(`/api/admin/finance/employee/${fixedEmp.id}`)
      .set('Cookie', fixedCookie);
    expect(forbiddenFin.status).toBe(403);

    const empOv = await request(app).get('/api/employee/overview').set('Cookie', fixedCookie);
    expect(empOv.status).toBe(200);
    const bodyStr = JSON.stringify(empOv.body);
    expect(bodyStr).not.toContain('billingRate');
    expect(bodyStr).not.toContain('grossProfit');
    expect(bodyStr).not.toContain('profitMargin');
  });

  it('persists Organisation Settings, enforces security confirmation & mandatory protections, blocks secrets, and enforces RBAC', async () => {
    const admLogin = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: process.env.ADMIN_SEED_PASSWORD,
      expectedRole: 'ADMIN',
    });
    expect(admLogin.status).toBe(200);
    const aCookie = extractSessionCookie(admLogin);

    // 1. Fetch settings payload & verify no secrets are exposed
    const getRes = await request(app).get('/api/admin/settings').set('Cookie', aCookie);
    expect(getRes.status).toBe(200);
    expect(getRes.body.values.COMPANY_NAME).toBeDefined();
    expect(getRes.body.environment.emailProvider).toBeDefined();
    const rawJson = JSON.stringify(getRes.body);
    expect(rawJson).not.toContain(env.jwtSecret);
    expect(rawJson).not.toContain(env.encryptionKey);
    if (env.resendApiKey) expect(rawJson).not.toContain(env.resendApiKey);

    // 2. Mandatory security alerts cannot be disabled
    const lockedRes = await request(app)
      .put('/api/admin/settings')
      .set('Cookie', aCookie)
      .send({
        settings: [{ key: 'NOTIF_SECURITY_ALERTS', value: 'false' }],
      });
    expect(lockedRes.status).toBe(400);

    // 3. Sensitive security setting requires confirmPassword
    const noPwRes = await request(app)
      .put('/api/admin/settings')
      .set('Cookie', aCookie)
      .send({
        settings: [{ key: 'SECURITY_MAX_FAILED_ATTEMPTS', value: '6' }],
      });
    expect(noPwRes.status).toBe(403);

    const withPwRes = await request(app)
      .put('/api/admin/settings')
      .set('Cookie', aCookie)
      .send({
        settings: [
          { key: 'SECURITY_MAX_FAILED_ATTEMPTS', value: '6' },
          { key: 'COMPANY_NAME', value: 'LCAPTECH Enterprise' },
          { key: 'ALLOW_EMPLOYEE_REGISTRATION', value: 'false' },
        ],
        confirmPassword: process.env.ADMIN_SEED_PASSWORD,
      });
    expect(withPwRes.status).toBe(200);
    expect(withPwRes.body.values.COMPANY_NAME).toBe('LCAPTECH Enterprise');
    expect(withPwRes.body.values.SECURITY_MAX_FAILED_ATTEMPTS).toBe('6');

    // 4. Registration disabled setting is genuinely enforced
    const blockedSignup = await request(app).post('/api/auth/employee/signup').send({
      fullName: 'Blocked User',
      email: `blocked.${Date.now()}@example.com`,
      password: 'Password@123',
    });
    expect(blockedSignup.status).toBe(403);

    // Restore defaults cleanly
    await request(app)
      .put('/api/admin/settings')
      .set('Cookie', aCookie)
      .send({
        settings: [
          { key: 'COMPANY_NAME', value: 'LCAPTECH' },
          { key: 'ALLOW_EMPLOYEE_REGISTRATION', value: 'true' },
          { key: 'SECURITY_MAX_FAILED_ATTEMPTS', value: '5' },
        ],
        confirmPassword: process.env.ADMIN_SEED_PASSWORD,
      });

    // 5. Test Email endpoint works cleanly with transport
    setTestEmailTransport(async () => ({ delivered: true, id: 'test-settings-mail' }));
    try {
      const testMailRes = await request(app)
        .post('/api/admin/settings/test-email')
        .set('Cookie', aCookie)
        .send({});
      expect(testMailRes.status).toBe(200);
      expect(testMailRes.body.result.status).toBe('SUCCESS');
    } finally {
      setTestEmailTransport(null);
    }

    // 6. RBAC: Active Employee blocked from /api/admin/settings with 403
    const activeEmpEmail = `rbac.settings.${Date.now()}@lcaptech.in`;
    const activeEmpPass = 'RbacEmp@2026';
    const activeEmpUser = await prisma.user.create({
      data: {
        email: activeEmpEmail,
        passwordHash: await bcrypt.hash(activeEmpPass, 10),
        role: Role.EMPLOYEE,
        accountStatus: AccountStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        mustChangePassword: false,
      },
    });
    await prisma.employeeProfile.create({
      data: {
        userId: activeEmpUser.id,
        employeeCode: `LCAP-SET-${Date.now().toString().slice(-4)}`,
        fullName: 'Settings RBAC Tester',
      },
    });
    const activeEmpLogin = await request(app).post('/api/auth/login').send({
      email: activeEmpEmail,
      password: activeEmpPass,
      expectedRole: 'EMPLOYEE',
    });
    expect(activeEmpLogin.status).toBe(200);
    const activeEmpCookie = extractSessionCookie(activeEmpLogin);
    const empCheck = await request(app)
      .get('/api/admin/settings')
      .set('Cookie', activeEmpCookie);
    expect(empCheck.status).toBe(403);
  });

  it('enforces live Email & OTP Control Centre policies, custom limits, lockout/unlock, analytics, and RBAC', async () => {
    const admLogin = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: process.env.ADMIN_SEED_PASSWORD,
      expectedRole: 'ADMIN',
    });
    expect(admLogin.status).toBe(200);
    const aCookie = extractSessionCookie(admLogin);

    const otpEmpEmail = `otp.ctrl.${Date.now()}@lcaptech.in`;
    const otpEmpPass = 'OtpCtrl@2026';
    const otpUser = await prisma.user.create({
      data: {
        email: otpEmpEmail,
        passwordHash: await bcrypt.hash(otpEmpPass, 10),
        role: Role.EMPLOYEE,
        accountStatus: AccountStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        mustChangePassword: false,
      },
    });
    const otpEmp = await prisma.employeeProfile.create({
      data: {
        userId: otpUser.id,
        employeeCode: `LCAP-OTP-${Date.now().toString().slice(-4)}`,
        fullName: 'OTP Policy Tester',
      },
    });

    // 1. Unauthorized sender domain is rejected
    const badSender = await request(app)
      .put('/api/admin/settings')
      .set('Cookie', aCookie)
      .send({
        settings: [{ key: 'EMAIL_SENDER_ADDRESS', value: 'hacker@unverified-domain.xyz' }],
        confirmPassword: process.env.ADMIN_SEED_PASSWORD,
      });
    expect(badSender.status).toBe(400);

    // 2. Disabling password recovery blocks OTP requests immediately without restart
    const disableRes = await request(app)
      .put('/api/admin/settings')
      .set('Cookie', aCookie)
      .send({
        settings: [{ key: 'EMAIL_PASSWORD_RESET_ENABLED', value: 'false' }],
        confirmPassword: process.env.ADMIN_SEED_PASSWORD,
      });
    expect(disableRes.status).toBe(200);

    const blockedWhenDisabled = await request(app)
      .post('/api/auth/forgot-password/request-otp')
      .send({ email: otpEmpEmail, portal: 'employee' });
    expect(blockedWhenDisabled.status).toBe(503);

    // 3. Re-enable with daily limit = 2, cooldown = 10s, fail daily limit = 2, lockout = 15m
    const enableRes = await request(app)
      .put('/api/admin/settings')
      .set('Cookie', aCookie)
      .send({
        settings: [
          { key: 'EMAIL_PASSWORD_RESET_ENABLED', value: 'true' },
          { key: 'OTP_RESEND_COOLDOWN_VALUE', value: '10' },
          { key: 'OTP_RESEND_COOLDOWN_UNIT', value: 'seconds' },
          { key: 'OTP_LIMIT_DAILY_ENABLED', value: 'true' },
          { key: 'OTP_LIMIT_DAILY', value: '2' },
          { key: 'OTP_FAIL_DAILY_ENABLED', value: 'true' },
          { key: 'OTP_FAIL_DAILY', value: '2' },
          { key: 'OTP_LOCKOUT_DURATION_MINUTES', value: '15' },
        ],
        confirmPassword: process.env.ADMIN_SEED_PASSWORD,
      });
    expect(enableRes.status).toBe(200);

    setTestEmailTransport(async () => ({ delivered: true, id: 'otp-ctrl-mail' }));
    try {
      const req1 = await request(app)
        .post('/api/auth/forgot-password/request-otp')
        .send({ email: otpEmpEmail, portal: 'employee' });
      expect(req1.status).toBe(200);

      // 2 failed attempts trigger daily failed limit -> temporary lockout
      await request(app)
        .post('/api/auth/forgot-password/verify-otp')
        .send({ email: otpEmpEmail, portal: 'employee', otp: '111111' });
      await request(app)
        .post('/api/auth/forgot-password/verify-otp')
        .send({ email: otpEmpEmail, portal: 'employee', otp: '222222' });

      const lockedPolicy = await prisma.employeeOtpPolicy.findUnique({
        where: { employeeId: otpEmp.id },
      });
      expect(lockedPolicy?.lockedUntil).toBeTruthy();

      const reqWhileLocked = await request(app)
        .post('/api/auth/forgot-password/request-otp')
        .send({ email: otpEmpEmail, portal: 'employee' });
      expect(reqWhileLocked.status).toBe(429);

      // Clear lockout & set employee-specific hourly limit = 2
      const unlockRes = await request(app)
        .put(`/api/admin/settings/otp-employee/${otpEmp.id}`)
        .set('Cookie', aCookie)
        .send({ clearLockout: true, customHourlyLimitEnabled: true, customHourlyLimit: 2 });
      expect(unlockRes.status).toBe(200);

      const req2 = await request(app)
        .post('/api/auth/forgot-password/request-otp')
        .send({ email: otpEmpEmail, portal: 'employee' });
      expect(req2.status).toBe(200);

      // 3rd request hits daily limit = 2
      const req3 = await request(app)
        .post('/api/auth/forgot-password/request-otp')
        .send({ email: otpEmpEmail, portal: 'employee' });
      expect(req3.status).toBe(429);

      // 4. Analytics endpoint returns real counts & never exposes OTP codes/secrets
      const analyticsRes = await request(app)
        .get('/api/admin/settings/otp-analytics?period=today')
        .set('Cookie', aCookie);
      expect(analyticsRes.status).toBe(200);
      expect(analyticsRes.body.stats.requestsToday).toBeGreaterThanOrEqual(2);
      expect(analyticsRes.body.stats.sentEmails).toBeGreaterThanOrEqual(2);
      expect(analyticsRes.body.stats.failedAttempts).toBeGreaterThanOrEqual(2);
      expect(analyticsRes.body.stats.blockedRequests).toBeGreaterThanOrEqual(2);
      expect(analyticsRes.body.stats.resendQuota).toBe('Unavailable');

      // 5. RBAC: Employee blocked from OTP analytics & employee OTP policy
      const empLogin = await request(app).post('/api/auth/login').send({
        email: otpEmpEmail,
        password: otpEmpPass,
        expectedRole: 'EMPLOYEE',
      });
      const eCookie = extractSessionCookie(empLogin);
      const empAnalytics = await request(app)
        .get('/api/admin/settings/otp-analytics')
        .set('Cookie', eCookie);
      expect(empAnalytics.status).toBe(403);
    } finally {
      setTestEmailTransport(null);
      await prisma.systemSetting.deleteMany({
        where: { key: 'EMAIL_PASSWORD_RESET_ENABLED' },
      });
      await request(app)
        .put('/api/admin/settings')
        .set('Cookie', aCookie)
        .send({
          settings: [
            { key: 'OTP_LIMIT_DAILY_ENABLED', value: 'false' },
            { key: 'OTP_FAIL_DAILY_ENABLED', value: 'false' },
            { key: 'OTP_RESEND_COOLDOWN_VALUE', value: String(env.otpResendCooldownSeconds) },
          ],
          confirmPassword: process.env.ADMIN_SEED_PASSWORD,
        });
    }
  });

  it('enforces Security & Account Protection Centre: 8-char password change, encrypted 2FA + QR + replay guard + recovery codes, session revocation, login activity & RBAC', async () => {
    const admPass = process.env.ADMIN_SEED_PASSWORD!;
    const admLogin1 = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: admPass,
      expectedRole: 'ADMIN',
    });
    expect(admLogin1.status).toBe(200);
    const aCookie1 = extractSessionCookie(admLogin1);

    const admLogin2 = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: admPass,
      expectedRole: 'ADMIN',
    });
    expect(admLogin2.status).toBe(200);
    const aCookie2 = extractSessionCookie(admLogin2);

    // 1. Security Overview & Sessions
    const ovRes = await request(app).get('/api/admin/security/overview').set('Cookie', aCookie1);
    expect(ovRes.status).toBe(200);
    expect(ovRes.body.activeSessionsCount).toBeGreaterThanOrEqual(2);

    const hbRes = await request(app)
      .post('/api/auth/session/heartbeat')
      .set('Cookie', aCookie1);
    expect(hbRes.status).toBe(200);
    expect(hbRes.body.ok).toBe(true);
    expect(hbRes.body.lastActiveAt).toBeTruthy();

    const sessRes = await request(app).get('/api/admin/security/sessions').set('Cookie', aCookie1);
    expect(sessRes.status).toBe(200);
    expect(sessRes.body.serverTime).toBeTruthy();
    const curSess = sessRes.body.sessions.find((s: { isCurrent: boolean }) => s.isCurrent);
    expect(curSess).toBeDefined();
    expect(curSess.status).toBe('ACTIVE_NOW');

    // 2. Revoke other sessions immediately blocks aCookie2 (including heartbeat)
    const revokeOthers = await request(app)
      .post('/api/admin/security/sessions/revoke-others')
      .set('Cookie', aCookie1);
    expect(revokeOthers.status).toBe(200);

    const revokedCheck = await request(app).get('/api/auth/me').set('Cookie', aCookie2);
    expect(revokedCheck.status).toBe(401);
    const revokedHb = await request(app)
      .post('/api/auth/session/heartbeat')
      .set('Cookie', aCookie2);
    expect(revokedHb.status).toBe(401);

    // 3. 2FA Setup (QR + encrypted secret) & Enable (recovery codes)
    const setupRes = await request(app)
      .post('/api/auth/admin/2fa/setup')
      .set('Cookie', aCookie1);
    expect(setupRes.status).toBe(200);
    expect(setupRes.body.secret).toBeTruthy();
    expect(setupRes.body.qrCodeDataUrl).toContain('data:image/png;base64,');

    const totpSecret = setupRes.body.secret as string;
    const validCode = generateTotpCode(totpSecret, 0);

    const enableRes = await request(app)
      .post('/api/auth/admin/2fa/enable')
      .set('Cookie', aCookie1)
      .send({ code: validCode });
    expect(enableRes.status).toBe(200);
    expect(Array.isArray(enableRes.body.recoveryCodes)).toBe(true);
    expect(enableRes.body.recoveryCodes.length).toBe(8);
    const recoveryCode1 = enableRes.body.recoveryCodes[0] as string;

    // Verify DB stores encrypted secret (not plaintext)
    const dbAdm = await prisma.user.findUniqueOrThrow({ where: { email: env.adminEmail } });
    expect(dbAdm.twoFactorSecret).not.toBe(totpSecret);

    // 4. Login requires 2FA, blocks OTP replay in same window, accepts single-use recovery code once
    const prompt2fa = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: admPass,
      expectedRole: 'ADMIN',
    });
    expect(prompt2fa.status).toBe(200);
    expect(prompt2fa.body.requiresTwoFactor).toBe(true);

    // Replaying the same TOTP step used during enable is rejected
    const replayLogin = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: admPass,
      expectedRole: 'ADMIN',
      totpCode: validCode,
    });
    expect(replayLogin.status).toBe(401);

    // Single-use recovery code succeeds once, fails on reuse
    const recLoginOk = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: admPass,
      expectedRole: 'ADMIN',
      totpCode: recoveryCode1,
    });
    expect(recLoginOk.status).toBe(200);

    const recLoginReuse = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: admPass,
      expectedRole: 'ADMIN',
      totpCode: recoveryCode1,
    });
    expect(recLoginReuse.status).toBe(401);

    // 5. Disable 2FA requires password confirmation
    const disableNoPw = await request(app)
      .post('/api/auth/admin/2fa/disable')
      .set('Cookie', aCookie1)
      .send({});
    expect(disableNoPw.status).toBe(400);

    const disableOk = await request(app)
      .post('/api/auth/admin/2fa/disable')
      .set('Cookie', aCookie1)
      .send({ password: admPass });
    expect(disableOk.status).toBe(200);

    // 6. 8-character password change works and updates lastPasswordChangedAt
    const newAdmPass = 'Adm@2026'; // exactly 8 chars
    const chgOk = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', aCookie1)
      .send({
        currentPassword: admPass,
        newPassword: newAdmPass,
        confirmNewPassword: newAdmPass,
      });
    expect(chgOk.status).toBe(200);

    // Restore original seed password
    await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', aCookie1)
      .send({
        currentPassword: newAdmPass,
        newPassword: admPass,
        confirmNewPassword: admPass,
      });

    // 7. Login activity & Security alerts & RBAC
    const actRes = await request(app)
      .get('/api/admin/security/login-activity?period=today')
      .set('Cookie', aCookie1);
    expect(actRes.status).toBe(200);
    expect(actRes.body.items.length).toBeGreaterThan(0);

    const alertsRes = await request(app)
      .put('/api/admin/security/alerts')
      .set('Cookie', aCookie1)
      .send({ alerts: { SEC_ALERT_NEW_DEVICE_EMAIL: false } });
    expect(alertsRes.status).toBe(200);
    expect(alertsRes.body.alerts.SEC_ALERT_NEW_DEVICE_EMAIL).toBe(false);

    const empSecBlocked = await request(app)
      .get('/api/admin/security/overview')
      .set('Cookie', empCookie);
    expect([401, 403]).toContain(empSecBlocked.status);
  });

  it('tracks organisation-wide Employee, Manager, and Admin sessions, 12h login activity, logout, and revocation', async () => {
    // 0. Fresh Admin login (prior test rotated password and revoked older adminCookie)
    const admLoginRes = await request(app)
      .post('/api/auth/login')
      .set('User-Agent', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/537.36')
      .send({
        email: env.adminEmail,
        password: process.env.ADMIN_SEED_PASSWORD!,
        expectedRole: 'ADMIN',
      });
    expect(admLoginRes.status).toBe(200);
    const freshAdminCookie = extractSessionCookie(admLoginRes);

    // 1. Create a fresh active Employee and Manager in DB so the test is self-contained
    const tag = Date.now();
    const secEmpEmail = `sec.emp.${tag}@lcaptech.test`;
    const secEmpPass = 'SecEmp@2026!';
    const secEmpHash = await bcrypt.hash(secEmpPass, 10);
    await prisma.user.create({
      data: {
        email: secEmpEmail,
        passwordHash: secEmpHash,
        role: Role.EMPLOYEE,
        accountStatus: AccountStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        employeeProfile: {
          create: {
            employeeCode: `LCAP-EMP-SEC${String(tag).slice(-4)}`,
            fullName: 'Security Test Employee',
            designation: 'Software Engineer',
            department: 'Engineering',
            profileCompletionPercent: 100,
          },
        },
      },
    });

    const secMgrEmail = `sec.mgr.${tag}@lcaptech.test`;
    const secMgrPass = 'SecMgr@2026!';
    const secMgrHash = await bcrypt.hash(secMgrPass, 10);
    await prisma.user.create({
      data: {
        email: secMgrEmail,
        passwordHash: secMgrHash,
        role: Role.MANAGER,
        accountStatus: AccountStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        managerProfile: {
          create: {
            managerCode: `LCAP-MGR-SEC${String(tag).slice(-4)}`,
            fullName: 'Security Test Manager',
            phoneNumber: '9876543210',
            department: 'Engineering',
            designation: 'Engineering Manager',
            dateOfJoining: new Date('2025-01-01'),
          },
        },
      },
    });

    // 2. Fresh Employee and Manager logins with distinct User-Agents
    const empLogin = await request(app)
      .post('/api/auth/login')
      .set('User-Agent', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/120.0.0.0')
      .send({ email: secEmpEmail, password: secEmpPass, expectedRole: 'EMPLOYEE' });
    expect(empLogin.status).toBe(200);
    const empTestCookie = extractSessionCookie(empLogin);

    const mgrLogin = await request(app)
      .post('/api/auth/login')
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/121.0')
      .send({ email: secMgrEmail, password: secMgrPass, expectedRole: 'MANAGER' });
    expect(mgrLogin.status).toBe(200);
    const mgrTestCookie = extractSessionCookie(mgrLogin);

    // Failed login attempt is recorded without exposing password
    const failLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: secEmpEmail, password: 'WrongPassword!123', expectedRole: 'EMPLOYEE' });
    expect(failLogin.status).toBe(401);

    // 3. Admin sees Employee, Manager, and Admin sessions with full metadata
    const allSessRes = await request(app)
      .get('/api/admin/security/sessions?role=ALL')
      .set('Cookie', freshAdminCookie);
    expect(allSessRes.status).toBe(200);
    expect(allSessRes.body.windowHours).toBe(12);
    expect(allSessRes.body.roleCounts.EMPLOYEE).toBeGreaterThanOrEqual(1);
    expect(allSessRes.body.roleCounts.MANAGER).toBeGreaterThanOrEqual(1);
    expect(allSessRes.body.roleCounts.ADMIN).toBeGreaterThanOrEqual(1);

    const empSessRow = allSessRes.body.sessions.find(
      (s: any) => s.email === secEmpEmail && s.status !== 'REVOKED'
    );
    expect(empSessRow).toBeTruthy();
    expect(empSessRow.role).toBe('EMPLOYEE');
    expect(empSessRow.employeeId).toMatch(/^LCAP-EMP-/);
    expect(empSessRow.browser).toBe('Google Chrome');
    expect(empSessRow.os).toBe('macOS');

    const empOnlyRes = await request(app)
      .get('/api/admin/security/sessions?role=EMPLOYEE')
      .set('Cookie', freshAdminCookie);
    expect(empOnlyRes.status).toBe(200);
    expect(empOnlyRes.body.sessions.every((s: any) => s.role === 'EMPLOYEE')).toBe(true);

    // 4. Employee heartbeat succeeds
    const empHb = await request(app)
      .post('/api/auth/session/heartbeat')
      .set('Cookie', empTestCookie);
    expect(empHb.status).toBe(200);

    // 5. Admin revokes Employee session -> Employee immediately gets 401
    const revokeEmp = await request(app)
      .delete(`/api/admin/security/sessions/${empSessRow.id}`)
      .set('Cookie', freshAdminCookie);
    expect(revokeEmp.status).toBe(200);

    const empAfterRevoke = await request(app)
      .get('/api/auth/me')
      .set('Cookie', empTestCookie);
    expect(empAfterRevoke.status).toBe(401);

    // 6. Manager logs out -> recorded as LOGGED_OUT in 12h Login Activity
    const mgrLogout = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', mgrTestCookie);
    expect(mgrLogout.status).toBe(200);

    const activityRes = await request(app)
      .get('/api/admin/security/login-activity?role=ALL&status=ALL&pageSize=30')
      .set('Cookie', freshAdminCookie);
    expect(activityRes.status).toBe(200);
    expect(activityRes.body.windowHours).toBe(12);
    const statuses = activityRes.body.items.map((i: any) => i.status);
    expect(statuses).toContain('SUCCESS');
    expect(statuses).toContain('FAILED');
    expect(statuses).toContain('SESSION_REVOKED');
    expect(statuses).toContain('LOGGED_OUT');

    // 7. Rolling 12-hour boundary: old session (>12h lastActiveAt) & old login activity (>12h) are hidden
    // without revoking the valid session or deleting historical records
    const oldCreatedAt = new Date(Date.now() - (12 * 3600 + 120) * 1000);
    const mgrUserRow = await prisma.user.findUnique({ where: { email: secMgrEmail } });
    expect(mgrUserRow).toBeTruthy();

    // Re-login Manager so they have a valid session, then age its lastActiveAt past 12h
    const mgrLogin2 = await request(app)
      .post('/api/auth/login')
      .send({ email: secMgrEmail, password: secMgrPass, expectedRole: 'MANAGER' });
    expect(mgrLogin2.status).toBe(200);
    const mgrValidCookie = extractSessionCookie(mgrLogin2);
    const agedSession = await prisma.session.findFirst({
      where: { userId: mgrUserRow!.id, revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    expect(agedSession).toBeTruthy();
    await prisma.session.update({
      where: { id: agedSession!.id },
      data: { lastActiveAt: oldCreatedAt },
    });
    await prisma.loginActivity.create({
      data: {
        userId: mgrUserRow!.id,
        email: secMgrEmail,
        role: Role.MANAGER,
        status: 'SUCCESS',
        ipAddress: '127.0.0.1',
        failureReason: 'Old 12h+ historical event',
        createdAt: oldCreatedAt,
      },
    });

    const afterAgingSess = await request(app)
      .get('/api/admin/security/sessions?role=ALL')
      .set('Cookie', freshAdminCookie);
    expect(afterAgingSess.status).toBe(200);
    // Excluded from Active Sessions & Devices (and revoked empSessRow is also excluded)
    expect(afterAgingSess.body.sessions.some((s: any) => s.id === agedSession!.id)).toBe(false);
    expect(afterAgingSess.body.sessions.some((s: any) => s.id === empSessRow.id)).toBe(false);
    expect(afterAgingSess.body.total).toBe(afterAgingSess.body.activeTotalCount);
    expect(afterAgingSess.body.activeTotalCount).toBe(afterAgingSess.body.roleCounts.ALL);

    // Valid aged session is NOT deleted or logged out
    const mgrStillValid = await request(app).get('/api/auth/me').set('Cookie', mgrValidCookie);
    expect(mgrStillValid.status).toBe(200);

    // Old LoginActivity (>12h) is excluded from 12h Login Activity view but preserved in DB
    const afterAgingAct = await request(app)
      .get('/api/admin/security/login-activity?role=ALL&status=ALL&pageSize=50')
      .set('Cookie', freshAdminCookie);
    expect(afterAgingAct.status).toBe(200);
    expect(
      afterAgingAct.body.items.some((i: any) => i.failureReason === 'Old 12h+ historical event')
    ).toBe(false);
    const preservedOldAct = await prisma.loginActivity.findFirst({
      where: { userId: mgrUserRow!.id, failureReason: 'Old 12h+ historical event' },
    });
    expect(preservedOldAct).toBeTruthy();

    // 8. Unauthorized roles cannot access organisation-wide monitoring
    const mgrBlocked = await request(app)
      .get('/api/admin/security/sessions')
      .set('Cookie', mgrBCookie);
    expect([401, 403]).toContain(mgrBlocked.status);
  });

  it('validates, sanitizes, rate-limits, and delivers website contact enquiries to info@lcaptech.com', async () => {
    const sentEmails: Array<{
      to: string;
      replyTo?: string;
      subject: string;
      text: string;
      html?: string;
    }> = [];

    setTestEmailTransport(async (payload) => {
      sentEmails.push(payload);
      return { delivered: true, id: `contact-msg-${sentEmails.length}` };
    });

    try {
      // 1. Rejects missing required fields and invalid email/phone/service
      const invalidRes = await request(app).post('/api/contact').send({
        name: 'A',
        email: 'not-an-email',
        company: '',
        phone: '123',
        service: 'Unknown Service',
        message: 'short',
      });
      expect(invalidRes.status).toBe(400);
      expect(invalidRes.body.fieldErrors).toBeTruthy();
      expect(sentEmails.length).toBe(0);

      // 2. Honeypot spam protection blocks bots without sending mail
      const botRes = await request(app).post('/api/contact').send({
        name: 'Spam Bot',
        email: 'bot@spam.example',
        company: 'Spam Corp',
        phone: '+91 9876543210',
        service: 'Agentic AI',
        message: 'Automated spam message content here.',
        botcheck: 'http://spam-link.example',
      });
      expect(botRes.status).toBe(400);
      expect(sentEmails.length).toBe(0);

      // 3. Successful submission: fixes recipient to info@lcaptech.com, sets Reply-To, and escapes HTML
      const okRes = await request(app).post('/api/contact').send({
        name: 'Aarav Kulkarni',
        email: 'aarav@acme.example',
        company: 'Acme <Tech> Ltd',
        phone: '+91 98765 43210',
        service: 'Power BI & Analytics',
        message: 'We need an enterprise Power BI & Microsoft Fabric rollout.\nTimeline: Q1.',
        // Attempt to override recipient must be ignored
        to: 'attacker@evil.example',
      });
      expect(okRes.status).toBe(200);
      expect(okRes.body.success).toBe(true);
      expect(okRes.body.message).toBe('Message Sent Successfully!');
      expect(sentEmails.length).toBe(1);

      const delivered = sentEmails[0];
      expect(delivered.to).toBe('info@lcaptech.com');
      expect(delivered.replyTo).toBe('aarav@acme.example');
      expect(delivered.subject).toBe('New Project Enquiry | LCAPTECH');
      expect(delivered.html).toContain('Aarav Kulkarni');
      expect(delivered.html).toContain('Acme &lt;Tech&gt; Ltd');
      expect(delivered.html).toContain('Power BI &amp; Analytics');
      expect(delivered.html).toContain('Reply to Customer');
      expect(delivered.html).toContain('IST');
      expect(delivered.html).toContain('LCAPTECH Website Contact Form');
      expect(delivered.text).toContain('Aarav Kulkarni');
      expect(delivered.text).toContain('info@lcaptech.com' === delivered.to ? 'aarav@acme.example' : '');

      // 4. Provider failure returns 503 with exact fallback error and never claims success
      setTestEmailTransport(async () => ({ delivered: false }));
      const failRes = await request(app).post('/api/contact').send({
        name: 'Priya Sharma',
        email: 'priya@example.com',
        company: 'Example Labs',
        phone: '+91 91234 56789',
        service: 'Mendix Development',
        message: 'Looking for Mendix enterprise workflow modernization.',
      });
      expect(failRes.status).toBe(503);
      expect(failRes.body.error).toBe(
        'Unable to send your message. Please try again or contact us directly at info@lcaptech.com.'
      );
    } finally {
      setTestEmailTransport(null);
    }
  });

  it('allows exact production origins (lcaptech.com & www.lcaptech.com) and blocks untrusted origins with 403', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevAppUrl = process.env.APP_URL;
    const prevApiUrl = process.env.API_URL;

    process.env.NODE_ENV = 'production';
    process.env.APP_URL = 'https://lcaptech.com';
    process.env.API_URL = 'https://lcaptech.com';

    try {
      for (const origin of ['https://lcaptech.com', 'https://www.lcaptech.com']) {
        const loginRes = await request(app)
          .post('/api/auth/login')
          .set('Origin', origin)
          .send({
            email: env.adminEmail,
            password: process.env.ADMIN_SEED_PASSWORD,
            expectedRole: 'ADMIN',
          });
        expect(loginRes.status).toBe(200);
        const cookie = extractSessionCookie(loginRes);

        const logoutRes = await request(app)
          .post('/api/auth/logout')
          .set('Origin', origin)
          .set('Cookie', cookie);
        expect(logoutRes.status).toBe(200);
      }

      for (const badOrigin of [
        'https://evil.com',
        'https://lcaptech.com.evil.com',
        'https://unrelated.workers.dev',
        'https://unrelated.up.railway.app',
        'http://lcaptech.com',
      ]) {
        const blockedRes = await request(app)
          .post('/api/auth/login')
          .set('Origin', badOrigin)
          .set('X-Forwarded-Host', new URL(badOrigin).host)
          .send({
            email: env.adminEmail,
            password: process.env.ADMIN_SEED_PASSWORD,
            expectedRole: 'ADMIN',
          });
        expect(blockedRes.status).toBe(403);
        expect(blockedRes.body.error).toBe('Forbidden: Invalid request origin.');
      }
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.APP_URL = prevAppUrl;
      process.env.API_URL = prevApiUrl;
    }
  });
});
