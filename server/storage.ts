import { 
  users, patients, medicalCases, chatMessages, medicalAnalysis,
  type User, type InsertUser, 
  type Patient, type InsertPatient,
  type MedicalCase, type InsertMedicalCase,
  type ChatMessage, type InsertChatMessage,
  type MedicalAnalysis, type InsertMedicalAnalysis
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Patients
  getPatient(id: string): Promise<Patient | undefined>;
  getPatientByNationalId(nationalId: string): Promise<Patient | undefined>;
  createPatient(patient: InsertPatient): Promise<Patient>;

  // Medical Cases
  getMedicalCase(id: string): Promise<MedicalCase | undefined>;
  getMedicalCasesByNurse(nurseId: string): Promise<MedicalCase[]>;
  getActiveMedicalCases(): Promise<MedicalCase[]>;
  createMedicalCase(medicalCase: InsertMedicalCase): Promise<MedicalCase>;
  updateMedicalCase(id: string, updates: Partial<MedicalCase>): Promise<MedicalCase>;

  // Chat Messages
  getChatMessages(caseId: string): Promise<ChatMessage[]>;
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;

  // Medical Analysis
  getMedicalAnalysis(caseId: string): Promise<MedicalAnalysis[]>;
  createMedicalAnalysis(analysis: InsertMedicalAnalysis): Promise<MedicalAnalysis>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getPatient(id: string): Promise<Patient | undefined> {
    const [patient] = await db.select().from(patients).where(eq(patients.id, id));
    return patient || undefined;
  }

  async getPatientByNationalId(nationalId: string): Promise<Patient | undefined> {
    const [patient] = await db.select().from(patients).where(eq(patients.nationalId, nationalId));
    return patient || undefined;
  }

  async createPatient(insertPatient: InsertPatient): Promise<Patient> {
    const [patient] = await db.insert(patients).values(insertPatient).returning();
    return patient;
  }

  async getMedicalCase(id: string): Promise<MedicalCase | undefined> {
    const [medicalCase] = await db.select().from(medicalCases).where(eq(medicalCases.id, id));
    return medicalCase || undefined;
  }

  async getMedicalCasesByNurse(nurseId: string): Promise<MedicalCase[]> {
    return await db.select().from(medicalCases)
      .where(eq(medicalCases.nurseId, nurseId))
      .orderBy(desc(medicalCases.updatedAt));
  }

  async getActiveMedicalCases(): Promise<MedicalCase[]> {
    // This function was modified to fetch all cases, not just active ones.
    // The filtering logic for 'active' status might need to be handled in the calling code if required.
    return await db.select().from(medicalCases)
      .orderBy(desc(medicalCases.updatedAt));
  }

  async createMedicalCase(insertMedicalCase: InsertMedicalCase): Promise<MedicalCase> {
    const [medicalCase] = await db.insert(medicalCases).values(insertMedicalCase).returning();
    return medicalCase;
  }

  async updateMedicalCase(id: string, updates: Partial<MedicalCase>): Promise<MedicalCase> {
    const [medicalCase] = await db.update(medicalCases)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(medicalCases.id, id))
      .returning();
    return medicalCase;
  }

  async getChatMessages(caseId: string): Promise<ChatMessage[]> {
    return await db.select().from(chatMessages)
      .where(eq(chatMessages.caseId, caseId))
      .orderBy(chatMessages.timestamp);
  }

  async createChatMessage(insertMessage: InsertChatMessage): Promise<ChatMessage> {
    const [message] = await db.insert(chatMessages).values(insertMessage).returning();
    return message;
  }

  async getMedicalAnalysis(caseId: string): Promise<MedicalAnalysis[]> {
    return await db.select().from(medicalAnalysis)
      .where(eq(medicalAnalysis.caseId, caseId))
      .orderBy(desc(medicalAnalysis.timestamp));
  }

  async createMedicalAnalysis(insertAnalysis: InsertMedicalAnalysis): Promise<MedicalAnalysis> {
    const [analysis] = await db.insert(medicalAnalysis).values(insertAnalysis).returning();
    return analysis;
  }

  // Initialize demo data if needed
  async initialize() {
    try {
      // Check if demo patient exists
      const existingPatient = await db.select().from(patients)
        .where(eq(patients.nationalId, "7799766567867"))
        .limit(1);

      if (existingPatient.length === 0) {
        // Create demo patient
        const [demoPatient] = await db.insert(patients).values({
          id: "demo-patient-1",
          nationalId: "7799766567867",
          fullName: "محمد احمد علي يحيى",
          age: 40,
          gender: "male",
          phoneNumber: "0555123456",
          address: "الرياض، المملكة العربية السعودية"
        }).returning();

        // Create demo medical case
        await db.insert(medicalCases).values({
          id: "demo-case-1",
          patientId: demoPatient.id,
          nurseId: "nurse-1",
          status: "active", // Keep status as active for demo case
          priority: "high",
          chiefComplaint: "ألم في الصدر مع ضيق في التنفس",
          currentStep: "chief_complaint",
          workflowData: {
            extractedSymptoms: ["chest_pain", "shortness_of_breath"],
            lastUpdate: new Date().toISOString()
          }
        });

        console.log("Demo data initialized successfully");
      }
    } catch (error) {
      console.error("Error initializing demo data:", error);
    }
  }
}

export const storage = new DatabaseStorage();

// Call initialize to ensure demo data is created if not present
storage.initialize();