const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');

const replacements = [
    { regex: /(^|[^a-zA-Z0-9:-])bg-white(?=[^a-zA-Z0-9:-]|$)/g, replacement: '$1bg-white dark:bg-dark-card' },
    { regex: /(^|[^a-zA-Z0-9:-])bg-slate-50(?=[^a-zA-Z0-9:-]|$)/g, replacement: '$1bg-slate-50 dark:bg-dark-bg' },
    { regex: /(^|[^a-zA-Z0-9:-])bg-slate-100(?=[^a-zA-Z0-9:-]|$)/g, replacement: '$1bg-slate-100 dark:bg-dark-hover' },
    { regex: /(^|[^a-zA-Z0-9:-])text-slate-900(?=[^a-zA-Z0-9:-]|$)/g, replacement: '$1text-slate-900 dark:text-dark-text' },
    { regex: /(^|[^a-zA-Z0-9:-])text-slate-800(?=[^a-zA-Z0-9:-]|$)/g, replacement: '$1text-slate-800 dark:text-white' },
    { regex: /(^|[^a-zA-Z0-9:-])text-slate-600(?=[^a-zA-Z0-9:-]|$)/g, replacement: '$1text-slate-600 dark:text-slate-300' },
    { regex: /(^|[^a-zA-Z0-9:-])text-slate-500(?=[^a-zA-Z0-9:-]|$)/g, replacement: '$1text-slate-500 dark:text-dark-muted' },
    { regex: /(^|[^a-zA-Z0-9:-])border-slate-200(?=[^a-zA-Z0-9:-]|$)/g, replacement: '$1border-slate-200 dark:border-dark-border' },
    { regex: /(^|[^a-zA-Z0-9:-])border-slate-100(?=[^a-zA-Z0-9:-]|$)/g, replacement: '$1border-slate-100 dark:border-dark-card' },
    { regex: /(^|[^a-zA-Z0-9:-])hover:bg-slate-50(?=[^a-zA-Z0-9:-]|$)/g, replacement: '$1hover:bg-slate-50 dark:hover:bg-dark-hover' },
    { regex: /(^|[^a-zA-Z0-9:-])hover:bg-slate-100(?=[^a-zA-Z0-9:-]|$)/g, replacement: '$1hover:bg-slate-100 dark:hover:bg-dark-hover' }
];

function processDirectory(dir) {
    const files = fs.readdirSync(dir);
    
    for (const file of files) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        
        if (stat.isDirectory()) {
            processDirectory(fullPath);
        } else if (stat.isFile() && (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts'))) {
            // Skip MainLayout as it was manually done perfectly
            if (fullPath.includes('MainLayout.tsx')) continue;

            let content = fs.readFileSync(fullPath, 'utf8');
            let modified = false;

            // Simple safety: if it already has dark:bg-dark-card heavily, maybe skip?
            // Actually, we can run replacements safely because the regex requires exact match without dark:

            for (const { regex, replacement } of replacements) {
                // Loop to handle consecutive overlapping matches if any, though unlikely here
                if (regex.test(content)) {
                    // Reset regex index
                    regex.lastIndex = 0;
                    content = content.replace(regex, replacement);
                    modified = true;
                }
            }

            if (modified) {
                fs.writeFileSync(fullPath, content, 'utf8');
                console.log(`Updated: ${fullPath}`);
            }
        }
    }
}

processDirectory(srcDir);
console.log('Refactoring complete.');
