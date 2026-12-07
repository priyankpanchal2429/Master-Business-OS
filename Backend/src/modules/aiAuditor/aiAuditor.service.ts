import fs from 'fs';
import path from 'path';

export interface AuditedIssue {
    id: string;
    severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    category: 'UI' | 'UX' | 'DESIGN_SYSTEM' | 'ACCESSIBILITY' | 'PERFORMANCE' | 'SECURITY' | 'CODE_QUALITY' | 'BACKEND' | 'DATABASE' | 'DOCUMENTATION' | 'TECH_DEBT';
    module: string;
    page: string;
    component: string;
    filePath: string;
    lineNumber?: number;
    rootCause: string;
    recommendedFix: string;
    impact: string;
    devTime: string;
    codeSnippet?: string;
    autoFixable: boolean;
    autoFixData?: {
        targetText: string;
        replacementText: string;
        isHighRisk: boolean;
    };
    status: 'ACTIVE' | 'FIXED' | 'PENDING_APPROVAL';
}

// Temporary JSON database file for tracking audit logs and state
const AUDIT_STORE_PATH = path.join(__dirname, 'audit_store.json');

export class AiAuditorService {
    private issues: AuditedIssue[] = [];
    private recentlyFixed: any[] = [];

    constructor() {
        this.loadStore();
    }

    private loadStore() {
        try {
            if (fs.existsSync(AUDIT_STORE_PATH)) {
                const data = JSON.parse(fs.readFileSync(AUDIT_STORE_PATH, 'utf8'));
                this.issues = data.issues || [];
                this.recentlyFixed = data.recentlyFixed || [];
            }
        } catch (e) {
            console.error('Error loading audit store:', e);
        }
    }

    private saveStore() {
        try {
            fs.writeFileSync(AUDIT_STORE_PATH, JSON.stringify({
                issues: this.issues,
                recentlyFixed: this.recentlyFixed
            }, null, 2), 'utf8');
        } catch (e) {
            console.error('Error saving audit store:', e);
        }
    }

    /**
     * Recursively traverses directories to find source code files
     */
    private getFiles(dir: string, fileList: string[] = []): string[] {
        if (!fs.existsSync(dir)) return fileList;
        const files = fs.readdirSync(dir);
        for (const file of files) {
            const name = path.join(dir, file);
            if (fs.statSync(name).isDirectory()) {
                if (!file.includes('node_modules') && !file.includes('.git') && !file.includes('dist') && !file.includes('.vite')) {
                    this.getFiles(name, fileList);
                }
            } else {
                if (/\.(ts|tsx|js|jsx|css)$/.test(file)) {
                    fileList.push(name);
                }
            }
        }
        return fileList;
    }

