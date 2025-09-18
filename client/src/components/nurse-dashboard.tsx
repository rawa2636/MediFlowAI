import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { useState } from "react";

interface NurseDashboardProps {
  currentCase: any;
  patient: any;
  caseId: string | null;
}

const WORKFLOW_GUIDANCE = {
  chief_complaint: {
    title: "Chief Complaint",
    description: "Ask about the main reason for the hospital visit",
    questions: [
      "What brought you to the hospital today?",
      "What is your main complaint?",
      "When did these symptoms start?",
      "Is this the first time you've experienced this?"
    ]
  },
  hpi: {
    title: "History of Present Illness (HPI)",
    description: "Ask about details of the current symptoms:",
    questions: [
      "When did the pain start? (Onset)",
      "How long does it last? (Duration)",
      "What is the nature of the pain? (Character)",
      "Where is the pain located? (Location)",
      "Does it radiate? (Radiation)",
      "How severe is the pain on a scale of 1-10? (Severity)",
      "What makes the pain better or worse?"
    ]
  },
  ros: {
    title: "Review of Systems (ROS)",
    description: "Ask about symptoms of different systems:",
    questions: [
      "Do you have any respiratory symptoms?",
      "Do you have any gastrointestinal symptoms?",
      "Are you experiencing headaches or dizziness?",
      "Do you have any sleep problems?"
    ]
  },
  pmh: {
    title: "Past Medical History (PMH)",
    description: "Ask about previous illnesses and surgeries:",
    questions: [
      "Do you have any chronic illnesses?",
      "Have you had any previous surgeries?",
      "Have you been hospitalized before?",
      "Do you have any heart or diabetes problems?"
    ]
  },
  family: {
    title: "Family History",
    description: "Ask about hereditary diseases:",
    questions: [
      "Does your family have any hereditary diseases?",
      "Is there a history of heart disease in your family?",
      "Is there a history of diabetes or hypertension in your family?",
      "Did any family member pass away due to specific illnesses?"
    ]
  },
  social: {
    title: "Social History",
    description: "Ask about lifestyle:",
    questions: [
      "Do you smoke?",
      "Do you consume alcohol?",
      "What is your occupation?",
      "Have you traveled recently?"
    ]
  },
  medications: {
    title: "Medications",
    description: "Ask about current medications:",
    questions: [
      "What medications are you currently taking?",
      "What are the dosages?",
      "How long have you been taking these medications?",
      "Do you take any over-the-counter medications?"
    ]
  },
  allergies: {
    title: "Allergies",
    description: "Ask about any allergies:",
    questions: [
      "Are you allergic to any medications?",
      "Do you have any food allergies?",
      "Have you had any adverse drug reactions in the past?",
      "Are you allergic to any specific substances?"
    ]
  }
};

