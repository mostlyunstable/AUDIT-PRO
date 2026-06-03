export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface AuditApiRequest {
  url: string;
}

export interface LeadApiRequest {
  name: string;
  email: string;
  businessType: string;
  website: string;
  monthlyRevenue?: string;
  auditId?: string;
}
