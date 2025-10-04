# 📚 Immutable Attendance Ledger for School Funding

Welcome to a transparent solution for tracking school attendance in aid-dependent regions! This Web3 project uses the Stacks blockchain and Clarity smart contracts to create an immutable ledger that ensures accurate, tamper-proof attendance records. By tying funding allocation directly to verified attendance data, it combats corruption, reduces fraud, and promotes fair distribution of educational aid in underserved areas.

## ✨ Features

🔒 Immutable recording of daily student attendance  
📊 Automated funding calculations based on verified attendance metrics  
🏫 Secure registration for schools, students, and teachers  
💰 Token-based funding disbursement to prevent mismanagement  
🔍 Public verification tools for donors and auditors  
🚫 Anti-fraud mechanisms to detect and prevent duplicate or falsified entries  
📈 Reporting dashboards for real-time insights into attendance trends  
🛡️ Governance controls for system updates and dispute resolution  

## 🛠 How It Works

### For Teachers
- Authenticate via TeacherRegistry.  
- Submit daily attendance using AttendanceRecorder (e.g., call `record-attendance` with student IDs and timestamps).  
- Entries are hashed and stored immutably to prevent alterations.

### For School Administrators
- Register the school and students through SchoolRegistry and StudentRegistry.  
- Monitor funding via FundingCalculator and request disbursements from TokenDisbursement.  
- Use VerificationAudit to generate compliance reports for donors.

### For Donors and Aid Organizations
- Query the ledger using VerificationAudit to confirm attendance data (e.g., call `get-attendance-history` for a school).  
- Fund the system by depositing into TokenDisbursement, where allocations are automatically handled based on immutable metrics.  
- Participate in Governance for oversight on system rules.

### For Auditors
- Leverage VerificationAudit and Governance contracts to inspect the entire chain of records.  
- Detect anomalies, such as unusual attendance patterns, through built-in query functions.