    /**
     * Runs full codebase audit scan using heuristic rules
     */
    public runScan(workspaceRoot: string): AuditedIssue[] {
        const frontendPath = path.join(workspaceRoot, 'Frontend', 'src');
        const backendPath = path.join(workspaceRoot, 'Backend', 'src');
        const allFiles = [...this.getFiles(frontendPath), ...this.getFiles(backendPath)];

        const newIssues: AuditedIssue[] = [];
        let issueIdCounter = 1;

        for (const filePath of allFiles) {
            const content = fs.readFileSync(filePath, 'utf8');
            const lines = content.split('\n');
            const relPath = path.relative(workspaceRoot, filePath);
            const moduleName = relPath.split(path.sep)[2] || 'Core';
            const pageName = path.basename(filePath, path.extname(filePath));
            const isFrontend = relPath.startsWith('Frontend');

            const isRenderOrPrint = relPath.includes('Renderer') || relPath.includes('Print') || relPath.includes('Timesheet') || relPath.includes('Mascot') || relPath.includes('Calculator') || relPath.includes('Studio');

            // 1. Check for inline style usage (Design System Violation)
            if (isFrontend && !isRenderOrPrint && filePath.endsWith('.tsx')) {
                const styleMatches = content.match(/style=\{\{[^}]+\}\}/g);
                if (styleMatches) {
                    styleMatches.forEach((match) => {
                        // Find line number
                        const lineIdx = lines.findIndex(l => l.includes(match));
                        newIssues.push({
                            id: `AUD-${issueIdCounter++}`,
                            severity: 'LOW',
                            category: 'DESIGN_SYSTEM',
                            module: moduleName,
                            page: pageName,
                            component: pageName,
                            filePath: relPath,
                            lineNumber: lineIdx + 1,
                            rootCause: `Inline styling detected: '${match}'. Inlines bypass the universal design tokens.`,
                            recommendedFix: 'Refactor inline styles into classNames using utility variables in the tailwind design system.',
                            impact: 'Restores layout control to the theme context (light/dark modes) and improves layout consistency.',
                            devTime: '5 mins',
                            codeSnippet: lines[lineIdx]?.trim(),
                            autoFixable: false,
                            status: 'ACTIVE'
                        });
                    });
                }
            }

            // 2. Check for raw, un-templated alert calls (UX / UI consistency)
            if (isFrontend && filePath.endsWith('.tsx')) {
                lines.forEach((line, lineIdx) => {
                    if (line.includes('alert(') && !line.includes('//') && !line.includes('console.')) {
                        newIssues.push({
                            id: `AUD-${issueIdCounter++}`,
                            severity: 'MEDIUM',
                            category: 'UX',
                            module: moduleName,
                            page: pageName,
                            component: pageName,
                            filePath: relPath,
                            lineNumber: lineIdx + 1,
                            rootCause: `Raw window.alert() call detected. Interrupts user flow without design style matching.`,
                            recommendedFix: 'Replace standard window.alert() with toast notifications or confirmation dialog boxes.',
                            impact: 'Significantly improves visual experience and prevents standard blocking alert prompts.',
                            devTime: '10 mins',
                            codeSnippet: line.trim(),
                            autoFixable: false,
                            status: 'ACTIVE'
                        });
                    }
                });
            }

            // 3. Check for hardcoded Hex colors in CSS or TSX (Design System)
            const isIndexCss = filePath.endsWith('index.css');

            if (isFrontend && !isIndexCss && !isRenderOrPrint && (filePath.endsWith('.tsx') || filePath.endsWith('.css'))) {
                lines.forEach((line, lineIdx) => {
                    const trimmedLine = line.trim();

                    // Skip comment-only lines
                    if (trimmedLine.startsWith('//') || trimmedLine.startsWith('*') || trimmedLine.startsWith('/*')) return;

                    // Match hex colors but exclude common SVG/Icon/Chart definitions or standard tailwind config
                    const hexMatch = line.match(/#([a-fA-F0-9]{3,6})\b/g);
                    if (hexMatch) {
                        const skipMatches = [
                            'xmlns', 'viewBox', 'path', 'd=', 'svg', 'stroke=', 'fill=', 'stopColor=', 
                            '<XAxis', '<YAxis', '<Bar', '<Area', '<Line', '<Tooltip', '<Legend', 
                            '<PolarGrid', '<PolarAngleAxis', '<PolarRadiusAxis', '<RadarChart', '<Radar',
                            '<stop', '<circle', '<ellipse', '<rect', '<line', '<polygon', '<polyline',
                            '@media print', '@import', 'fontFamily', 'stop-color', 'CHART_COLORS', 'stopOpacity',
                            '#25D366', '#22c35e', '#1da851', '#25d366',
                            'contentStyle', 'backgroundColor:', 'borderColor:', 'color:', 'background:', 
                            'border-color:', 'background-color:', 'border:', 'border-bottom:', 'boxShadow:',
                            'repeating-linear-gradient',
                            // Skip lines already using CSS token bridge (getCssVar reads design tokens)
                            'getCssVar(',
                            // Skip CSS custom property definitions themselves (index.css design token declarations)
                            '--chart-', '--border', '--primary', '--bg-', '--text-', '--danger', '--success', '--warning',
                            ':root', '.dark {', 'color-scheme',
                            // Skip CSS value comments that document the token mapping
                            '/* dark', '/* slate', '/* indigo', '/* dark.', '/* light'
                        ];
                        const shouldSkip = skipMatches.some(term => line.includes(term));
                        if (!shouldSkip) {
                            hexMatch.forEach((color) => {
                                newIssues.push({
                                    id: `AUD-${issueIdCounter++}`,
                                    severity: 'MEDIUM',
                                    category: 'DESIGN_SYSTEM',
                                    module: moduleName,
                                    page: pageName,
                                    component: pageName,
                                    filePath: relPath,
                                    lineNumber: lineIdx + 1,
                                    rootCause: `Hardcoded hex color '${color}' detected. Breaks design token themes.`,
                                    recommendedFix: `Map color '${color}' to a CSS custom property token (e.g. var(--chart-primary)) or a Tailwind class.`,
                                    impact: 'Enables smooth dark/light mode switches across the platform.',
                                    devTime: '5 mins',
                                    codeSnippet: trimmedLine,
                                    autoFixable: false,
                                    status: 'ACTIVE'
                                });
                            });
                        }
                    }
                });
            }

            // 4. Accessibility Check: Img without Alt tags (Accessibility)
            if (isFrontend && filePath.endsWith('.tsx')) {
                lines.forEach((line, lineIdx) => {
                    if (line.includes('<img ') && !line.includes('alt=') && !line.includes('//')) {
                        const targetLine = line.trim();
                        newIssues.push({
                            id: `AUD-${issueIdCounter++}`,
                            severity: 'MEDIUM',
                            category: 'ACCESSIBILITY',
                            module: moduleName,
                            page: pageName,
                            component: pageName,
                            filePath: relPath,
                            lineNumber: lineIdx + 1,
                            rootCause: `Image element missing alternative text 'alt' attribute.`,
                            recommendedFix: `Add descriptive alt text to the img tag (e.g., alt="Logo").`,
                            impact: 'Brings the platform closer to WCAG accessibility conformance.',
                            devTime: '3 mins',
                            codeSnippet: targetLine,
                            autoFixable: true,
                            autoFixData: {
                                targetText: targetLine,
                                replacementText: targetLine.replace('<img', '<img alt="Image"'),
                                isHighRisk: false
                            },
                            status: 'ACTIVE'
                        });
                    }
                });
            }

            // 5. Code Quality Check: console.log usages in files
            lines.forEach((line, lineIdx) => {
                if (line.includes('console.log(') && !line.includes('//') && !filePath.includes('server.ts') && !filePath.includes('aiAuditor') && !filePath.includes('scripts')) {
                    const targetLine = line.trim();
                    newIssues.push({
                        id: `AUD-${issueIdCounter++}`,
                        severity: 'LOW',
                        category: 'CODE_QUALITY',
                        module: moduleName,
                        page: pageName,
                        component: pageName,
                        filePath: relPath,
                        lineNumber: lineIdx + 1,
                        rootCause: 'Console log statement left in code.',
                        recommendedFix: 'Remove console log statement or replace with proper logging frameworks.',
                        impact: 'Reduces noise in production server logs and client consoles.',
                        devTime: '2 mins',
                        codeSnippet: targetLine,
                        autoFixable: true,
                        autoFixData: {
                            targetText: targetLine,
                            replacementText: line.replace(/console\.log\(.*?\);?/, '// console.log cleared'),
                            isHighRisk: false
                        },
                        status: 'ACTIVE'
                    });
                }
            });

            // 6. Security Check: raw non-parameterized SQL concatenation templates
            if (!isFrontend) {
                lines.forEach((line, lineIdx) => {
                    if ((line.includes('db.query(') || line.includes('executeQuery(')) && line.includes('`') && line.includes('${') && !line.includes('//')) {
                        newIssues.push({
                            id: `AUD-${issueIdCounter++}`,
                            severity: 'CRITICAL',
                            category: 'SECURITY',
                            module: moduleName,
                            page: pageName,
                            component: pageName,
                            filePath: relPath,
                            lineNumber: lineIdx + 1,
                            rootCause: 'Potential SQL injection risk: String query interpolation detected.',
                            recommendedFix: 'Use prepared statements and parameter placeholders instead of direct template variables.',
                            impact: 'Neutralizes SQL injection attack vectors.',
                            devTime: '20 mins',
                            codeSnippet: line.trim(),
                            autoFixable: false,
                            status: 'ACTIVE'
                        });
                    }
                });
            }

            // 7. Security Check: unhandled / empty catches (Exception Handling / Quality)
            lines.forEach((line, lineIdx) => {
                if (line.includes('catch (e)') || line.includes('catch (error)')) {
                    // Check next line to see if it is just whitespace or empty
                    const nextLine = lines[lineIdx + 1] || '';
                    if (nextLine.trim() === '}' || nextLine.trim() === '') {
                        newIssues.push({
                            id: `AUD-${issueIdCounter++}`,
                            severity: 'HIGH',
                            category: 'CODE_QUALITY',
                            module: moduleName,
                            page: pageName,
                            component: pageName,
                            filePath: relPath,
                            lineNumber: lineIdx + 1,
                            rootCause: 'Empty catch block. Exceptions will be silently swallowed, causing un-debuggable runtime failures.',
                            recommendedFix: 'Add proper logging or error feedback inside the catch block.',
                            impact: 'Avoids silent state failures and crashes.',
                            devTime: '10 mins',
                            codeSnippet: `${line.trim()}\n${nextLine.trim()}`,
                            autoFixable: false,
                            status: 'ACTIVE'
                        });
                    }
                }
            });

            // 8. Business Logic: Hardcoded price multiplier or calculations (Pending Approvals Check)
            // Only scan files outside the auditor's own scanner to avoid self-referential false positives.
            const isAuditorFile = filePath.includes('aiAuditor');
            if (!isAuditorFile && (filePath.endsWith('.ts') || filePath.endsWith('.tsx'))) {
                lines.forEach((line, lineIdx) => {
                    const trimmedLine = line.trim();
                    // Skip comment lines to avoid false positives on documentation
                    if (trimmedLine.startsWith('//') || trimmedLine.startsWith('*') || trimmedLine.startsWith('/*')) return;
                    // Match only assignment statements multiplying a price/cost/rate identifier by a hardcoded float
                    const hardcodedMultiplierPattern = /\b(price|cost|rate|amount|total|base)\s*\*\s*1\.\d+/;
                    if (hardcodedMultiplierPattern.test(trimmedLine)) {
                        // This is a business logic change - High Risk! It MUST go to Pending Approval
                        newIssues.push({
                            id: `AUD-${issueIdCounter++}`,
                            severity: 'HIGH',
                            category: 'SECURITY',
                            module: moduleName,
                            page: pageName,
                            component: pageName,
                            filePath: relPath,
                            lineNumber: lineIdx + 1,
                            rootCause: 'Hardcoded markup tax/rate multiplier detected. High-risk calculation logic.',
                            recommendedFix: 'Extract the multiplier into a named constant (e.g. TAX_RATE, MARGIN_RATE) defined in a shared config/constants file. Do NOT use process.env directly in calculation logic.',
                            impact: 'Protects system logic integrity and makes rate adjustments safe and auditable.',
                            devTime: '15 mins',
                            codeSnippet: trimmedLine,
                            autoFixable: false,
                            status: 'PENDING_APPROVAL'
                        });
                    }
                });
            }
        }

        // Sync old fixed status issues if they still exist or merge
        const oldPending = this.issues.filter(i => i.status === 'PENDING_APPROVAL' || i.status === 'FIXED');
        
        // Merge scanned issues with previously fixed/pending ones
        this.issues = [...newIssues];
        
        // Restore pending approvals and fixed issues status
        oldPending.forEach(oldIssue => {
            const idx = this.issues.findIndex(i => i.filePath === oldIssue.filePath && i.lineNumber === oldIssue.lineNumber && i.rootCause === oldIssue.rootCause);
            if (idx !== -1) {
                this.issues[idx].status = oldIssue.status;
            }
        });

        this.saveStore();
        return this.issues;
    }

