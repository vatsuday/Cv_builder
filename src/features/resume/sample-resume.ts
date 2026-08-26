import { contentSchema, type ResumeContent } from "./content";

/* The sample persona: powers gallery card previews for users with no resume yet,
   and the "Try with a sample resume" starter on the dashboard. Browser-safe. */

export const SAMPLE_TITLE = "Sample resume — Diya";
export const SAMPLE_TARGET_ROLE = "Retail Sales Associate";

export const SAMPLE_CONTENT: ResumeContent = contentSchema.parse({
  header: { name: "Diya Agarwal", title: "Retail Sales Professional", email: "d.agarwal@sample.in", phone: "+91 11 5555 3345", location: "New Delhi, India", links: [] },
  sections: [
    { id: "p1", type: "summary", title: "Summary", text: "Customer-focused retail sales professional with 5 years of experience providing quality product recommendations and exceeding revenue targets.", items: [] },
    { id: "p2", type: "experience", title: "Experience", text: "", items: [
      { id: "e1", title: "Retail Sales Associate", subtitle: "ZARA", dateRange: "02/2017 - Current", location: "New Delhi", description: "", bullets: ["Increased monthly sales 10% by effectively upselling and cross-selling products.", "Prevented store losses by leveraging awareness and attention to detail.", "Processed payments and maintained accurate drawers."], tags: [] },
      { id: "e2", title: "Barista", subtitle: "Dunkin' Donuts", dateRange: "03/2015 - 01/2017", location: "", description: "", bullets: ["Upsold seasonal drinks and pastries, boosting average store sales by ₹1500 weekly.", "Trained entire staff of 15 baristas in new program offerings."], tags: [] },
    ] },
    { id: "p3", type: "education", title: "Education", text: "", items: [{ id: "e3", title: "Diploma in Financial Accounting", subtitle: "Oxford Software Institute", dateRange: "2016", location: "", description: "", bullets: [], tags: [] }] },
    { id: "p4", type: "skills", title: "Skills", text: "", items: [{ id: "e4", title: "", subtitle: "", dateRange: "", location: "", description: "", bullets: [], tags: ["Cash register operation", "POS systems", "Sales expertise", "Teamwork", "Inventory management", "Recordkeeping"] }] },
  ],
});
