export interface NotebookDoc {
  id: string;
  userId: string;
  title: string;
  content: string;
  folder: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  sharedWith?: string[];
}

export interface CommentDoc {
  id: string;
  userId: string;
  userEmail: string;
  text: string;
  createdAt: string;
}

export interface UserProgressDoc {
  userId: string;
  featuresUsed: string[];
  milestones: string[];
  points: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: string;
}

export type TabType = "roadmap" | "study" | "notebook" | "homework" | "media" | "chat" | "progress";

export interface TimelineTask {
  id: string;
  week: number;
  phase: number;
  title: string;
  description: string;
  completed: boolean;
  tasks: { name: string; checked: boolean }[];
}

export interface Phase {
  id: number;
  title: string;
  weeks: string;
  description: string;
}
