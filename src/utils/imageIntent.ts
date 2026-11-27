export interface ImageIntentResult {
  isImageRequest: boolean;
  mode: 'generate' | 'edit' | 'none';
}

// Non-image nouns that frequently follow "generate / create / make / draw / design" in normal text/code prompts
const NON_IMAGE_OBJECT_PATTERN =
  /\b(code|script|program|function|component|app|website|webpage|html|css|javascript|typescript|python|java|sql|query|regex|api|endpoint|server|database|schema|algorithm|test|unit\s+test|json|yaml|xml|markdown|csv|table|chart\s+code|list|plan|roadmap|summary|essay|article|blog|email|letter|poem|story|song|lyrics|report|resume|cv|cover\s+letter|outline|proposal|presentation|slides|idea|ideas|name|names|title|titles|caption|captions|hashtag|hashtags|tweet|post|recipe|schedule|workout|diet|quiz|questions|answers|conclusion|comparison|difference|explanation|tutorial|guide|documentation|readme|prompt|prompts|password|token|uuid|hash|key)\b/i;

// Explicit visual/image nouns
const IMAGE_NOUN_PATTERN =
  /\b(image|images|picture|pictures|pic|pics|photo|photos|photograph|photographs|illustration|illustrations|artwork|art|painting|drawing|sketch|portrait|wallpaper|wallpapers|poster|posters|sticker|stickers|logo|logos|icon|icons|avatar|avatars|banner|banners|thumbnail|thumbnails|cartoon|anime|render|3d\s+render|mockup|concept\s+art|scene|landscape|diagram|infographic|comic|meme|collage|cover\s+art|digital\s+art|oil\s+painting|watercolor)\b/i;

