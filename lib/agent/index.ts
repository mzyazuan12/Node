// ============================================
// Agent Module Index
// Exports for the AI debugging agent system
// ============================================

// Types
export * from './types';

// Diagnosis
export { diagnoseErrors, formatDiagnosisForLLM, getAffectedFiles, areErrorsFixable } from './diagnosis';

// Tools
export { 
    executeTool, 
    getToolDescriptions, 
    allTools, 
    toolsByName,
    type Tool,
    type ToolContext,
} from './tools';

// Context Engine
export { ContextEngine, createContextEngine, type FileContext } from './context';

// Agent
export { 
    DebuggingAgent, 
    runDebuggingAgent, 
    generateFixFromDiagnosis,
    type AgentLogCallback,
} from './agent';
