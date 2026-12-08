/**
 * Sample documents so anyone can try the chatbot in one click, with no
 * upload needed. The texts are deliberately fact-dense (numbers, dates,
 * names, procedures) so questions have findable, citable answers.
 */

export interface SampleDoc {
  title: string;
  filename: string;
  text: string;
}

export const SAMPLE_DOCS: SampleDoc[] = [
  {
    title: "Acme Cloud Storage — User Guide",
    filename: "acme-cloud-storage-guide.txt",
    text: `Acme Cloud Storage — User Guide (version 3.2, updated March 2026)

Welcome to Acme Cloud Storage. This guide explains plans, storage limits, sharing, security and support.

Plans and pricing. Acme offers three plans. The Free plan includes 15 GB of storage and a 100 MB maximum file size. The Pro plan costs 9 dollars per month and includes 2 TB of storage, a 5 GB maximum file size, and file version history for 180 days. The Business plan costs 29 dollars per user per month and includes unlimited storage, a 20 GB maximum file size, version history for 365 days, and priority support with a 4 hour response time.

Refunds. You can request a full refund within 30 days of purchase if you have used less than 10 GB of storage on a paid plan. Refunds are processed within 5 to 7 business days to the original payment method. After 30 days, refunds are only given if the service was unavailable for more than 48 consecutive hours.

Sharing files. To share a file, select it and click Share. You can create a public link, or invite specific people by email. Links can be set to expire after 7 days, 30 days, or never. You can also protect a shared link with a password. Anyone with a link can view the file, but only invited editors can change it.

Security. All files are encrypted in transit with TLS 1.3 and at rest with AES-256 encryption. Two-factor authentication is available on Pro and Business plans and can be enabled in Settings, then Security. Acme never sells user data and stores data in data centres in Frankfurt, Germany and Virginia, United States.

Support. Free plan users can contact support by email with a response time of up to 72 hours. Pro users get chat support with a response time of up to 12 hours. Business users get priority support with a 4 hour response time and a dedicated account manager.

File recovery. Deleted files stay in the Trash for 30 days before they are permanently removed. Pro and Business users can restore earlier versions of a file for up to 180 days on Pro and 365 days on Business.`,
  },
  {
    title: "Northwind Traders — Remote Work Policy",
    filename: "northwind-remote-work-policy.txt",
    text: `Northwind Traders — Remote Work Policy (effective 1 January 2026)

Purpose. This policy sets out how remote work operates at Northwind Traders for all full-time employees.

Eligibility. Employees who have completed their 3 month probation period may work remotely up to 4 days per week. New joiners work from the office for their first 3 months. Contractors are not covered by this policy.

Working hours. Core hours are 10:00 AM to 3:00 PM Pakistan Standard Time, during which every employee must be reachable on Slack and email. Outside core hours, teams agree their own schedules with their manager. All employees must attend the Monday 9:30 AM team stand-up.

Equipment. Northwind provides a laptop, a 27 inch monitor, a keyboard and a mouse. The company pays a home-office allowance of 15,000 PKR per month. Internet costs are reimbursed up to 8,000 PKR per month against a submitted bill.

Annual leave. Full-time employees receive 24 days of annual leave per year, plus 10 public holidays. Leave must be requested at least 7 days in advance through the HR portal, and no more than 10 consecutive days may be taken without director approval. Unused leave of up to 5 days may be carried into the next year.

Sick leave. Employees receive 12 days of paid sick leave per year. A medical certificate is required for sick leave longer than 2 consecutive days. Sick leave does not carry over to the next year.

Meetings. All meetings must have an agenda shared at least 24 hours in advance. The weekly all-hands meeting is every Thursday at 4:00 PM. Meeting-free focus time is Wednesday 9:00 AM to 12:00 PM for all engineering staff.

Expenses. Travel to the office for team days is reimbursed at 45 PKR per kilometre. Meals during client meetings are reimbursed up to 3,500 PKR per person. Expense claims must be submitted within 30 days.`,
  },
];
