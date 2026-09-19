import { ConvexError, v } from "convex/values";
import { action } from "./_generated/server";

// ElevenLabs default voices that work with free-plan API keys (Voice
// Library voices return 402). Default voices are retired after 2026.
const VOICE_IDS: Record<string, string> = {
  Sarah: "EXAVITQu4vr4xnSDxMaL",
  Lily: "pFZP5JQG7iQjIQuC4Bku",
  Adam: "pNInz6obpgDQGcFmaJgB",
  George: "JBFqnCBsd6RMkjVDRZzb",
};

export const generateAudioAction = action({
  args: { voiceType: v.string(), text: v.string() },
  handler: async (ctx, { voiceType, text }) => {
    const voiceId = VOICE_IDS[voiceType];
    if (!voiceId) {
      throw new ConvexError(`Unknown voice: ${voiceType}`);
    }

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": process.env.ELEVENLABS_API_KEY!,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text,
          // Flash v2.5 costs half the credits per character of Multilingual v2,
          // which stretches the free-tier quota.
          model_id: "eleven_flash_v2_5",
        }),
      }
    );

    if (!response.ok) {
      const detail = await response.text();
      console.error("ElevenLabs error", response.status, detail);
      let message: string | undefined;
      try {
        message = JSON.parse(detail).detail?.message;
      } catch {}
      throw new ConvexError(
        `ElevenLabs: ${message ?? `request failed (${response.status})`}`
      );
    }

    const audio = await response.blob();
    const storageId = await ctx.storage.store(
      new Blob([audio], { type: "audio/mpeg" })
    );
    const url = await ctx.storage.getUrl(storageId);
    return { storageId, url: url! };
  },
});
