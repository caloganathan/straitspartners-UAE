---
title: "Zoho Creator, October to November 2026: JWT portal sign-in, ERP connectors, Deluge changes and an on-premise security patch"
seoTitle: "Zoho Creator Updates, November 2026 | Straits Partners"
description: "Zoho Creator added JWT sign-in for portals, connectors for Business Central, Epicor and Infor, subform sorting in Deluge and an urgent on-premise Java patch."
answer: "Between 23 October and 19 November 2026, Zoho Creator added JWT single sign-on for portals, a download permission for attachment fields, Microsoft 365 as an outgoing email channel, built-in connectors for Microsoft Dynamics Business Central, Epicor and Infor, and subform sorting in Deluge that can change how existing scripts behave. Creator On-Premise v2.6.7 patches a critical Java runtime vulnerability and should be applied promptly."
date: 2026-11-21
updated: 2026-11-21
product: zoho-creator
tags: [Zoho Creator, Deluge, Security]
coverAlt: Zoho Creator updates for October and November 2026
keyFacts:
  - Creator portals support JWT single sign-on with your own identity provider from 9 November 2026.
  - From 12 November 2026, Deluge returns subform records in the sort order set in the builder.
  - New built-in connectors include Microsoft Dynamics Business Central, Epicor and Infor.
  - Creator On-Premise v2.6.7 upgrades the bundled Java runtime to fix a critical vulnerability.
faq:
  - q: Will the Deluge subform sorting change break our scripts?
    a: It can change results. Subform records fetched in Deluge now follow the sort order set in the builder, so scripts that assumed insertion order, such as those reading the first or last row, need testing. Review any manual sorting logic too.
  - q: What does JWT authentication for portals give us?
    a: Single sign-on with your own identity provider, so signed-in users open embedded forms, reports and pages without signing in again. That suits dealer, vendor and customer portals tied to an existing login.
  - q: We run Creator On-Premise. What should we do now?
    a: Plan the v2.6.7 upgrade promptly, because it fixes a critical security vulnerability in the bundled Java runtime. Also review the October change that blocks internal hostnames and IP addresses in Invoke URL and Connections unless they are whitelisted.
  - q: Can we use AI coding tools to write Deluge?
    a: Yes, with controls. Review and test generated code before it goes live, keep OAuth tokens and client data out of prompts, and use the privacy settings your tool offers. Developer tools and their extensions can themselves be a route for exposure.
dateReviewed: 2026-11-21
---

## What changed in Zoho Creator?

| Date | Change | What it does |
| --- | --- | --- |
| 23 Oct 2026 | New pivot report model | Older pivot reports can move to the model powered by Zoho Analytics |
| 26 Oct 2026 | Chained integration fields | One integration field can filter another, such as vendors by purchase organisation |
| 27 Oct 2026 | Email management | Microsoft 365 as an outgoing channel, test mail, per-application sender control |
| 2 Nov 2026 | Download permission for attachments | Controls downloads of files, images, audio, video and signatures; exports leave them out when off |
| 9 Nov 2026 | JWT authentication for portals | Single sign-on with your own identity provider for portal users |
| 12 Nov 2026 | Subform sorting in Deluge | Fetched subform records follow the builder's sort order |
| 17 Nov 2026 | New built-in connectors | Including Microsoft Dynamics Sales, Microsoft Dynamics Business Central, Epicor and Infor |
| 19 Nov 2026 | Creator On-Premise v2.6.7 | Bundled Java runtime upgraded to fix a critical security vulnerability |

Earlier, on 12 October 2026, Creator On-Premise v2.6.3 began blocking internal hostnames and IP addresses in Deluge Invoke URL and Connections unless whitelisted. In September 2026, Creator also gained MCP actions that let AI tools build app structures such as forms and fields.

## Who is affected and why?

**For manufacturers and distributors.** Creator is often the layer between an ERP and the people outside the company: dealers, vendors and field staff. JWT sign-in and download permissions make those portals easier to secure. Connectors to Business Central, Epicor and Infor help groups where a parent or a plant runs another ERP.

**For IT and GCC teams on Creator On-Premise.** A critical Java runtime fix and the internal-host block both need a planned change, a test and a sign-off.

**For anyone with Deluge scripts.** A change in how subform records are ordered can quietly change totals, the "first" item picked, or the line order on a document.

## What should Creator teams do now?

1. **Scan scripts.** Search your Deluge code for subform fetches followed by manual sorting or by reading a fixed row. Test those flows in a sandbox.
2. **Patch On-Premise.** Schedule v2.6.7, then review the Invoke URL and Connections whitelist for internal hosts your apps call.
3. **Tighten portals.** Move dealer or vendor portals to JWT sign-in with your identity provider, and switch off downloads on fields that hold contracts, IDs or price lists.
4. **Use the connectors.** Where a parent or plant runs Business Central, Epicor or Infor, replace custom API code with the built-in connector if it covers the need.
5. **Set rules for AI-written code.** Keep a short Deluge coding standard, require review before deployment, enable privacy settings in AI coding tools, and keep OAuth tokens and client data out of prompts and support chats.

## What are the risks and limits?

- Connector coverage varies. Confirm the actions you need exist before removing working custom code.
- Test reports and integrations that depend on row order, not only scripts.
- Ask Zoho for the security advisory behind the Java fix if your change process needs it.
- AI coding tools speed up work but do not replace review, and their extensions need the same scrutiny as any other software you install.

Related reading: [Connecting Claude and ChatGPT to Zoho Books and Zoho CRM: what changed in November 2026, and the controls finance needs](/blogs/claude-chatgpt-zoho-books-crm-controls/) and [Zoho CRM, November 2026: approval processes for Standard and Professional, Vibe, and a 31 December security deadline](/blogs/zoho-crm-approvals-vibe-tls-deadline/).

## How can Straits Partners help?

We build and maintain Zoho Creator apps for Indian businesses: portals, ERP gap-fillers, integrations, code review and on-premise upgrades. See our [Zoho Creator](/zoho-products/zoho-creator/) and [Zoho development](/services/zoho-development/) pages.

**Need your Creator apps checked against these changes?** [Send us an enquiry](/contact/) for a code and security review, or use the [requirement finder](/requirement-finder/).
