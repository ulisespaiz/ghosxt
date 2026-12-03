# Ghosxt NAP kit (AUDIT.md L-01)

Owner-facing. Copy the strings below exactly into every listing. Source of truth: the `#business` node and visible text in `contact.html`. Do not paste anything from this file into a page without the owner's approval.

## 1. Canonical NAP strings

| Field | Value | Source |
|---|---|---|
| Business name | `Ghosxt` | `#business` name |
| Phone, display | `(831) 204-0501` | contact.html visible text |
| Phone, E.164 | `+18312040501` | `#business` telephone |
| Email | `sales@ghosxt.com` | `#business` email, contact.html |
| City / state / ZIP | `Salinas, CA 93901` | `#business` address |
| Street | none. Service-area business: hide the address in every profile that allows it | AUDIT.md L-01 |
| Hours | Monday to Friday, 8:00 AM to 6:00 PM Pacific | JSON-LD hours; visible text "8am-6pm Pacific" |
| Website | `https://ghosxt.com` | `#business` url |
| Booking link (optional field) | `https://calendly.com/ulises-ghosxt` | contact.html "Schedule a Call" |
| Service-area phrase | `Monterey County and surrounding areas` | CLAUDE.md rule 5 |
| Founded | 2022 | `#business` foundingDate |

Short description (quoted from the `#business` node in contact.html): "Enterprise-grade managed IT services and cybersecurity for small businesses in California and beyond."

Alternate (about.html meta description): "Meet Ulises Paiz, the engineer with DoD infrastructure experience behind Ghosxt, bringing IT and cybersecurity to small businesses across Monterey County."

Canonical social URLs (`sameAs` in the `#business` node):
- Google Business Profile share link: `https://share.google/88vsSuams5s62RdPJ`
- LinkedIn: `https://www.linkedin.com/company/ghosxt/`
- Facebook: `https://www.facebook.com/GhosxtTech`
- Instagram: `https://www.instagram.com/ghosxttech/`

### Flags: decide before you paste (do not guess)
1. Hours: contact.html visible text says "8am-6pm Pacific" with no days. Monday to Friday exists only in JSON-LD. Confirm weekdays only, then use that. Do not list weekend or 24/7 hours; the site says monitoring is 24/7, not staffed hours.
2. Description says "California and beyond", while contact.html key facts say "Salinas, California; remote support available nationwide" and the rest of the site is moving to "Monterey County and surrounding areas" (L-02). For listings use the service-area phrase above; use the quoted description only where a tagline is required.
3. Two schema contact points differ in scope (`areaServed` US on the contact point, 11 cities on the business node). Not a listing issue; noted for the S-05 fix.
4. contact.html still carries a `[VERIFY]` HTML comment in the served page (email reply line, near the mailto link). CLAUDE.md rule 12 forbids it. Needs a code fix, not a listing fix.
5. The email label on contact.html reads "Reply as soon as possible", which is the only response-time wording. Do not add a response-time promise to listings.

## 2. Known off-site discrepancy: Salinas Valley Chamber

Listing: `business.salinaschamber.com/member-directory/details/ghosxt-llc-3428815` (per audit/SEO-AI-PLAN.md).

| Item | Currently shows | Replace with |
|---|---|---|
| Phone | `831-595-1114` | `(831) 204-0501` |
| Description line | "Certified in Cisco and Microsoft technologies" | Delete the line. Nothing on the live site supports a Cisco certification (CLAUDE.md rule 7). Replace with the short description in section 1. |
| Name | confirm it reads `Ghosxt` (URL slug says `ghosxt-llc`; confirm the legal-name display is acceptable) | `Ghosxt` |
| Email, website | check | `sales@ghosxt.com`, `https://ghosxt.com` |

Action: email the chamber (SEO-AI-PLAN item 1.6, about 15 minutes). After it is fixed, add the listing URL to `sameAs` (AUDIT.md D7).

## 3. Citation priority list (single-location service-area business)

Rule for all: name, phone, email, website, hours exactly as section 1. Hide street address wherever the platform allows. Choose the service-area phrase, not a list of cities beside the county. Verify every URL before use.

