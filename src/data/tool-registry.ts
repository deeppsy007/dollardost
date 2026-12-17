export type ToolCategory =
  | "creator-stack"
  | "currency-calculators"
  | "tax-compliance"
  | "payments-documentation"
  | "business-income-planning";

export type ToolStatus = "live" | "planned";

export type ToolFamily = "creator-financial-toolkit" | "currency";

export interface ToolDefinition {
  id: string;
  title: string;
  description: string;
  category: ToolCategory;
  family: ToolFamily;
  icon: string;
  href: string;
  status: ToolStatus;
}

export const toolRegistry: ToolDefinition[] = [
  {
    id: "global-payment-legality-checker",
    title: "Global Payment Legality Checker",
    description:
      "Review cross-border service payments, recipient-country foreign-exchange requirements and supporting evidence.",
    category: "payments-documentation",
    family: "creator-financial-toolkit",
    icon: "LEGAL",
    href: "/global-payment-legality-checker/",
    status: "live",
  },
  {
    id: "india-gst-readiness",
    title: "India GST Information Readiness Checker",
    description:
      "Collect supplier and income-source facts before a qualified Indian GST review.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "GST",
    href: "/india/gst-readiness/",
    status: "live",
  },
  // CREATOR & FREELANCER FINANCIAL TOOLKIT - 12 TOOLS

  {
    id: "india-income-tax-estimator",
    title: "India Income Tax Estimator",
    description:
      "Assess Indian tax-period income, deductions, presumptive assessments and provisional calculation readiness.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "IN",
    href: "/india/income-tax-calculator/",
    status: "live",
  },
  {
    id: "india-44ada-assessment",
    title: "India Section 44ADA Assessment",
    description:
      "Review presumptive-profession eligibility and lower-profit, books and audit considerations.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "IN",
    href: "/india/44ada-calculator/",
    status: "live",
  },
  {
    id: "creator-stack-india",
    title: "Creator Stack India",
    description:
      "Manage creator income, platform fees, payment routes, cash flow, expenses and India-specific tax readiness.",
    category: "creator-stack",
    family: "creator-financial-toolkit",
    icon: "IN",
    href: "/creator-stack-india-calculator/",
    status: "live",
  },
  {
    id: "creator-stack-pkr",
    title: "Creator Stack Pakistan",
    description:
      "Plan creator and freelance income in Pakistan, including international payouts, PKR conversion, platform fees, FX costs and business expenses.",
    category: "creator-stack",
    family: "creator-financial-toolkit",
    icon: "PK",
    href: "/creator-stack-pkr-calculator/",
    status: "live",
  },
  {
    id: "creator-stack-bdt",
    title: "Creator Stack Bangladesh",
    description: "Plan Bangladesh creator income, BDT payouts, platform deductions, foreign exchange costs and local tax and compliance readiness.",
    category: "creator-stack",
    family: "creator-financial-toolkit",
    icon: "BD",
    href: "/creator-stack-bdt-calculator/",
    status: "live",
  },
  {
    id: "bangladesh-income-tax-readiness",
    title: "Bangladesh Income Tax & Exemption Readiness",
    description: "Organise e-TIN, income records, banking evidence, tax deductions and exemption-review documents.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "BD",
    href: "/bangladesh/income-tax-readiness/",
    status: "live",
  },
  {
    id: "bangladesh-creator-platform-income-assessment",
    title: "Bangladesh Creator Platform Income Assessment",
    description: "Reconcile creator platform revenue, deductions, payout statements and bank credits.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "BD",
    href: "/bangladesh/creator-platform-income-assessment/",
    status: "live",
  },
  {
    id: "bangladesh-export-remittance-readiness",
    title: "Bangladesh Export Income & Remittance Readiness",
    description: "Organise service-export contracts, invoices, inward remittance evidence and bank records.",
    category: "payments-documentation",
    family: "creator-financial-toolkit",
    icon: "BD",
    href: "/bangladesh/export-income-remittance-readiness/",
    status: "live",
  },
  {
    id: "bangladesh-vat-service-classification-readiness",
    title: "Bangladesh VAT & Service Classification Readiness",
    description: "Prepare creator service descriptions, NBR classification and VAT evidence for review.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "BD",
    href: "/bangladesh/vat-service-classification-readiness/",
    status: "live",
  },  {
    id: "pakistan-fbr-income-tax-readiness",
    title: "Pakistan FBR Income Tax Readiness",
    description: "Organise FBR taxpayer details, income records, expenses, return information and withholding evidence.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "PK",
    href: "/pakistan/fbr-income-tax-readiness/",
    status: "live",
  },
  {
    id: "pakistan-creator-platform-tax-assessment",
    title: "Pakistan Creator Platform Tax Assessment",
    description: "Review platform monetisation receipts, Section 154B considerations and withholding evidence.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "PK",
    href: "/pakistan/creator-platform-tax-assessment/",
    status: "live",
  },
  {
    id: "pakistan-export-remittance-readiness",
    title: "Pakistan Export Income & Remittance Readiness",
    description: "Organise foreign-client service income, PSEB information and bank remittance evidence.",
    category: "payments-documentation",
    family: "creator-financial-toolkit",
    icon: "PK",
    href: "/pakistan/export-income-remittance-readiness/",
    status: "live",
  },
  {
    id: "pakistan-provincial-sales-tax-readiness",
    title: "Pakistan Provincial Sales Tax Readiness",
    description: "Identify the relevant provincial or territorial authority and organise sales tax readiness evidence.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "PK",
    href: "/pakistan/provincial-sales-tax-readiness/",
    status: "live",
  },  {
    id: "creator-stack",
    title: "Creator Stack Calculator",
    description:
      "Combine income across creator and freelance platforms, payment routes and currencies.",
    category: "creator-stack",
    family: "creator-financial-toolkit",
    icon: "GL",
    href: "/creator-stack-calculator/",
    status: "live",
  },
  {
    id: "w8ben-risk-checker",
    title: "W-8BEN Withholding Risk Checker",
    description:
      "Understand potential US withholding risks and W-8BEN considerations.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "US",
    href: "/w8ben-withholding-risk-checker/",
    status: "planned",
  },
  {
    id: "fira-firc-finder",
    title: "FIRA / FIRC Missing Document Finder",
    description:
      "Identify missing foreign inward remittance documentation.",
    category: "payments-documentation",
    family: "creator-financial-toolkit",
    icon: "DOC",
    href: "/fira-firc-document-finder/",
    status: "planned",
  },
  {
    id: "platform-fee-tracker",
    title: "Platform Fee Change Tracker",
    description:
      "Track platform fee changes and potential effects on creator earnings.",
    category: "payments-documentation",
    family: "creator-financial-toolkit",
    icon: "FEE",
    href: "/platform-fee-change-tracker/",
    status: "planned",
  },
  {
    id: "gst-lut-tracker",
    title: "GST LUT Eligibility & Deadline Tracker",
    description:
      "Explore LUT eligibility considerations and important filing deadlines.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "LUT",
    href: "/gst-lut-tracker/",
    status: "planned",
  },
  {
    id: "advance-tax-calculator",
    title: "Advance Tax Calculator & Reminder",
    description:
      "Estimate advance tax instalments and track important payment dates.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "TAX",
    href: "/advance-tax-calculator/",
    status: "planned",
  },
  {
    id: "invoice-purpose-code-selector",
    title: "Invoice & Purpose Code Selector",
    description:
      "Find relevant invoice, purpose-code and SAC-code information.",
    category: "payments-documentation",
    family: "creator-financial-toolkit",
    icon: "INV",
    href: "/invoice-purpose-code-selector/",
    status: "planned",
  },
  {
    id: "client-payment-risk-checker",
    title: "Client Payment Risk Checker",
    description:
      "Review payment-method and cross-border client-payment considerations.",
    category: "payments-documentation",
    family: "creator-financial-toolkit",
    icon: "RISK",
    href: "/client-payment-risk-checker/",
    status: "planned",
  },
  {
    id: "llc-vs-proprietor",
    title: "US LLC vs Indian Sole Proprietor",
    description:
      "Compare business-structure considerations for cross-border earners.",
    category: "business-income-planning",
    family: "creator-financial-toolkit",
    icon: "LLC",
    href: "/us-llc-vs-indian-proprietor/",
    status: "planned",
  },
  {
    id: "creator-income-split",
    title: "Creator Income Split Calculator",
    description:
      "Explore income scenarios involving freelance, salary and creator earnings.",
    category: "business-income-planning",
    family: "creator-financial-toolkit",
    icon: "SPLIT",
    href: "/creator-income-split-calculator/",
    status: "planned",
  },
  {
    id: "bank-rejection-decoder",
    title: "Bank Rejection Reason Decoder",
    description:
      "Understand possible reasons for rejected international payments.",
    category: "payments-documentation",
    family: "creator-financial-toolkit",
    icon: "BANK",
    href: "/bank-rejection-decoder/",
    status: "planned",
  },
  {
    id: "creator-compliance-dashboard",
    title: "Creator Compliance Dashboard",
    description:
      "Bring recurring creator tax and payment-compliance tasks together.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "TASK",
    href: "/creator-compliance-dashboard/",
    status: "planned",
  },

  // SEPARATE CURRENCY CALCULATOR FAMILY

  {
    id: "global-currency-calculator",
    title: "Global Currency Calculator",
    description:
      "Calculate international currency conversions, fees and estimated payouts.",
    category: "currency-calculators",
    family: "currency",
    icon: "FX",
    href: "#calculator",
    status: "live",
  },
  {
    id: "usd-to-inr",
    title: "USD to INR Calculator",
    description: "Convert US dollars to Indian rupees and estimate payout costs.",
    category: "currency-calculators",
    family: "currency",
    icon: "IN",
    href: "/usd-to-inr-calculator/",
    status: "live",
  },
  {
    id: "usd-to-pkr",
    title: "USD to PKR Calculator",
    description: "Convert US dollars to Pakistani rupees and estimate payout costs.",
    category: "currency-calculators",
    family: "currency",
    icon: "PK",
    href: "/usd-to-pkr-calculator/",
    status: "live",
  },
  {
    id: "usd-to-bdt",
    title: "USD to BDT Calculator",
    description: "Convert US dollars to Bangladeshi taka and estimate payout costs.",
    category: "currency-calculators",
    family: "currency",
    icon: "BD",
    href: "/usd-to-bdt-calculator/",
    status: "live",
  },
  {
    id: "usd-to-php",
    title: "USD to PHP Calculator",
    description: "Convert US dollars to Philippine pesos and estimate payout costs.",
    category: "currency-calculators",
    family: "currency",
    icon: "PH",
    href: "/usd-to-php-calculator/",
    status: "live",
  },
  {
    id: "usd-to-ngn",
    title: "USD to NGN Calculator",
    description: "Convert US dollars to Nigerian naira and estimate payout costs.",
    category: "currency-calculators",
    family: "currency",
    icon: "NG",
    href: "/usd-to-ngn-calculator/",
    status: "live",
  },
  {
    id: "us-tax-forms-checker",
    title: "W-8BEN / W-9 / W-8BEN-E Form Checker",
    description: "Identify the likely U.S. tax documentation form for creator, freelancer and business payments, with specialist-review flags for exceptions.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "US",
    href: "/us-tax-forms-checker/",
    status: "live",
  },
  {
    id: "us-withholding-calculator",
    title: "US Tax Withholding Review for International Creators",
    description: "Review US income sourcing and potential withholding considerations for payments to creators and freelancers in India, Pakistan and Bangladesh.",
    category: "tax-compliance",
    family: "creator-financial-toolkit",
    icon: "US",
    href: "/us-withholding-calculator/",
    status: "live",
  },
];