export default function NurseDashboard({ currentCase, patient, caseId }: NurseDashboardProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [newMessage, setNewMessage] = useState("");
  const [showReportModal, setShowReportModal] = useState(false);
  const [generatedReport, setGeneratedReport] = useState("");

  // Send suggested question mutation
  const sendQuestionMutation = useMutation({
    mutationFn: async (question: string) => {
      if (!caseId) throw new Error("No active case");

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId,
          sender: "nurse",
          message: question,
          messageType: "suggestion",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to send question");
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/chat", caseId] });
      toast({
        title: "Question Sent",
        description: "The question has been added to the conversation",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to send",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Generate report mutation
  const generateReportMutation = useMutation({
    mutationFn: async () => {
      if (!caseId) throw new Error("No active case");

      const response = await fetch(`/api/reports/generate/${caseId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: "en" }), // Specify language as English
      });

      if (!response.ok) {
        throw new Error("Failed to generate report");
      }

      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Report Generated",
        description: "Medical report generated successfully",
      });
      setGeneratedReport(data.report);
      setShowReportModal(true);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to generate report",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Update case status mutation
  const updateCaseStatusMutation = useMutation({
    mutationFn: async (updates: any) => {
      if (!caseId) throw new Error("No active case");

      const response = await fetch(`/api/medical-cases/${caseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        throw new Error("Failed to update case");
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/medical-cases", caseId] });
      toast({
        title: "Case Updated",
        description: "Patient case status updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const currentStep = currentCase?.currentStep || 'chief_complaint';
  const guidance = WORKFLOW_GUIDANCE[currentStep as keyof typeof WORKFLOW_GUIDANCE];

  const handleSendQuestion = (question: string) => {
    sendQuestionMutation.mutate(question);
  };

  const handleMarkUrgent = () => {
    updateCaseStatusMutation.mutate({ priority: 'urgent', status: 'urgent' });
  };

  const handleSaveSession = () => {
    updateCaseStatusMutation.mutate({
      status: 'under_review',
      workflowData: {
        ...currentCase?.workflowData,
        lastSaved: new Date().toISOString()
      }
    });
  };

  if (!caseId) {
    return (
      <div className="space-y-6">
        <Card className="medical-card">
          <CardContent className="p-6 text-center">
            <div className="py-8">
              <i className="fas fa-user-nurse text-4xl text-muted-foreground mb-4"></i>
              <h3 className="text-lg font-semibold text-foreground mb-2">No Active Case</h3>
              <p className="text-muted-foreground">Select a case to start assisting</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Nurse Assistant Panel */}
      <Card className="medical-card">
        <CardHeader>
          <h3 className="font-semibold text-lg text-primary" data-testid="heading-nurse-assistant">
            <i className="fas fa-user-nurse ml-2"></i>
            Nurse Assistant
          </h3>
        </CardHeader>

        <CardContent>
          {/* Current Step Guidance */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
            <h4 className="font-semibold text-green-800 mb-2" data-testid="text-current-step">
              <i className="fas fa-lightbulb ml-1"></i>
              Current Step: {guidance?.title}
            </h4>
            <p className="text-sm text-green-700 mb-3" data-testid="text-step-description">
              {guidance?.description}
            </p>
          </div>

          {/* Suggested Questions */}
          <div className="border border-border rounded-lg p-4">
            <h4 className="font-semibold mb-3" data-testid="heading-suggested-questions">Suggested Questions:</h4>
            <div className="space-y-2">
              {guidance?.questions.slice(0, 4).map((question, index) => (
                <Button
                  key={index}
                  variant="outline"
                  size="sm"
                  className="w-full text-right justify-start h-auto py-2 px-3"
                  onClick={() => handleSendQuestion(question)}
                  disabled={sendQuestionMutation.isPending}
                  data-testid={`button-suggested-question-${index}`}
                >
                  {question}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Patient Summary */}
      <Card className="medical-card">
        <CardHeader>
          <h3 className="font-semibold text-primary" data-testid="heading-patient-summary">Patient Summary</h3>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Chief Complaint</p>
              <p className="text-sm" data-testid="text-chief-complaint">
                {currentCase?.chiefComplaint || 'Not specified yet'}
              </p>
            </div>

            <div>
              <p className="text-sm font-medium text-muted-foreground">Associated Symptoms</p>
              <div className="flex flex-wrap gap-1 mt-1">
                {currentCase?.workflowData?.extractedSymptoms?.length > 0 ? (
                  currentCase.workflowData.extractedSymptoms.map((symptom: string, index: number) => (
                    <Badge key={index} variant="secondary" className="text-xs" data-testid={`badge-symptom-${index}`}>
                      {symptom}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">No symptoms recorded</span>
                )}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-muted-foreground">Priority Level</p>
              <div className="flex items-center mt-1">
                <div className={`w-3 h-3 rounded-full ml-2 ${
                  currentCase?.priority === 'urgent' ? 'bg-red-500' :
                  currentCase?.priority === 'high' ? 'bg-orange-500' :
                  currentCase?.priority === 'medium' ? 'bg-yellow-500' : 'bg-green-500'
                }`}></div>
                <span className={`text-sm font-medium ${
                  currentCase?.priority === 'urgent' ? 'text-red-700' :
                  currentCase?.priority === 'high' ? 'text-orange-700' :
                  currentCase?.priority === 'medium' ? 'text-yellow-700' : 'text-green-700'
                }`} data-testid="text-priority-level">
                  {currentCase?.priority === 'urgent' ? 'Urgent' :
                   currentCase?.priority === 'high' ? 'High' :
                   currentCase?.priority === 'medium' ? 'Medium' : 'Low'}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card className="medical-card">
        <CardHeader>
          <h3 className="font-semibold text-primary" data-testid="heading-quick-actions">Quick Actions</h3>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Button
              className="w-full"
              onClick={handleSaveSession}
              disabled={updateCaseStatusMutation.isPending}
              data-testid="button-save-session"
            >
              <i className="fas fa-save ml-2"></i>
              {updateCaseStatusMutation.isPending ? 'Saving...' : 'Save Session'}
            </Button>

            <Button
              variant="secondary"
              className="w-full"
              onClick={() => generateReportMutation.mutate()}
              disabled={generateReportMutation.isPending}
              data-testid="button-generate-report"
            >
              <i className="fas fa-file-medical ml-2"></i>
              {generateReportMutation.isPending ? 'Generating...' : 'Generate Report'}
            </Button>

            <Button
              variant="destructive"
              className="w-full"
              onClick={handleMarkUrgent}
              disabled={updateCaseStatusMutation.isPending || currentCase?.priority === 'urgent'}
              data-testid="button-mark-urgent"
            >
              <i className="fas fa-exclamation-triangle ml-2"></i>
              {currentCase?.priority === 'urgent' ? 'Marked Urgent' : 'Mark Urgent'}
            </Button>

            <Button
              variant="outline"
              className="w-full"
              data-testid="button-transfer-specialist"
            >
              <i className="fas fa-user-md ml-2"></i>
              Transfer to Specialist
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Report Modal */}
      <Dialog open={showReportModal} onOpenChange={setShowReportModal}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto" dir="ltr">
          <DialogHeader>
            <DialogTitle>Detailed Medical Report</DialogTitle>
            <DialogDescription>
              Comprehensive medical report for the case
            </DialogDescription>
          </DialogHeader>

          <div className="bg-white border rounded-lg p-6 text-left">
            <div className="whitespace-pre-wrap font-mono text-sm leading-relaxed">
              {generatedReport}
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-4">
            <Button
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(generatedReport);
                toast({
                  title: "Copied",
                  description: "Report copied to clipboard",
                });
              }}
            >
              <i className="fas fa-copy ml-2"></i>
              Copy Report
            </Button>
            <Button onClick={() => setShowReportModal(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}