| # | Citation | What to set | Link back | Cost | Value |
|---|---|---|---|---|---|
| 1 | Google Business Profile | Name `Ghosxt`; address hidden; service areas per `/service-area` (Monterey County first, then the other counties that page lists; do not add Salinas as a separate area); hours Mon to Fri 8 to 6; website; the Services in section 4; verify the primary category in the dashboard (an IT or managed-service-provider type); 4 weekly posts (section 5); review link (section 6) | Yes, website field | Free | Highest |
| 2 | Bing Places | Import from the Business Profile, then re-check every field. Feeds Bing, Copilot and ChatGPT search (SEO-AI-PLAN 2.2) | Yes | Free | High |
| 3 | Apple Business Connect | Claim via Apple Business (verify URL). Same NAP, hours, service area. Feeds Apple Maps and Siri | Yes | Free | Medium, emerging |
| 4 | Yelp | Claim or create the page (verify URL). Same NAP. Do not ask clients for Yelp reviews; Yelp filters solicited reviews | Yes | Free; skip paid ads | Medium (directory pages rank for Seaside-type queries, rankings-baseline.md) |
| 5 | Salinas Valley Chamber | Fix per section 2. Add website link, description, categories | Yes, usually | Membership dues (verify) | Medium, local trust |
| 6 | LinkedIn company page | Name, website, description, location Salinas, CA; already in `sameAs` | Yes | Free | Medium (entity signal) |
| 7 | Facebook page | Name, phone, email, hours, website; already in `sameAs` | Yes | Free | Low to medium |
| 8 | Data Axle | Claim or correct the listing via its business-listing tool (verify URL) | Rarely | Free to claim, verify | Low, feeds other directories |
| 9 | Foursquare | Claim via Foursquare business tools (verify URL) | Yes | Free | Low, feeds Apple and others |
| 10 | Neustar / Localeze (now TransUnion) | No known free direct claim; usually reached through a paid sync tool. Verify before paying. Skip if none is free | n/a | Paid or none | Low, skip unless free |
| 11 | BBB | Free basic listing: NAP, website. Accreditation is paid, with an annual fee by company size, and has its own review process. Take the free listing; accreditation only if clients ask for it | Yes | Free listing; accreditation paid | Low local-pack value, link/citation only |
| 12 | Clutch | Free profile (verify URL). Use for B2B reviews: ask 3 to 5 clients (SEO-AI-PLAN 2.5) | Yes | Free; skip sponsored | Low local-pack value, link/citation only |
| 13 | UpCity | Free profile only, if any (verify URL). Do not pay for placement (SEO-AI-PLAN) | Yes | Free; skip paid | Low local-pack value, link/citation only |
| 14 | Cloudtango | Free listing if offered (verify URL) | Yes | Verify | Low local-pack value, link/citation only |
| 15 | MSP Database | mspdatabase.com listing (SEO-AI-PLAN 2.5; verify URL) | Yes | Free | Low local-pack value, link/citation only |
| 16 | Monterey Peninsula Chamber of Commerce | Only if membership has a business case (verify URL) | Yes | Paid dues | Low local-pack value, link/citation only |
| 17 | Pajaro Valley Chamber of Commerce (Watsonville) | As above (verify URL) | Yes | Paid dues | Low local-pack value, link/citation only |
| 18 | San Benito County Chamber (Hollister) | As above (verify URL) | Yes | Paid dues | Low local-pack value, link/citation only |

After each listing goes live, add its URL to `sameAs` in the `#business` node (edit contact.html, then run `python3 scripts/apply-entity.py --apply`).

## 4. Google Business Profile Services

One entry per core offering with a live page. Descriptions use each page's own claims; no prices. Limit is 300 characters.

1. **Managed IT Services** | https://ghosxt.com/managed-it-services
   `Managed IT for small businesses across Monterey County and surrounding areas. Fixed monthly fee at published pricing, 24/7 remote monitoring, patching, help desk, Microsoft 365 and backup. Led by an engineer with DoD infrastructure experience.`
   (243 chars)
2. **IT Help Desk and IT Support** | https://ghosxt.com/help-desk-it-support
   `Live US-based IT help for small businesses across Monterey County and surrounding areas. Direct access to the owner, most issues fixed remotely, on-site when needed. Help desk is included in every managed plan.`
   (210 chars)
3. **Cybersecurity Services** | https://ghosxt.com/cybersecurity
   `Cybersecurity for small businesses across Monterey County and surrounding areas: government-grade controls sized to each client, at published pricing. Led by an engineer with DoD infrastructure experience. Free assessment.`
   (222 chars)
4. **Managed Detection and Response** | https://ghosxt.com/managed-detection-response
   `24/7 SOC monitoring of endpoints, network and cloud for small businesses, with human-reviewed alerts and real containment when something is found. Published pricing, led by an engineer with DoD infrastructure experience.`
   (220 chars)
5. **Co-Managed IT** | https://ghosxt.com/co-managed-it
   `Co-managed IT that works alongside your in-house team: help desk overflow, 24/7 security monitoring and after-hours help on request. Scoped to the role we play, with pricing agreed upfront. Free assessment.`
   (206 chars)
6. **IT Consulting and vCIO** | https://ghosxt.com/it-consulting-vcio
   `Part-time strategic IT leadership for small businesses: roadmap, budget, risk and vendor decisions, plus compliance strategy, from the owner, an engineer with DoD infrastructure experience. Quarterly vCIO planning is in every managed plan.`
   (239 chars)
7. **Backup and Disaster Recovery** | https://ghosxt.com/backup-disaster-recovery
   `Cloud backup for Microsoft 365 and Google Workspace, plus business continuity planning, for small businesses across Monterey County and surrounding areas. Free assessment.`
   (171 chars)
8. **Cloud Services and Microsoft 365** | https://ghosxt.com/cloud-services
   `Microsoft 365 management and baseline hardening for small businesses, included in every managed IT plan at published pricing. Hardened tenants and clean migrations, led by an engineer with DoD infrastructure experience.`
   (219 chars)
