# Zoho CRM setup for web leads

Forms on the site create **Leads** in Zoho CRM through the Worker (`worker/zoho.ts`). The refresh token and client secret are Worker secrets, never committed. These steps assume the India data centre (`zoho.in`).

## 1. Create a Self Client

1. Open `https://api-console.zoho.in/` with a CRM administrator account.
2. Choose Self Client.
3. Generate a code with the full scope list `ZohoCRM.modules.leads.CREATE,ZohoMail.messages.CREATE,ZohoMail.accounts.READ,WorkDrive.files.CREATE` and a 10-minute lifetime (careers uploads need WorkDrive; see docs/CAREERS-SETUP.md). The company account is on the US data centre, so use accounts.zoho.com below.
4. Exchange the code for a refresh token (one POST to `https://accounts.zoho.in/oauth/v2/token` with `grant_type=authorization_code`, the client id, secret and code). Store the refresh token with `wrangler secret put ZOHO_REFRESH_TOKEN`.

## 2. What the Worker writes

| CRM field | Value |
| --- | --- |
| Last_Name, First_Name | The name split on the first space |
| Company | Company |
| Email, Phone | As entered |
| Description | Message, service of interest, source page, form (contact or resource), campaign parameters, consent timestamp |
| Lead_Source | `ZOHO_LEAD_SOURCE` if set (a value that exists in the picklist) |
| Owner | `ZOHO_LEAD_OWNER_ID` if set, otherwise CRM assignment rules apply |

The Worker passes `trigger: ["workflow"]`, so CRM workflow rules fire for web leads.

## 3. Optional custom fields

Create these Lead fields, then set `ZOHO_CUSTOM_FIELDS` to `"true"` in `wrangler.jsonc`. Until then the same detail stays in Description.

| Field label | API name | Type |
| --- | --- | --- |
| Service interest | `Service_Interest` | Single line |
| Source page | `Source_Page` | Single line |
| UTM source | `UTM_Source` | Single line |
| UTM medium | `UTM_Medium` | Single line |
| UTM campaign | `UTM_Campaign` | Single line |
| Consent timestamp | `Consent_Timestamp` | Single line |

If a custom field is missing while the flag is `true`, Zoho rejects the lead. The Worker queues it, alerts, and delivers it after you fix the field.

## 4. Email each enquiry to connect@straitspartners.co (Zoho Mail API)

The Worker emails a formatted summary of every enquiry to the company inbox at the same time as it writes the CRM lead (`worker/zoho.ts`, `sendLeadEmail`). Either route reaching the team is enough.

1. Regenerate the Self Client code with both scopes, `ZohoCRM.modules.leads.CREATE,ZohoMail.messages.CREATE`, and store the new refresh token.
2. Find the account id of the sending mailbox (Zoho Mail API: Get All User Accounts) and set it: `npx wrangler secret put ZOHO_MAIL_ACCOUNT_ID`.
3. `wrangler.jsonc` already sets `ZOHO_MAIL_API_URL=https://mail.zoho.in`, and `MAIL_FROM` and `MAIL_TO` to connect@straitspartners.co. Zoho's API page documents `mail.zoho.com`; confirm the India host for your account.
4. Submit the contact form on the preview and check the inbox.

Until `ZOHO_MAIL_ACCOUNT_ID` is set, email is skipped and the CRM workflow rule below is the notification.

## 5. Workflow rule: email each web lead to the inbox (fallback)

Create a Leads workflow rule that runs on create, with criteria "Description contains `Via:`", and an email alert to the company inbox. Use it as a second notification, or as the only one until the Zoho Mail API (section 4) is configured.

## 6. Duplicates and failures

* A duplicate is treated as success (the CRM already has the person).
* CRM outage, throttling or a rejected field: the lead is stored in the D1 queue, an alert is sent if a webhook is configured, and the cron job retries every 15 minutes with back-off. After 8 attempts a row is marked dead and kept for 30 days for a human to handle.

## 7. Test

Use a CRM sandbox if available. Submit the Contact form from the preview, confirm the Lead, then follow the failure-path test in `docs/SETUP.md`.
