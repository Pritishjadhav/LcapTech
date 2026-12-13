export type UserRole = 'EMPLOYEE' | 'MANAGER' | 'ADMIN';

export type AccountStatus =
  | 'PENDING_VERIFICATION'
  | 'PENDING_ADMIN_ACTIVATION'
  | 'ACTIVE'
  | 'INACTIVE'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'ARCHIVED';

export interface AuthUser {
  userId: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
  fullName: string;
  isSuperAdmin?: boolean;
  mustChangePassword?: boolean;
  profileCompletionPercent?: number;
  twoFactorEnabled?: boolean;
  unreadNotifications?: number;
}

export type WorkLogApprovalStatus =
  | 'DRAFT'
  | 'PENDING_MANAGER_APPROVAL'
  | 'MANAGER_APPROVED'
  | 'MANAGER_REJECTED'
  | 'RETURNED_FOR_CORRECTION'
  | 'PENDING_ADMIN_APPROVAL'
  | 'ADMIN_APPROVED'
  | 'ADMIN_REJECTED';

export type WorkLogPaymentStatus = 'UNPAID' | 'SALARY_CALCULATED' | 'PAYMENT_PENDING' | 'PAID';

export interface NotificationItem {
  id: string;
  notificationType: string;
  title: string;
  message: string;
  relatedRecordId?: string | null;
  linkPath?: string | null;
  metadata?: {
    amount?: string;
    salaryPeriod?: string;
    paymentDate?: string;
    transactionReference?: string;
    paymentMethod?: string;
    receiptId?: string;
    receiptNumber?: string;
  } | null;
  isRead: boolean;
  createdAt: string;
}

export interface WorkLogItem {
  id: string;
  employeeId: string;
  workDate: string;
  startTime?: string | null;
  endTime?: string | null;
  breakMinutes?: number;
  hoursWorked: string;
  workDescription: string;
  remarks?: string | null;
  projectName?: string | null;
  attachmentName?: string | null;
  hasAttachment?: boolean;
  approvalStatus: WorkLogApprovalStatus;
  paymentStatus: WorkLogPaymentStatus;
  rejectionReason?: string | null;
  submittedAt?: string | null;
  managerApprovedAt?: string | null;
  managerRemarks?: string | null;
  adminApprovedAt?: string | null;
  adminRemarks?: string | null;
  approvedAt?: string | null;
  hourlyRate?: string | null;
  calculatedPayableAmount?: string | null;
  employee?: {
    id: string;
    employeeCode: string;
    fullName: string;
    designation?: string | null;
    department?: string | null;
  };
  reportingManager?: {
    id?: string;
    fullName: string;
  } | null;
  history?: Array<{
    id: string;
    action: string;
    previousStatus?: string | null;
    newStatus: string;
    remarks?: string | null;
    createdAt: string;
  }>;
}

