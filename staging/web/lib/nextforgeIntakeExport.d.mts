export declare const WEBSITE_SERVICES: readonly string[];
export declare function makeIntakeOrder(lead: {
  id: string;
  type: string;
  project_type: string | null;
  message: string | null;
}, service: string, approvedBrief: string): { orderId: string; customerRef: string; service: string; brief: string };
