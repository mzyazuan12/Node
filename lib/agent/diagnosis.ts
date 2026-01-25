// ============================================
// Error Diagnosis Engine
// Intelligent parsing and classification of all error types
// ============================================

import {
    DiagnosedError,
    DiagnosisResult,
    ErrorCategory,
    ErrorSeverity,
} from './types';

/**
 * Generate a unique ID for errors
 */
function generateErrorId(): string {
    return `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * TypeScript error code patterns and their meanings
 */
const TS_ERROR_PATTERNS: Record<string, { category: ErrorCategory; severity: ErrorSeverity; suggestion?: string }> = {
    'TS2304': { category: 'undefined_error', severity: 'high', suggestion: 'Add import or declare the identifier' },
    'TS2305': { category: 'import_error', severity: 'high', suggestion: 'Check export exists in source module' },
    'TS2306': { category: 'import_error', severity: 'high', suggestion: 'File is not a module, add exports' },
    'TS2307': { category: 'import_error', severity: 'high', suggestion: 'Module not found, check path or install package' },
    'TS2314': { category: 'typescript_error', severity: 'medium', suggestion: 'Add required type arguments' },
    'TS2315': { category: 'typescript_error', severity: 'medium', suggestion: 'Remove extra type arguments' },
    'TS2322': { category: 'typescript_error', severity: 'high', suggestion: 'Fix type mismatch or add type assertion' },
    'TS2339': { category: 'typescript_error', severity: 'high', suggestion: 'Property does not exist, check spelling or add to type' },
    'TS2345': { category: 'typescript_error', severity: 'high', suggestion: 'Argument type mismatch, fix argument or function signature' },
    'TS2349': { category: 'typescript_error', severity: 'high', suggestion: 'Value is not callable, check type' },
    'TS2351': { category: 'typescript_error', severity: 'high', suggestion: 'Cannot use new with this type' },
    'TS2352': { category: 'typescript_error', severity: 'medium', suggestion: 'Type assertion not allowed, use unknown first' },
    'TS2353': { category: 'typescript_error', severity: 'medium', suggestion: 'Object literal may only specify known properties' },
    'TS2355': { category: 'typescript_error', severity: 'high', suggestion: 'Function must return a value' },
    'TS2365': { category: 'typescript_error', severity: 'medium', suggestion: 'Operator cannot be applied to types' },
    'TS2366': { category: 'typescript_error', severity: 'high', suggestion: 'Function lacks return statement' },
    'TS2367': { category: 'typescript_error', severity: 'low', suggestion: 'Comparison will always yield same result' },
    'TS2393': { category: 'typescript_error', severity: 'high', suggestion: 'Duplicate function implementation' },
    'TS2416': { category: 'typescript_error', severity: 'high', suggestion: 'Property type mismatch with base class' },
    'TS2420': { category: 'typescript_error', severity: 'high', suggestion: 'Class incorrectly implements interface' },
    'TS2451': { category: 'typescript_error', severity: 'high', suggestion: 'Variable redeclared in block scope' },
    'TS2454': { category: 'undefined_error', severity: 'high', suggestion: 'Variable used before assignment' },
    'TS2531': { category: 'null_error', severity: 'high', suggestion: 'Object is possibly null, add null check' },
    'TS2532': { category: 'null_error', severity: 'high', suggestion: 'Object is possibly undefined, add undefined check' },
    'TS2533': { category: 'null_error', severity: 'high', suggestion: 'Object is possibly null or undefined' },
    'TS2551': { category: 'typescript_error', severity: 'medium', suggestion: 'Property does not exist, did you mean...?' },
    'TS2554': { category: 'typescript_error', severity: 'high', suggestion: 'Wrong number of arguments' },
    'TS2555': { category: 'typescript_error', severity: 'high', suggestion: 'Expected arguments but got none' },
    'TS2556': { category: 'typescript_error', severity: 'high', suggestion: 'Spread argument must be tuple or array' },
    'TS2564': { category: 'typescript_error', severity: 'medium', suggestion: 'Property has no initializer and is not assigned' },
    'TS2571': { category: 'typescript_error', severity: 'high', suggestion: 'Object is of type unknown' },
    'TS2580': { category: 'dependency_error', severity: 'high', suggestion: 'Install @types package for this module' },
    'TS2584': { category: 'dependency_error', severity: 'high', suggestion: 'Add to lib in tsconfig.json' },
    'TS2614': { category: 'import_error', severity: 'high', suggestion: 'Module has no exported member' },
    'TS2688': { category: 'import_error', severity: 'high', suggestion: 'Cannot find type definition file' },
    'TS2694': { category: 'import_error', severity: 'high', suggestion: 'Namespace has no exported member' },
    'TS2739': { category: 'typescript_error', severity: 'high', suggestion: 'Type is missing required properties' },
    'TS2740': { category: 'typescript_error', severity: 'high', suggestion: 'Type is missing properties from another type' },
    'TS2741': { category: 'typescript_error', severity: 'high', suggestion: 'Property is missing in type' },
    'TS2769': { category: 'typescript_error', severity: 'high', suggestion: 'No overload matches this call' },
    'TS2786': { category: 'react_error', severity: 'high', suggestion: 'Component cannot be used as JSX element' },
    'TS2790': { category: 'typescript_error', severity: 'medium', suggestion: 'Delete operator only on optional properties' },
    'TS2794': { category: 'async_error', severity: 'high', suggestion: 'Expected promise to be awaited' },
    'TS2802': { category: 'typescript_error', severity: 'medium', suggestion: 'Type can only be iterated with downlevelIteration' },
    'TS7006': { category: 'typescript_error', severity: 'medium', suggestion: 'Parameter implicitly has any type' },
    'TS7016': { category: 'import_error', severity: 'medium', suggestion: 'Could not find declaration file for module' },
    'TS7017': { category: 'typescript_error', severity: 'medium', suggestion: 'Element implicitly has any type' },
    'TS7031': { category: 'typescript_error', severity: 'medium', suggestion: 'Binding element implicitly has any type' },
    'TS7053': { category: 'typescript_error', severity: 'medium', suggestion: 'Element implicitly has any type from index expression' },
    'TS18046': { category: 'null_error', severity: 'high', suggestion: 'Value is of type unknown, add type guard' },
    'TS18047': { category: 'null_error', severity: 'high', suggestion: 'Value is possibly null, add null check' },
    'TS18048': { category: 'null_error', severity: 'high', suggestion: 'Value is possibly undefined' },
};

/**
 * ESLint rule patterns
 */
const ESLINT_PATTERNS: Record<string, { category: ErrorCategory; severity: ErrorSeverity; suggestion?: string }> = {
    'no-unused-vars': { category: 'eslint_warning', severity: 'low', suggestion: 'Remove unused variable or prefix with _' },
    '@typescript-eslint/no-unused-vars': { category: 'eslint_warning', severity: 'low', suggestion: 'Remove unused variable or prefix with _' },
    'no-undef': { category: 'undefined_error', severity: 'high', suggestion: 'Define or import the variable' },
    'react-hooks/rules-of-hooks': { category: 'react_error', severity: 'critical', suggestion: 'Hooks must be called at top level of component' },
    'react-hooks/exhaustive-deps': { category: 'react_error', severity: 'medium', suggestion: 'Add missing dependencies to useEffect' },
    'react/jsx-key': { category: 'react_error', severity: 'medium', suggestion: 'Add key prop to JSX element in list' },
    'react/no-unescaped-entities': { category: 'react_error', severity: 'low', suggestion: 'Escape special characters in JSX' },
    '@next/next/no-img-element': { category: 'next_error', severity: 'low', suggestion: 'Use next/image instead of img' },
    '@next/next/no-html-link-for-pages': { category: 'next_error', severity: 'medium', suggestion: 'Use next/link for internal navigation' },
    'import/no-unresolved': { category: 'import_error', severity: 'high', suggestion: 'Fix import path or install dependency' },
    'import/named': { category: 'import_error', severity: 'high', suggestion: 'Named export not found in module' },
    'import/default': { category: 'import_error', severity: 'high', suggestion: 'No default export in module' },
    'prefer-const': { category: 'eslint_warning', severity: 'low', suggestion: 'Use const instead of let' },
    'no-console': { category: 'eslint_warning', severity: 'low', suggestion: 'Remove console statement' },
    'eqeqeq': { category: 'eslint_warning', severity: 'low', suggestion: 'Use === instead of ==' },
    '@typescript-eslint/no-explicit-any': { category: 'eslint_warning', severity: 'low', suggestion: 'Replace any with a specific type' },
    '@typescript-eslint/explicit-function-return-type': { category: 'eslint_warning', severity: 'low', suggestion: 'Add return type annotation' },
    '@typescript-eslint/no-non-null-assertion': { category: 'eslint_warning', severity: 'medium', suggestion: 'Use optional chaining or null check instead' },
};

/**
 * Parse TypeScript/Compiler errors
 */
function parseTypeScriptErrors(output: string): DiagnosedError[] {
    const errors: DiagnosedError[] = [];
    const lines = output.split('\n');

    // Pattern: src/file.ts(10,5): error TS2322: Type 'X' is not assignable to type 'Y'.
    // Pattern: src/file.ts:10:5 - error TS2322: Type 'X' is not assignable to type 'Y'.
    const tsErrorPattern = /^(.+?)(?:\((\d+),(\d+)\)|:(\d+):(\d+))\s*[-:]?\s*error\s+(TS\d+):\s*(.+)$/;

    // Pattern for Next.js / webpack style: ./src/file.ts:10:5
    const nextErrorPattern = /^\.?\/(.+?):(\d+):(\d+)$/;

    // Pattern for multiline error context
    const contextPattern = /^\s*(\d+)\s*\|\s*(.*)$/;

    let currentError: Partial<DiagnosedError> | null = null;
    let contextLines: string[] = [];

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // Try to match TypeScript error
        const tsMatch = line.match(tsErrorPattern);
        if (tsMatch) {
            // Save previous error
            if (currentError) {
                errors.push(currentError as DiagnosedError);
            }

            const [, file, line1, col1, line2, col2, code, message] = tsMatch;
            const lineNum = parseInt(line1 || line2, 10);
            const colNum = parseInt(col1 || col2, 10);

            const errorInfo = TS_ERROR_PATTERNS[code] || {
                category: 'typescript_error' as ErrorCategory,
                severity: 'medium' as ErrorSeverity,
            };

            currentError = {
                id: generateErrorId(),
                category: errorInfo.category,
                severity: errorInfo.severity,
                code,
                message: message.trim(),
                rawMessage: line,
                file: file.trim(),
                line: lineNum,
                column: colNum,
                suggestion: errorInfo.suggestion,
                fixAttempts: 0,
            };
            contextLines = [];
            continue;
        }

        // Try to match context lines
        const contextMatch = line.match(contextPattern);
        if (contextMatch && currentError) {
            contextLines.push(line);
            continue;
        }

        // Look for "Type 'X' is not assignable" continuation
        if (currentError && line.trim().startsWith('Type \'')) {
            currentError.rawMessage += ' ' + line.trim();
        }
    }

    // Don't forget the last error
    if (currentError) {
        if (contextLines.length > 0) {
            currentError.context = {
                beforeLines: [],
                errorLine: contextLines.find(l => l.includes('>')) || contextLines[0] || '',
                afterLines: [],
                relevantCode: contextLines.join('\n'),
            };
        }
        errors.push(currentError as DiagnosedError);
    }

    return errors;
}

/**
 * Parse ESLint errors
 */
function parseESLintErrors(output: string): DiagnosedError[] {
    const errors: DiagnosedError[] = [];
    const lines = output.split('\n');

    // Pattern: /path/to/file.ts
    const filePattern = /^([\/.][\w\-\.\/]+\.\w+)$/;

    // Pattern:   10:5  error  Message  rule-name
    // Pattern:   10:5  warning  Message  rule-name
    const eslintPattern = /^\s*(\d+):(\d+)\s+(error|warning)\s+(.+?)\s+(@?[\w\-\/]+)$/;

    let currentFile = '';

    for (const line of lines) {
        // Check for file path
        const fileMatch = line.match(filePattern);
        if (fileMatch) {
            currentFile = fileMatch[1];
            continue;
        }

        // Check for ESLint error
        const eslintMatch = line.match(eslintPattern);
        if (eslintMatch && currentFile) {
            const [, lineNum, colNum, level, message, rule] = eslintMatch;

            const errorInfo = ESLINT_PATTERNS[rule] || {
                category: (level === 'error' ? 'eslint_error' : 'eslint_warning') as ErrorCategory,
                severity: (level === 'error' ? 'medium' : 'low') as ErrorSeverity,
            };

            errors.push({
                id: generateErrorId(),
                category: errorInfo.category,
                severity: errorInfo.severity,
                code: rule,
                message: message.trim(),
                rawMessage: line,
                file: currentFile,
                line: parseInt(lineNum, 10),
                column: parseInt(colNum, 10),
                suggestion: errorInfo.suggestion,
                fixAttempts: 0,
            });
        }
    }

    return errors;
}

/**
 * Parse test failures (Jest, Vitest)
 */
function parseTestErrors(output: string): DiagnosedError[] {
    const errors: DiagnosedError[] = [];
    const lines = output.split('\n');

    // Pattern: FAIL src/tests/file.test.ts
    const failPattern = /^(?:FAIL|✕)\s+(.+\.(?:test|spec)\.\w+)/;

    // Pattern: ✕ test name (10 ms)
    const testFailPattern = /^\s*(?:✕|×)\s+(.+?)(?:\s+\(\d+\s*ms\))?$/;

    // Pattern: at Object.<anonymous> (src/file.ts:10:5)
    const stackPattern = /at\s+.+?\s+\((.+?):(\d+):(\d+)\)/;

    // Pattern: Expected: X, Received: Y
    const assertionPattern = /^\s*(Expected|Received|expect\(.+?\))[:.]?\s*(.*)$/;

    let currentFile = '';
    let currentTest = '';
    let currentError: Partial<DiagnosedError> | null = null;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // Check for failing test file
        const failMatch = line.match(failPattern);
        if (failMatch) {
            currentFile = failMatch[1];
            continue;
        }

        // Check for failing test case
        const testMatch = line.match(testFailPattern);
        if (testMatch) {
            currentTest = testMatch[1];

            if (currentError) {
                errors.push(currentError as DiagnosedError);
            }

            currentError = {
                id: generateErrorId(),
                category: 'test_failure',
                severity: 'high',
                message: `Test failed: ${currentTest}`,
                rawMessage: line,
                file: currentFile,
                fixAttempts: 0,
            };
            continue;
        }

        // Check for stack trace location
        const stackMatch = line.match(stackPattern);
        if (stackMatch && currentError && !currentError.line) {
            currentError.file = stackMatch[1];
            currentError.line = parseInt(stackMatch[2], 10);
            currentError.column = parseInt(stackMatch[3], 10);
        }

        // Check for assertion details
        const assertMatch = line.match(assertionPattern);
        if (assertMatch && currentError) {
            currentError.rawMessage += '\n' + line.trim();
        }
    }

    if (currentError) {
        errors.push(currentError as DiagnosedError);
    }

    return errors;
}

/**
 * Parse build errors (Next.js, webpack, etc.)
 */
function parseBuildErrors(output: string): DiagnosedError[] {
    const errors: DiagnosedError[] = [];
    const lines = output.split('\n');

    // Pattern: Error: Cannot find module 'X'
    const moduleErrorPattern = /Error:\s*Cannot find module ['"](.+?)['"]/;

    // Pattern: Module not found: Error: Can't resolve 'X'
    const resolveErrorPattern = /Module not found:\s*(?:Error:\s*)?Can't resolve ['"](.+?)['"]/;

    // Pattern: SyntaxError: Unexpected token
    const syntaxErrorPattern = /SyntaxError:\s*(.+)/;

    // Pattern: error - ./src/file.ts:10:5
    const nextErrorPattern = /^(?:error|Error)\s+-?\s*\.?\/(.+?):(\d+):(\d+)/;

    // Next.js specific error patterns
    const nextSpecificPatterns = [
        {
            pattern: /<Html>\s*should not be imported outside of pages\/_document/i,
            category: 'next_error' as ErrorCategory,
            message: 'Html component should not be used in App Router',
            suggestion: 'In App Router, use the html tag directly in layout.tsx without importing Html from next/document',
        },
        {
            pattern: /<Head>\s*should not be imported outside of pages\/_document/i,
            category: 'next_error' as ErrorCategory,
            message: 'Head component from next/document should not be used in App Router',
            suggestion: 'In App Router, use the Metadata API or next/head in page components',
        },
        {
            pattern: /You're importing a component that needs (?:useState|useEffect|useContext)/i,
            category: 'next_error' as ErrorCategory,
            message: 'Client component imported in server component',
            suggestion: 'Add "use client" directive at the top of the component file',
        },
        {
            pattern: /Hydration failed because/i,
            category: 'next_error' as ErrorCategory,
            message: 'Hydration mismatch between server and client',
            suggestion: 'Ensure server and client render the same content, use suppressHydrationWarning for dynamic content',
        },
        {
            pattern: /Cannot read properties of undefined/i,
            category: 'runtime_error' as ErrorCategory,
            message: 'Accessing property of undefined value',
            suggestion: 'Add null checks or optional chaining before accessing the property',
        },
        {
            pattern: /is not a function/i,
            category: 'runtime_error' as ErrorCategory,
            message: 'Attempted to call a non-function value',
            suggestion: 'Check that the imported value is actually a function',
        },
        {
            pattern: /Export encountered an error/i,
            category: 'build_error' as ErrorCategory,
            message: 'Next.js export/build failed',
            suggestion: 'Check for errors in page components that prevent static generation',
        },
        {
            pattern: /exited with code[:\s]+1/i,
            category: 'build_error' as ErrorCategory,
            message: 'Build process exited with error',
            suggestion: 'Check the error messages above for the root cause',
        },
        {
            pattern: /Module not found/i,
            category: 'import_error' as ErrorCategory,
            message: 'Module not found',
            suggestion: 'Check the import path or install the missing package',
        },
        {
            pattern: /Cannot find module/i,
            category: 'import_error' as ErrorCategory,
            message: 'Cannot find module',
            suggestion: 'Verify the import path is correct',
        },
    ];

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // Check Next.js specific patterns first
        for (const { pattern, category, message, suggestion } of nextSpecificPatterns) {
            if (pattern.test(line)) {
                // Avoid duplicates
                if (!errors.some(e => e.message === message)) {
                    errors.push({
                        id: generateErrorId(),
                        category,
                        severity: 'critical',
                        message,
                        rawMessage: line,
                        suggestion,
                        fixAttempts: 0,
                    });
                }
                break;
            }
        }

        // Module not found
        const moduleMatch = line.match(moduleErrorPattern) || line.match(resolveErrorPattern);
        if (moduleMatch) {
            errors.push({
                id: generateErrorId(),
                category: 'import_error',
                severity: 'critical',
                message: `Cannot find module: ${moduleMatch[1]}`,
                rawMessage: line,
                suggestion: 'Install the package or fix the import path',
                fixAttempts: 0,
            });
            continue;
        }

        // Syntax error
        const syntaxMatch = line.match(syntaxErrorPattern);
        if (syntaxMatch) {
            errors.push({
                id: generateErrorId(),
                category: 'syntax_error',
                severity: 'critical',
                message: syntaxMatch[1],
                rawMessage: line,
                suggestion: 'Fix the syntax error',
                fixAttempts: 0,
            });
            continue;
        }

        // Next.js style error with file location
        const nextMatch = line.match(nextErrorPattern);
        if (nextMatch) {
            errors.push({
                id: generateErrorId(),
                category: 'build_error',
                severity: 'high',
                message: `Build error in ${nextMatch[1]}`,
                rawMessage: line,
                file: nextMatch[1],
                line: parseInt(nextMatch[2], 10),
                column: parseInt(nextMatch[3], 10),
                fixAttempts: 0,
            });
            continue;
        }
    }

    return errors;
}

/**
 * Parse generic/unknown errors
 */
function parseGenericErrors(output: string): DiagnosedError[] {
    const errors: DiagnosedError[] = [];
    const lines = output.split('\n');

    // Look for common error patterns we haven't caught
    const errorKeywords = [
        'Error:', 'error:', 'ERROR:',
        'Failed:', 'failed:', 'FAILED:',
        'Cannot', 'cannot',
        'Unexpected', 'unexpected',
        'Invalid', 'invalid',
        'undefined', 'null',
        'TypeError', 'ReferenceError', 'SyntaxError',
    ];

    const fileLocationPattern = /(?:at\s+)?(?:in\s+)?['"]?([^\s'"]+\.\w+)['"]?(?::(\d+)(?::(\d+))?)?/;

    for (const line of lines) {
        const hasError = errorKeywords.some(kw => line.includes(kw));
        if (!hasError) continue;

        // Skip if we already have this error
        const isDuplicate = errors.some(e => e.rawMessage === line);
        if (isDuplicate) continue;

        const locationMatch = line.match(fileLocationPattern);

        errors.push({
            id: generateErrorId(),
            category: 'unknown',
            severity: 'medium',
            message: line.slice(0, 200).trim(),
            rawMessage: line,
            file: locationMatch?.[1],
            line: locationMatch?.[2] ? parseInt(locationMatch[2], 10) : undefined,
            column: locationMatch?.[3] ? parseInt(locationMatch[3], 10) : undefined,
            fixAttempts: 0,
        });
    }

    return errors;
}

/**
 * Deduplicate errors
 */
function deduplicateErrors(errors: DiagnosedError[]): DiagnosedError[] {
    const seen = new Map<string, DiagnosedError>();

    for (const error of errors) {
        // Create a key based on file, line, and code
        const key = `${error.file}:${error.line}:${error.code || error.message.slice(0, 50)}`;

        if (!seen.has(key)) {
            seen.set(key, error);
        }
    }

    return Array.from(seen.values());
}

/**
 * Find the root cause error
 */
function findRootCause(errors: DiagnosedError[]): DiagnosedError | undefined {
    // Priority: import errors often cause cascade of other errors
    const importError = errors.find(e => e.category === 'import_error');
    if (importError) return importError;

    // Syntax errors block everything
    const syntaxError = errors.find(e => e.category === 'syntax_error');
    if (syntaxError) return syntaxError;

    // Critical severity errors
    const criticalError = errors.find(e => e.severity === 'critical');
    if (criticalError) return criticalError;

    // First error in the most errored file
    const fileCounts = new Map<string, number>();
    for (const error of errors) {
        if (error.file) {
            fileCounts.set(error.file, (fileCounts.get(error.file) || 0) + 1);
        }
    }

    let maxFile = '';
    let maxCount = 0;
    fileCounts.forEach((count, file) => {
        if (count > maxCount) {
            maxCount = count;
            maxFile = file;
        }
    });

    if (maxFile) {
        return errors.find(e => e.file === maxFile);
    }

    return errors[0];
}

/**
 * Determine suggested fix order based on dependencies
 */
function suggestFixOrder(errors: DiagnosedError[]): string[] {
    // Priority order for fixing:
    // 1. Import/dependency errors (they cause cascading failures)
    // 2. Syntax errors
    // 3. Type errors
    // 4. Other errors
    // 5. Warnings

    const priorityMap: Record<ErrorCategory, number> = {
        'dependency_error': 1,
        'import_error': 2,
        'export_error': 3,
        'syntax_error': 4,
        'null_error': 5,
        'undefined_error': 6,
        'typescript_error': 7,
        'react_error': 8,
        'next_error': 9,
        'async_error': 10,
        'build_error': 11,
        'test_failure': 12,
        'test_error': 13,
        'config_error': 14,
        'runtime_error': 15,
        'eslint_error': 16,
        'eslint_warning': 17,
        'unknown': 18,
    };

    const sorted = [...errors].sort((a, b) => {
        const priorityDiff = priorityMap[a.category] - priorityMap[b.category];
        if (priorityDiff !== 0) return priorityDiff;

        // Within same category, sort by severity
        const severityOrder = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
        return severityOrder[a.severity] - severityOrder[b.severity];
    });

    return sorted.map(e => e.id);
}

/**
 * Main diagnosis function
 */
export function diagnoseErrors(
    output: string,
    failingStep: string
): DiagnosisResult {
    let errors: DiagnosedError[] = [];

    // Parse based on failing step type
    if (failingStep === 'typecheck' || failingStep === 'tsc') {
        errors = [...errors, ...parseTypeScriptErrors(output)];
    }

    if (failingStep === 'lint') {
        errors = [...errors, ...parseESLintErrors(output)];
    }

    if (failingStep === 'test') {
        errors = [...errors, ...parseTestErrors(output)];
    }

    if (failingStep === 'build') {
        errors = [...errors, ...parseBuildErrors(output)];
        errors = [...errors, ...parseTypeScriptErrors(output)];
    }

    // Always try to parse TypeScript and generic errors
    if (errors.length === 0 || failingStep === 'unknown') {
        errors = [...errors, ...parseTypeScriptErrors(output)];
        errors = [...errors, ...parseESLintErrors(output)];
        errors = [...errors, ...parseBuildErrors(output)];
        errors = [...errors, ...parseGenericErrors(output)];
    }

    // Deduplicate
    errors = deduplicateErrors(errors);

    // Build summary
    const byCategory: Record<ErrorCategory, number> = {} as Record<ErrorCategory, number>;
    const bySeverity: Record<ErrorSeverity, number> = {} as Record<ErrorSeverity, number>;
    const fileCounts = new Map<string, number>();

    for (const error of errors) {
        byCategory[error.category] = (byCategory[error.category] || 0) + 1;
        bySeverity[error.severity] = (bySeverity[error.severity] || 0) + 1;
        if (error.file) {
            fileCounts.set(error.file, (fileCounts.get(error.file) || 0) + 1);
        }
    }

    // Find primary file
    let primaryFile: string | undefined;
    let maxErrors = 0;
    fileCounts.forEach((count, file) => {
        if (count > maxErrors) {
            maxErrors = count;
            primaryFile = file;
        }
    });

    const affectedFiles = Array.from(fileCounts.keys());
    const rootCause = findRootCause(errors);
    const suggestedOrder = suggestFixOrder(errors);

    return {
        errors,
        summary: {
            total: errors.length,
            byCategory,
            bySeverity,
            primaryFile,
            rootCause,
        },
        affectedFiles,
        suggestedFixOrder: suggestedOrder,
    };
}

/**
 * Format diagnosis result for LLM consumption
 */
export function formatDiagnosisForLLM(diagnosis: DiagnosisResult): string {
    const lines: string[] = [];

    lines.push(`## Error Diagnosis Summary`);
    lines.push(`Total Errors: ${diagnosis.summary.total}`);
    lines.push(`Primary File: ${diagnosis.summary.primaryFile || 'N/A'}`);
    lines.push('');

    // Category breakdown
    lines.push('### Errors by Category:');
    Object.entries(diagnosis.summary.byCategory).forEach(([cat, count]) => {
        lines.push(`- ${cat}: ${count}`);
    });
    lines.push('');

    // Severity breakdown
    lines.push('### Errors by Severity:');
    Object.entries(diagnosis.summary.bySeverity).forEach(([sev, count]) => {
        lines.push(`- ${sev}: ${count}`);
    });
    lines.push('');

    // Root cause
    if (diagnosis.summary.rootCause) {
        const rc = diagnosis.summary.rootCause;
        lines.push('### Likely Root Cause:');
        lines.push(`- File: ${rc.file || 'unknown'}`);
        lines.push(`- Line: ${rc.line || 'unknown'}`);
        lines.push(`- Category: ${rc.category}`);
        lines.push(`- Error: ${rc.message}`);
        if (rc.suggestion) {
            lines.push(`- Suggestion: ${rc.suggestion}`);
        }
        lines.push('');
    }

    // Detailed errors (top 10)
    lines.push('### Detailed Errors (prioritized):');
    const topErrors = diagnosis.errors
        .filter(e => diagnosis.suggestedFixOrder.indexOf(e.id) !== -1)
        .slice(0, 10);

    for (const error of topErrors) {
        lines.push(`\n#### ${error.code || error.category} (${error.severity})`);
        lines.push(`File: ${error.file || 'unknown'}${error.line ? `:${error.line}` : ''}`);
        lines.push(`Message: ${error.message}`);
        if (error.suggestion) {
            lines.push(`Suggestion: ${error.suggestion}`);
        }
    }

    return lines.join('\n');
}

/**
 * Get affected files from diagnosis
 */
export function getAffectedFiles(diagnosis: DiagnosisResult): string[] {
    return diagnosis.affectedFiles;
}

/**
 * Check if errors are fixable
 */
export function areErrorsFixable(diagnosis: DiagnosisResult): boolean {
    // Check if we have only unfixable errors
    const unfixableCategories: ErrorCategory[] = ['config_error', 'dependency_error'];

    const hasFixable = diagnosis.errors.some(
        e => !unfixableCategories.includes(e.category)
    );

    return hasFixable;
}