    /**
     * Triggers auto fix for low-risk changes
     */
    public autoFix(issueId: string, workspaceRoot: string): boolean {
        this.loadStore();
        const issueIdx = this.issues.findIndex(i => i.id === issueId);
        if (issueIdx === -1) return false;

        const issue = this.issues[issueIdx];
        if (!issue.autoFixable || !issue.autoFixData) return false;

        // Verify risk level. High-risk requires approval.
        if (issue.autoFixData.isHighRisk && issue.status !== 'FIXED') {
            issue.status = 'PENDING_APPROVAL';
            this.saveStore();
            return false;
        }

        try {
            const resolvedRoot = path.resolve(workspaceRoot);
            const absolutePath = path.resolve(resolvedRoot, issue.filePath);
            if (!absolutePath.startsWith(resolvedRoot + path.sep)) {
                return false;
            }
            let content = fs.readFileSync(absolutePath, 'utf-8');
            
            if (content.includes(issue.autoFixData.targetText)) {
                content = content.replace(issue.autoFixData.targetText, issue.autoFixData.replacementText);
                fs.writeFileSync(absolutePath, content, 'utf-8');
                
                // Move issue to fixed status
                issue.status = 'FIXED';
                this.recentlyFixed.unshift({
                    id: issue.id,
                    fixedAt: new Date().toISOString(),
                    filePath: issue.filePath,
                    description: issue.rootCause,
                    category: issue.category
                });
                this.saveStore();
                return true;
            }
        } catch (e) {
            console.error('Error applying auto-fix:', e);
        }
        return false;
    }

