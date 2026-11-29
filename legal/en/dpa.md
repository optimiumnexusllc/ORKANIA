# ORKANIA Data Processing Agreement

> **Template.** Review by qualified counsel before publication. Fields marked **[TO COMPLETE]** must be filled in.

This Data Processing Agreement ("**DPA**") forms part of the ORKANIA Terms of Service between the Customer ("**Controller**") and Optimium Nexus, LLC ("**Processor**"). It applies when the Processor processes Personal Data on the Controller's behalf, and it reflects Article 28 of Regulation (EU) 2016/679 ("**GDPR**").

## 1. Definitions

Terms such as "personal data", "processing", "controller", "processor", "data subject" and "personal data breach" have the meanings given in the GDPR. "**Personal Data**" means personal data contained in Customer Data.

## 2. Subject matter and details

| Item | Description |
|---|---|
| Subject matter | Provision of the ORKANIA Service |
| Duration | Term of the Terms, plus the export and deletion periods |
| Nature and purpose | Hosting, storage, organization, transmission to configured AI models and connected tools, retrieval, display and deletion, to run AI-agent work requested by the Controller |
| Categories of data subjects | Controller's users, employees, customers, suppliers and other persons whose data the Controller submits |
| Categories of data | Identification and contact data, professional data, and any other data the Controller submits in tasks, documents and connected tools |
| Special categories | Only if the Controller chooses to submit them; the Controller is responsible for a lawful basis and for appropriate configuration |

## 3. Processor obligations

The Processor:

1. processes Personal Data only on the Controller's documented instructions, including these Terms and the Controller's configuration of the Service, unless the law requires otherwise, in which case it informs the Controller first where lawful;
2. tells the Controller if it believes an instruction infringes data protection law;
3. ensures persons authorized to process Personal Data are bound by confidentiality;
4. implements the measures in Annex 2 (Article 32 GDPR);
5. respects the conditions for sub-processors in Section 4;
6. assists the Controller, taking into account the nature of processing, in responding to data subject requests;
7. assists the Controller with security, breach notification, data protection impact assessments and prior consultation (Articles 32 to 36 GDPR);
8. deletes or returns Personal Data at the end of the Service as set out in the Terms;
9. makes available information needed to demonstrate compliance and allows audits as set out in Section 7;
10. does not use Personal Data to train AI models.

## 4. Sub-processors

4.1 The Controller gives general authorization to engage the sub-processors listed on the [sub-processor page](subprocessors.md).

4.2 The Processor notifies the Controller at least 30 days before adding or replacing a sub-processor. The Controller may object on reasonable data protection grounds within that period. If the parties cannot resolve the objection, the Controller may terminate the affected Service and receive a refund of prepaid fees for the remaining term.

4.3 The Processor imposes data protection obligations on each sub-processor equivalent to this DPA and remains liable for their performance.

4.4 AI model providers and tools that the Controller connects with its own account act under the Controller's own agreement with them and are not sub-processors of the Processor.

## 5. International transfers

Where Personal Data subject to the GDPR is transferred to a country without an adequacy decision, the Standard Contractual Clauses adopted by Commission Implementing Decision (EU) 2021/914 apply and are incorporated by reference:

- Module 2 (controller to processor) between the Controller and the Processor;
- Module 3 (processor to processor) between the Processor and its sub-processors, where applicable.

For the Clauses: the optional docking clause (Clause 7) applies; Clause 9 option 2 (general authorization) applies with the notice period in Section 4.2; the optional language in Clause 11 does not apply; Clause 17 governing law is the law of Ireland; Clause 18 courts are those of Ireland. Annexes I and II of the Clauses are completed by Section 2 and Annex 2 of this DPA. For UK and Swiss transfers, the UK Addendum and the Swiss amendments apply as needed. Transfers from other countries follow the [International Data Protection Addendum](international.md).

## 6. Personal data breaches

The Processor notifies the Controller without undue delay, and in any case within 48 hours, after becoming aware of a personal data breach affecting Personal Data. The notice includes the information available at the time on the nature of the breach, likely consequences and measures taken, and is supplemented as information becomes available.

## 7. Audits

The Processor makes available its current security documentation and third-party audit reports or certifications, where available. Where these are insufficient to demonstrate compliance, the Controller may conduct an audit once a year, with 30 days' notice, during business hours, at its own cost, through an auditor bound by confidentiality, without access to other customers' data.

## 8. Deletion and return

At the end of the Service, the Processor returns Personal Data through the export features and deletes it within the periods set in the Terms, unless the law requires storage.

## 9. Liability and precedence

Liability under this DPA is subject to the limitation of liability in the Terms, except where the law does not allow it. If this DPA conflicts with the Terms, this DPA prevails for the processing of Personal Data; the Standard Contractual Clauses prevail over both.

---

## Annex 1: Parties

**Controller:** the Customer named in the account or order form. Contact: the account administrator.
**Processor:** Optimium Nexus, LLC, 251 Little Falls Drive, Wilmington, DE 19808, United States. Contact: [TO COMPLETE: privacy@ email].

## Annex 2: Technical and organizational measures

- **Access control:** role-based access, least privilege, single sign-on where enabled, logged administrative access.
- **Tenant isolation:** every domain entity is scoped to a company, and company boundaries are enforced in the API.
- **Governance controls:** approval gates for governed actions, budgets with hard stop, full activity log of mutating actions.
- **Encryption:** TLS in transit; encryption at rest for databases and file storage [TO COMPLETE: confirm provider and keys]; encrypted secret storage.
- **Agent isolation:** agent runs execute with scoped credentials; connected tools receive only the access configured by the Controller.
- **Telemetry:** no telemetry or feedback sharing to third parties unless configured.
- **Resilience:** backups, restore testing [TO COMPLETE: frequency], monitoring and incident response procedures.
- **Personnel:** confidentiality commitments, security training, offboarding.
- **Secure development:** code review, automated tests, dependency updates and vulnerability management.
