import OpenAI from "openai";
import { ConvexError, v } from "convex/values";
import { action } from "./_generated/server";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Mid-tier model; set OPENAI_MODEL=gpt-5.6-luna to cut cost ~10x.
const MODEL = process.env.OPENAI_MODEL ?? "gpt-5.6-terra";

// ElevenLabs free tier is ~10k credits/month, so keep episodes short
// (~1,500 characters ≈ 1.5–2 minutes of audio).
const INSTRUCTIONS = `You write scripts for short, single-host audio podcast episodes.

The script is sent directly to a text-to-speech engine, so write only the words the host says out loud:
- No titles, headings, speaker labels, stage directions, sound cues, emojis, or markdown.
- Open with a hook, cover the topic in a natural conversational voice, and close with a brief sign-off.
- Keep it between 200 and 280 words.`;

export const generateScriptAction = action({
  args: { title: v.string(), description: v.string() },
  handler: async (_, { title, description }) => {
    try {
      const response = await openai.responses.create({
        model: MODEL,
        reasoning: { effort: "low" },
        instructions: INSTRUCTIONS,
        input: `Podcast title: ${title}\n\nWhat the episode is about: ${description}`,
      });

      const script = response.output_text.trim();
      if (!script) {
        throw new ConvexError(
          "The script couldn't be generated for this topic. Try rephrasing the description."
        );
      }
      return script;
    } catch (error) {
      if (error instanceof ConvexError) throw error;
      console.error("OpenAI error", error);
      if (error instanceof OpenAI.RateLimitError) {
        throw new ConvexError(
          "OpenAI rate limit or quota reached — check your remaining credits."
        );
      }
      if (error instanceof OpenAI.AuthenticationError) {
        throw new ConvexError("OpenAI API key is missing or invalid.");
      }
      throw new ConvexError("Script generation failed. Please try again.");
    }
  },
});
