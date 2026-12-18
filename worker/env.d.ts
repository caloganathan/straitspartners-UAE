/** Bindings, variables and secrets of the Worker. Secrets are set with `wrangler secret put` (see docs/SETUP.md). */
export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;

  // Variables (wrangler.jsonc)
  ENVIRONMENT: string; // "production" | "development"
  SITE_ORIGIN: string; // https://straitspartners.in
  ZOHO_ACCOUNTS_URL: string; // https://accounts.zoho.in (India data centre)
  ZOHO_API_URL: string; // https://www.zohoapis.in
  ZOHO_CUSTOM_FIELDS: string; // "true" once the custom CRM fields exist (docs/ZOHO-SETUP.md)
  ZOHO_LEAD_SOURCE?: string; // optional Lead_Source picklist value
  ZOHO_LEAD_OWNER_ID?: string; // optional CRM user id; otherwise CRM assignment rules apply
  ZOHO_MAIL_API_URL?: string; // https://mail.zoho.in (India data centre); confirm for your account
  ZOHO_MAIL_ACCOUNT_ID?: string; // Zoho Mail account id of the sending mailbox; email is skipped when unset
  MAIL_FROM?: string; // sending address, default connect@straitspartners.co
  MAIL_TO?: string; // inbox that receives every enquiry, default connect@straitspartners.co
  WORKDRIVE_FOLDER_ID?: string; // Zoho WorkDrive folder that receives CVs (/api/apply); applications are refused when unset
  WORKDRIVE_UPLOAD_URL?: string; // optional override; default ZOHO_API_URL + /workdrive/api/v1/upload
  CAREERS_ALERT_TO?: string; // inbox for the daily applications digest, default MAIL_TO
  CAREERS_ENABLED?: string; // "false" turns off /api/apply (404) and the daily careers digest (market sites without careers pages)

  // Secrets
  ZOHO_CLIENT_ID: string;
  ZOHO_CLIENT_SECRET: string;
  ZOHO_REFRESH_TOKEN: string;
  TURNSTILE_SECRET: string;
  GITHUB_OAUTH_CLIENT_ID: string;
  GITHUB_OAUTH_CLIENT_SECRET: string;
  IP_SALT: string;
  ALERT_WEBHOOK_URL?: string; // optional webhook that emails the team when a lead cannot be delivered
  ALERT_WEBHOOK_SECRET?: string;
}
