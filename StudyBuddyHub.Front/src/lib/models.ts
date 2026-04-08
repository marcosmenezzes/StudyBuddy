export interface SubjectDto {
  id: string;
  name: string;
  period: number;
  color: string;
  professor?: string | null;
  description?: string | null;
}

export interface TaskDto {
  id: string;
  subjectId: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  completed: boolean;
  type: "Reading" | "Exercise" | "Lab" | "Study" | "Note";
  priority: "Low" | "Medium" | "High";
  subject?: SubjectDto | null;
}

export interface SummaryDto {
  id: string;
  subjectId: string;
  title: string;
  excerpt: string;
  content: string;
  tags: string;
  template?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  subject?: SubjectDto | null;
}

export interface GeneratedStudyMaterialDto {
  deckId: string;
  deckName: string;
  taskId: string;
  taskTitle: string;
  flashcardsGenerated: number;
  suggestedQuestions: string[];
}

export interface StudyQuestionDto {
  id: string;
  summaryId: string;
  deckId: string;
  sortOrder: number;
  prompt: string;
  expectedAnswer: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface DeckDto {
  id: string;
  subjectId: string;
  name: string;
  description?: string | null;
  masteryLevel: number;
  lastStudiedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  subject?: SubjectDto | null;
  cards?: FlashcardDto[] | null;
  questions?: StudyQuestionDto[] | null;
}

export interface FlashcardDto {
  id: string;
  deckId: string;
  front: string;
  back: string;
  hint?: string | null;
  isNew: boolean;
  nextReviewAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  deck?: DeckDto | null;
}

export interface CalendarEventDto {
  id: string;
  subjectId?: string | null;
  title: string;
  description?: string | null;
  startsAt: string;
  endsAt: string;
  color: string;
  location?: string | null;
  type: "Exam" | "Class" | "Practice" | "Study" | "Delivery";
  createdAt?: string | null;
  updatedAt?: string | null;
  subject?: SubjectDto | null;
}
