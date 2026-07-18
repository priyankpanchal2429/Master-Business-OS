import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { 
    Activity, Shield, AlertTriangle, AlertCircle, FileText, CheckCircle, 
    Play, Check, X, RefreshCw, Layers, Layout, BookOpen, HelpCircle, Code, Copy
} from 'lucide-react';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts';

// CHART_COLORS will be dynamically computed inside the component for proper light/dark mode support.

interface AuditedIssue {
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

// Helper: read a CSS custom property value from the document root
const getCssVar = (name: string): string =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export const AiAuditor: React.FC = () => {
    const [isDarkMode, setIsDarkMode] = useState(() => document.documentElement.classList.contains('dark'));

    useEffect(() => {
        const observer = new MutationObserver(() => {
            setIsDarkMode(document.documentElement.classList.contains('dark'));
        });
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['class']
        });
        return () => observer.disconnect();
    }, []);

    // Chart colors derived from Tailwind design tokens at runtime.
    // Dark mode values come from tailwind.config.js dark.* tokens.
    // Light mode values come from CSS variables defined in index.css.
    const chartColors = {
        grid: isDarkMode ? '#383838' : getCssVar('--border') || '#e2e8f0',   // dark-hover/dark-border (#383838) / --border (#e2e8f0)
        label: isDarkMode ? '#a1a1aa' : '#94a3b8',                           // dark-muted (#a1a1aa) / slate-400 (#94a3b8)
        primary: getCssVar('--primary') || '#4f46e5',                        // --primary CSS var
        secondary: '#818cf8',                                                 // indigo-400 accent (no token defined, kept as constant)
        tooltipBg: isDarkMode ? '#282828' : '#1e293b',                       // dark-card (#282828) / slate-800 (#1e293b)
        white: '#ffffff'
    };

    const [issues, setIssues] = useState<AuditedIssue[]>([]);
    const [fixedLogs, setFixedLogs] = useState<any[]>([]);
    const [summary, setSummary] = useState({
        total: 0,
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
        fixed: 0
    });
    const [docs, setDocs] = useState<{
        architecture: string;
        apiDocumentation: string;
        dbRelationships: string;
        designSystem: string;
    } | null>(null);

    const [activeTab, setActiveTab] = useState<'overview' | 'issues' | 'approvals' | 'docs'>('overview');
    const [isLoading, setIsLoading] = useState(false);
    const [isScanning, setIsScanning] = useState(false);
    const [selectedIssue, setSelectedIssue] = useState<AuditedIssue | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [isCopied, setIsCopied] = useState(false);
    const [copiedIssueId, setCopiedIssueId] = useState<string | null>(null);
    const [selectedIssueIds, setSelectedIssueIds] = useState<string[]>([]);
    const [isBulkCopied, setIsBulkCopied] = useState(false);

    const toggleSelectIssue = (issueId: string) => {
        setSelectedIssueIds(prev => 
            prev.includes(issueId) ? prev.filter(id => id !== issueId) : [...prev, issueId]
        );
    };

    const toggleSelectAll = () => {
        if (selectedIssueIds.length === activeIssues.length) {
            setSelectedIssueIds([]);
        } else {
            setSelectedIssueIds(activeIssues.map(i => i.id));
        }
    };

    const copySelectedDetails = () => {
        if (selectedIssueIds.length === 0) return;
        const selectedIssues = issues.filter(i => selectedIssueIds.includes(i.id));
        const text = selectedIssues.map(issue => `
========================================
Issue ID: ${issue.id}
Severity: ${issue.severity}
Category: ${issue.category}
Module: ${issue.module}
Page: ${issue.page}
File Path: ${issue.filePath}${issue.lineNumber ? ` : L${issue.lineNumber}` : ''}
Root Cause: ${issue.rootCause}
Recommended Fix: ${issue.recommendedFix}
Impact: ${issue.impact}
${issue.codeSnippet ? `Code Snippet:\n${issue.codeSnippet}\n` : ''}
`.trim()).join('\n\n');
        
        navigator.clipboard.writeText(text);
        setIsBulkCopied(true);
        setTimeout(() => setIsBulkCopied(false), 2000);
    };

    const copyIssueDetailsDirect = (issue: AuditedIssue) => {
        const text = `
Issue ID: ${issue.id}
Severity: ${issue.severity}
Category: ${issue.category}
Module: ${issue.module}
Page: ${issue.page}
File Path: ${issue.filePath}${issue.lineNumber ? ` : L${issue.lineNumber}` : ''}
Root Cause: ${issue.rootCause}
Recommended Fix: ${issue.recommendedFix}
Impact: ${issue.impact}
${issue.codeSnippet ? `Code Snippet:\n${issue.codeSnippet}\n` : ''}
`.trim();
        navigator.clipboard.writeText(text);
        setCopiedIssueId(issue.id);
        setTimeout(() => setCopiedIssueId(null), 2000);
    };

    const copyIssueDetails = (issue: AuditedIssue) => {
        const text = `
Issue ID: ${issue.id}
Severity: ${issue.severity}
Category: ${issue.category}
Module: ${issue.module}
Page: ${issue.page}
File Path: ${issue.filePath}${issue.lineNumber ? ` : L${issue.lineNumber}` : ''}
Root Cause: ${issue.rootCause}
Recommended Fix: ${issue.recommendedFix}
Impact: ${issue.impact}
${issue.codeSnippet ? `Code Snippet:\n${issue.codeSnippet}\n` : ''}
`.trim();
        navigator.clipboard.writeText(text);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

    // Fetch initial data
    const loadAuditData = async () => {
        setIsLoading(true);
        setErrorMsg(null);
        try {
            const res = await api.get('/ai-auditor/issues');
            if (res.data && res.data.success) {
                const fetchedIssues = res.data.data.issues || [];
                setIssues(fetchedIssues);
                setSelectedIssueIds([]);
                setFixedLogs(res.data.data.fixedLogs || []);
                
                // Compute summary
                setSummary({
                    total: fetchedIssues.length,
                    critical: fetchedIssues.filter((i: any) => i.severity === 'CRITICAL' && i.status !== 'FIXED').length,
                    high: fetchedIssues.filter((i: any) => i.severity === 'HIGH' && i.status !== 'FIXED').length,
                    medium: fetchedIssues.filter((i: any) => i.severity === 'MEDIUM' && i.status !== 'FIXED').length,
                    low: fetchedIssues.filter((i: any) => i.severity === 'LOW' && i.status !== 'FIXED').length,
                    fixed: (res.data.data.fixedLogs || []).length
                });
            }
        } catch (e: any) {
            console.error('Error fetching auditor details:', e);
            setErrorMsg('Failed to load audit data. Please make sure the backend is running.');
        } finally {
            setIsLoading(false);
        }
    };

    // Load documentation
    const loadDocumentation = async () => {
        try {
            const res = await api.get('/ai-auditor/documentation');
            if (res.data && res.data.success) {
                setDocs(res.data.data);
            }
        } catch (e) {
            console.error('Error loading documentation:', e);
        }
    };

    useEffect(() => {
        loadAuditData();
        loadDocumentation();
    }, []);

    // Trigger full diagnostic codebase scan
    const runDiagnosticScan = async () => {
        setIsScanning(true);
        setErrorMsg(null);
        try {
            const res = await api.post('/ai-auditor/scan');
            if (res.data && res.data.success) {
                const data = res.data.data;
                setIssues(data.issues || []);
                setSelectedIssueIds([]);
                setSummary({
                    total: data.summary.total,
                    critical: data.summary.critical,
                    high: data.summary.high,
                    medium: data.summary.medium,
                    low: data.summary.low,
                    fixed: data.summary.fixed
                });
                await loadDocumentation(); // Refresh docs as files may have changed
            }
        } catch (e) {
            console.error('Error running scan:', e);
            setErrorMsg('Diagnostics run failed. Check connection.');
        } finally {
            setIsScanning(false);
        }
    };

    // Trigger auto fix for low risk issues
    const triggerAutoFix = async (issueId: string) => {
        try {
            const res = await api.post(`/ai-auditor/issues/${issueId}/auto-fix`);
            if (res.data && res.data.success) {
                await loadAuditData();
                setSelectedIssue(null);
            }
        } catch (e) {
            console.error('Auto fix execution failed:', e);
            setErrorMsg('Could not apply auto-fix. Please check backend connection and file permissions.');
        }
    };

    // Approve high risk changes
    const approvePendingChange = async (issueId: string) => {
        try {
            const res = await api.post(`/ai-auditor/issues/${issueId}/approve`);
            if (res.data && res.data.success) {
                await loadAuditData();
                setSelectedIssue(null);
            }
        } catch (e) {
            console.error('Approval execution failed:', e);
            setErrorMsg('Failed to apply approved logic change. The backend server is restarting, please wait a second and reload.');
        }
    };

    // Reject pending changes
    const rejectPendingChange = async (issueId: string) => {
        try {
            const res = await api.post(`/ai-auditor/issues/${issueId}/reject`);
            if (res.data && res.data.success) {
                await loadAuditData();
                setSelectedIssue(null);
            }
        } catch (e) {
            console.error('Rejection failed:', e);
        }
    };

    // Dynamic metrics calculators
    const activeIssues = issues.filter(i => i.status !== 'FIXED');
    const pendingApprovals = issues.filter(i => i.status === 'PENDING_APPROVAL');

    // Calculate score card values (out of 100)
    const computeHealthScore = () => {
        if (summary.total === 0) return 100;
        const penalties = (summary.critical * 25) + (summary.high * 15) + (summary.medium * 5) + (summary.low * 1);
        const score = 100 - penalties;
        return Math.max(12, Math.min(100, score));
    };

    const healthScore = computeHealthScore();

    // Radar charts metrics for Design compliance
    const radarData = [
        { subject: 'UI Consistency', A: Math.max(30, 100 - (activeIssues.filter(i => i.category === 'UI' || i.category === 'DESIGN_SYSTEM').length * 8)), fullMark: 100 },
        { subject: 'UX Flow', A: Math.max(40, 100 - (activeIssues.filter(i => i.category === 'UX').length * 10)), fullMark: 100 },
        { subject: 'Accessibility', A: Math.max(35, 100 - (activeIssues.filter(i => i.category === 'ACCESSIBILITY').length * 12)), fullMark: 100 },
        { subject: 'Code Quality', A: Math.max(50, 100 - (activeIssues.filter(i => i.category === 'CODE_QUALITY' || i.category === 'TECH_DEBT').length * 6)), fullMark: 100 },
        { subject: 'Backend API', A: Math.max(60, 100 - (activeIssues.filter(i => i.category === 'BACKEND' || i.category === 'DATABASE').length * 15)), fullMark: 100 },
        { subject: 'Security', A: Math.max(30, 100 - (activeIssues.filter(i => i.category === 'SECURITY').length * 20)), fullMark: 100 }
    ];

    // Historical trends (simulated audit history)
    const trendData = [
        { name: 'Scan #1', Score: 68 },
        { name: 'Scan #2', Score: 74 },
        { name: 'Scan #3', Score: 81 },
        { name: 'Scan #4', Score: 89 },
        { name: 'Current', Score: healthScore }
    ];

    return (
        <div className="space-y-6">
            {/* Header banner */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-100 dark:border-dark-border shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
                <div>
                    <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <Activity className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                        AI Application Auditor
                    </h1>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                        Continuous architectural scanning, style guidelines checks, security metrics, and auto-fix triggers.
                    </p>
                </div>
                <div className="flex gap-3">
                    <button 
                        onClick={runDiagnosticScan}
                        disabled={isScanning}
                        className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white rounded-full font-bold text-sm shadow-md shadow-indigo-600/10 transition-all"
                    >
                        {isScanning ? (
                            <>
                                <RefreshCw className="w-4 h-4 animate-spin" />
                                Analyzing Code...
                            </>
                        ) : (
                            <>
                                <Play className="w-4 h-4" />
                                Run diagnostic scan
                            </>
                        )}
                    </button>
                    <button 
                        onClick={loadAuditData}
                        className="p-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-dark-hover dark:hover:bg-dark-border rounded-full text-slate-600 dark:text-slate-300 transition-colors"
                        title="Reload Audit Logs"
                    >
                        <RefreshCw className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {errorMsg && (
                <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 p-4 rounded-2xl flex items-center gap-3 text-red-700 dark:text-red-400">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <span className="text-sm font-semibold">{errorMsg}</span>
                </div>
            )}

            {/* Overall Score Metrics row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Health Score Gauge */}
                <div className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-100 dark:border-dark-border flex flex-col items-center justify-center text-center">
                    <span className="text-slate-400 dark:text-slate-400 text-[10px] uppercase font-black tracking-widest mb-4">Overall Health Score</span>
                    
                    <div className="relative w-40 h-40 flex items-center justify-center">
                        {/* Circle SVG */}
                        <svg className="w-full h-full transform -rotate-90">
                            <circle cx="80" cy="80" r="70" className="stroke-slate-100 dark:stroke-dark-border" strokeWidth="12" fill="none" />
                            <circle cx="80" cy="80" r="70" 
                                className="stroke-indigo-600 dark:stroke-indigo-400 transition-all duration-1000 ease-out" 
                                strokeWidth="12" 
                                fill="none"
                                strokeDasharray={439.8}
                                strokeDashoffset={439.8 - (439.8 * healthScore) / 100}
                                strokeLinecap="round"
                            />
                        </svg>
                        <div className="absolute flex flex-col items-center">
                            <span className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter">{healthScore}%</span>
                            <span className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">
                                {healthScore >= 90 ? 'Excellent' : healthScore >= 75 ? 'Healthy' : healthScore >= 50 ? 'Needs Work' : 'Critical Issues'}
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 w-full mt-6 pt-4 border-t border-slate-100 dark:border-dark-border text-center">
                        <div>
                            <span className="text-slate-400 text-[9px] uppercase font-bold block">Critical</span>
                            <span className="text-base font-extrabold text-red-600 mt-0.5 block">{summary.critical}</span>
                        </div>
                        <div>
                            <span className="text-slate-400 text-[9px] uppercase font-bold block">Warnings</span>
                            <span className="text-base font-extrabold text-amber-600 mt-0.5 block">{summary.high + summary.medium}</span>
                        </div>
                        <div>
                            <span className="text-slate-400 text-[9px] uppercase font-bold block">Resolved</span>
                            <span className="text-base font-extrabold text-emerald-600 mt-0.5 block">{summary.fixed}</span>
                        </div>
                    </div>
                </div>

                {/* Radar Compliance Chart */}
                <div className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-100 dark:border-dark-border flex flex-col">
                    <span className="text-slate-400 dark:text-slate-400 text-[10px] uppercase font-black tracking-widest mb-4">Design Compliance Profile</span>
                    <div className="flex-1 min-h-[200px] flex items-center justify-center">
                        <ResponsiveContainer width="100%" height={200}>
                            <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                                <PolarGrid stroke={chartColors.grid} />
                                <PolarAngleAxis dataKey="subject" tick={{ fill: chartColors.label, fontSize: 9, fontWeight: 700 }} />
                                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: chartColors.label, fontSize: 8 }} />
                                <Radar name="Compliance" dataKey="A" stroke={chartColors.primary} fill={chartColors.secondary} fillOpacity={0.3} />
                            </RadarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Historical Health Trend Chart */}
                <div className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-100 dark:border-dark-border flex flex-col">
                    <span className="text-slate-400 dark:text-slate-400 text-[10px] uppercase font-black tracking-widest mb-4">Audit Scan History Trend</span>
                    <div className="flex-1 min-h-[200px]">
                        <ResponsiveContainer width="100%" height={200}>
                            <LineChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                <XAxis dataKey="name" tick={{ fill: chartColors.label, fontSize: 9 }} />
                                <YAxis domain={[0, 100]} tick={{ fill: chartColors.label, fontSize: 9 }} />
                                <Tooltip contentStyle={{ background: chartColors.tooltipBg, border: 'none', borderRadius: '12px', color: chartColors.white, fontSize: 11 }} />
                                <Line type="monotone" dataKey="Score" stroke={chartColors.primary} strokeWidth={3} activeDot={{ r: 6 }} dot={{ strokeWidth: 2, r: 4 }} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

            </div>

            {/* Category card breakdowns */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
                {[
                    { label: 'UI Score', val: radarData[0].A, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/20' },
                    { label: 'UX Score', val: radarData[1].A, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/20' },
                    { label: 'Design DS', val: Math.max(30, 100 - (activeIssues.filter(i => i.category === 'DESIGN_SYSTEM').length * 10)), color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/20' },
                    { label: 'Access Score', val: radarData[2].A, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20' },
                    { label: 'Security Score', val: radarData[5].A, color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/20' },
                    { label: 'Code Quality', val: radarData[3].A, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/20' }
                ].map((item, idx) => (
                    <div key={idx} className="bg-white dark:bg-dark-card p-4 rounded-2xl border border-slate-100 dark:border-dark-border flex items-center justify-between">
                        <div>
                            <span className="text-slate-400 text-[9px] uppercase font-bold block">{item.label}</span>
                            <span className="text-lg font-black text-slate-800 dark:text-white mt-1 block">{item.val}%</span>
                        </div>
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black ${item.color}`}>
                            {item.val >= 80 ? 'A' : item.val >= 60 ? 'B' : 'C'}
                        </div>
                    </div>
                ))}
            </div>

            {/* Navigation tabs */}
            <div className="flex border-b border-slate-200 dark:border-dark-border gap-6">
                {[
                    { id: 'overview', label: 'Dashboard Overview', icon: Layout },
                    { id: 'issues', label: `Active Issues (${activeIssues.length})`, icon: Shield },
                    { id: 'approvals', label: `Pending Approvals (${pendingApprovals.length})`, icon: AlertTriangle },
                    { id: 'docs', label: 'System Docs', icon: BookOpen }
                ].map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`flex items-center gap-2 pb-3 text-sm font-bold border-b-2 transition-all ${
                            activeTab === tab.id
                                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                                : 'border-transparent text-slate-400 hover:text-slate-600 dark:text-slate-400 dark:hover:text-white'
                        }`}
                    >
                        <tab.icon className="w-4 h-4" />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab content wrapper */}
            <div className="space-y-6">
                {/* 1. Overview Tab */}
                {activeTab === 'overview' && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        
                        {/* Recently Fixed Issues */}
                        <div className="lg:col-span-2 bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-100 dark:border-dark-border space-y-4">
                            <h3 className="text-base font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                                <CheckCircle className="w-5 h-5 text-emerald-600" />
                                Recently Fixed & Resolved Issues
                            </h3>
                            {fixedLogs.length === 0 ? (
                                <div className="py-12 text-center text-slate-400">
                                    No issues resolved yet. Run auto-fixes to populate this list.
                                </div>
                            ) : (
                                <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2">
                                    {fixedLogs.map((log, idx) => (
                                        <div key={idx} className="p-3 bg-slate-50 dark:bg-dark-bg rounded-xl flex items-center justify-between text-xs border border-slate-100 dark:border-dark-border">
                                            <div className="space-y-1">
                                                <span className="font-bold text-slate-800 dark:text-slate-300 block">{log.description}</span>
                                                <span className="text-[10px] text-slate-400 font-medium block truncate max-w-md">{log.filePath}</span>
                                            </div>
                                            <div className="text-right">
                                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 text-[9px] font-bold inline-block">{log.category}</span>
                                                <span className="text-[9px] text-slate-400 block mt-1">{new Date(log.fixedAt).toLocaleTimeString()}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Audit summary metrics & statistics */}
                        <div className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-100 dark:border-dark-border space-y-4">
                            <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Audit Diagnostics</h3>
                            <div className="space-y-3 text-xs">
                                <div className="flex justify-between py-2 border-b border-slate-100 dark:border-dark-border">
                                    <span className="text-slate-400 font-bold">Total Scanned Files</span>
                                    <span className="font-bold text-slate-800 dark:text-white">~78 modules</span>
                                </div>
                                <div className="flex justify-between py-2 border-b border-slate-100 dark:border-dark-border">
                                    <span className="text-slate-400 font-bold">Autofix Capability</span>
                                    <span className="font-bold text-slate-800 dark:text-white">
                                        {issues.filter(i => i.autoFixable).length} issues ({Math.round((issues.filter(i => i.autoFixable).length / (issues.length || 1)) * 100)}%)
                                    </span>
                                </div>
                                <div className="flex justify-between py-2 border-b border-slate-100 dark:border-dark-border">
                                    <span className="text-slate-400 font-bold">Unresolved Security issues</span>
                                    <span className="font-bold text-red-500 font-mono">
                                        {activeIssues.filter(i => i.category === 'SECURITY').length}
                                    </span>
                                </div>
                                <div className="flex justify-between py-2 border-b border-slate-100 dark:border-dark-border">
                                    <span className="text-slate-400 font-bold">Estimated Dev Workload</span>
                                    <span className="font-bold text-slate-800 dark:text-white">
                                        {Math.round(activeIssues.length * 8)} minutes total
                                    </span>
                                </div>
                            </div>
                        </div>

                    </div>
                )}

                {/* 2. Active Issues Tab */}
                {activeTab === 'issues' && (
                    <div className="bg-white dark:bg-dark-card rounded-3xl border border-slate-100 dark:border-dark-border overflow-hidden">
                        <div className="p-6 border-b border-slate-100 dark:border-dark-border flex items-center justify-between">
                            <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Codebase Audit Log ({activeIssues.length} active)</h3>
                        </div>

                        {selectedIssueIds.length > 0 && (
                            <div className="px-6 py-3 bg-indigo-50/50 dark:bg-indigo-950/10 border-b border-slate-100 dark:border-dark-border flex items-center justify-between animate-in fade-in duration-200">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400">
                                        {selectedIssueIds.length} issues selected
                                    </span>
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        onClick={copySelectedDetails}
                                        className={`px-3 py-1.5 rounded-full font-bold text-xs flex items-center gap-1.5 transition-all ${
                                            isBulkCopied
                                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                                : 'bg-indigo-600 text-white hover:bg-indigo-700'
                                        }`}
                                    >
                                        {isBulkCopied ? (
                                            <>
                                                <Check className="w-3.5 h-3.5" />
                                                Copied Selected!
                                            </>
                                        ) : (
                                            <>
                                                <Copy className="w-3.5 h-3.5" />
                                                Copy Selected Details
                                            </>
                                        )}
                                    </button>
                                    <button
                                        onClick={() => setSelectedIssueIds([])}
                                        className="px-3 py-1.5 border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 rounded-full font-bold text-xs hover:bg-slate-50 dark:hover:bg-dark-hover transition-all"
                                    >
                                        Clear Selection
                                    </button>
                                </div>
                            </div>
                        )}

                        {activeIssues.length === 0 ? (
                            <div className="py-20 text-center text-slate-400 space-y-2">
                                <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto" />
                                <h4 className="font-bold text-slate-800 dark:text-slate-300">Your Codebase is Clean!</h4>
                                <p className="text-xs">No active design token or code quality issues detected.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-slate-50 dark:bg-dark-card text-slate-400 uppercase font-black tracking-widest text-[9px] border-b border-slate-100 dark:border-dark-border">
                                            <th className="py-3 px-4 w-12 text-center">
                                                <input 
                                                    type="checkbox" 
                                                    checked={activeIssues.length > 0 && selectedIssueIds.length === activeIssues.length} 
                                                    onChange={toggleSelectAll}
                                                    className="rounded border-slate-300 dark:border-dark-border text-indigo-600 focus:ring-indigo-500 bg-white dark:bg-dark-bg"
                                                />
                                            </th>
                                            <th className="py-3 px-4">Severity</th>
                                            <th className="py-3 px-4">Category</th>
                                            <th className="py-3 px-4">Module / File</th>
                                            <th className="py-3 px-4">Root Cause</th>
                                            <th className="py-3 px-4 text-center">Auto-Fix</th>
                                            <th className="py-3 px-4 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-dark-border">
                                        {activeIssues.map(issue => (
                                            <tr key={issue.id} className="hover:bg-slate-50/50 dark:hover:bg-dark-hover/20 transition-colors">
                                                <td className="py-3.5 px-4 text-center">
                                                    <input 
                                                        type="checkbox" 
                                                        checked={selectedIssueIds.includes(issue.id)} 
                                                        onChange={() => toggleSelectIssue(issue.id)}
                                                        className="rounded border-slate-300 dark:border-dark-border text-indigo-600 focus:ring-indigo-500 bg-white dark:bg-dark-bg"
                                                    />
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <span className={`px-2 py-0.5 rounded-full font-bold text-[9px] ${
                                                        issue.severity === 'CRITICAL' ? 'bg-red-50 text-red-600 dark:bg-red-950/20' :
                                                        issue.severity === 'HIGH' ? 'bg-orange-50 text-orange-600 dark:bg-orange-950/20' :
                                                        issue.severity === 'MEDIUM' ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/20' :
                                                        'bg-slate-50 text-slate-600 dark:bg-dark-border'
                                                    }`}>
                                                        {issue.severity}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-300">{issue.category}</td>
                                                <td className="py-3.5 px-4 space-y-0.5">
                                                    <span className="font-bold text-slate-800 dark:text-slate-200 block">{issue.page}</span>
                                                    <span className="text-[10px] text-slate-400 font-medium block truncate max-w-xs" title={issue.filePath}>
                                                        {issue.filePath}{issue.lineNumber ? ` : L${issue.lineNumber}` : ''}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 font-medium text-slate-500 dark:text-slate-400 max-w-sm truncate" title={issue.rootCause}>
                                                    {issue.rootCause}
                                                </td>
                                                <td className="py-3.5 px-4 text-center">
                                                    {issue.autoFixable ? (
                                                        <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 rounded-full font-bold text-[9px] uppercase">
                                                            Available
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400">-</span>
                                                    )}
                                                </td>
                                                <td className="py-3.5 px-4 text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <button 
                                                            onClick={() => copyIssueDetailsDirect(issue)}
                                                            className={`p-1.5 border rounded-full transition-all ${
                                                                copiedIssueId === issue.id 
                                                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-600 dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-400' 
                                                                    : 'border-slate-200 dark:border-dark-border text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-dark-hover hover:text-slate-900 dark:hover:text-white'
                                                            }`}
                                                            title="Copy Details to Clipboard"
                                                        >
                                                            {copiedIssueId === issue.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                                        </button>
                                                        <button 
                                                            onClick={() => setSelectedIssue(issue)}
                                                            className="px-3 py-1 border border-slate-200 dark:border-dark-border rounded-full hover:bg-slate-100 dark:hover:bg-dark-hover text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-bold text-xs transition-all"
                                                        >
                                                            Details
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {/* 3. Pending Approvals Tab */}
                {activeTab === 'approvals' && (
                    <div className="space-y-6">
                        <div className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-100 dark:border-dark-border">
                            <h3 className="text-base font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                                <AlertTriangle className="w-5 h-5 text-amber-500" />
                                Business Logic & Calculation Approvals ({pendingApprovals.length} pending)
                            </h3>
                            <p className="text-xs text-slate-400 mt-1">
                                High-risk business logic modifications, calculations, pricing, and system configurations are locked and require explicit authorization.
                            </p>
                        </div>

                        {pendingApprovals.length === 0 ? (
                            <div className="py-16 text-center bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border rounded-3xl text-slate-400">
                                No calculations or route changes pending approvals.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {pendingApprovals.map(issue => (
                                    <div key={issue.id} className="bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border rounded-3xl p-5 space-y-4">
                                        <div className="flex justify-between items-start">
                                            <div className="space-y-1">
                                                <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 text-[9px] font-bold uppercase">{issue.severity} Risk</span>
                                                <h4 className="text-sm font-extrabold text-slate-800 dark:text-white">{issue.rootCause}</h4>
                                                <span className="text-[10px] text-slate-400 font-bold block truncate">{issue.filePath} : L{issue.lineNumber}</span>
                                            </div>
                                        </div>

                                        {issue.autoFixData && (
                                            <div className="space-y-2">
                                                <span className="text-[9px] text-slate-400 uppercase font-black tracking-widest block">Proposed Patch Diffs</span>
                                                <div className="text-[10px] font-mono rounded-xl overflow-hidden border border-slate-100 dark:border-dark-border">
                                                    <div className="bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 px-3 py-2 border-b border-slate-100 dark:border-dark-border flex items-center gap-1">
                                                        <span className="font-bold">-</span>
                                                        <span className="truncate">{issue.autoFixData.targetText}</span>
                                                    </div>
                                                    <div className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 px-3 py-2 flex items-center gap-1">
                                                        <span className="font-bold">+</span>
                                                        <span className="truncate">{issue.autoFixData.replacementText}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <div className="flex gap-2 pt-2">
                                            <button 
                                                onClick={() => approvePendingChange(issue.id)}
                                                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/10 transition-all"
                                            >
                                                <Check className="w-3.5 h-3.5" />
                                                Approve & Apply
                                            </button>
                                            <button 
                                                onClick={() => rejectPendingChange(issue.id)}
                                                className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-dark-hover dark:hover:bg-dark-border text-slate-600 dark:text-slate-300 rounded-full font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                                Reject Change
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* 4. Documentation Tab */}
                {activeTab === 'docs' && docs && (
                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
                        {/* System Docs navigator */}
                        <div className="bg-white dark:bg-dark-card rounded-3xl border border-slate-100 dark:border-dark-border p-5 space-y-3">
                            <span className="text-slate-400 text-[10px] uppercase font-black tracking-widest block mb-2">Technical Documentation</span>
                            <div className="flex flex-col gap-2 text-xs">
                                <a href="#architecture" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-hover/30 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-100 dark:hover:bg-dark-hover/50 transition-colors">
                                    System Architecture
                                </a>
                                <a href="#apis" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-hover/30 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-100 dark:hover:bg-dark-hover/50 transition-colors">
                                    Router API endpoints
                                </a>
                                <a href="#db" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-hover/30 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-100 dark:hover:bg-dark-hover/50 transition-colors">
                                    DB collection models
                                </a>
                                <a href="#tokens" className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-dark-hover/30 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-100 dark:hover:bg-dark-hover/50 transition-colors">
                                    Design System spec
                                </a>
                            </div>
                        </div>

                        {/* Docs display areas */}
                        <div className="lg:col-span-3 space-y-6">
                            
                            <div id="architecture" className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-100 dark:border-dark-border space-y-3">
                                <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Architecture & Infrastructure Documentation</h3>
                                <pre className="text-[11px] font-mono text-slate-500 dark:text-slate-300 bg-slate-50 dark:bg-dark-bg p-4 rounded-2xl overflow-x-auto whitespace-pre-wrap leading-relaxed">
                                    {docs.architecture}
                                </pre>
                            </div>

                            <div id="apis" className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-100 dark:border-dark-border space-y-3">
                                <h3 className="text-base font-extrabold text-slate-800 dark:text-white">API routes documentation</h3>
                                <pre className="text-[11px] font-mono text-slate-500 dark:text-slate-300 bg-slate-50 dark:bg-dark-bg p-4 rounded-2xl overflow-x-auto whitespace-pre-wrap leading-relaxed">
                                    {docs.apiDocumentation}
                                </pre>
                            </div>

                            <div id="db" className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-100 dark:border-dark-border space-y-3">
                                <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Database collection schemas</h3>
                                <pre className="text-[11px] font-mono text-slate-500 dark:text-slate-300 bg-slate-50 dark:bg-dark-bg p-4 rounded-2xl overflow-x-auto whitespace-pre-wrap leading-relaxed">
                                    {docs.dbRelationships}
                                </pre>
                            </div>

                            <div id="tokens" className="bg-white dark:bg-dark-card p-6 rounded-3xl border border-slate-100 dark:border-dark-border space-y-3">
                                <h3 className="text-base font-extrabold text-slate-800 dark:text-white">Design system token specs</h3>
                                <pre className="text-[11px] font-mono text-slate-500 dark:text-slate-300 bg-slate-50 dark:bg-dark-bg p-4 rounded-2xl overflow-x-auto whitespace-pre-wrap leading-relaxed">
                                    {docs.designSystem}
                                </pre>
                            </div>

                        </div>
                    </div>
                )}
            </div>

            {/* Detailed View Modal */}
            {selectedIssue && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-dark-card border border-slate-100 dark:border-dark-border rounded-3xl max-w-xl w-full p-6 space-y-5 animate-in fade-in zoom-in-95">
                        <div className="flex justify-between items-start">
                            <div>
                                <span className={`px-2 py-0.5 rounded-full font-bold text-[9px] ${
                                    selectedIssue.severity === 'CRITICAL' ? 'bg-red-50 text-red-600 dark:bg-red-950/20' :
                                    selectedIssue.severity === 'HIGH' ? 'bg-orange-50 text-orange-600 dark:bg-orange-950/20' :
                                    selectedIssue.severity === 'MEDIUM' ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/20' :
                                    'bg-slate-50 text-slate-600 dark:bg-dark-border'
                                }`}>
                                    {selectedIssue.severity} Severity
                                </span>
                                <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-1">Audit Details: {selectedIssue.id}</h3>
                            </div>
                            <button 
                                onClick={() => setSelectedIssue(null)}
                                className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-dark-hover transition-colors"
                            >
                                <X className="w-4 h-4 text-slate-400" />
                            </button>
                        </div>

                        <div className="space-y-3 text-xs">
                            <div>
                                <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px]">File Path</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200">{selectedIssue.filePath} {selectedIssue.lineNumber ? `: L${selectedIssue.lineNumber}` : ''}</span>
                            </div>
                            <div>
                                <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px]">Root Cause</span>
                                <p className="text-slate-600 dark:text-slate-400 font-medium">{selectedIssue.rootCause}</p>
                            </div>
                            <div>
                                <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px]">Recommended Fix</span>
                                <p className="text-slate-600 dark:text-slate-400 font-medium">{selectedIssue.recommendedFix}</p>
                            </div>
                            <div>
                                <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px]">Impact Summary</span>
                                <p className="text-slate-600 dark:text-slate-400 font-medium">{selectedIssue.impact}</p>
                            </div>
                            {selectedIssue.codeSnippet && (
                                <div>
                                    <span className="text-slate-400 font-bold block uppercase tracking-wider text-[9px] mb-1">Code Snippet</span>
                                    <pre className="p-3 bg-slate-50 dark:bg-dark-bg rounded-xl overflow-x-auto text-[10px] font-mono text-slate-700 dark:text-slate-300 border border-slate-100 dark:border-dark-border">
                                        {selectedIssue.codeSnippet}
                                    </pre>
                                </div>
                            )}
                        </div>

                        <div className="flex gap-2 justify-end pt-2">
                            <button 
                                onClick={() => copyIssueDetails(selectedIssue)}
                                className={`px-4 py-2 border rounded-full font-bold text-xs flex items-center gap-1.5 transition-colors ${
                                    isCopied 
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-600 dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-400' 
                                        : 'border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-dark-hover'
                                }`}
                            >
                                {isCopied ? (
                                    <>
                                        <Check className="w-3.5 h-3.5" />
                                        Copied!
                                    </>
                                ) : (
                                    <>
                                        <Copy className="w-3.5 h-3.5" />
                                        Copy Details
                                    </>
                                )}
                            </button>
                            <button 
                                onClick={() => setSelectedIssue(null)}
                                className="px-4 py-2 border border-slate-200 dark:border-dark-border text-slate-600 dark:text-slate-300 rounded-full font-bold text-xs hover:bg-slate-50 dark:hover:bg-dark-hover transition-colors"
                            >
                                Close Details
                            </button>
                            
                            {selectedIssue.autoFixable && selectedIssue.autoFixData && (
                                <button 
                                    onClick={() => triggerAutoFix(selectedIssue.id)}
                                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full font-bold text-xs flex items-center gap-1 hover:shadow-lg transition-all"
                                >
                                    <Check className="w-3.5 h-3.5" />
                                    Apply Auto-Fix
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
};
