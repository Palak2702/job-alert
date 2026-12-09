// Role keywords matched against job titles (word match, case-insensitive)
export const MAX_AGE_DAYS = 10;

export const TITLE_KEYWORDS = [
  "software engineer", "software developer", "software development engineer", "sde",
  "full stack", "fullstack", "web developer", "backend developer",
  "php", "laravel", "vue", "devops", "cloud engineer", "aws",
];

// Skip titles containing these
export const EXCLUDE_KEYWORDS = [
  "senior", "sr.", "lead", "principal", "staff", "manager", "architect", "director", "head of",
];

// Location must match one of these when the location is known. Unknown locations pass.
export const LOCATIONS = [
  "gurugram", "gurgaon", "noida", "jaipur", "delhi", "new delhi", "ahmedabad", "surat",
  "bengaluru", "bangalore", "hyderabad", "pune", "chennai", "mumbai",
  "remote", "hybrid", "pan india", "india",
];

// type: "greenhouse" | "lever" | "workday" | "browser"
// browser = opens the careers page in headless Chrome and reads its links (works for most sites)
export const COMPANIES = [
  // Indian IT services and consulting
  { name: "Accenture", type: "browser", url: "https://www.accenture.com/in-en/careers/jobsearch" },
  { name: "LTIMindtree", type: "browser", url: "https://www.ltimindtree.com/careers/" },
  { name: "L&T Technology Services", type: "browser", url: "https://www.ltts.com/careers" },
  { name: "TCS", type: "browser", url: "https://www.tcs.com/careers" },
  { name: "Wipro", type: "browser", url: "https://careers.wipro.com" },
  { name: "Infosys", type: "browser", url: "https://www.infosys.com/careers.html" },
  { name: "HCLTech", type: "browser", url: "https://www.hcltech.com/careers" },
  { name: "Tech Mahindra", type: "browser", url: "https://careers.techmahindra.com" },
  { name: "Cognizant", type: "browser", url: "https://careers.cognizant.com" },
  { name: "Capgemini", type: "browser", url: "https://www.capgemini.com/in-en/careers/" },
  { name: "Nagarro", type: "browser", url: "https://www.nagarro.com/en/careers" },
  { name: "Deloitte", type: "browser", url: "https://www2.deloitte.com/in/en/careers.html" },
  { name: "IBM", type: "browser", url: "https://www.ibm.com/in-en/careers/search" },
  { name: "EXL", type: "browser", url: "https://www.exlservice.com/careers" },
  { name: "Thoughtworks", type: "browser", url: "https://www.thoughtworks.com/careers/jobs" },

  // Global tech MNCs with India offices
  { name: "Oracle", type: "browser", url: "https://careers.oracle.com/jobs/" },
  { name: "SAP", type: "browser", url: "https://jobs.sap.com/" },
  { name: "Adobe", type: "browser", url: "https://careers.adobe.com/us/en" },
  { name: "Microsoft", type: "browser", url: "https://careers.microsoft.com/v2/global/en/home.html" },
  { name: "Amazon", type: "browser", url: "https://www.amazon.jobs/en/search?country%5B%5D=IND" },
  { name: "Cisco", type: "browser", url: "https://jobs.cisco.com/jobs/SearchJobs/" },
  { name: "Dell", type: "browser", url: "https://jobs.dell.com/" },
  { name: "Intel", type: "browser", url: "https://jobs.intel.com/en/search-jobs" },
  { name: "Salesforce", type: "browser", url: "https://careers.salesforce.com/en/jobs/" },
  { name: "PayPal", type: "browser", url: "https://careers.paypal.com/search-jobs" },
  { name: "Uber", type: "browser", url: "https://www.uber.com/global/en/careers/list/" },

  // Product companies and startups
  { name: "Razorpay", type: "browser", url: "https://razorpay.com/careers/" },
  { name: "Zerodha", type: "browser", url: "https://zerodha.com/careers" },
  { name: "Postman", type: "browser", url: "https://www.postman.com/company/careers/" },
  { name: "Groww", type: "browser", url: "https://groww.in/careers" },
  { name: "Chargebee", type: "browser", url: "https://www.chargebee.com/careers/" },
  { name: "Freshworks", type: "browser", url: "https://www.freshworks.com/company/careers/" },
  { name: "Zoho", type: "browser", url: "https://www.zoho.com/careers/" },
  { name: "Flipkart", type: "browser", url: "https://www.flipkartcareers.com/#!/joblist" },
  { name: "Paytm", type: "browser", url: "https://paytm.com/careers" },
  { name: "Multiplier", type: "browser", url: "https://www.multiplier.com/careers" },
  { name: "Incubyte", type: "browser", url: "https://www.incubyte.co/careers" },

  // Your own shortlist from earlier
  { name: "Softsensor.ai", type: "browser", url: "https://softsensor.ai/careers/" },
  { name: "Marktine", type: "browser", url: "https://www.marktine.com/careers" },
  { name: "Sarv", type: "browser", url: "https://sarv.com/careers" },
  { name: "Dotsquares", type: "browser", url: "https://www.dotsquares.com/careers" },
  { name: "Gigmo Solutions", type: "browser", url: "https://www.gigmo.com/careers" },
  { name: "Collegedunia", type: "browser", url: "https://collegedunia.com/careers" },
  { name: "Indiagold", type: "browser", url: "https://www.indiagold.com/careers" },
];