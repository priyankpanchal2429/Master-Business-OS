# Master-Business-OS: Operational Manual & UAT

**Version:** 1.0 (Go-Live Ready)
**Audience:** Owners, Admins, Operations Managers
**Status:** REQUIRED READING for system operators

---

## 1. User Acceptance Test (UAT) Checklists
*Before going live, each role must perform these actions to confirm valid system behavior.*

### 👤 Role: OWNER
- [ ] **Login**: Log in with owner credentials. Dashboard loads in < 2 seconds.
- [ ] **Review**: Check "Revenue Trend" and "Inventory Value" on Dashboard. Do numbers match reality?
- [ ] **Access**: Attempt to delete a critical Admin. System should prompt for password confirmation.
- [ ] **Report**: Generate a "Monthly Financial Report". Check totals.

### 🛡️ Role: ADMIN (Manager)
- [ ] **Onboard**: Add a new employee. Use a real name. Verify status is "Active".
- [ ] **Inventory**: Search for a product. "Adjust Stock" by +1. Verify total updates immediately.
- [ ] **Payroll**: Open Payroll Draft. Edit a bonus field. Verify "Total Payout" changes.
- [ ] **Security**: Log out. Try to hit `/dashboard` URL directly. System must redirect to Login.

### 👷 Role: STAFF
- [ ] **Login**: Log in. Verify *only* "My Profile" or basic dashboard is visible.
- [ ] **Restriction**: Attempt to access `/payroll`. System must show "Access Denied" or redirect.
- [ ] **View**: Check own details (Name, Role). Verify spelling is correct.

---

## 2. Standard Operating Procedures (SOPs)

### 📋 SOP-01: Employee Onboarding
**When:** New hire joins.
**Who:** Admin.

1.  **Collect Info:** Get Full Name, Personal Email, Role, and Base Salary.
2.  **Navigate:** Go to **Employees** -> click **+ Add Employee**.
3.  **Input:** Fill all fields.
    *   *Note:* Default status is "Active".
4.  **Verify:** Ask employee to check their email for welcome credentials.
5.  **Test:** Ask employee to log in once to change their password.

### 💰 SOP-02: Monthly Payroll Run (Danger Zone)
**When:** 25th - 30th of every month.
**Who:** Owner or Senior Admin.

1.  **Preparation (Day 25):**
    *   Navigate to **Payroll**.
    *   Review "Attendance" column for any absences.
    *   Navigate to **Employees** to ensure no terminated staff are marked "Active".
2.  **Drafting (Day 26-28):**
    *   Click **Run Payroll**.
    *   **Review Draft:** Check each row. Add "Bonuses" or "Deductions" (e.g., Advances) here.
    *   *Warning:* If a salary looks wrong, DO NOT finalize. Edit the Employee profile first, then refresh draft.
3.  **Finalization (Day 30):**
    *   Review "Total Payout" figure.
    *   **Check Bank Function:** Ensure bank balance > Total Payout.
    *   Click **Finalize Payroll**. Confirm the danger prompt.
    *   **STOP:** Once clicked, pay slips are generated. This cannot be undone.

### 📦 SOP-03: Inventory Movement
**When:** Daily.
**Who:** Admin / Staff.

*   **Stock In (Receiving Goods):**
    1.  Go to **Inventory**.
    2.  Search Item -> Click **+ (Stock In)**.
    3.  Enter Quantity from Delivery Note.
    4.  *Optional:* Add Delivery Note # in reasoning.

*   **Stock Out (Sales/Usage):**
    1.  Go to **Inventory**.
    2.  Search Item -> Click **- (Stock Out)**.
    3.  Enter Quantity used.

*   **Adjustment (Breakage/Loss):**
    1.  Go to **Inventory**.
    2.  Select **Adjustment**.
    3.  Enter negative quantity for loss (e.g., -5).
    4.  **Mandatory:** Select Reason: "Damaged" or "Expired".

---

## 3. Failure Handling SOPs

### SOP-ERR-01: Payroll Mistake Correction
*Scenario: You finalized payroll, but John's bonus was missing.*
**Rule: DO NOT attempt to "Un-finalize" via tricks.**

1.  **Immediate Action:** Note the missing amount.
2.  **Correction:**
    *   Go to **Payroll** (Next Month's Draft) OR Special "Ad-hoc" run if supported.
    *   Add a line item "Arrears / Adjustment".
    *   Enter the missing amount.
    *   Add Note: "Correction for [Month] - Missing Bonus".
3.  **Communication:** Inform Employee: "It will appear in next cycle."

### SOP-ERR-02: User Locked Out
*Scenario: Admin forgot password or left company.*

1.  **If Admin Forgot:** Owner logs in -> Employees -> Find Admin -> Click "Reset Password".
2.  **If Owner Locked Out:** Requires direct database access (Contact Technical Support). **Do not attempt to fix strictly through frontend.**

---

## 4. Go-Live Checklist (Routine)

### 🌅 Daily Start (09:00 AM)
- [ ] Log in to Dashboard.
- [ ] Check **Inventory Alerts** (Top row, red trend).
    - *Action:* Order stock if items are critical.
- [ ] Check **Employee Attendance** (if integrated).

### 📅 Weekly Review (Friday)
- [ ] Review **Inventory Value**. Is it dropping too fast? (Possible theft/waste).
- [ ] Check **New Employee** list. Are profiles complete?

### 🗓️ Monthly Close (30th)
- [ ] **Payroll Run** (See SOP-02).
- [ ] **Generate Reports**: Save "Profit & Loss" PDF to external drive.
- [ ] **User Audit**: Mark leavers as "Inactive".

---

## 5. Post-Go-Live Monitoring

### 🟢 Green State (Normal)
*   Dashboard loads < 2s.
*   Search returns results instantly.
*   Login works first try.

### 🟡 Yellow State (Warning - Monitor)
*   "Spinning" loaders take > 5s.
*   Inventory stock numbers don't match physical count frequently.
*   **Action:** Operations Manager to investigate process compliance.

### 🔴 Red State (STOP Operations)
*   **Payroll Calculation Error:** "Total Payout" is $0 or NaN.
    *   *Action:* **STOP.** Do not finalize. Contact Support.
*   **Data Disappearance:** Employee list is empty.
    *   *Action:* **STOP.** Do not add new data. Contact Support immediately to restore backup.