    /**
     * Approves and executes a high-risk change
     */
    public approveChange(issueId: string, workspaceRoot: string): boolean {
        this.loadStore();
        const issueIdx = this.issues.findIndex(i => i.id === issueId);
        if (issueIdx === -1) return false;

        const issue = this.issues[issueIdx];
        if (!issue.autoFixData) return false;

        try {
            const resolvedRoot = path.resolve(workspaceRoot);
            const absolutePath = path.resolve(resolvedRoot, issue.filePath);
            if (!absolutePath.startsWith(resolvedRoot + path.sep)) {
                return false;
            }
            let content = fs.readFileSync(absolutePath, 'utf-8');
            
            if (content.includes(issue.autoFixData.targetText)) {
                content = content.replace(issue.autoFixData.targetText, issue.autoFixData.replacementText);
                fs.writeFileSync(absolutePath, content, 'utf-8');
                
                issue.status = 'FIXED';
                this.recentlyFixed.unshift({
                    id: issue.id,
                    fixedAt: new Date().toISOString(),
                    filePath: issue.filePath,
                    description: issue.rootCause,
                    category: issue.category,
                    approvedBy: 'Administrator'
                });
                this.saveStore();
                return true;
            }
        } catch (e) {
            console.error('Error approving change:', e);
        }
        return false;
    }

