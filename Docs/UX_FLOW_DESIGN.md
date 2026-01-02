# Master-Business-OS: Best-in-Class UX Flow Design

**Version:** 1.0 (Production-Ready)
**Status:** Approved for Implementation
**Principles:** Speed, Clarity, Zero-Confusion, Error-Prevention

---

## 1. Global App Flow
**Goal:** Minimize time from "Open App" to "Productive Work".

### Flow Diagram
1.  **Entry**: User visits root URL `/`.
2.  **Auth Check (Invisible)**:
    *   *If Valid Token*: INSTANT redirect to `Default Landing` based on Role.
    *   *If Invalid/Null*: Redirect to `/login`.
3.  **Login Screen**:
    *   **Focus**: Cursor auto-focuses on "Email" input.
    *   **Action**: "Sign In" button (Primary). Enter key submits.
    *   **Feedback**: Button shows "Signing in..." spinner.
    *   **Success**: Smooth fade out -> Redirects to Dashboard.
    *   **Failure**: Shake animation on card. Clear text: "Invalid credentials. Please try again." (No ambiguous "Error 500").

### Default Landing by Role
| Role | Landing Page | Rationale |
| :--- | :--- | :--- |
| **OWNER** | `/dashboard` | Needs immediate high-level overview and health stats. |
| **ADMIN** | `/dashboard` (or `/tasks`) | Needs to see pending actions and alerts immediately. |
| **STAFF** | `/profile` (or `/schedule`) | only needs to see their own status/shifts. Zero clutter. |

---

## 2. Sidebar Navigation Flow
**Goal:** Muscle-memory navigation. Never more than 1 click to switch contexts.

### Organization
*   **Header**: Brand Logo (Click -> Dashboard).
*   **Group 1: Core (Daily Usage)**
    *   `Dashboard` (Icon: Grid)
    *   `Inventory` (Icon: Box) - *Badge: Low Stock Count*
    *   `Employees` (Icon: Users)
*   **Group 2: Finance (High Stakes)**
    *   `Payroll` (Icon: Dollar) - *Badge: "Due" if near date*
    *   `Reports` (Icon: Chart)
*   **Footer**:
    *   `Settings` (Icon: Gear)
    *   `Logout` (Icon: LogOut) - *Distinct styling (e.g., dimmed text)*

### Behavior
*   **Desktop**: Always visible. Active tab is highlighted with background color + accent border.
*   **Mobile**: Hamsberger menu. Drawer slides from Left. Clicking a link closes drawer immediately.
*   **Scanning**: Use Icons + Text. High contrast for active state.

---

## 3. Dashboard UX Flow
**Goal:** The "Morning Coffee" screen. Answer "Is my business healthy today?" in 5 seconds.

### Layout Priority
1.  **Top Row (Metrics)**:
    *   *Total Employees* (Active)
    *   *Inventory Value* (Currency)
    *   *Low Stock Alerts* (Red if > 0)
    *   *Pending Payroll* (Orange if action needed)
2.  **Middle Section (Activity)**:
    *   *Left*: "Quick Actions" (Add Staff, Add Stock, Run Payroll).
    *   *Right*: "Recent Activity" (Who logged in, what was sold - read-only log).
3.  **Bottom Section (Visuals)**:
    *   Simple Trend Chart (Attedance or Stock movement).

### Rules
*   **DO**: Show skeletons while loading data.
*   **DO NOT**: Auto-refresh aggressively (causes layout shift). Use "Last updated: 1m ago" + Manual Refresh button.

---

## 4. Employee Management Flow
**Goal:** frictionless CRUD operations.

### The List View
*   **Default**: Active employees only.
*   **Filter**: Simple pill toggles: [All] [Active] [Inactive].
*   **Search**: Real-time filtering by Name/Role.
*   **Columns**: Name (Avatar + Text), Role (Badge), Status (Dot), Actions (Edit/View).

### The "Add/Edit" Experience
*   **Context**: Modal overlay (Never leave the list context).
*   **Flow**:
    1.  Click "Add Employee".
    2.  Modal opens. Cursor focus on "First Name".
    3.  Tab key navigates logically: Name -> Role -> Salary -> Date.
    4.  **Save Action**:
        *   Primary Button bottom-right.
        *   Disabled if validation fails.
    5.  **Success**: Modal closes, Toast notification "Employee Added", List updates instantly (Optimistic UI).

