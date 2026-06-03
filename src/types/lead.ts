export interface LeadInput {
  name: string;
  email: string;
  businessType: string;
  website: string;
  monthlyRevenue?: string;
}

export interface LeadResponse {
  id: string;
  name: string;
  email: string;
  businessType: string;
  website: string;
  createdAt: string;
}
