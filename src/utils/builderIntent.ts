import type { BuilderProjectType } from '../types/index.js';

export interface BuilderIntentResult {
  isBuilderRequest: boolean;
  mode: 'create' | 'edit' | 'none';
  projectType: BuilderProjectType;
}

// Explicit question prefixes that indicate informational queries rather than building/editing
const PURE_QUESTION_PATTERN =
  /^(?:what\s+is|what\s+are|who\s+is|when\s+did|where\s+is|why\s+does|why\s+is|explain\s+|tell\s+me\s+about|how\s+does|how\s+do\s+i|how\s+to\s+|compare\s+|difference\s+between|define\s+|summarize\s+)/i;

// Action verbs requesting creation of a working app/website/game
const BUILD_VERB_PATTERN =
  /^(?:please\s+)?(?:can\s+you\s+|could\s+you\s+|would\s+you\s+|help\s+me\s+|i\s+want\s+(?:you\s+)?to\s+|i\s+need\s+(?:you\s+)?to\s+|let'?s\s+)?(?:build|create|make|develop|code|program|design\s+and\s+build|generate|launch|craft|construct|spin\s+up)\b/i;

// Game keywords (strong signal for playable interactive game)
const GAME_NOUN_PATTERN =
  /\b(game|games|playable|arcade|platformer|shooter|shooting\s+game|racing\s+game|car\s+game|bike\s+game|motorcycle\s+game|puzzle\s+game|snake\s+game|tetris|flappy|breakout|pong|space\s+invaders|chess|tic[\s-]?tac[\s-]?toe|sudoku|memory\s+game|minesweeper|2048|brick\s+breaker|endless\s+runner|tower\s+defense|rpg|dungeon|zombie\s+shooter|fighter\s+game|drift\s+game|driving\s+game|flight\s+simulator|3d\s+game|2d\s+game|multiplayer\s+game|phaser|three\.?js\s+game|webgl\s+game|canvas\s+game)\b/i;

// App / Website keywords (strong signal for interactive web app)
const APP_NOUN_PATTERN =
  /\b(app|application|web\s*app|webapp|website|web\s+site|webpage|web\s+page|landing\s+page|dashboard|calculator|e-?commerce|online\s+store|shop\s+website|social\s+media\s+platform|music\s+player|audio\s+player|video\s+player|todo\s+(?:app|list)|task\s+manager|kanban|notes\s+app|weather\s+app|chat\s*bot|chat\s+app|calendar\s+app|timer\s+app|pomodoro|stopwatch|expense\s+tracker|budget\s+tracker|fitness\s+tracker|habit\s+tracker|quiz\s+app|flashcard\s+app|drawing\s+app|whiteboard|paint\s+app|markdown\s+editor|code\s+editor|portfolio\s+(?:site|website|page)|blog\s+(?:site|website|platform)|booking\s+app|recipe\s+app|crm|analytics\s+dashboard|admin\s+panel|piano|drum\s+machine|synth|currency\s+converter|unit\s+converter|password\s+generator|qr\s+generator|clock\s+app|spreadsheet|mini\s+ide|interactive\s+tool)\b/i;

// Non-web single-snippet requests that belong in normal coding chat, NOT the App Builder
const SNIPPET_ONLY_PATTERN =
  /\b(python\s+script|bash\s+script|shell\s+script|sql\s+query|regex|regular\s+expression|dockerfile|kubernetes|terraform|c\+\+|rust\s+function|java\s+class|leetcode|algorithm\s+only|snippet\s+only|just\s+explain|in\s+python|using\s+python|c#\s+class)\b/i;

// Image-only requests that belong to Nano Banana image generation, NOT the App Builder
const PURE_IMAGE_PATTERN =
  /\b(image|picture|photo|photograph|portrait|wallpaper|poster|illustration|painting|drawing|sketch|cartoon|anime|concept\s+art|3d\s+render|thumbnail|banner)\b/i;

// Conversational follow-up project edit patterns when an active built project exists in the chat
const PROJECT_EDIT_PATTERN =
  /\b(change\s+(?:the\s+)?(?:background|theme|color|colors|font|title|name|logo|icon|layout|speed|difficulty|controls|gravity|music|sound|size|style)|make\s+(?:it|the\s+(?:app|game|site|website|page|ui|background|car|bike|player|buttons?))\s+|add\s+(?:a\s+|an\s+|new\s+|more\s+|some\s+)?(?:login|signup|sign\s+up|dark\s+mode|light\s+mode|sound|audio|sfx|music|level|levels|stage|leaderboard|high\s+score|pause|menu|shop|store|cart|checkout|search|filter|animation|particles|power[\s-]?ups?|enemies|obstacles|boss|multiplayer|touch\s+controls|mobile\s+controls|timer|lives|health\s+bar|mini[\s-]?map|settings|profile|chart|graph|export|modal|sidebar|navbar|footer|button|page|tab|feature|logo|image|background)|improve\s+(?:the\s+)?(?:mobile|responsiveness|ui|ux|design|graphics|gameplay|controls|animations?|performance|layout)|fix\s+(?:the\s+)?(?:bug|error|issue|login|collision|controls|score|layout|button|crash|build|game|app)|update\s+(?:the\s+)?(?:app|game|website|project|ui|design|colors?|logo|levels?|controls?)|remove\s+(?:the\s+)?|replace\s+(?:the\s+)?|turn\s+(?:it|the\s+game|this)\s+into\s+3d|make\s+(?:the\s+game|it)\s+3d|convert\s+(?:it|this)\s+to\s+3d|rebuild|redesign|upgrade\s+(?:the\s+)?(?:app|game|website|project|ui|graphics))\b/i;

export function detectBuilderIntent(
  rawPrompt: string,
  options: {
    hasActiveProjectInChat?: boolean;
    activeProjectType?: BuilderProjectType;
  } = {}
): BuilderIntentResult {
  const prompt = (rawPrompt || '').trim();
  if (!prompt || prompt.length < 4) {
    return { isBuilderRequest: false, mode: 'none', projectType: 'app' };
  }

  const isGame = GAME_NOUN_PATTERN.test(prompt);
  const isApp = APP_NOUN_PATTERN.test(prompt);
  const hasBuildVerb = BUILD_VERB_PATTERN.test(prompt);
  const isPureQuestion = PURE_QUESTION_PATTERN.test(prompt);

  // Never intercept pure informational questions unless they explicitly ask to build
  if (isPureQuestion && !hasBuildVerb) {
    return { isBuilderRequest: false, mode: 'none', projectType: 'app' };
  }

  // Never intercept non-web backend/CLI script snippet questions
  if (SNIPPET_ONLY_PATTERN.test(prompt) && !isApp && !isGame) {
    return { isBuilderRequest: false, mode: 'none', projectType: 'app' };
  }

  // 1. Explicit request to build/create a new playable game or web application
  if (hasBuildVerb && (isGame || isApp)) {
    // Avoid catching "generate a logo image for my website" (image-only request)
    if (
      PURE_IMAGE_PATTERN.test(prompt) &&
      !/\b(build|develop|code|program|playable|interactive|full|working|complete)\b/i.test(prompt) &&
      /\b(for\s+(?:my|a|the)\s+(?:app|website|game)|of\s+a\s+(?:game|app))\b/i.test(prompt)
    ) {
      return { isBuilderRequest: false, mode: 'none', projectType: 'app' };
    }

    // If user already has an active project and says "make the game 3D" or "create a login page" -> edit existing project
    if (
      options.hasActiveProjectInChat &&
      /\b(make\s+(?:the\s+game|the\s+app|it|this)\s+|add\s+(?:a\s+)?login\s+page|update\s+(?:the\s+)?(?:app|game|project)|modify\s+(?:the\s+)?(?:app|game|project))\b/i.test(
        prompt
      )
    ) {
      return {
        isBuilderRequest: true,
        mode: 'edit',
        projectType: isGame ? 'game' : options.activeProjectType || 'app',
      };
    }

    return {
      isBuilderRequest: true,
      mode: 'create',
      projectType: isGame ? 'game' : 'app',
    };
  }

  // 2. Conversational edit of an existing built project inside this conversation
  if (options.hasActiveProjectInChat) {
    if (PROJECT_EDIT_PATTERN.test(prompt) && !isPureQuestion) {
      return {
        isBuilderRequest: true,
        mode: 'edit',
        projectType: isGame ? 'game' : options.activeProjectType || 'app',
      };
    }
  }

  return { isBuilderRequest: false, mode: 'none', projectType: 'app' };
}
