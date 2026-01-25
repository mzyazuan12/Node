// ============================================
// Agent System - Core Types
// Comprehensive type definitions for the AI debugging agent
// ============================================

/**
 * Error categories the agent can diagnose and fix
 */
export type ErrorCategory =
    | 'typescript_error'      // Type errors, missing types, inference issues
    | 'syntax_error'          // Invalid syntax
    | 'import_error'          // Missing/incorrect imports
    | 'export_error'          // Missing/incorrect exports
    | 'eslint_error'          // ESLint rule violations
    | 'eslint_warning'        // ESLint warnings
    | 'test_failure'          // Test assertion failures
    | 'test_error'            // Test runtime errors
    | 'build_error'           // Build/compilation errors
    | 'runtime_error'         // Runtime exceptions
    | 'dependency_error'      // Missing/version mismatch dependencies
    | 'config_error'          // Configuration file issues
    | 'undefined_error'       // Undefined variable/property access
    | 'null_error'            // Null/undefined handling issues
    | 'async_error'           // Promise/async handling issues
    | 'react_error'           // React-specific errors (hooks, JSX)
    | 'next_error'            // Next.js specific errors
    | 'unknown';

/**
 * Severity levels for diagnosed errors
 */
export type ErrorSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

/**
 * A diagnosed error with full context
 */
export interface DiagnosedError {
    id: string;
    category: ErrorCategory;
    severity: ErrorSeverity;
    code?: string;                  // Error code (e.g., TS2322, react-hooks/exhaustive-deps)
    message: string;                // Human-readable error message
    rawMessage: string;             // Original error text
    file?: string;                  // File path
    line?: number;                  // Line number
    column?: number;                // Column number
    endLine?: number;               // End line for multi-line errors
    endColumn?: number;             // End column
    context?: {
        beforeLines: string[];      // Lines before the error
        errorLine: string;          // The line with the error
        afterLines: string[];       // Lines after the error
        relevantCode?: string;      // Extracted relevant code snippet
    };
    suggestion?: string;            // Suggested fix from the error parser
    relatedErrors?: string[];       // IDs of related errors
    fixAttempts: number;            // Number of times fix was attempted
}

/**
 * Result of error diagnosis
 */
export interface DiagnosisResult {
    errors: DiagnosedError[];
    summary: {
        total: number;
        byCategory: Record<ErrorCategory, number>;
        bySeverity: Record<ErrorSeverity, number>;
        primaryFile?: string;       // File with most errors
        rootCause?: DiagnosedError; // Likely root cause error
    };
    affectedFiles: string[];
    suggestedFixOrder: string[];    // Error IDs in suggested fix order
}

/**
 * Available tools for the agent
 */
export type AgentToolName =
    // File operations
    | 'read_file'
    | 'write_file'
    | 'create_file'
    | 'delete_file'
    | 'rename_file'
    | 'copy_file'
    | 'list_directory'
    | 'file_exists'
    // Search and analysis
    | 'search_files'
    | 'find_references'
    | 'analyze_imports'
    | 'get_file_structure'
    | 'search_codebase'
    // Code intelligence
    | 'get_diagnostics'
    | 'format_code'
    | 'validate_syntax'
    | 'get_project_info'
    // Command execution
    | 'run_command'
    | 'install_package'
    | 'run_script'
    // Verification
    | 'verify_change'
    | 'rollback_change'
    // Aliases
    | 'get_type_info'
    | 'apply_fix';

/**
 * Tool execution result
 */
export interface ToolResult {
    success: boolean;
    data?: unknown;
    error?: string;
    duration: number;
}

/**
 * A tool invocation by the agent
 */
export interface ToolInvocation {
    tool: AgentToolName;
    params: Record<string, unknown>;
    reasoning: string;              // Why the agent chose this tool
}

/**
 * Agent action types
 */
export type AgentActionType =
    | 'diagnose'      // Analyze errors
    | 'investigate'   // Gather more context
    | 'plan_fix'      // Plan a fix strategy
    | 'execute_fix'   // Apply code changes
    | 'verify'        // Verify the fix worked
    | 'rollback'      // Undo changes that didn't work
    | 'reflect'       // Self-evaluate and adjust strategy
    | 'complete';     // Task completed successfully

/**
 * An action taken by the agent
 */
