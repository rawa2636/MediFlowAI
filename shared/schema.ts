import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, jsonb, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull().default("nurse"), // nurse, doctor, admin
  fullName: text("full_name").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const patients = pgTable("patients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  nationalId: text("national_id").notNull().unique(),
  fullName: text("full_name").notNull(),
  age: integer("age").notNull(),
  gender: text("gender").notNull(),
  phoneNumber: text("phone_number"),
  address: text("address"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const medicalCases = pgTable("medical_cases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  patientId: varchar("patient_id").notNull().references(() => patients.id),
  nurseId: varchar("nurse_id").notNull().references(() => users.id),
  doctorId: varchar("doctor_id").references(() => users.id),
  status: text("status").notNull().default("active"), // active, completed, urgent, under_review
  priority: text("priority").notNull().default("medium"), // low, medium, high, urgent
  chiefComplaint: text("chief_complaint"),
  currentStep: text("current_step").notNull().default("chief_complaint"), // chief_complaint, hpi, ros, pmh, family, social, medications, allergies
  workflowData: jsonb("workflow_data").default({}),
  aiAnalysis: jsonb("ai_analysis").default({}),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  caseId: varchar("case_id").notNull().references(() => medicalCases.id),
  sender: text("sender").notNull(), // patient, ai, nurse
  message: text("message").notNull(),
  messageType: text("message_type").notNull().default("text"), // text, voice, suggestion
  aiAnalysis: jsonb("ai_analysis").default({}),
  timestamp: timestamp("timestamp").defaultNow(),
});

export const medicalAnalysis = pgTable("medical_analysis", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  caseId: varchar("case_id").notNull().references(() => medicalCases.id),
  analysisType: text("analysis_type").notNull(), // clinical_bert, med7, hpo, gemini
  analysisResult: jsonb("analysis_result").notNull(),
  confidence: integer("confidence"), // 0-100
  timestamp: timestamp("timestamp").defaultNow(),
});

// Insert schemas
export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  role: true,
  fullName: true,
});

export const insertPatientSchema = createInsertSchema(patients).pick({
  nationalId: true,
  fullName: true,
  age: true,
  gender: true,
  phoneNumber: true,
  address: true,
}).extend({
  gender: z.enum(['male', 'female', 'ذكر', 'أنثى']).transform(val => {
    if (val === 'ذكر') return 'male';
    if (val === 'أنثى') return 'female';
    return val;
  })
});

export const insertMedicalCaseSchema = createInsertSchema(medicalCases).pick({
  patientId: true,
  nurseId: true,
  doctorId: true,
  status: true,
  priority: true,
  chiefComplaint: true,
  currentStep: true,
  workflowData: true,
  aiAnalysis: true,
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).pick({
  caseId: true,
  sender: true,
  message: true,
  messageType: true,
  aiAnalysis: true,
});

export const insertMedicalAnalysisSchema = createInsertSchema(medicalAnalysis).pick({
  caseId: true,
  analysisType: true,
  analysisResult: true,
  confidence: true,
});

// Update schemas (partial)
export const updateMedicalCaseSchema = insertMedicalCaseSchema.partial();

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Patient = typeof patients.$inferSelect;
export type InsertPatient = z.infer<typeof insertPatientSchema>;

export type MedicalCase = typeof medicalCases.$inferSelect;
export type InsertMedicalCase = z.infer<typeof insertMedicalCaseSchema>;

export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;

export type MedicalAnalysis = typeof medicalAnalysis.$inferSelect;
export type InsertMedicalAnalysis = z.infer<typeof insertMedicalAnalysisSchema>;