9. **Network Design** | https://ghosxt.com/network-design
   `Network design and architecture for small businesses: VLAN segmentation, firewall and wireless, documented and vendor-neutral. Quoted per project after a free assessment, led by an engineer with DoD infrastructure experience.`
   (225 chars)
10. **CMMC and NIST 800-171 Compliance** | https://ghosxt.com/cmmc-compliance
   `Prepares small defense contractors and subcontractors for CMMC and NIST SP 800-171, including Microsoft 365 GCC High setup and hardening. Led by an engineer with DoD infrastructure experience. Monterey County and surrounding areas.`
   (231 chars)
11. **HIPAA IT Compliance** | https://ghosxt.com/hipaa-it-compliance
   `Builds and documents HIPAA-compliant IT for small medical practices: risk analysis, access controls, encryption and BAAs, with the documentation an investigation asks for. Published pricing, led by an engineer with DoD infrastructure experience.`
   (245 chars)
12. **C-TPAT Cybersecurity Compliance** | https://ghosxt.com/ctpat
   `Helps importers, carriers, freight forwarders, 3PLs and customs brokers meet and maintain the C-TPAT cybersecurity criteria in CBP's updated Minimum Security Criteria. Published pricing, led by an engineer with DoD infrastructure experience.`
   (241 chars)

Not listed on purpose: ransomware recovery, VoIP, penetration testing, zero trust (marked unverified in AUDIT.md C-11 and audit/claims.md until the owner confirms), and the city, industry and PCI pages (not core offerings). Add them only after the owner confirms the capability.

## 5. Four GBP post drafts (one per week)

Facts are limited to the linked post. Post type: Update. Do not add the URL in the body; use the button.

**Week 1: what managed IT costs** (613 chars) | Button: Learn more | https://ghosxt.com/blog/managed-it-services-cost-salinas-2026
```
What does managed IT cost for a small business in Salinas in 2026? We published the ranges.

For a typical Salinas small business: $125 to $250 per user per month, all-inclusive, depending on the security stack. Teams of 1 to 4 users usually see $500 to $750 per month flat (our own Tiny Team plan is $600 flat). Project work such as migrations and network builds is billed separately.

The post covers the four pricing models you will meet, what a quote should include, the hidden line items to watch for, and a checklist for evaluating any quote.

Read the full breakdown, then book a free 30-minute assessment.
```

**Week 2: honest MSP comparison** (571 chars) | Button: Learn more | https://ghosxt.com/blog/top-managed-it-providers-salinas-monterey-bay
```
Choosing a managed IT provider in Salinas and the Monterey Bay area? Start with an honest comparison.

We compared five Salinas-area providers using public information only: each company's own site and public business directories. No paid placements, and no claims about any competitor's service quality that we cannot source. We are one of the five and say so up front, and every entry includes a "consider another option" line.

The post ends with a short how-to-choose guide organized by industry and business size.

Read the comparison before your next sales meeting.
```

**Week 3: trucking and logistics IT** (569 chars) | Button: Learn more | https://ghosxt.com/blog/trucking-logistics-it-services-salinas-owner-operator
```
Running a small fleet or an owner-operator business on the Central Coast? Trucking IT comes down to six layers: connectivity, ELDs and telematics, dispatch and accounting, C-TPAT and DOT recordkeeping, cybersecurity, and backup and continuity.

Most operators do three well and three poorly. If you only do three things this quarter: put MFA on QuickBooks, your TMS, the dispatch inbox and the fuel-card portal; move dispatch off a single laptop with no backup; and write down who has access to what, then audit it against your active driver list.

Read the full guide.
```

**Week 4: clicked a phishing link** (559 chars) | Button: Learn more | https://ghosxt.com/blog/clicked-phishing-link-what-to-do-small-business-2026
```
Someone on your team clicked a phishing link. What now?

The first hour matters more than the click. Three steps: Contain (disconnect the device, do not shut it down, note the time, sender and link). Reset and revoke (change passwords from a clean device and sign out of every active session). Report and review (tell IT, check the mailbox for hidden forwarding rules and odd sign-ins, and warn coworkers).

Common mistakes: waiting to see if anything happens, and blaming the employee, which teaches the team to hide the next click.

Read the full checklist.
```

## 6. Review request script

Ask only clients who have actually worked with Ghosxt. Send the Google review link from the Business Profile (verify URL in the dashboard). No discounts, gifts, entries or other incentives, and do not write or suggest the review text (Google policy). Do not gate by sentiment: send it to every client you ask.

**Email**

Subject: Would you share your experience with Ghosxt?

Hi [first name],

Thank you for trusting Ghosxt with your IT. If you have a minute, a Google review helps other local businesses find us. Please describe the work and your experience in your own words, including the service we provided and your town, if you are comfortable doing so.

[Google review link]

Thank you,
Ulises Paiz
Ghosxt | (831) 204-0501

**Text**

Hi [first name], it is Ulises at Ghosxt. Thanks for working with us. If you have a minute, a Google review about your experience, in your own words, would help other local businesses find us: [Google review link]. Thank you.
