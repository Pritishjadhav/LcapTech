import { z } from 'zod';

export const passwordPolicySchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password must be 128 characters or fewer.')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must include at least one number.')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character.');

export const employeeSignupSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
    email: z.string().trim().toLowerCase().email('Please provide a valid email address.'),
    password: passwordPolicySchema,
    confirmPassword: z.string(),
    acceptTerms: z.boolean().optional().default(true),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional().default(false),
  totpCode: z.string().trim().optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: passwordPolicySchema,
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New password and confirmation do not match.',
    path: ['confirmNewPassword'],
  });

const employeeProfileBaseSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  gender: z.enum(['Male', 'Female', 'Non-Binary', 'Prefer Not to Say']),
  aadhaarNumber: z
    .string()
    .trim()
    .regex(/^\d{12}$/, 'Aadhaar number must be exactly 12 digits.')
    .optional()
    .or(z.literal('')),
  panNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'PAN must follow format ABCDE1234F.')
    .optional()
    .or(z.literal('')),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^[+\d\s().-]{10,16}$/, 'Enter a valid 10 to 16 digit phone number.'),
  uanNumber: z
    .string()
    .trim()
    .regex(/^\d{12}$/, 'UAN must be exactly 12 digits.')
    .optional()
    .or(z.literal('')),
  uanNotApplicable: z.boolean().optional().default(false),
  pfNumber: z.string().trim().min(6).max(30).optional().or(z.literal('')),
  pfNotApplicable: z.boolean().optional().default(false),
  esicNumber: z.string().trim().min(6).max(30).optional().or(z.literal('')),
  esicNotApplicable: z.boolean().optional().default(false),
  dateOfJoining: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD.').optional().or(z.literal('')),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be YYYY-MM-DD.').optional().or(z.literal('')),
  residentialAddress: z.string().trim().max(400).optional().or(z.literal('')),
  profilePhotoUrl: z.string().trim().max(3_000_000).optional().or(z.literal('')),
  aadhaarDocUrl: z.string().trim().max(3_000_000).optional().or(z.literal('')),
  aadhaarDocName: z.string().trim().max(200).optional().or(z.literal('')),
  panDocUrl: z.string().trim().max(3_000_000).optional().or(z.literal('')),
  panDocName: z.string().trim().max(200).optional().or(z.literal('')),
  designation: z.string().trim().max(80).optional(),
  department: z.string().trim().max(80).optional(),
  reportingManagerId: z.string().trim().optional().or(z.literal('')),
  accountHolderName: z.string().trim().min(2, 'Account holder name is required.').max(100),
  bankName: z.string().trim().min(2, 'Bank name is required.').max(100),
  branchName: z.string().trim().max(120).optional().or(z.literal('')),
  accountType: z.string().trim().max(50).optional().or(z.literal('')),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{9,18}$/, 'Bank account number must be 9 to 18 digits.')
    .optional()
    .or(z.literal('')),
  confirmAccountNumber: z.string().trim().optional().or(z.literal('')),
  ifscCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC code must follow format ABCD0123456.'),
});

export const employeeProfileSchema = employeeProfileBaseSchema.refine(
  (data) => !data.accountNumber || data.accountNumber === data.confirmAccountNumber,
  {
    message: 'Bank account numbers do not match.',
    path: ['confirmAccountNumber'],
  }
);

export const employeePartialProfileSchema = employeeProfileBaseSchema.partial().refine(
  (data) => !data.accountNumber || data.accountNumber === data.confirmAccountNumber,
  {
    message: 'Bank account numbers do not match.',
    path: ['confirmAccountNumber'],
  }
);

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

export function computeHoursFromTimes(
  startTime: string,
  endTime: string,
  breakMinutes = 0
): number {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const startTotal = sh * 60 + sm;
  const endTotal = eh * 60 + em;
  const workedMinutes = endTotal - startTotal - breakMinutes;
  if (endTotal <= startTotal) {
    throw new Error('Work end time must be after work start time.');
  }
  if (workedMinutes <= 0) {
    throw new Error('Break duration cannot exceed or equal total shift duration.');
  }
  if (workedMinutes > 24 * 60) {
    throw new Error('Total working hours cannot exceed 24 hours per day.');
  }
  return Math.round((workedMinutes / 60) * 100) / 100;
}

