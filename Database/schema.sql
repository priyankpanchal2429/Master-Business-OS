-- Enable UUID extension for primary keys
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- 1. ACCESS CONTROL & IDENTITY (Module: Auth)
-- =============================================

-- Users: Core identity.
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('OWNER', 'ADMIN', 'STAFF')),
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
    last_login TIMESTAMP WITH TIME ZONE,
    
    -- Audit & Soft Delete
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE
);

-- Optimization: Fast lookup for active users (login flow)
CREATE INDEX idx_users_email_active ON users(email) WHERE deleted_at IS NULL;


-- Sessions: Stateless JWT refresh tokens.
CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- If user hard deleted (rare utils), kill sessions
    refresh_token_hash VARCHAR(255) NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);


-- =============================================
-- 2. EMPLOYEE MANAGEMENT (Module: HR)
-- =============================================

-- Employees: Profile data.
-- LINK: 1:1 with Users.
CREATE TABLE employees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE RESTRICT, -- Cannot delete user if employee exists
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    job_title VARCHAR(100),
    department VARCHAR(100),
    base_salary DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE
);

-- Optimization: List active employees
CREATE INDEX idx_employees_active ON employees(deleted_at) WHERE deleted_at IS NULL;


-- =============================================
-- 3. ATTENDANCE (Module: Operations)
-- =============================================

-- Attendance Logs: High Volume.
-- STRATEGY: Partitioned by year to maintain performance over 10 years.
CREATE TABLE attendance_logs (
    id UUID, -- No DEFAULT here, managed by partition? Actually UUID PK is tricky with partitions, using composite or simple UUID. 
             -- For simple partitioning, we'll keep UUID but index created_at heavily.
             -- *Refinement*: PostgreSQL 10+ supports UUID PK on partitions.
    employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
    check_in TIMESTAMP WITH TIME ZONE NOT NULL,
    check_out TIMESTAMP WITH TIME ZONE,
    status VARCHAR(50) DEFAULT 'PRESENT',
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE,
    
    PRIMARY KEY (id, created_at) -- Composite PK required for Time partitioning safety
) PARTITION BY RANGE (created_at);

-- Partition creation (Year 1-5 example)
CREATE TABLE attendance_logs_y2025 PARTITION OF attendance_logs FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');
CREATE TABLE attendance_logs_y2026 PARTITION OF attendance_logs FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');
CREATE TABLE attendance_logs_y2027 PARTITION OF attendance_logs FOR VALUES FROM ('2027-01-01') TO ('2028-01-01');


-- =============================================
-- 4. FINANCIAL CORE (Module: Payroll & Finance)
-- =============================================
-- NOTE: All tables here are 'Financial'. Updates trigger Audit Logs.

-- Payroll Periods: Defines the pay cycle bucket.
CREATE TABLE payroll_periods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'LOCKED', 'PAID')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE
);

-- Payroll Records: The immutalbe payslip.
-- CRITICAL FINANCIAL TABLE.
CREATE TABLE payroll_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payroll_period_id UUID NOT NULL REFERENCES payroll_periods(id) ON DELETE RESTRICT,
    employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
    
    -- The snapshot of values at calculation time (Money)
    base_salary DECIMAL(12, 2) NOT NULL,
    total_additions DECIMAL(12, 2) DEFAULT 0.00,
    total_deductions DECIMAL(12, 2) DEFAULT 0.00,
    net_pay DECIMAL(12, 2) NOT NULL,
    
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'APPROVED', 'PAID')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE,
    
    UNIQUE(payroll_period_id, employee_id) -- One payslip per employee per cycle
);


-- Loans: Long-term financial agreements.
-- CRITICAL FINANCIAL TABLE.
CREATE TABLE loans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
    principal_amount DECIMAL(12, 2) NOT NULL,
    interest_rate DECIMAL(5, 2) DEFAULT 0.00, -- 0 for interest-free
    term_months INTEGER NOT NULL,
    start_date DATE NOT NULL,
    
    -- Status 'PAID' or 'DEFAULTED' closes the loan.
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACTIVE', 'PAID', 'DEFAULTED')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE
);


-- Loan Repayments: Ledger of money returning.
-- CRITICAL FINANCIAL TABLE.
CREATE TABLE loan_repayments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    loan_id UUID NOT NULL REFERENCES loans(id) ON DELETE RESTRICT,
    amount DECIMAL(12, 2) NOT NULL,
    payment_date DATE NOT NULL,
    notes TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE
);


-- Salary Advances: Short-term lending.
-- CRITICAL FINANCIAL TABLE.
CREATE TABLE salary_advances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
    amount DECIMAL(12, 2) NOT NULL,
    request_date DATE NOT NULL,
    
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'PAID')),
    
    approval_date DATE,
    repayment_date DATE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE
);


-- =============================================
-- 5. INVENTORY (Module: Logistics)
-- =============================================

-- Items: The master catalog.
CREATE TABLE inventory_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sku VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    
    -- Snapshot of current stock (Denormalized for speed, updated via Transaction triggers)
    current_stock INTEGER NOT NULL DEFAULT 0, 
    unit_price DECIMAL(12, 2) NOT NULL,
    reorder_level INTEGER DEFAULT 5,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_inventory_sku ON inventory_items(sku);
CREATE INDEX idx_inventory_active ON inventory_items(deleted_at) WHERE deleted_at IS NULL;


-- Inventory Transactions: The Source of Truth for Stock.
-- CRITICAL FINANCIAL IMPACT (Asset Value).
CREATE TABLE inventory_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
    transaction_type VARCHAR(50) NOT NULL CHECK (transaction_type IN ('IN', 'OUT', 'ADJUSTMENT')),
    quantity INTEGER NOT NULL, -- Negative for OUT, Positive for IN
    reference_id UUID, -- Flexible link to Jobs/Orders
    notes TEXT,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE
);


-- =============================================
-- 6. SYSTEM (Module: Core)
-- =============================================

-- Audit Logs: The "Black Box" recorder.
-- STRATEGY: Partitioned by year.
CREATE TABLE audit_logs (
    id UUID, 
    actor_user_id UUID REFERENCES users(id),
    target_table VARCHAR(100) NOT NULL,
    target_record_id UUID NOT NULL,
    action_type VARCHAR(50) NOT NULL, -- 'CREATE', 'UPDATE', 'SOFT_DELETE'
    old_values JSONB,
    new_values JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- Partition creation
CREATE TABLE audit_logs_y2025 PARTITION OF audit_logs FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');
CREATE TABLE audit_logs_y2026 PARTITION OF audit_logs FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');
CREATE TABLE audit_logs_y2027 PARTITION OF audit_logs FOR VALUES FROM ('2027-01-01') TO ('2028-01-01');

CREATE INDEX idx_audit_target ON audit_logs(target_table, target_record_id);
