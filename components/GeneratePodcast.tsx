"use client";
import { GeneratePodcastProps } from "@/types";
import React, { useState } from "react";
import { Label } from "./ui/label";
import { Button } from "./ui/button";
import { Loader } from "lucide-react";
import { useAction } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import { useToast } from "./ui/use-toast";

type Stage = "idle" | "script" | "audio";

const useGeneratePodcast = ({
  title,
  description,
  setAudio,
  voiceType,
  setVoicePrompt,
  setAudioStorageId,
}: GeneratePodcastProps) => {
  const { toast } = useToast();
  const [stage, setStage] = useState<Stage>("idle");
  const generateScript = useAction(api.openai.generateScriptAction);
  const generateAudio = useAction(api.elevenlabs.generateAudioAction);

  const generatePodcast = async () => {
    if (!title.trim() || !description.trim()) {
      toast({
        title: "Please enter a title and description first",
        variant: "destructive",
      });
      return;
    }

    setAudio("");
    setAudioStorageId(null);
    setVoicePrompt("");
    try {
      setStage("script");
      const script = await generateScript({ title, description });
      setVoicePrompt(script);

      setStage("audio");
      const { storageId, url } = await generateAudio({
        voiceType,
        text: script,
      });
      setAudioStorageId(storageId);
      setAudio(url);
      toast({ title: "Podcast generated successfully" });
    } catch (error) {
      console.log("Error generating podcast : ", error);
      toast({
        title:
          error instanceof ConvexError
            ? (error.data as string)
            : "Error creating the podcast",
        variant: "destructive",
      });
    } finally {
      setStage("idle");
    }
  };

  return { stage, generatePodcast };
};

const GeneratePodcast = (props: GeneratePodcastProps) => {
  const { stage, generatePodcast } = useGeneratePodcast(props);
  const isGenerating = stage !== "idle";

  return (
    <div>
      <div className="flex flex-col gap-2.5">
        <Label className="text-16 font-bold text-white-1">
          Generate the Podcast
        </Label>
        <p className="text-12 text-white-2">
          AI writes an episode script from your title and description, then
          records it in the selected voice.
        </p>
      </div>
      <div className="mt-5 w-full max-w-[200px]">
        <Button
          type="button"
          onClick={generatePodcast}
          disabled={isGenerating}
          className="text-16 bg-orange-1 py-4 font-bold text-white-1"
        >
          {isGenerating ? (
            <>
              {stage === "script" ? "Writing script" : "Recording audio"}
              <Loader size={20} className="animate-spin ml-2" />
            </>
          ) : props.voicePrompt ? (
            "Regenerate"
          ) : (
            "Generate"
          )}
        </Button>
      </div>
      {props.voicePrompt && (
        <div className="mt-5 flex flex-col gap-2.5">
          <Label className="text-14 font-bold text-white-1">Script</Label>
          <p className="text-14 input-class max-h-60 overflow-y-auto whitespace-pre-wrap rounded-md p-3 font-light text-white-2">
            {props.voicePrompt}
          </p>
        </div>
      )}
      {props.audio && (
        <audio
          src={props.audio}
          controls
          autoPlay
          className="mt-5"
          onLoadedMetadata={(e) => {
            props.setAudioDuration(e.currentTarget.duration);
          }}
        />
      )}
    </div>
  );
};

export default GeneratePodcast;
