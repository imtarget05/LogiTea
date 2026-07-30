export type Bindings = {
  DB: D1Database;
  CORS_ORIGIN: string;
  INTERNAL_API_KEY?: string;
};

export type User = {
  id: string;
  organization_id: string;
  email: string;
  full_name: string;
  role: string;
};

export type Variables = {
  user: User;
  orgId: string;
};