export const workLogInputSchema = z
  .object({
    workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Work date must be YYYY-MM-DD.'),
    startTime: z
      .string()
      .trim()
      .regex(timePattern, 'Start time must use HH:MM format.')
      .optional()
      .or(z.literal('')),
    endTime: z
      .string()
      .trim()
      .regex(timePattern, 'End time must use HH:MM format.')
      .optional()
      .or(z.literal('')),
    breakMinutes: z.coerce
      .number()
      .int('Break duration must be whole minutes.')
      .min(0, 'Break duration cannot be negative.')
      .max(720, 'Break duration cannot exceed 720 minutes.')
      .optional()
      .default(0),
    hoursWorked: z.coerce
      .number()
      .min(0.25, 'Total working hours must be at least 0.25 hours.')
      .max(24, 'Hours worked cannot exceed 24 hours per day.')
      .optional(),
    workDescription: z
      .string()
      .trim()
      .min(10, 'Work description must be at least 10 characters.')
      .max(2000),
    remarks: z.string().trim().max(1000).optional().or(z.literal('')),
    projectName: z.string().trim().max(120).optional().or(z.literal('')),
  })
  .superRefine((val, ctx) => {
    const hasStart = Boolean(val.startTime);
    const hasEnd = Boolean(val.endTime);
    if (hasStart !== hasEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide both work start time and end time.',
      });
      return;
    }
    if (hasStart && hasEnd) {
      try {
        computeHoursFromTimes(val.startTime!, val.endTime!, val.breakMinutes ?? 0);
      } catch (err: any) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: err?.message || 'Invalid work shift timing.',
        });
      }
    } else if (!val.hoursWorked) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide start/end times or total working hours.',
      });
    }
  });

export const managerCreateSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email('Valid manager email is required.'),
  phoneNumber: z.string().trim().regex(/^[+\d\s().-]{10,16}$/),
  department: z.string().trim().min(2).max(80),
  designation: z.string().trim().min(2).max(80),
  dateOfJoining: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  accountStatus: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
  initialPassword: z.string().trim().min(8, 'Initial password must be at least 8 characters.').optional(),
});

export const adminCreateEmployeeSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  phoneNumber: z.string().trim().optional(),
  designation: z.string().trim().min(2).max(80),
  department: z.string().trim().min(2).max(80),
  dateOfJoining: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reportingManagerId: z.string().trim().optional().or(z.literal('')),
  hourlyRate: z.coerce.number().positive('Hourly rate must be positive.').optional(),
  accountStatus: z.enum(['ACTIVE', 'PENDING_ADMIN_ACTIVATION', 'INACTIVE']).default('ACTIVE'),
});

export const salaryRateSchema = z.object({
  employeeId: z.string().min(1),
  hourlyRate: z.coerce.number().positive('Hourly rate must be greater than zero.'),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const payrollCalculateSchema = z.object({
  employeeId: z.string().min(1),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  bonus: z.coerce.number().min(0).default(0),
  deductions: z.coerce.number().min(0).default(0),
});

export const recordPaymentSchema = z.object({
  payrollId: z.string().min(1),
  idempotencyKey: z.string().min(8).max(100),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethod: z.enum([
    'BANK_TRANSFER',
    'NEFT',
    'RTGS',
    'IMPS',
    'UPI',
    'CHEQUE',
    'CASH',
    'OTHER',
  ]),
  transactionReference: z.string().trim().min(3, 'Transaction Reference / UTR is required.').max(120),
  remarks: z.string().trim().max(500).optional(),
  externalConfirmed: z.literal(true, {
    message: 'You must confirm that the salary payment was completed externally.',
  }),
});

export const markSalaryPaidSchema = z.object({
  employeeId: z.string().min(1),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  bonus: z.coerce.number().min(0).default(0),
  deductions: z.coerce.number().min(0).default(0),
  idempotencyKey: z.string().min(8).max(100),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paymentMethod: z.enum([
    'BANK_TRANSFER',
    'NEFT',
    'RTGS',
    'IMPS',
    'UPI',
    'CHEQUE',
    'CASH',
    'OTHER',
  ]),
  transactionReference: z.string().trim().min(3, 'Transaction Reference / UTR is required.').max(120),
  remarks: z.string().trim().max(500).optional(),
  paymentAmount: z.union([z.string(), z.number()]).optional(),
  externalConfirmed: z.literal(true, {
    message: 'You must confirm that the salary payment was completed externally.',
  }),
});