// Explicit generation verbs
const GENERATE_VERB_PATTERN =
  /^(?:please\s+)?(?:can\s+you\s+|could\s+you\s+|would\s+you\s+|help\s+me\s+|i\s+want\s+you\s+to\s+|i\s+need\s+you\s+to\s+|let'?s\s+)?(?:generate|create|draw|paint|sketch|render|illustrate|design|produce|visualize|imagine|make|show\s+me)\b/i;

// Direct art creation verbs that almost always mean image generation unless paired with non-image nouns
const DIRECT_ART_VERB_PATTERN =
  /^(?:please\s+)?(?:can\s+you\s+|could\s+you\s+)?(?:draw|paint|sketch|illustrate|render)\s+(?:me\s+)?(?:an?\s+|the\s+|some\s+)?/i;

// Questions asking to analyze/describe an attached image (should stay in normal chat, not edit/generate)
const IMAGE_ANALYSIS_QUESTION_PATTERN =
  /^(?:what|who|where|when|why|how\s+many|describe|explain|read|extract|transcribe|translate|identify|analyze|analyse|summarize|solve|check|tell\s+me\s+about|is\s+this|are\s+these)\b/i;

// Conversational edit verbs/phrases when an image is attached or already exists in the chat
const EDIT_INTENT_PATTERN =
  /\b(edit|modify|change|alter|adjust|replace|remove|erase|delete|add\s+(?:a|an|some|more|the)?\s*\w+|put\s+(?:a|an|the|it|him|her|them)|recolor|re-color|repaint|restyle|transform|convert|turn\s+(?:it|this|the\s+\w+)\s+into|make\s+(?:it|this|the\s+\w+)\s+|give\s+(?:it|him|her|them)|swap|brighten|darken|blur|sharpen|upscale|enhance|crop|zoom|flip|rotate|colorize|style\s+it|in\s+(?:night|sunset|daytime|rain|snow|cyberpunk|anime|watercolor|oil\s+painting|cartoon|vintage|noir|neon|3d|pixel\s+art|cinematic|realistic|black\s+and\s+white)\s*(?:style|lighting|mode|setting|version)?|background\s+to|change\s+background|remove\s+background|different\s+color|same\s+(?:image|picture|photo|car|person|scene)\s+but|regenerate\s+(?:the\s+)?image|try\s+again\s+with)\b/i;

export function detectImageIntent(
  rawPrompt: string,
  options: {
    hasAttachedImage?: boolean;
    hasPreviousImageInChat?: boolean;
  } = {}
): ImageIntentResult {
  const prompt = (rawPrompt || '').trim();
  if (!prompt) {
    return { isImageRequest: false, mode: 'none' };
  }

  const hasAttachedImage = Boolean(options.hasAttachedImage);
  const hasPreviousImageInChat = Boolean(options.hasPreviousImageInChat);
  const hasNonImageObject = NON_IMAGE_OBJECT_PATTERN.test(prompt);
  const hasImageNoun = IMAGE_NOUN_PATTERN.test(prompt);

  // 1. User attached reference image(s) in this message
  if (hasAttachedImage) {
    // If they're explicitly asking to analyze/explain/read the image without edit/generate intent, keep normal chat
    if (IMAGE_ANALYSIS_QUESTION_PATTERN.test(prompt) && !EDIT_INTENT_PATTERN.test(prompt) && !GENERATE_VERB_PATTERN.test(prompt)) {
      return { isImageRequest: false, mode: 'none' };
    }
    if (EDIT_INTENT_PATTERN.test(prompt) || GENERATE_VERB_PATTERN.test(prompt) || hasImageNoun) {
      return { isImageRequest: true, mode: 'edit' };
    }
    // Short direct visual instruction alongside an uploaded photo (e.g. "sunset background", "anime style")
    if (!prompt.endsWith('?') && !hasNonImageObject && prompt.length <= 160) {
      return { isImageRequest: true, mode: 'edit' };
    }
  }

  // 2. Explicit "generate / create / make / show me ... image / picture / photo / wallpaper / logo ..."
  if (GENERATE_VERB_PATTERN.test(prompt) && hasImageNoun) {
    // Avoid catching "create an image upload component in React" or "generate HTML code for an image gallery"
    if (/\b(html|css|react|component|code|script|javascript|typescript|python|api|gallery\s+app|slider\s+code|tag|element|function)\b/i.test(prompt)) {
      return { isImageRequest: false, mode: 'none' };
    }
    return {
      isImageRequest: true,
      mode: hasPreviousImageInChat && /\b(edit|same|this|previous|that)\b/i.test(prompt) ? 'edit' : 'generate',
    };
  }

  // 3. Natural phrasing like "Generate a futuristic red sports car" or "Create a cyberpunk Tokyo street at night"
  if (GENERATE_VERB_PATTERN.test(prompt) && !hasNonImageObject) {
    const startsWithGenerateVisual =
      /^(?:please\s+)?(?:can\s+you\s+|could\s+you\s+)?(?:generate|create)\s+(?:me\s+)?(?:an?\s+)(?!explanation|example|list|summary|plan|guide|tutorial|story|poem|song|essay|email|letter|report|resume|quiz|test|question|answer|dialogue|conversation|script|code|app|website|function|class|table|json|prompt|idea|name|title|caption|recipe|schedule|workout|bio|tagline|slogan|pitch|speech|message|reply|response|outline|draft|note|paragraph|sentence|word|quote|joke|riddle|math|equation|formula)/i.test(
        prompt
      );

    if (startsWithGenerateVisual) {
      // Confirm it doesn't look like a question about a concept
      if (!/\b(about|for\s+my\s+essay|step\s+by\s+step|how\s+to|explain)\b/i.test(prompt)) {
        return { isImageRequest: true, mode: 'generate' };
      }
    }
  }

  // 4. Direct art verbs: "draw a cat", "paint a sunset", "sketch a mountain cabin", "render a futuristic city"
  if (DIRECT_ART_VERB_PATTERN.test(prompt) && !hasNonImageObject) {
    if (!/\b(conclusion|attention|line\s+between|comparison|distinction|parallel|up\s+a\s+(?:plan|contract|list))\b/i.test(prompt)) {
      return { isImageRequest: true, mode: 'generate' };
    }
  }

  // 5. Conversational follow-up editing when the conversation already has a generated/uploaded image
  if (hasPreviousImageInChat && !hasNonImageObject) {
    if (EDIT_INTENT_PATTERN.test(prompt) && !IMAGE_ANALYSIS_QUESTION_PATTERN.test(prompt)) {
      return { isImageRequest: true, mode: 'edit' };
    }
  }

  return { isImageRequest: false, mode: 'none' };
}