    /**
     * Rejects and discards a pending change
     */
    public rejectChange(issueId: string): boolean {
        this.loadStore();
        const issueIdx = this.issues.findIndex(i => i.id === issueId);
        if (issueIdx === -1) return false;

        // Discard the pending approval state back to active
        this.issues[issueIdx].status = 'ACTIVE';
        this.saveStore();
        return true;
    }

    /**
     * Gets all issues
     */
    public getIssues(): AuditedIssue[] {
        this.loadStore();
        return this.issues;
    }

    /**
     * Gets fixed logs
     */
    public getFixedLogs() {
        this.loadStore();
        return this.recentlyFixed;
    }

    /**
     * Generates technical documentation by analyzing project structures
     */
    public generateDocumentation(workspaceRoot: string) {
        // Read Backend routers
        const backendRoutesPath = path.join(workspaceRoot, 'Backend', 'src', 'routes', 'index.ts');
        let routesDetected = ['/auth', '/employees', '/payroll', '/inventory', '/vendors', '/machines', '/customer-parts', '/sticker-batches', '/price-lists'];
        try {
            if (fs.existsSync(backendRoutesPath)) {
                const content = fs.readFileSync(backendRoutesPath, 'utf-8');
                const matches = content.match(/router\.use\(['"](.*?)['"]/g);
                if (matches) {
                    routesDetected = matches.map(m => m.replace(/router\.use\(['"]/, '').replace(/['"]/, ''));
                }
            }
        } catch (e) {
            console.error('Error reading backend routes for doc:', e);
        }

        // Read Models
        const modelsPath = path.join(workspaceRoot, 'Backend', 'src', 'models');
        let modelsDetected: string[] = [];
        try {
            if (fs.existsSync(modelsPath)) {
                modelsDetected = fs.readdirSync(modelsPath).map(f => path.basename(f, path.extname(f)));
            }
        } catch (e) {
            console.error('Error reading backend models for doc:', e);
        }

        return {
            architecture: `
# MasterOS System Architecture

The application is built on a clean modern **Client-Server 2-Tier Architecture**:

\`\`\`mermaid
graph TD
    Client[React Frontend] -->|REST HTTP / JWT| Router[Express API Gateway]
    Router --> Controller[Express Controllers]
    Controller --> Service[Mongoose Business Logic Services]
    Service --> Database[(MongoDB database)]
\`\`\`

### Key Infrastructure Blocks:
- **Frontend Stack:** React 19, TypeScript, TailwindCSS, React Hook Form, Recharts, Vite.
- **Backend Stack:** Node.js, Express, Mongoose ORM, TypeScript.
- **State Flow:** User Context, React Hooks, REST API integrations.
            `,
            apiDocumentation: `
# Express API Endpoint Directory

This application exposes modular REST endpoints secured using JWT authentication tokens.

### Registered Router Modules:
${routesDetected.map(r => `- \`/api${r}\` (Handles ${r.substring(1).toUpperCase()} queries and actions)`).join('\n')}

### Authentication Standards:
- All routes (except \`/api/auth/login\`, \`/api/auth/signup\`) require a valid \`Authorization: Bearer <TOKEN>\` header.
- CORS is enabled with strict whitelist controls.
            `,
            dbRelationships: `
# MongoDB / Mongoose Collection Schemas

The database layer utilizes MongoDB document mapping schemas defined via Mongoose.

### Active Models:
${modelsDetected.map(m => `- **${m}**: Schema defined in \`/Backend/src/models/${m}.ts\``).join('\n')}

### Relational Schema Mappings:
- **Payroll** links directly to **Employee** via \`employeeId\`.
- **AuditLog** tracks administrative mutations pointing to **User** accounts.
- **StickerBatch** structures serial inventories related to product **CustomerPartsSheet** runs.
            `,
            designSystem: `
# Universal Design Tokens & Elements

The application respects a unified visual design system mapped through Tailwind configuration.

### Primary Typography:
- **Font Family:** \`DM Sans\`, sans-serif (Google Fonts integration)
- **Hierarchy:**
  - Page Titles: \`text-3xl font-black text-slate-900 tracking-tight\`
  - Sections: \`text-lg font-bold text-slate-800\`
  - Standard Labels: \`text-sm font-semibold text-slate-600\`
  - Data / Tables: \`text-sm font-medium text-slate-800\`

### Harmonious Color Token Scheme:
- **Primary slate:** \`bg-[#1E293B]\` (Corporate headers, dark modals)
- **Status colors:**
  - Success: \`text-emerald-700\` / \`bg-emerald-50\`
  - Warning: \`text-amber-700\` / \`bg-amber-50\`
  - Critical: \`text-red-600\` / \`bg-red-50\`
            `
        };
    }
}