---

## 5. Payroll UX Flow (CRITICAL)
**Goal:** Anxiety reduction. Zero accidental clicks.

### The "Wizard" Pattern
*   *Never* a single button to "Pay All". Steps are mandatory.

**Step 1: The Draft (Review)**
*   Shows list of employees calculated for the month.
*   Editable fields: "Bonus", "Deductions".
*   **Validation**: Highlight huge variances (e.g., Salary > 200% of base) in yellow warning.
*   *Action*: "Process Preview".

**Step 2: The Confirmation (Lock)**
*   Read-only summary.
*   "Total Payroll Cost: $X,XXX".
*   "Bank Balance Check" (if API available) or "Ensure funds available".
*   *Action*: "Finalize Payroll" (Requires double-click or confirmation dialog).

**Step 3: Success**
*   Confetti or Green Checkmark.
*   Link to "Download Slips".
*   Redirect to Reports.

---

## 6. Inventory UX Flow
**Goal:** Speed. Inventory usually happens while holding a physical box.

### Interaction Design
*   **Stock In/Out**:
    *   Don't open full edit form.
    *   Use inline "+" and "-" buttons or a quick "Adjustment" popover.
    *   Flow: Click Item -> Click "Adjust Stock" -> Enter Number (+5 or -5) -> Reason (Optional) -> Save.
*   **Visuals**:
    *   Low stock rows highlighted with faint red background.
    *   Images (thumbnails) are critical for identification.

---

## 7. Reports UX Flow
**Goal:** Calm analysis. Read-only.

*   **Default View**: Current Month.
*   **Interactions**:
    *   Date Range Picker: [This Month] [Last Month] [This Year] [Custom].
    *   Export Actions: Clearly visible "Export to CSV/PDF" top right.
    *   Drill-down: Clicking a bar in a chart filters the table below it.
*   **Data Density**: High. Use tables with sorting. Allow user to see granular data if they need to.

---

## 8. Mobile UX Flow (Factory Floor Ready)
**Goal:** Single-handed operation.

*   **Navigation**: Bottom Tab Bar might be better than Burger Menu for top 3 actions (Dashboard, Inventory, Scan).
*   **Touch Targets**: Minimum 44px height for all buttons/inputs.
*   **Inputs**:
    *   Use native keypads (Numeric keypad for Stock/Salary).
    *   Disable auto-correct on Name/Email fields.
*   **Layout**: Single column only. Stack cards vertically.

---

## 9. Error, Empty, Loading State UX

### Loading
*   **Do**: Skeleton loaders (gray pulsating bars) matching the expected content shape.
*   **Do Not**: Full screen blocking spinners unless submitting data.

### Empty States (No Data)
*   **Visual**: Friendly illustration (gray scale).
*   **Text**: "No employees found."
*   **Call to Action**: "Add your first employee" (Primary Button). Never a dead end.

### Error States
*   **Context**:
    *   *Field Error*: Red border + text below input.
    *   *Form Error*: Global alert at top of modal.
    *   *System Error*: Toast notification (auto-dismiss 5s).
*   **Content**: "Something went wrong" is forbidden. Use: "Could not save changes. Please check your connection and try again."

---

## 10. Danger Actions UX
**Goal**: Prevent "Fat finger" destruction.

### The "Destructive" Pattern
*   **Visuals**: Red buttons. Red text.
*   **Flow**:
    1.  User clicks "Delete".
    2.  Modal appears: "Delete [Item Name]?"
    3.  Warning text: "This action cannot be undone."
    4.  **Requirement**: For critical items (e.g., deleting a Admin User), require typing "DELETE" in a text box to enable the button.
    5.  **Audit**: Log who deleted what and when.

---

## UX Validation Checklist
- [ ] Can a user login and reach dashboard in < 3 clicks?
- [ ] Is the primary action on every screen the most prominent element?
- [ ] Do destructive actions require 2 steps?
- [ ] Is there immediate feedback (active state, spinner, toast) for every click?
- [ ] Does the mobile view require horizontal scrolling? (Should be NO).
- [ ] Are all dates formatted relative (e.g., "Today", "2 days ago") for activity logs, but absolute (DD/MM/YYYY) for official records?
