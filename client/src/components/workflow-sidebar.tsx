import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface WorkflowSidebarProps {
  currentCase: any;
}

const WORKFLOW_STEPS = [
  { key: 'chief_complaint', name: 'Chief Complaint', arabicName: 'الشكوى الرئيسية', order: 1 },
  { key: 'hpi', name: 'HPI', arabicName: 'تاريخ المرض الحالي', order: 2 },
  { key: 'ros', name: 'ROS', arabicName: 'مراجعة الأجهزة', order: 3 },
  { key: 'pmh', name: 'PMH', arabicName: 'التاريخ المرضي السابق', order: 4 },
  { key: 'family', name: 'Family History', arabicName: 'التاريخ العائلي', order: 5 },
  { key: 'social', name: 'Social History', arabicName: 'التاريخ الاجتماعي', order: 6 },
  { key: 'medications', name: 'Medications', arabicName: 'الأدوية', order: 7 },
  { key: 'allergies', name: 'Allergies', arabicName: 'الحساسية', order: 8 },
];

const AI_MODELS = [
  { name: 'Gemini Pro API', status: 'connected', arabicStatus: 'متصل' },
  { name: 'ClinicalBERT', status: 'ready', arabicStatus: 'جاهز' },
  { name: 'Med7 NLP', status: 'active', arabicStatus: 'نشط' },
  { name: 'HPO Ontology', status: 'updated', arabicStatus: 'محدث' },
];

export default function WorkflowSidebar({ currentCase }: WorkflowSidebarProps) {
  const getCurrentStepOrder = () => {
    if (!currentCase?.currentStep) return 1;
    const step = WORKFLOW_STEPS.find(s => s.key === currentCase.currentStep);
    return step?.order || 1;
  };

  const currentStepOrder = getCurrentStepOrder();

  const getStepStatus = (stepOrder: number) => {
    if (stepOrder < currentStepOrder) return 'completed';
    if (stepOrder === currentStepOrder) return 'active';
    return 'pending';
  };

  return (
    <>
      <Card className="medical-card">
        <CardHeader>
          <h3 className="font-semibold text-lg text-primary" data-testid="heading-workflow">
            <i className="fas fa-route ml-2"></i>
            سير العمل الطبي
          </h3>
        </CardHeader>
        
        <CardContent>
          <div className="space-y-3">
            {WORKFLOW_STEPS.map((step) => {
              const status = getStepStatus(step.order);
              return (
                <div 
                  key={step.key}
                  className={`flex items-center p-3 rounded-md ${
                    status === 'completed' ? 'medical-step-completed' :
                    status === 'active' ? 'medical-step-active' :
                    'medical-step-pending'
                  }`}
                  data-testid={`step-${step.key}`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ml-3 ${
                    status === 'completed' ? 'bg-white text-green-600' :
                    status === 'active' ? 'bg-white text-green-600' :
                    'bg-blue-100 text-blue-600'
                  }`}>
                    {status === 'completed' ? '✓' : step.order}
                  </div>
                  <div>
                    <p className="font-medium" data-testid={`text-step-name-${step.key}`}>{step.name}</p>
                    <p className="text-xs opacity-80" data-testid={`text-step-arabic-${step.key}`}>{step.arabicName}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
      
      {/* AI Models Status */}
      <Card className="medical-card mt-6">
        <CardHeader>
          <h3 className="font-semibold text-lg text-primary" data-testid="heading-ai-models">
            <i className="fas fa-brain ml-2"></i>
            حالة النماذج الذكية
          </h3>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {AI_MODELS.map((model, index) => (
              <div key={index} className="flex items-center justify-between" data-testid={`model-${model.name.replace(/\s+/g, '-').toLowerCase()}`}>
                <div className="flex items-center">
                  <div className="w-3 h-3 bg-green-500 rounded-full ml-2" data-testid={`status-indicator-${model.name.replace(/\s+/g, '-').toLowerCase()}`}></div>
                  <span className="text-sm" data-testid={`text-model-name-${model.name.replace(/\s+/g, '-').toLowerCase()}`}>{model.name}</span>
                </div>
                <Badge variant="secondary" className="text-xs" data-testid={`badge-model-status-${model.name.replace(/\s+/g, '-').toLowerCase()}`}>
                  {model.arabicStatus}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </>
  );
}
