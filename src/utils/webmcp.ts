export interface WebMcpToolHandlers {
  sendPrompt: (prompt: string) => void;
  startNewChat: () => void;
  toggleWebSearch?: (enabled: boolean) => void;
  toggleDeepThink?: (enabled: boolean) => void;
}

interface ModelContextLike {
  registerTool?: (
    tool: {
      name: string;
      description: string;
      inputSchema: Record<string, unknown>;
      annotations?: {
        readOnlyHint?: boolean;
        consequentialHint?: boolean;
      };
      execute: (input: Record<string, unknown>) => Promise<Record<string, unknown>> | Record<string, unknown>;
    },
    options?: { signal?: AbortSignal }
  ) => Promise<void> | void;
}

export function registerGemiWebMcpTools(handlers: WebMcpToolHandlers): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const docContext = (document as unknown as { modelContext?: ModelContextLike }).modelContext;
  const navContext = (navigator as unknown as { modelContext?: ModelContextLike }).modelContext;
  const modelContext = docContext?.registerTool ? docContext : navContext?.registerTool ? navContext : null;

  if (!modelContext?.registerTool) {
    return () => {};
  }

  const controller = new AbortController();
  const options = { signal: controller.signal };

  const tools = [
    {
      name: 'generate_subject_quiz',
      description: 'Generate an interactive multiple-choice quiz on any subject inside Gemi AI chat.',
      inputSchema: {
        type: 'object',
        properties: {
          subject: {
            type: 'string',
            description: 'The subject or topic for the interactive quiz (for example: Python, World History, Biology).',
          },
          questionCount: {
            type: 'integer',
            minimum: 3,
            maximum: 10,
            description: 'Optional number of questions to include in the quiz.',
          },
        },
        required: ['subject'],
      },
      annotations: {
        readOnlyHint: false,
        consequentialHint: false,
      },
      execute: (input: Record<string, unknown>) => {
        const subject = typeof input.subject === 'string' ? input.subject.trim() : '';
        if (!subject) {
          return { success: false, error: 'A non-empty subject string is required.' };
        }
        const count =
          typeof input.questionCount === 'number' && Number.isFinite(input.questionCount)
            ? Math.min(10, Math.max(3, Math.round(input.questionCount)))
            : 5;
        handlers.sendPrompt(`Create a ${count}-question quiz on ${subject}`);
        return {
          success: true,
          message: `Generating a ${count}-question quiz on ${subject}.`,
        };
      },
    },
    {
      name: 'start_new_chat',
      description: 'Reset the active conversation and start a fresh Gemi AI chat session.',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      annotations: {
        readOnlyHint: false,
        consequentialHint: false,
      },
      execute: () => {
        handlers.startNewChat();
        return {
          success: true,
          message: 'Started a new Gemi AI chat session.',
        };
      },
    },
    {
      name: 'toggle_chat_modes',
      description: 'Enable or disable Web Search grounding and Deep Think reasoning for Gemi AI prompts.',
      inputSchema: {
        type: 'object',
        properties: {
          webSearch: {
            type: 'boolean',
            description: 'Whether to enable live Google Search grounding.',
          },
          deepThink: {
            type: 'boolean',
            description: 'Whether to enable Deep Think reasoning mode.',
          },
        },
      },
      annotations: {
        readOnlyHint: false,
        consequentialHint: false,
      },
      execute: (input: Record<string, unknown>) => {
        if (typeof input.webSearch === 'boolean') {
          handlers.toggleWebSearch?.(input.webSearch);
        }
        if (typeof input.deepThink === 'boolean') {
          handlers.toggleDeepThink?.(input.deepThink);
        }
        return {
          success: true,
          webSearch: typeof input.webSearch === 'boolean' ? input.webSearch : undefined,
          deepThink: typeof input.deepThink === 'boolean' ? input.deepThink : undefined,
        };
      },
    },
  ];

  for (const tool of tools) {
    try {
      Promise.resolve(modelContext.registerTool(tool, options)).catch(() => {});
    } catch {
      // Ignore unsupported options/origin-trial runtime errors
    }
  }

  return () => {
    controller.abort();
  };
}
