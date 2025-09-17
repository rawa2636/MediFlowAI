import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";

interface VoiceRecorderProps {
  onResult: (transcript: string) => void;
  onRecordingChange: (isRecording: boolean) => void;
  disabled?: boolean;
}

export default function VoiceRecorder({ onResult, onRecordingChange, disabled }: VoiceRecorderProps) {
  const { toast } = useToast();
  const [isRecording, setIsRecording] = useState(false);

  const {
    isSupported,
    startListening,
    stopListening,
    transcript,
  } = useSpeechRecognition({
    onResult: (result) => {
      onResult(result);
      setIsRecording(false);
      onRecordingChange(false);
    },
    onError: (error) => {
      console.error('Speech recognition error:', error);
      toast({
        title: "خطأ في التسجيل الصوتي",
        description: "تأكد من السماح بالوصول للميكروفون",
        variant: "destructive",
      });
      setIsRecording(false);
      onRecordingChange(false);
    },
  });

  const handleToggleRecording = () => {
    if (!isSupported) {
      toast({
        title: "غير مدعوم",
        description: "التسجيل الصوتي غير مدعوم في هذا المتصفح",
        variant: "destructive",
      });
      return;
    }

    if (isRecording) {
      stopListening();
      setIsRecording(false);
      onRecordingChange(false);
    } else {
      startListening();
      setIsRecording(true);
      onRecordingChange(true);
    }
  };

  return (
    <Button 
      variant="secondary"
      size="lg"
      onClick={handleToggleRecording}
      disabled={disabled || !isSupported}
      className={`transition-colors ${isRecording ? 'recording bg-red-500 text-white hover:bg-red-600' : 'pulse-medical'}`}
      data-testid="button-voice-record"
    >
      <i className={`fas ${isRecording ? 'fa-stop' : 'fa-microphone'}`}></i>
    </Button>
  );
}