export interface AgentAction {
    type: AgentActionType;
    description: string;
    tools?: ToolInvocation[];
    result?: {
        success: boolean;
        message: string;
        data?: unknown;
    };
    timestamp: number;
}

/**
 * Fix strategy types
 */
export type FixStrategy =
    | 'direct_fix'           // Apply a direct fix based on error
    | 'type_annotation'      // Add/fix type annotations
    | 'import_fix'           // Fix import statements
    | 'null_check'           // Add null/undefined checks
    | 'async_await_fix'      // Fix async/await handling
    | 'dependency_injection' // Add missing dependencies
    | 'interface_extension'  // Extend/modify interfaces
    | 'refactor'             // Larger refactoring needed
    | 'config_change'        // Configuration file change
    | 'fallback_safe'        // Safe fallback values
    | 'type_guard'           // Add type guards
    | 'optional_chaining'    // Use optional chaining
    | 'defensive_coding';    // Add defensive checks

/**
 * A planned fix with rationale
 */
export interface PlannedFix {
    id: string;
    targetError: string;            // DiagnosedError ID
    strategy: FixStrategy;
    description: string;
    files: {
        path: string;
        changes: string;            // Description of changes
    }[];
    confidence: number;             // 0-1 confidence score
    risks: string[];
    dependencies: string[];         // Other fix IDs this depends on
}

/**
 * Agent memory entry
 */
export interface MemoryEntry {
    type: 'observation' | 'action' | 'result' | 'reflection';
    content: string;
    timestamp: number;
    metadata?: Record<string, unknown>;
}

/**
 * Agent state
 */
export interface AgentState {
    phase: 'initializing' | 'diagnosing' | 'investigating' | 'planning' | 'fixing' | 'verifying' | 'reflecting' | 'complete' | 'failed';
    iteration: number;
    maxIterations: number;
    errors: DiagnosedError[];
    fixedErrors: string[];          // IDs of fixed errors
    failedFixes: string[];          // IDs of errors that couldn't be fixed
    currentFocus?: string;          // Current error ID being addressed
    memory: MemoryEntry[];
    actions: AgentAction[];
    fileVersions: Map<string, string[]>;  // File path -> version history
    startTime: number;
    lastActionTime: number;
}

/**
 * Agent configuration
 */
export interface AgentConfig {
    maxIterations: number;
    maxFixAttempts: number;         // Per error
    timeoutMs: number;
    enableRollback: boolean;
    enableSelfReflection: boolean;
    verboseLogging: boolean;
    fixStrategies: FixStrategy[];   // Enabled strategies
    skipCategories: ErrorCategory[]; // Error categories to skip
}

/**
 * Agent execution result
 */
export interface AgentResult {
    success: boolean;
    fixedCount: number;
    remainingErrors: DiagnosedError[];
    filesModified: string[];
    actions: AgentAction[];
    summary: string;
    duration: number;
}

/**
 * File change tracking
 */
export interface FileChange {
    path: string;
    originalContent: string;
    newContent: string;
    changes: {
        line: number;
        type: 'add' | 'remove' | 'modify';
        content: string;
    }[];
    timestamp: number;
}

/**
 * Import analysis result
 */
export interface ImportAnalysis {
    file: string;
    imports: {
        module: string;
        isRelative: boolean;
        isTypeOnly: boolean;
        names: string[];
        defaultImport?: string;
        namespaceImport?: string;
        line: number;
    }[];
    exports: {
        name: string;
        isDefault: boolean;
        isTypeOnly: boolean;
        line: number;
    }[];
    dependencies: string[];         // Other files this file depends on
    dependents: string[];           // Files that depend on this file
}

/**
 * Code structure analysis result
 */
export interface CodeStructure {
    file: string;
    functions: {
        name: string;
        line: number;
        endLine: number;
        params: string[];
        returnType?: string;
        isAsync: boolean;
        isExported: boolean;
    }[];
    classes: {
        name: string;
        line: number;
        endLine: number;
        methods: string[];
        properties: string[];
        isExported: boolean;
    }[];
    interfaces: {
        name: string;
        line: number;
        properties: string[];
        isExported: boolean;
    }[];
    types: {
        name: string;
        line: number;
        isExported: boolean;
    }[];
    variables: {
        name: string;
        line: number;
        type?: string;
        isConst: boolean;
        isExported: boolean;
    }[];
}
