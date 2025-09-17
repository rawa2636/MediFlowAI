import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import VoiceRecorder from "./voice-recorder";

interface PatientInterfaceProps {
  patient: any;
  caseId: string | null;
  currentStep?: string;
}

interface ChatMessage {
  id: string;
  sender: 'patient' | 'ai' | 'nurse';
  message: string;
  timestamp: string;
  aiAnalysis?: any;
}

export default function PatientInterface({ patient, caseId, currentStep }: PatientInterfaceProps) {
  const [messageInput, setMessageInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch chat messages for current case
  const { data: chatMessages, isLoading: messagesLoading } = useQuery<ChatMessage[]>({
    queryKey: ["/api/chat", caseId],
    enabled: !!caseId,
    refetchInterval: 2000, // Refresh every 2 seconds for real-time updates
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (message: string) => {
      if (!caseId) throw new Error("No active case");
      
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId,
          sender: "patient",
          message,
          messageType: "text",
        }),
      });

      if (!response.ok) {
        throw new Error("فشل في إرسال الرسالة");
      }

      return response.json();
    },
    onSuccess: () => {
      setMessageInput("");
      queryClient.invalidateQueries({ queryKey: ["/api/chat", caseId] });
      queryClient.invalidateQueries({ queryKey: ["/api/medical-cases", caseId] });
      scrollToBottom();
    },
    onError: (error: Error) => {
      toast({
        title: "خطأ في الإرسال",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSendMessage = () => {
    if (!messageInput.trim() || sendMessageMutation.isPending) return;
    sendMessageMutation.mutate(messageInput);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const scrollToBottom = () => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  const handleVoiceResult = (transcript: string) => {
    setMessageInput(transcript);
    setIsRecording(false);
  };

  if (!caseId) {
    return (
      <Card className="medical-card">
        <CardContent className="p-6 text-center">
          <div className="py-8">
            <i className="fas fa-clipboard-list text-4xl text-muted-foreground mb-4"></i>
            <h3 className="text-lg font-semibold text-foreground mb-2">لا توجد حالة نشطة</h3>
            <p className="text-muted-foreground">يرجى اختيار حالة أو إنشاء حالة جديدة</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="medical-card">
      <CardHeader className="border-b border-border">
        <h2 className="text-2xl font-bold text-primary mb-2" data-testid="heading-patient-interface">واجهة المريض</h2>
        <p className="text-muted-foreground">أجب عن الأسئلة بصراحة للحصول على أفضل رعاية طبية</p>
      </CardHeader>
      
      <CardContent className="p-6">
        {/* Current Patient Info */}
        {patient && (
          <div className="bg-muted rounded-lg p-4 mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center text-primary-foreground">
                  <i className="fas fa-user"></i>
                </div>
                <div className="mr-4">
                  <p className="font-semibold" data-testid="text-patient-name">{patient.fullName}</p>
                  <p className="text-sm text-muted-foreground" data-testid="text-patient-id">
                    رقم الهوية: {patient.nationalId}
                  </p>
                </div>
              </div>
              <div className="text-left">
                <p className="text-sm text-muted-foreground">العمر</p>
                <p className="font-semibold" data-testid="text-patient-age">{patient.age} سنة</p>
              </div>
            </div>
          </div>
        )}
        
        {/* AI Conversation Interface */}
        <div className="border border-border rounded-lg">
          <div className="bg-primary text-primary-foreground p-4 rounded-t-lg">
            <div className="flex items-center">
              <div className="ai-gradient w-8 h-8 rounded-full flex items-center justify-center ml-3">
                <i className="fas fa-robot text-white text-sm"></i>
              </div>
              <div>
                <p className="font-medium">المساعد الطبي الذكي</p>
                <p className="text-xs opacity-90">يعمل بتقنية Gemini Pro</p>
              </div>
            </div>
          </div>
          
          {/* Chat Messages */}
          <div 
            ref={chatContainerRef}
            className="p-4 space-y-4 chat-container"
            data-testid="chat-messages"
          >
            {messagesLoading ? (
              <div className="text-center py-4">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto"></div>
              </div>
            ) : chatMessages && chatMessages.length > 0 ? (
              chatMessages.map((msg: ChatMessage) => (
                <div 
                  key={msg.id} 
                  className={`flex chat-message ${msg.sender === 'patient' ? 'justify-end' : ''}`}
                  data-testid={`message-${msg.id}`}
                >
                  {msg.sender !== 'patient' && (
                    <div className="ai-gradient w-8 h-8 rounded-full flex items-center justify-center ml-3 flex-shrink-0">
                      <i className="fas fa-robot text-white text-xs"></i>
                    </div>
                  )}
                  
                  <div className={`rounded-lg p-3 max-w-sm ${
                    msg.sender === 'patient' 
                      ? 'bg-primary text-primary-foreground' 
                      : 'bg-muted'
                  }`}>
                    <p className="text-sm" data-testid={`text-message-content-${msg.id}`}>{msg.message}</p>
                    {msg.aiAnalysis?.suggestedQuestions && msg.aiAnalysis.suggestedQuestions.length > 0 && (
                      <div className="mt-2">
                        <p className="text-xs font-medium opacity-90">أسئلة تفصيلية:</p>
                        <ul className="list-disc list-inside text-xs mt-1 space-y-1 opacity-80">
                          {msg.aiAnalysis.suggestedQuestions.slice(0, 3).map((q: string, i: number) => (
                            <li key={i} data-testid={`suggested-question-${msg.id}-${i}`}>{q}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                  
                  {msg.sender === 'patient' && (
                    <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center mr-3 flex-shrink-0">
                      <i className="fas fa-user text-white text-xs"></i>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <i className="fas fa-comments text-2xl mb-2"></i>
                <p>أهلاً بك! ابدأ الحوار بوصف شكواك الرئيسية</p>
              </div>
            )}
          </div>
          
          {/* Input Area */}
          <div className="border-t border-border p-4">
            <div className="flex space-x-2 space-x-reverse">
              <div className="flex-1">
                <Textarea
                  placeholder="اكتب إجابتك هنا..."
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  className="resize-none"
                  rows={2}
                  disabled={sendMessageMutation.isPending}
                  data-testid="input-patient-message"
                />
              </div>
              <div className="flex flex-col space-y-2">
                <Button 
                  onClick={handleSendMessage}
                  disabled={!messageInput.trim() || sendMessageMutation.isPending}
                  size="lg"
                  data-testid="button-send-message"
                >
                  {sendMessageMutation.isPending ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  ) : (
                    <i className="fas fa-paper-plane"></i>
                  )}
                </Button>
                <VoiceRecorder 
                  onResult={handleVoiceResult}
                  onRecordingChange={setIsRecording}
                  disabled={sendMessageMutation.isPending}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2 text-center">
              <i className="fas fa-shield-alt ml-1"></i>
              جميع المحادثات محمية ومشفرة طبياً
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
